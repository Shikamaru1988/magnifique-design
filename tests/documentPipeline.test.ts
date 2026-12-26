import type { GenerateContentResponse } from '@google/genai';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import {
  DOCUMENT_FALLBACK_MODEL,
  DOCUMENT_INTELLIGENCE_MODEL,
  generateWithRetryAndFallback,
} from '../apps/api/services/documentIntelligence.ts';
import { analyzeDxfBuffer } from '../apps/api/services/dxfAnalyzer.ts';
import {
  resolveConfinedUploadPath,
  sanitizeOriginalFileName,
  verifyMagicBytes,
} from '../apps/api/services/fileSecurity.ts';
import { extractOfficeDocumentText } from '../apps/api/services/officeExtractor.ts';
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
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);

    localChunks.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 10);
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

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magnifique-doc-test-'));
const tmpStorePath = path.join(tmpDir, 'store.json');
const tmpUploadDir = path.join(tmpDir, 'uploads');

const sampleDxf = [
  '0', 'SECTION',
  '2', 'ENTITIES',
  '0', 'LINE',
  '8', 'MURS_SEPARATION',
  '10', '0', '20', '0', '30', '0',
  '11', '10', '21', '0', '31', '0',
  '0', 'LWPOLYLINE',
  '8', 'CARRELAGE_SOL',
  '90', '4',
  '70', '1',
  '10', '0', '20', '0',
  '10', '4', '20', '0',
  '10', '4', '20', '5',
  '10', '0', '20', '5',
  '0', 'TEXT',
  '8', 'ANNOTATIONS',
  '10', '1', '20', '1', '30', '0',
  '40', '0.5',
  '1', 'SALON PRINCIPAL',
  '0', 'ENDSEC',
  '0', 'EOF',
].join('\n');

const samplePdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF');

const stubAnalyzer = async (): Promise<DocumentExtractionResult> => ({
  detectedProject: {
    projectNature: 'construction_neuve',
    buildingType: 'villa',
    city: 'Oujda',
    surfaceM2: 320,
    floors: 2,
    buildings: 1,
    supplyMode: 'SUPPLY_AND_LABOR',
  },
  detectedLots: ['carrelage_faience', 'peinture'],
  lineItems: [
    {
      lotId: 'carrelage_faience',
      designationFr: 'Carrelage grès cérame rectifié',
      designationAr: 'بلاط غريس سيرام مصحح',
      quantity: 140,
      unit: 'm2',
      suggestedValues: { surfaceSol: 140, format: '60x60' },
      confidence: 'VERIFIED',
      confidenceScore: 95,
      confidenceReasonFr: 'Quantité issue du DXF et DQE concordants',
      confidenceReasonAr: 'كمية مطابقة لمخطط DXF وجدول الكميات',
      sourceDocName: 'plan.dxf',
    },
    {
      lotId: 'peinture',
      designationFr: 'Peinture acrylique satinée intérieure',
      designationAr: 'صباغة أكريليك داخلية',
      quantity: 280,
      unit: 'm2',
      suggestedValues: { surfaceMurs: 280, finition: 'satinee_lavable' },
      confidence: 'TO_VALIDATE',
      confidenceScore: 68,
      confidenceReasonFr: 'Hauteur sous plafond estimée à valider sur chantier',
      confidenceReasonAr: 'يرجى التحقق من ارتفاع السقف في الموقع',
      sourceDocName: 'dqe.pdf',
    },
  ],
  dxfSummaries: [
    {
      entityCount: 3,
      layers: ['MURS_SEPARATION', 'CARRELAGE_SOL', 'ANNOTATIONS'],
      totalLengthMl: 28,
      estimatedAreaM2: 20,
      textSamples: ['SALON PRINCIPAL'],
    },
  ],
  missingDocsFr: ['Plans techniques CVC'],
  missingDocsAr: ['مخططات التكييف والتهوية'],
  clarificationsFr: ['Confirmer le choix de plinthe affleurante'],
  clarificationsAr: ['تأكيد نوع الحاشية الأرضية'],
  overallConfidence: 88,
  modelUsed: 'gemini-4-hydrogen',
  latencyMs: 120,
});

const app = createApp({
  storePath: tmpStorePath,
  uploadBaseDir: tmpUploadDir,
  disableRateLimit: true,
  documentAnalyzer: stubAnalyzer,
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Phase 2 file security, DXF analyzer, and document intelligence routes', () => {
  it('validates magic bytes and confines upload paths against traversal', () => {
    expect(verifyMagicBytes('.pdf', samplePdfBuffer)).toEqual({
      valid: true,
      normalizedMime: 'application/pdf',
    });
    expect(verifyMagicBytes('.pdf', Buffer.from('MZ-not-a-pdf')).valid).toBe(false);
    expect(verifyMagicBytes('.dxf', Buffer.from(sampleDxf)).valid).toBe(true);
    expect(verifyMagicBytes('.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).valid).toBe(
      true
    );
    expect(verifyMagicBytes('.txt', Buffer.from([0x00, 0x01, 0x02])).valid).toBe(false);

    const sanitized = sanitizeOriginalFileName('../../etc/passwd;rm -rf ".pdf');
    expect(sanitized).not.toContain('..');
    expect(sanitized).not.toContain('/');
    expect(sanitized).not.toContain(';');
    expect(sanitized).not.toContain('"');

    expect(() => resolveConfinedUploadPath('../../evil/secret.pdf', tmpUploadDir)).toThrow(
      'PATH_TRAVERSAL_BLOCKED'
    );
  });

  it('deterministically extracts layers, linear meters, closed polygon area, and text from DXF', () => {
    const summary = analyzeDxfBuffer(Buffer.from(sampleDxf, 'utf-8'));
    expect(summary.entityCount).toBe(3);
    expect(summary.layers).toEqual(
      expect.arrayContaining(['MURS_SEPARATION', 'CARRELAGE_SOL', 'ANNOTATIONS'])
    );
    // Line length = 10, closed 4x5 LWPOLYLINE perimeter = 18 => total 28 ml
    expect(summary.totalLengthMl).toBe(28);
    // 4x5 rectangle area = 20 m2
    expect(summary.estimatedAreaM2).toBe(20);
    expect(summary.textSamples).toContain('SALON PRINCIPAL');
  });

  it('handles document upload, async polling, rejects spoofed uploads, enforces admin RBAC, and accepts HYBRID quotes', async () => {
    // Reject spoofed PDF (wrong magic bytes) and unsupported .exe extension with zero orphaned files
    const badExtRes = await request(app)
      .post('/api/v1/documents/upload')
      .attach('files', Buffer.from('MZ'), 'malware.exe');
    expect(badExtRes.status).toBe(400);
    expect(badExtRes.body.error).toBe('UNSUPPORTED_FILE_EXTENSION');

    const badBatchRes = await request(app)
      .post('/api/v1/documents/upload')
      .attach('files', samplePdfBuffer, 'valid.pdf')
      .attach('files', Buffer.from('fake-pdf-payload'), 'spoof.pdf');
    expect(badBatchRes.status).toBe(400);
    expect(badBatchRes.body.error).toBe('INVALID_FILE_SIGNATURE');
    expect(fs.existsSync(tmpUploadDir) ? fs.readdirSync(tmpUploadDir) : []).toHaveLength(0);

    // Valid multi-file batch upload (DXF + PDF)
    const uploadRes = await request(app)
      .post('/api/v1/documents/upload')
      .field('docTypes', JSON.stringify(['PLAN_DXF', 'DQE']))
      .attach('files', Buffer.from(sampleDxf, 'utf-8'), 'plan.dxf')
      .attach('files', samplePdfBuffer, 'dqe.pdf');

    expect(uploadRes.status).toBe(202);
    expect(uploadRes.body.batchId).toMatch(/^bat_/);
    expect(uploadRes.body.accessToken).toBeTruthy();
    expect(uploadRes.body.documents).toHaveLength(2);
    expect(JSON.stringify(uploadRes.body)).not.toContain('storageKey');

    const { batchId, accessToken } = uploadRes.body as {
      batchId: string;
      accessToken: string;
      documents: Array<{ id: string }>;
    };

    // Wrong token must fail with 404
    const wrongTokenRes = await request(app).get(`/api/v1/documents/batch/${batchId}/status?token=invalid`);
    expect(wrongTokenRes.status).toBe(404);

    // Poll until background job reaches DONE
    let statusBody: { status: string; extraction?: DocumentExtractionResult } = { status: 'PENDING' };
    for (let i = 0; i < 15; i += 1) {
      const pollRes = await request(app).get(
        `/api/v1/documents/batch/${batchId}/status?token=${encodeURIComponent(accessToken)}`
      );
      expect(pollRes.status).toBe(200);
      expect(JSON.stringify(pollRes.body)).not.toContain('storageKey');
      statusBody = pollRes.body as typeof statusBody;
      if (statusBody.status === 'DONE') break;
      await new Promise((r) => setTimeout(r, 20));
    }

    expect(statusBody.status).toBe('DONE');
    expect(statusBody.extraction?.detectedLots).toEqual(['carrelage_faience', 'peinture']);
    expect(statusBody.extraction?.lineItems[0].confidence).toBe('VERIFIED');

    // Admin endpoints must reject unauthenticated callers
    const unauthAdminDocs = await request(app).get('/api/v1/admin/documents');
    expect(unauthAdminDocs.status).toBe(401);
    const unauthReparse = await request(app).post(
      `/api/v1/admin/documents/${uploadRes.body.documents[0].id}/parse`
    );
    expect(unauthReparse.status).toBe(401);

    // Submit a HYBRID quote linked to the analyzed document batch
    const hybridQuoteRes = await request(app)
      .post('/api/v1/quotes')
      .send({
        path: 'HYBRID',
        clientName: 'Salma Bennani',
        clientEmail: 'salma@oriental-archi.ma',
        clientPhone: '+212661223344',
        clientRole: 'ARCHITECTE',
        project: {
          projectNature: 'construction_neuve',
          buildingType: 'villa',
          city: 'Oujda',
          surfaceM2: 320,
          floors: 2,
          buildings: 1,
          progressStage: 'plans_prets',
          supplyMode: 'SUPPLY_AND_LABOR',
        },
        lots: [
          { lotId: 'carrelage_faience', values: { surfaceSol: 140, format: '60x60' } },
          { lotId: 'peinture', values: { surfaceMurs: 280, finition: 'satinee_lavable' } },
        ],
        documentBatchId: batchId,
      });

    expect(hybridQuoteRes.status).toBe(201);
    expect(hybridQuoteRes.body.receipt.reference).toMatch(/^MD-\d{4}-\d{4}$/);
  });

  it('extracts structured rows and shared strings from XLSX zip archives', () => {
    const xlsxBuffer = buildMinimalZip([
      {
        name: 'xl/sharedStrings.xml',
        content:
          '<sst><si><t>Lot Carrelage</t></si><si><t>Faux Plafond BA13</t></si></sst>',
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        content:
          '<worksheet><sheetData><row><c t="s"><v>0</v></c><c><v>245</v></c></row><row><c t="s"><v>1</v></c><c><v>180</v></c></row></sheetData></worksheet>',
      },
    ]);

    const extracted = extractOfficeDocumentText(xlsxBuffer, '.xlsx');
    expect(extracted).toContain('Lot Carrelage | 245');
    expect(extracted).toContain('Faux Plafond BA13 | 180');
  });

  it('retries transient 503 errors, falls back to flash-lite, and fails fast on 400 API key errors', async () => {
    let primaryAttempts = 0;
    const recovered = await generateWithRetryAndFallback(
      async (model) => {
        primaryAttempts += 1;
        if (primaryAttempts === 1) {
          throw Object.assign(new Error('UNAVAILABLE'), { status: 503 });
        }
        return { text: JSON.stringify({ model }) } as unknown as GenerateContentResponse;
      },
      { baseDelayMs: 5 }
    );
    expect(primaryAttempts).toBe(2);
    expect(recovered.modelUsed).toBe(DOCUMENT_INTELLIGENCE_MODEL);

    const calledModels: string[] = [];
    const fallenBack = await generateWithRetryAndFallback(
      async (model) => {
        calledModels.push(model);
        if (model === DOCUMENT_INTELLIGENCE_MODEL) {
          throw Object.assign(new Error('503 UNAVAILABLE'), { status: 503 });
        }
        return { text: '{"ok":true}' } as unknown as GenerateContentResponse;
      },
      { baseDelayMs: 5 }
    );
    expect(calledModels).toEqual([
      DOCUMENT_INTELLIGENCE_MODEL,
      DOCUMENT_INTELLIGENCE_MODEL,
      DOCUMENT_INTELLIGENCE_MODEL,
      DOCUMENT_FALLBACK_MODEL,
    ]);
    expect(fallenBack.modelUsed).toBe(DOCUMENT_FALLBACK_MODEL);

    let nonTransientAttempts = 0;
    await expect(
      generateWithRetryAndFallback(
        async () => {
          nonTransientAttempts += 1;
          throw Object.assign(new Error('API_KEY_INVALID'), { status: 400 });
        },
        { baseDelayMs: 5 }
      )
    ).rejects.toThrow('API_KEY_INVALID');
    expect(nonTransientAttempts).toBe(1);
  });

  it('maps 503 UNAVAILABLE upstream failures to GEMINI_SERVICE_UNAVAILABLE on batch polling', async () => {
    const errDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magnifique-doc-err-'));
    const errApp = createApp({
      storePath: path.join(errDir, 'store.json'),
      uploadBaseDir: path.join(errDir, 'uploads'),
      disableRateLimit: true,
      documentAnalyzer: async () => {
        throw Object.assign(new Error('This model is currently experiencing high demand (UNAVAILABLE)'), {
          status: 503,
        });
      },
    });

    try {
      const uploadRes = await request(errApp)
        .post('/api/v1/documents/upload')
        .field('docTypes', JSON.stringify(['DQE']))
        .attach('files', samplePdfBuffer, 'dqe_503.pdf');

      expect(uploadRes.status).toBe(202);
      const { batchId, accessToken } = uploadRes.body as { batchId: string; accessToken: string };

      let statusBody: { status: string; error?: string } = { status: 'PENDING' };
      for (let i = 0; i < 20; i += 1) {
        const pollRes = await request(errApp).get(
          `/api/v1/documents/batch/${batchId}/status?token=${encodeURIComponent(accessToken)}`
        );
        statusBody = pollRes.body as typeof statusBody;
        if (statusBody.status === 'FAILED') break;
        await new Promise((r) => setTimeout(r, 20));
      }

      expect(statusBody.status).toBe('FAILED');
      expect(statusBody.error).toBe('GEMINI_SERVICE_UNAVAILABLE');
    } finally {
      fs.rmSync(errDir, { recursive: true, force: true });
    }
  });
});
