import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import { parseBootstrapAdminEmails, setStaffAllowlist } from '../apps/api/middleware/auth.ts';
import { toMoroccanE164 } from '../packages/shared/catalogData.ts';
import {
  buildS3PrivateObjectKey,
  buildSafeAttachmentHeader,
  computeSha256Hex,
  resolveConfinedUploadPath,
  validateS3PrivateObjectKey,
  verifyMagicBytes,
} from '../apps/api/services/fileSecurity.ts';
import {
  clampPresignTtl,
  createS3ObjectStorageAdapter,
  type S3ClientAdapter,
} from '../apps/api/services/objectStorage.ts';
import { createDataStoreSync } from '../apps/api/stores/store.ts';
import type { DocumentExtractionResult } from '../packages/shared/types.ts';

function buildMinimalZip(entries: Array<{ name: string; content: string }>): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf-8');
    const dataBuf = Buffer.from(entry.content, 'utf-8');

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);

    localChunks.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralSize = centralChunks.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localChunks, ...centralChunks, eocd]);
}

const samplePdf = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF');
const noopAnalyzer = async (): Promise<DocumentExtractionResult> => ({
  detectedProject: {},
  detectedLots: [],
  lineItems: [],
  missingDocsFr: [],
  missingDocsAr: [],
  clarificationsFr: [],
  clarificationsAr: [],
  dxfSummaries: [],
  overallConfidence: 70,
  modelUsed: 'stub',
  latencyMs: 1,
});

const tempDirs: string[] = [];
afterEach(() => {
  setStaffAllowlist([]);
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('Document ingestion EC2 + S3 security hardening', () => {
  it('enforces strict allowlist, OOXML structure, and blocks path traversal & symlink escape', () => {
    expect(verifyMagicBytes('.webp', Buffer.from('RIFF1234WEBP')).valid).toBe(false);
    expect(verifyMagicBytes('.txt', Buffer.from('plain text')).valid).toBe(false);

    // Arbitrary ZIP disguised as .xlsx must be rejected
    const fakeZip = buildMinimalZip([{ name: 'evil.sh', content: 'echo pwned' }]);
    expect(verifyMagicBytes('.xlsx', fakeZip).valid).toBe(false);

    const validXlsx = buildMinimalZip([
      { name: '[Content_Types].xml', content: '<Types></Types>' },
      { name: 'xl/worksheets/sheet1.xml', content: '<worksheet/>' },
    ]);
    expect(verifyMagicBytes('.xlsx', validXlsx).valid).toBe(true);

    // Path traversal & invalid S3 keys must throw
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-sec-path-'));
    tempDirs.push(dir);
    expect(() => resolveConfinedUploadPath('../etc/passwd', dir)).toThrow('PATH_TRAVERSAL_BLOCKED');
    expect(() => resolveConfinedUploadPath('nested/doc.pdf', dir)).toThrow('PATH_TRAVERSAL_BLOCKED');
    expect(() => resolveConfinedUploadPath('bad\0key.pdf', dir)).toThrow('PATH_TRAVERSAL_BLOCKED');

    // Symlink escape must be blocked
    const outsideFile = path.join(path.dirname(dir), `outside-${Date.now()}.pdf`);
    fs.writeFileSync(outsideFile, samplePdf);
    const linkPath = path.join(dir, 'doc_symlink.pdf');
    fs.symlinkSync(outsideFile, linkPath);
    try {
      expect(() => resolveConfinedUploadPath('doc_symlink.pdf', dir)).toThrow('PATH_TRAVERSAL_BLOCKED');
    } finally {
      fs.unlinkSync(outsideFile);
    }

    const hash = computeSha256Hex(samplePdf);
    const s3Key = buildS3PrivateObjectKey(hash, '.pdf');
    expect(s3Key).toBe(`private/documents/${hash.slice(0, 2)}/${hash}.pdf`);
    expect(() => validateS3PrivateObjectKey('apps/web/public/documents/evil.pdf')).toThrow('PATH_TRAVERSAL_BLOCKED');
    expect(() => validateS3PrivateObjectKey(`private/documents/${hash.slice(0, 2)}/../${hash}.pdf`)).toThrow(
      'PATH_TRAVERSAL_BLOCKED'
    );
    expect(clampPresignTtl(10)).toBe(60);
    expect(clampPresignTtl(9999)).toBe(300);

    const header = buildSafeAttachmentHeader('rapport; "test"\r\n.pdf');
    expect(header).toContain('attachment; filename="');
    expect(header).not.toContain('\r');
    expect(header).not.toContain('\n');
  });

  it('deduplicates via SHA-256 on S3, blocks MIME spoofing, enforces least-privilege RBAC, and issues short-lived presigned URLs', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-sec-s3-'));
    tempDirs.push(dir);
    const objects = new Map<string, Buffer>();
    let putCount = 0;

    const fakeS3: S3ClientAdapter = {
      async headObject(bucket, key) {
        return objects.has(`${bucket}/${key}`);
      },
      async putObject({ bucket, key, body }) {
        putCount += 1;
        objects.set(`${bucket}/${key}`, body);
      },
      async getObjectBuffer(bucket, key) {
        const b = objects.get(`${bucket}/${key}`);
        if (!b) throw new Error('NotFound');
        return b;
      },
      async getPresignedDownloadUrl({ bucket, key, expiresInSeconds }) {
        return `https://${bucket}.s3.eu-west-3.amazonaws.com/${key}?X-Amz-Expires=${expiresInSeconds}&sig=mock`;
      },
    };

    const objectStorage = createS3ObjectStorageAdapter({
      bucket: 'magnifique-private-docs',
      client: fakeS3,
      defaultPresignTtlSeconds: 120,
    });
    const store = createDataStoreSync({ storePath: path.join(dir, 'store.json') });

    setStaffAllowlist([
      { email: 'pm@magnifiquedesign.ma', role: 'PM' },
      { email: 'sales@magnifiquedesign.ma', role: 'SALES' },
      { email: 'viewer@magnifiquedesign.ma', role: 'VIEWER' },
    ]);

    const app = createApp({
      store,
      objectStorage,
      disableRateLimit: true,
      documentAnalyzer: noopAnalyzer,
      tokenVerifier: async (token) => {
        if (token === 'pm-token') return { uid: 'u_pm', email: 'pm@magnifiquedesign.ma', email_verified: true };
        if (token === 'sales-token') return { uid: 'u_sales', email: 'sales@magnifiquedesign.ma', email_verified: true };
        if (token === 'viewer-token') return { uid: 'u_viewer', email: 'viewer@magnifiquedesign.ma', email_verified: true };
        throw new Error('INVALID_TOKEN');
      },
    });

    // Reject .webp, .txt, and spoofed client MIME
    const webpRes = await request(app).post('/api/v1/documents/upload').attach('files', Buffer.from('RIFF1234WEBP'), 'img.webp');
    expect(webpRes.status).toBe(400);
    expect(webpRes.body.error).toBe('UNSUPPORTED_FILE_EXTENSION');

    const mimeSpoofRes = await request(app)
      .post('/api/v1/documents/upload')
      .attach('files', samplePdf, { filename: 'plan.pdf', contentType: 'text/html' });
    expect(mimeSpoofRes.status).toBe(400);
    expect(mimeSpoofRes.body.error).toBe('MIME_TYPE_MISMATCH');

    // First upload writes object to private S3 bucket
    const upload1 = await request(app).post('/api/v1/documents/upload').attach('files', samplePdf, 'dqe.pdf');
    expect(upload1.status).toBe(202);
    expect(upload1.body.documents[0].deduplicated).toBe(false);
    expect(upload1.body.documents[0].sha256).toBe(computeSha256Hex(samplePdf));
    expect(putCount).toBe(1);

    // Second identical upload deduplicates via SHA-256 without writing again
    const upload2 = await request(app).post('/api/v1/documents/upload').attach('files', samplePdf, 'dqe_copy.pdf');
    expect(upload2.status).toBe(202);
    expect(upload2.body.documents[0].deduplicated).toBe(true);
    expect(putCount).toBe(1);

    // Status route accepts x-document-token header and sets no-referrer / private no-store
    const statusRes = await request(app)
      .get(`/api/v1/documents/batch/${upload1.body.batchId}/status`)
      .set('x-document-token', upload1.body.accessToken);
    expect(statusRes.status).toBe(200);
    expect(statusRes.headers['referrer-policy']).toBe('no-referrer');
    expect(statusRes.headers['cache-control']).toBe('private, no-store');

    const docId = upload1.body.documents[0].id as string;

    // SALES & VIEWER must receive 403 on /api/v1/admin/documents*
    expect((await request(app).get('/api/v1/admin/documents').set('Authorization', 'Bearer sales-token')).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/documents').set('Authorization', 'Bearer viewer-token')).status).toBe(403);
    expect((await request(app).get(`/api/v1/admin/documents/${docId}/download`).set('Authorization', 'Bearer viewer-token')).status).toBe(403);

    // PM receives short-lived presigned URL & download is recorded in audit log
    const dlRes = await request(app)
      .get(`/api/v1/admin/documents/${docId}/download`)
      .set('Authorization', 'Bearer pm-token');
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers['cache-control']).toBe('private, no-store');
    expect(dlRes.headers['content-security-policy']).toContain('sandbox');
    expect(dlRes.body.expiresInSeconds).toBe(120);
    expect(dlRes.body.downloadUrl).toContain('private/documents/');
    expect(dlRes.body.downloadUrl).toContain('X-Amz-Expires=120');

    expect(store.getAuditLogs().some((l) => l.action === 'DOWNLOAD_DOCUMENT' && l.entityId === docId)).toBe(true);
  });

  it('parses ADMIN_BOOTSTRAP_EMAILS fail-closed and normalizes Moroccan phone numbers to E.164', () => {
    expect(parseBootstrapAdminEmails(undefined)).toEqual([]);
    expect(parseBootstrapAdminEmails('  , invalid , ')).toEqual([]);
    expect(parseBootstrapAdminEmails(' Owner@Example.MA , pm@example.ma ')).toEqual([
      'owner@example.ma',
      'pm@example.ma',
    ]);
    expect(toMoroccanE164('0661414590')).toBe('+212661414590');
    expect(toMoroccanE164('0691434849')).toBe('+212691434849');
    expect(toMoroccanE164('+212661414590')).toBe('+212661414590');
  });
});
