import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import type { ServerDataStore } from '../apps/api/stores/store.ts';

describe('Health and Readiness endpoints', () => {
  const origCwd = process.cwd();
  const tempDirs: string[] = [];

  function makeTempCwd(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-ready-test-'));
    tempDirs.push(dir);
    process.chdir(dir);
    return dir;
  }

  afterEach(() => {
    process.chdir(origCwd);
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('GET /api/v1/health returns 200 ok', async () => {
    const app = createApp({ disableRateLimit: true });
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/v1/ready returns 503 when json .data directory is missing', async () => {
    makeTempCwd();
    const store = {
      driver: 'json',
      getPublicSettings: () => ({}),
      getPublicLots: () => [],
    } as unknown as ServerDataStore;

    const app = createApp({ store, disableRateLimit: true });
    const res = await request(app).get('/api/v1/ready');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
  });

  it('GET /api/v1/ready returns 200 when json .data directory is accessible, independent of lot count', async () => {
    const dir = makeTempCwd();
    fs.mkdirSync(path.join(dir, '.data'), { recursive: true });
    const store = {
      driver: 'json',
      getPublicSettings: () => ({}),
      getPublicLots: () => [],
    } as unknown as ServerDataStore;

    const app = createApp({ store, disableRateLimit: true });
    const res = await request(app).get('/api/v1/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.storageDriver).toBe('json');
  });

  it('GET /api/v1/ready returns 503 when json .data directory is not writable', async () => {
    const dir = makeTempCwd();
    const dataDir = path.join(dir, '.data');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.chmodSync(dataDir, 0o444);

    try {
      const store = {
        driver: 'json',
        getPublicSettings: () => ({}),
      } as unknown as ServerDataStore;

      const app = createApp({ store, disableRateLimit: true });
      const res = await request(app).get('/api/v1/ready');
      if (process.getuid?.() !== 0) {
        expect(res.status).toBe(503);
        expect(res.body.status).toBe('not_ready');
      }
    } finally {
      fs.chmodSync(dataDir, 0o755);
    }
  });

  it('GET /api/v1/ready returns 200 for dynamodb without local .data directory', async () => {
    makeTempCwd();
    const store = {
      driver: 'dynamodb',
      getPublicSettings: () => ({}),
    } as unknown as ServerDataStore;

    const app = createApp({ store, disableRateLimit: true });
    const res = await request(app).get('/api/v1/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.storageDriver).toBe('dynamodb');
  });

  it('GET /api/v1/ready returns 503 when dynamodb store throws', async () => {
    makeTempCwd();
    const store = {
      driver: 'dynamodb',
      getPublicSettings: () => {
        throw new Error('DYNAMODB_UNAVAILABLE');
      },
    } as unknown as ServerDataStore;

    const app = createApp({ store, disableRateLimit: true });
    const res = await request(app).get('/api/v1/ready');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
  });
});
