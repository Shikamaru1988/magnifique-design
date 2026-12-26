import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOTS_SEED } from '../packages/shared/lotsSeed.ts';
import { AdminUpdateLotSchema } from '../packages/shared/schemas.ts';

const PUBLIC_DIR = path.resolve(process.cwd(), 'apps/web/public');

describe('Lot visual assets & CMS imageUrl overrides', () => {
  it('assigns a unique local WebP imageUrl to every canonical lot and verifies both 1200w and 640w files exist', () => {
    expect(LOTS_SEED).toHaveLength(11);
    const seen = new Set<string>();

    for (const lot of LOTS_SEED) {
      expect(lot.imageUrl).toBe(`/images/lots/${lot.slug}.webp`);
      expect(seen.has(lot.imageUrl!)).toBe(false);
      seen.add(lot.imageUrl!);

      const fullPath = path.join(PUBLIC_DIR, lot.imageUrl!.replace(/^\//, ''));
      const mobilePath = fullPath.replace(/\.webp$/, '-640.webp');

      expect(fs.existsSync(fullPath), `Missing ${fullPath}`).toBe(true);
      expect(fs.existsSync(mobilePath), `Missing ${mobilePath}`).toBe(true);

      expect(fs.statSync(fullPath).size).toBeLessThanOrEqual(220 * 1024);
      expect(fs.statSync(mobilePath).size).toBeLessThanOrEqual(70 * 1024);
    }
  });

  it('accepts safe relative paths and https URLs in AdminUpdateLotSchema while rejecting unsafe schemes', () => {
    expect(AdminUpdateLotSchema.safeParse({ imageUrl: '/images/lots/etancheite.webp' }).success).toBe(true);
    expect(AdminUpdateLotSchema.safeParse({ imageUrl: 'https://cdn.example.com/lot.webp' }).success).toBe(true);
    expect(AdminUpdateLotSchema.safeParse({ imageUrl: '' }).success).toBe(true);
    expect(AdminUpdateLotSchema.safeParse({ imageUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(AdminUpdateLotSchema.safeParse({ imageUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }).success).toBe(false);
  });
});
