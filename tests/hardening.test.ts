import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import { buildRobotsTxt, buildSitemapXml, injectSeoIntoHtml } from '../apps/api/seo.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magnifique-harden-'));
const app = createApp({ storePath: path.join(tmpDir, 'store.json'), disableRateLimit: true });
const rateLimitedApp = createApp({ storePath: path.join(tmpDir, 'rl_store.json'), disableRateLimit: false });

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Phase 4 hardening, SEO & security controls', () => {
  it('generates hardened robots.txt and sitemap.xml excluding private routes', () => {
    const robots = buildRobotsTxt('https://magnifique-design.ma');
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Disallow: /portal');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain('Sitemap: https://magnifique-design.ma/sitemap.xml');

    const sitemap = buildSitemapXml('https://magnifique-design.ma');
    expect(sitemap).toContain('<loc>https://magnifique-design.ma/expertises/peinture</loc>');
    expect(sitemap).not.toContain('/admin');
    expect(sitemap).not.toContain('/portal');
  });

  it('injects localized OG/JSON-LD and noindex on /portal without exposing legacy ChantierAudit name', () => {
    const template = fs.readFileSync(path.resolve(process.cwd(), 'apps/web/index.html'), 'utf-8');
    const portalHtml = injectSeoIntoHtml(template, '/portal', 'https://magnifique-design.ma');
    expect(portalHtml).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(portalHtml).toContain('Diagnostic Chantier');
    expect(portalHtml).toContain('MAGNIFIQUE DESIGN');
    expect(portalHtml.toLowerCase()).not.toContain('chantieraudit');

    const lotHtml = injectSeoIntoHtml(template, '/expertises/peinture', 'https://magnifique-design.ma');
    expect(lotHtml).toContain('"@type":"HomeAndConstructionBusiness"');
    expect(lotHtml).toContain('"@type":"Service"');
    expect(lotHtml).toContain('<meta property="og:locale" content="fr_MA" />');
    expect(lotHtml).toContain('/brand/og-card.svg');
    expect(lotHtml).toContain('MAGNIFIQUE DESIGN');
    expect(lotHtml).not.toContain('MAGNIFIQUE DESIGNE');
    expect(lotHtml).not.toContain('noindex');
  });

  it('enforces security headers, disables x-powered-by, and sanitizes /api errors and 404s', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('API_ROUTE_NOT_FOUND');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['x-dns-prefetch-control']).toBe('off');
    expect(res.headers['x-correlation-id']).toBeTruthy();

    const badJsonRes = await request(app)
      .post('/api/v1/contact')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.body.error).toBe('INVALID_JSON');
    expect(JSON.stringify(badJsonRes.body)).not.toContain('SyntaxError');
  });

  it('enforces sliding-window rate limiting on contact submissions', async () => {
    for (let i = 0; i < 15; i += 1) {
      const ok = await request(rateLimitedApp).post('/api/v1/contact').send({ invalid: true });
      expect(ok.status).toBe(400);
    }
    const throttled = await request(rateLimitedApp).post('/api/v1/contact').send({ invalid: true });
    expect(throttled.status).toBe(429);
    expect(throttled.body.error).toBe('RATE_LIMIT_EXCEEDED');
    expect(throttled.headers['retry-after']).toBeTruthy();
  });
});
