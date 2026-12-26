import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import { reloadStaffAllowlistFromEnv, setStaffAllowlist } from '../apps/api/middleware/auth.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-rbac-matrix-'));
const tmpStorePath = path.join(tmpDir, 'store.json');

const app = createApp({
  storePath: tmpStorePath,
  disableRateLimit: true,
  tokenVerifier: async (token) => {
    if (token === 'viewer-token') {
      return { uid: 'u-viewer', email: 'viewer@test.ma', email_verified: true };
    }
    if (token === 'sales-token') {
      return { uid: 'u-sales', email: 'sales@test.ma', email_verified: true };
    }
    throw new Error('INVALID_TOKEN');
  },
});

beforeAll(() => {
  setStaffAllowlist([
    { email: 'viewer@test.ma', role: 'VIEWER' },
    { email: 'sales@test.ma', role: 'SALES' },
  ]);
});

afterAll(() => {
  reloadStaffAllowlistFromEnv(undefined);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const MUTATING_ADMIN_ROUTES: Array<{
  method: 'post' | 'patch' | 'put' | 'delete';
  path: string;
  body?: Record<string, unknown>;
  salesAllowed?: boolean;
}> = [
  { method: 'patch', path: '/api/v1/admin/quotes/nonexistent', body: { status: 'CONTACTED' }, salesAllowed: true },
  { method: 'patch', path: '/api/v1/admin/lots/etancheite', body: { active: true } },
  { method: 'patch', path: '/api/v1/admin/ouvrages/nonexistent', body: { internalUnitPrice: 100 } },
  { method: 'patch', path: '/api/v1/admin/settings', body: { brandName: 'Test' } },
  { method: 'post', path: '/api/v1/admin/materials', body: { nameFr: 'Mat' } },
  { method: 'delete', path: '/api/v1/admin/materials/nonexistent' },
  { method: 'post', path: '/api/v1/admin/partners', body: { name: 'Partner' } },
  { method: 'delete', path: '/api/v1/admin/partners/nonexistent' },
  { method: 'post', path: '/api/v1/admin/realizations', body: { titleFr: 'Real' } },
  { method: 'delete', path: '/api/v1/admin/realizations/nonexistent' },
  { method: 'post', path: '/api/v1/admin/documents/nonexistent/parse' },
  { method: 'post', path: '/api/v1/admin/quotes/nonexistent/convert', salesAllowed: true },
  { method: 'patch', path: '/api/v1/admin/projects/nonexistent', body: { status: 'IN_PROGRESS' } },
  { method: 'post', path: '/api/v1/admin/projects/nonexistent/milestones', body: { titleFr: 'Lot' } },
  { method: 'patch', path: '/api/v1/admin/projects/nonexistent/milestones/m1', body: { status: 'DONE' } },
  { method: 'post', path: '/api/v1/admin/projects/nonexistent/logs', body: { notes: 'Log' } },
  { method: 'post', path: '/api/v1/admin/projects/nonexistent/checkpoints', body: { titleFr: 'CP' } },
  { method: 'patch', path: '/api/v1/admin/projects/nonexistent/checkpoints/c1', body: { status: 'PASS' } },
  { method: 'put', path: '/api/v1/admin/projects/nonexistent/reception', body: { status: 'SIGNED' } },
];

describe('Admin RBAC matrix across mutating /api/v1/admin/* endpoints', () => {
  it('returns 401 AUTH_REQUIRED when unauthenticated on every mutating admin route', async () => {
    for (const route of MUTATING_ADMIN_ROUTES) {
      const req = request(app)[route.method](route.path);
      const res = route.body ? await req.send(route.body) : await req;
      expect(res.status, `${route.method.toUpperCase()} ${route.path}`).toBe(401);
      expect(res.body.error).toBe('AUTH_REQUIRED');
    }
  });

  it('returns 403 FORBIDDEN_ROLE for VIEWER on all mutating admin routes and for SALES on non-sales routes', async () => {
    for (const route of MUTATING_ADMIN_ROUTES) {
      const viewerReq = request(app)[route.method](route.path).set('Authorization', 'Bearer viewer-token');
      const viewerRes = route.body ? await viewerReq.send(route.body) : await viewerReq;
      expect(viewerRes.status, `VIEWER ${route.method.toUpperCase()} ${route.path}`).toBe(403);
      expect(viewerRes.body.error).toBe('FORBIDDEN_ROLE');

      if (!route.salesAllowed) {
        const salesReq = request(app)[route.method](route.path).set('Authorization', 'Bearer sales-token');
        const salesRes = route.body ? await salesReq.send(route.body) : await salesReq;
        expect(salesRes.status, `SALES ${route.method.toUpperCase()} ${route.path}`).toBe(403);
        expect(salesRes.body.error).toBe('FORBIDDEN_ROLE');
      }
    }
  });
});
