import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import {
  reloadStaffAllowlistFromEnv,
  setStaffAllowlist,
  type VerifiedTokenPayload,
} from '../apps/api/middleware/auth.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magnifique-auth-unified-'));
const TOKENS: Record<string, VerifiedTokenPayload> = {
  'valid-owner': {
    uid: 'uid-owner',
    email: 'reda.hamioui@gmail.com',
    email_verified: true,
  },
  'unverified-owner': {
    uid: 'uid-unverified',
    email: 'reda.hamioui@gmail.com',
    email_verified: false,
  },
  'non-admin-user': {
    uid: 'uid-client',
    email: 'client@example.ma',
    email_verified: true,
  },
};

const app = createApp({
  storePath: path.join(tmpDir, 'store.json'),
  disableRateLimit: true,
  tokenVerifier: async (rawToken) => {
    const payload = TOKENS[rawToken];
    if (!payload) throw new Error('BAD_TOKEN');
    return payload;
  },
});

const rateLimitedApp = createApp({
  storePath: path.join(tmpDir, 'rl_store.json'),
  disableRateLimit: false,
});

beforeEach(() => {
  delete process.env.ADMIN_PASSCODE;
  delete process.env.ADMIN_BOOTSTRAP_EMAILS;
  reloadStaffAllowlistFromEnv(undefined);
});

afterAll(() => {
  delete process.env.ADMIN_PASSCODE;
  delete process.env.ADMIN_BOOTSTRAP_EMAILS;
  setStaffAllowlist([]);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Unified /admin & /portal authentication', () => {
  it('allows passcode login with default admin123456, sets HttpOnly SameSite=Lax cookie, and authenticates /api/v1/admin/* routes', async () => {
    const loginRes = await request(app)
      .post('/api/v1/admin/auth/passcode')
      .send({ passcode: 'admin123456' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.ok).toBe(true);
    expect(loginRes.body.auth.role).toBe('OWNER');
    expect(loginRes.body.auth.authMethod).toBe('passcode');

    const rawCookies = loginRes.headers['set-cookie'];
    const cookieHeader = Array.isArray(rawCookies) ? rawCookies[0] : String(rawCookies ?? '');
    expect(cookieHeader).toContain('md_admin_session=');
    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('SameSite=Lax');
    expect(cookieHeader).toContain('Path=/');

    const meRes = await request(app)
      .get('/api/v1/admin/me')
      .set('Cookie', cookieHeader.split(';')[0]);
    expect(meRes.status).toBe(200);
    expect(meRes.body.auth.authMethod).toBe('passcode');

    const quotesRes = await request(app)
      .get('/api/v1/admin/quotes')
      .set('Cookie', cookieHeader.split(';')[0]);
    expect(quotesRes.status).toBe(200);
    expect(Array.isArray(quotesRes.body.quotes)).toBe(true);

    const logoutRes = await request(app)
      .post('/api/v1/admin/auth/logout')
      .set('Cookie', cookieHeader.split(';')[0]);
    expect(logoutRes.status).toBe(200);
    const cleared = Array.isArray(logoutRes.headers['set-cookie'])
      ? logoutRes.headers['set-cookie'][0]
      : String(logoutRes.headers['set-cookie'] ?? '');
    expect(cleared).toContain('Max-Age=0');
  });

  it('sets Secure attribute on HTTPS forwarded requests and honors custom ADMIN_PASSCODE env override', async () => {
    process.env.ADMIN_PASSCODE = 'CustomProdSecret#2026';

    const wrongRes = await request(app)
      .post('/api/v1/admin/auth/passcode')
      .send({ passcode: 'admin123456' });
    expect(wrongRes.status).toBe(401);
    expect(wrongRes.body.error).toBe('INVALID_PASSCODE');

    const okRes = await request(app)
      .post('/api/v1/admin/auth/passcode')
      .set('X-Forwarded-Proto', 'https')
      .send({ passcode: 'CustomProdSecret#2026' });
    expect(okRes.status).toBe(200);
    const cookieHeader = Array.isArray(okRes.headers['set-cookie'])
      ? okRes.headers['set-cookie'][0]
      : String(okRes.headers['set-cookie'] ?? '');
    expect(cookieHeader).toContain('Secure');
  });

  it('rejects empty passcode, wrong passcode, and tampered session cookies explicitly', async () => {
    const emptyRes = await request(app)
      .post('/api/v1/admin/auth/passcode')
      .send({ passcode: '' });
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.error).toBe('INVALID_PASSCODE_INPUT');

    const badRes = await request(app)
      .post('/api/v1/admin/auth/passcode')
      .send({ passcode: 'wrong-passcode' });
    expect(badRes.status).toBe(401);
    expect(badRes.body.error).toBe('INVALID_PASSCODE');
    expect(badRes.headers['set-cookie']).toBeUndefined();

    const tamperedRes = await request(app)
      .get('/api/v1/admin/me')
      .set('Cookie', 'md_admin_session=invalidpayload.invalidsig');
    expect(tamperedRes.status).toBe(401);
    expect(tamperedRes.body.error).toBe('INVALID_SESSION');
  });

  it('returns explicit 401/403 codes for Bearer auth and dynamic ADMIN_BOOTSTRAP_EMAILS fallback', async () => {
    expect((await request(app).get('/api/v1/admin/me')).body.error).toBe('AUTH_REQUIRED');
    expect(
      (await request(app).get('/api/v1/admin/me').set('Authorization', 'Bearer nope')).body.error
    ).toBe('INVALID_TOKEN');

    const unverifiedRes = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', 'Bearer unverified-owner');
    expect(unverifiedRes.status).toBe(403);
    expect(unverifiedRes.body.error).toBe('EMAIL_NOT_VERIFIED');
    expect(unverifiedRes.body.message).toBeTruthy();

    const forbiddenRes = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', 'Bearer non-admin-user');
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error).toBe('FORBIDDEN_ROLE');

    // Fallback owner email works dynamically without restarting server
    const fallbackOwnerRes = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', 'Bearer valid-owner');
    expect(fallbackOwnerRes.status).toBe(200);
    expect(fallbackOwnerRes.body.auth.role).toBe('OWNER');
    expect(fallbackOwnerRes.body.auth.authMethod).toBe('firebase');

    // Explicit ADMIN_BOOTSTRAP_EMAILS overrides fallback dynamically
    process.env.ADMIN_BOOTSTRAP_EMAILS = 'client@example.ma';
    const overrideRes = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', 'Bearer non-admin-user');
    expect(overrideRes.status).toBe(200);
    expect(overrideRes.body.auth.role).toBe('OWNER');
  });

  it('rate limits repeated passcode login attempts', async () => {
    for (let i = 0; i < 10; i += 1) {
      const res = await request(rateLimitedApp)
        .post('/api/v1/admin/auth/passcode')
        .send({ passcode: 'wrong' });
      expect(res.status).toBe(401);
    }
    const throttled = await request(rateLimitedApp)
      .post('/api/v1/admin/auth/passcode')
      .send({ passcode: 'wrong' });
    expect(throttled.status).toBe(429);
    expect(throttled.body.error).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('returns explicit 404 PORTAL_PROJECT_NOT_FOUND for invalid portal token link', async () => {
    const res = await request(app).get('/api/v1/portal/public/DC-2026-0001?token=bad-token');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('PORTAL_PROJECT_NOT_FOUND');
  });
});
