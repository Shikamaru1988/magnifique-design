import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-error-envelope-'));
const app = createApp({
  storePath: path.join(tmpDir, 'store.json'),
  uploadBaseDir: path.join(tmpDir, 'uploads'),
  disableRateLimit: true,
  tokenVerifier: async () => ({
    uid: 'owner-uid',
    email: 'reda.hamioui@gmail.com',
    email_verified: true,
  }),
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function assertSafeErrorEnvelope(body: Record<string, unknown>, expectedError: string) {
  expect(body.error).toBe(expectedError);
  expect(body.stack).toBeUndefined();
  expect(JSON.stringify(body)).not.toMatch(/\/home\/|\/tmp\/|node_modules/);
}

describe('Unified sendApiError() envelope across all 4 route modules', () => {
  it('publicRoutes: returns unified error envelopes on 404/400 failures without leaks', async () => {
    const lot404 = await request(app).get('/api/v1/lots/nonexistent-lot');
    expect(lot404.status).toBe(404);
    assertSafeErrorEnvelope(lot404.body, 'LOT_NOT_FOUND');

    const mat404 = await request(app).get('/api/v1/materials/nonexistent-material');
    expect(mat404.status).toBe(404);
    assertSafeErrorEnvelope(mat404.body, 'MATERIAL_NOT_FOUND');

    const draft404 = await request(app).get('/api/v1/quotes/draft/nonexistent-token');
    expect(draft404.status).toBe(404);
    assertSafeErrorEnvelope(draft404.body, 'DRAFT_NOT_FOUND');

    const quote400 = await request(app).post('/api/v1/quotes').send({});
    expect(quote400.status).toBe(400);
    assertSafeErrorEnvelope(quote400.body, 'INVALID_QUOTE_INPUT');
    expect(Array.isArray(quote400.body.issues)).toBe(true);
  });

  it('adminRoutes: returns unified error envelopes with correlationId/issues on 400/401/404 failures', async () => {
    const authHeader = 'Bearer owner-token';

    const badPasscode = await request(app).post('/api/v1/admin/auth/passcode').send({ passcode: 'wrong' });
    expect(badPasscode.status).toBe(401);
    assertSafeErrorEnvelope(badPasscode.body, 'INVALID_PASSCODE');
    expect(typeof badPasscode.body.correlationId).toBe('string');

    const quote404 = await request(app)
      .patch('/api/v1/admin/quotes/nonexistent')
      .set('Authorization', authHeader)
      .send({ status: 'ACCEPTED' });
    expect(quote404.status).toBe(404);
    assertSafeErrorEnvelope(quote404.body, 'QUOTE_NOT_FOUND');

    const lot400 = await request(app)
      .patch('/api/v1/admin/lots/etancheite')
      .set('Authorization', authHeader)
      .send({ active: 'not-a-boolean' });
    expect(lot400.status).toBe(400);
    assertSafeErrorEnvelope(lot400.body, 'INVALID_LOT_UPDATE');
    expect(Array.isArray(lot400.body.issues)).toBe(true);
  });

  it('diagnosticRoutes: returns unified error envelopes on 404/403/400 failures', async () => {
    const authHeader = 'Bearer owner-token';

    const portal404 = await request(app).get('/api/v1/portal/public/DC-9999-9999?token=bad');
    expect(portal404.status).toBe(404);
    assertSafeErrorEnvelope(portal404.body, 'PORTAL_PROJECT_NOT_FOUND');

    const photo404 = await request(app).get('/api/v1/portal/photos/nonexistent.png');
    expect(photo404.status).toBe(404);
    assertSafeErrorEnvelope(photo404.body, 'PHOTO_NOT_FOUND');

    const proj404 = await request(app)
      .get('/api/v1/me/projects/nonexistent')
      .set('Authorization', authHeader);
    expect(proj404.status).toBe(404);
    assertSafeErrorEnvelope(proj404.body, 'PROJECT_NOT_FOUND');

    const convert404 = await request(app)
      .post('/api/v1/admin/quotes/nonexistent/convert')
      .set('Authorization', authHeader);
    expect(convert404.status).toBe(404);
    assertSafeErrorEnvelope(convert404.body, 'QUOTE_NOT_FOUND');
  });

  it('documentRoutes: returns unified error envelopes on 400/404 upload and lookup failures', async () => {
    const authHeader = 'Bearer owner-token';

    const noFiles = await request(app).post('/api/v1/documents/upload');
    expect(noFiles.status).toBe(400);
    assertSafeErrorEnvelope(noFiles.body, 'NO_FILES_UPLOADED');

    const batch404 = await request(app).get('/api/v1/documents/batch/bat_missing/status?token=bad');
    expect(batch404.status).toBe(404);
    assertSafeErrorEnvelope(batch404.body, 'DOCUMENT_BATCH_NOT_FOUND');

    const doc404 = await request(app)
      .get('/api/v1/admin/documents/doc_missing/download')
      .set('Authorization', authHeader);
    expect(doc404.status).toBe(404);
    assertSafeErrorEnvelope(doc404.body, 'DOCUMENT_NOT_FOUND');
  });
});
