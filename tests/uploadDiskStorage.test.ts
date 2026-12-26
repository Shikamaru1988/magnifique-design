import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import { TEMP_UPLOAD_DIR } from '../apps/api/services/fileSecurity.ts';

function buildMinimalZip(entries: Array<{ name: string; content: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.from(entry.content, 'utf8');
    const compressed = zlib.deflateRawSync(dataBuf);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(0, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    localParts.push(local, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(0, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);

    offset += local.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-disk-upload-test-'));
const tmpStorePath = path.join(tmpDir, 'store.json');
const tmpUploadDir = path.join(tmpDir, 'uploads');
const app = createApp({
  storePath: tmpStorePath,
  uploadBaseDir: tmpUploadDir,
  disableRateLimit: true,
  documentAnalyzer: async () => ({
    detectedProject: {},
    detectedLots: [],
    lineItems: [],
    dxfSummaries: [],
    missingDocsFr: [],
    missingDocsAr: [],
    clarificationsFr: [],
    clarificationsAr: [],
    overallConfidence: 90,
    modelUsed: 'stub',
    latencyMs: 1,
  }),
  tokenVerifier: async () => ({
    uid: 'owner-uid',
    email: 'reda.hamioui@gmail.com',
    email_verified: true,
  }),
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function countTempFiles(): number {
  if (!fs.existsSync(TEMP_UPLOAD_DIR)) return 0;
  return fs.readdirSync(TEMP_UPLOAD_DIR).filter((name) => name.startsWith(`${process.pid}-`)).length;
}

describe('Disk-backed multer upload non-regression (PDF/DXF/XLSX/DOCX + site photos)', () => {
  it('accepts valid PDF, DXF, XLSX, DOCX and cleans up temp files', async () => {
    const pdfBuf = Buffer.from('%PDF-1.4\n%test\n');
    const dxfBuf = Buffer.from('0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nEOF\n');
    const xlsxBuf = buildMinimalZip([
      { name: '[Content_Types].xml', content: '<Types/>' },
      { name: 'xl/workbook.xml', content: '<workbook/>' },
    ]);
    const docxBuf = buildMinimalZip([
      { name: '[Content_Types].xml', content: '<Types/>' },
      { name: 'word/document.xml', content: '<w:document/>' },
    ]);

    const res = await request(app)
      .post('/api/v1/documents/upload')
      .attach('files', pdfBuf, { filename: 'plan.pdf', contentType: 'application/pdf' })
      .attach('files', dxfBuf, { filename: 'plan.dxf', contentType: 'application/dxf' })
      .attach('files', xlsxBuf, {
        filename: 'dqe.xlsx',
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      .attach('files', docxBuf, {
        filename: 'cctp.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });

    expect(res.status).toBe(202);
    expect(res.body.documents).toHaveLength(4);
    for (const d of res.body.documents) {
      expect(d.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(countTempFiles()).toBe(0);
  });

  it('rejects spoofed PDF upload and still cleans up temp files', async () => {
    const res = await request(app)
      .post('/api/v1/documents/upload')
      .attach('files', Buffer.from('not a pdf'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_FILE_SIGNATURE');
    expect(countTempFiles()).toBe(0);
  });

  it('accepts valid PNG site photo and cleans up temp files', async () => {
    const authHeader = 'Bearer test-owner-token';
    const quoteRes = await request(app)
      .post('/api/v1/quotes')
      .send({
        path: 'GUIDED',
        clientName: 'Karim Test',
        clientEmail: 'karim@test-btp.ma',
        clientPhone: '+212661998877',
        clientRole: 'PROMOTEUR',
        project: {
          projectNature: 'neuf',
          buildingType: 'residentiel',
          city: 'Casablanca',
          surfaceM2: 150,
          floors: 1,
          buildings: 1,
          progressStage: 'plans_prets',
          supplyMode: 'SUPPLY_AND_LABOR',
        },
        lots: [
          { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 80, systemeFacade: 'alucobond_a2' } },
        ],
      });
    expect(quoteRes.status).toBe(201);

    const projRes = await request(app)
      .post(`/api/v1/admin/quotes/${quoteRes.body.receipt.id}/convert`)
      .set('Authorization', authHeader);
    expect(projRes.status).toBe(201);

    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const logRes = await request(app)
      .post(`/api/v1/admin/projects/${projRes.body.project.id}/logs`)
      .set('Authorization', authHeader)
      .field('logDate', '2026-12-25')
      .field('weather', 'Ensoleillé')
      .field('notes', 'Photo chantier test')
      .attach('photos', pngBuf, { filename: 'site.png', contentType: 'image/png' });

    expect(logRes.status).toBe(201);
    expect(logRes.body.project.logs[0].photoKeys).toHaveLength(1);
    expect(countTempFiles()).toBe(0);
  });

  it('returns 413 FILE_TOO_LARGE on oversized single file and cleans up temp files', async () => {
    const oversized = Buffer.alloc(25 * 1024 * 1024 + 1, 0x41);
    oversized.write('%PDF-1.4\n', 0, 'ascii');

    const res = await request(app)
      .post('/api/v1/documents/upload')
      .attach('files', oversized, { filename: 'huge.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(413);
    expect(res.body.error).toBe('FILE_TOO_LARGE');
    expect(countTempFiles()).toBe(0);
  });

  it('returns 413 BATCH_TOO_LARGE when total batch exceeds 100 MB and cleans up temp files', async () => {
    const chunk21Mb = Buffer.alloc(21 * 1024 * 1024, 0x41);
    chunk21Mb.write('%PDF-1.4\n', 0, 'ascii');

    const res = await request(app)
      .post('/api/v1/documents/upload')
      .attach('files', chunk21Mb, { filename: 'p1.pdf', contentType: 'application/pdf' })
      .attach('files', chunk21Mb, { filename: 'p2.pdf', contentType: 'application/pdf' })
      .attach('files', chunk21Mb, { filename: 'p3.pdf', contentType: 'application/pdf' })
      .attach('files', chunk21Mb, { filename: 'p4.pdf', contentType: 'application/pdf' })
      .attach('files', chunk21Mb, { filename: 'p5.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(413);
    expect(res.body.error).toBe('BATCH_TOO_LARGE');
    expect(countTempFiles()).toBe(0);
  });

  it('rejects corrupt OOXML zip (.xlsx) and cleans up temp files', async () => {
    const corruptZip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00, 0xff, 0xff, 0xde, 0xad, 0xbe, 0xef]);
    const res = await request(app)
      .post('/api/v1/documents/upload')
      .attach('files', corruptZip, {
        filename: 'corrupt.xlsx',
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_FILE_SIGNATURE');
    expect(countTempFiles()).toBe(0);
  });
});
