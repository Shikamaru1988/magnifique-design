import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ar } from '../packages/shared/i18n/ar.ts';
import { fr } from '../packages/shared/i18n/fr.ts';
import { MATERIALS_SEED } from '../packages/shared/materialsSeed.ts';
import {
  getMaterialImage,
  getMaterialThicknessProfile,
  MATERIAL_FAMILY_IMAGES,
  resolveThicknessOption,
} from '../packages/shared/materialVisuals.ts';
import type { MaterialCategory } from '../packages/shared/types.ts';

const CATEGORIES: MaterialCategory[] = ['fibrociment', 'alucobond', 'mur_rideau', 'trespa_hpl'];

describe('Material family local visuals & thickness cross-section profiles', () => {
  it('maps every material family to an existing optimized WebP asset under public/images/materials/', () => {
    for (const category of CATEGORIES) {
      const imgPath = getMaterialImage(category);
      expect(imgPath).toBe(MATERIAL_FAMILY_IMAGES[category]);
      expect(imgPath.startsWith('/images/materials/')).toBe(true);
      expect(imgPath.endsWith('.webp')).toBe(true);
      const diskPath = path.resolve(process.cwd(), 'apps/web/public', imgPath.replace(/^\//, ''));
      const diskPath640 = diskPath.replace(/\.webp$/, '-640.webp');
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(fs.existsSync(diskPath640)).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(1024);
      expect(fs.statSync(diskPath640).size).toBeGreaterThan(1024);
    }
  });

  it('provides technically consistent thickness profiles and complete FR/AR labels for every seed material', () => {
    for (const material of MATERIALS_SEED) {
      const profile = getMaterialThicknessProfile(material);
      expect(profile.options.length).toBeGreaterThanOrEqual(3);

      const defaultOpt = resolveThicknessOption(profile, profile.defaultMm);
      expect(defaultOpt.inRange).toBe(true);
      expect(defaultOpt.weightKgM2).toBeGreaterThan(0);

      // Verify every profile includes at least one out-of-range thickness with an explicit warning
      const outOfRange = profile.options.filter((o) => !o.inRange);
      expect(outOfRange.length).toBeGreaterThanOrEqual(1);
      for (const opt of outOfRange) {
        expect(opt.outOfRangeKey).toBeDefined();
        expect(fr[opt.outOfRangeKey!].trim().length).toBeGreaterThan(0);
        expect(ar[opt.outOfRangeKey!].trim().length).toBeGreaterThan(0);
      }

      // Verify all layer & usage translation keys exist in FR and AR
      const layerKeys = [
        profile.facingLabelKey,
        profile.coreLabelKey,
        profile.airGapLabelKey,
        profile.returnEdgeLabelKey,
        ...(profile.backLabelKey ? [profile.backLabelKey] : []),
      ];
      for (const key of layerKeys) {
        expect(fr[key].trim().length).toBeGreaterThan(0);
        expect(ar[key].trim().length).toBeGreaterThan(0);
      }

      for (const opt of profile.options) {
        expect(fr[opt.usageKey].trim().length).toBeGreaterThan(0);
        expect(ar[opt.usageKey].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('enforces Alucobond® A2 nominal 4 mm vs PLUS 3–4 mm manufacturer range', () => {
    const a2 = MATERIALS_SEED.find((m) => m.slug === 'alucobond-a2-incombustible')!;
    const plus = MATERIALS_SEED.find((m) => m.slug === 'alucobond-plus-acp')!;

    const a2Profile = getMaterialThicknessProfile(a2);
    expect(resolveThicknessOption(a2Profile, 4).inRange).toBe(true);
    expect(resolveThicknessOption(a2Profile, 3).inRange).toBe(false);
    expect(resolveThicknessOption(a2Profile, 6).inRange).toBe(false);

    const plusProfile = getMaterialThicknessProfile(plus);
    expect(resolveThicknessOption(plusProfile, 3).inRange).toBe(true);
    expect(resolveThicknessOption(plusProfile, 4).inRange).toBe(true);
    expect(resolveThicknessOption(plusProfile, 6).inRange).toBe(false);
  });

  it('exposes exact indicative disclaimer wording in French and Arabic', () => {
    expect(fr['materials.previewDisclaimer']).toBe(
      'Aperçu indicatif — validation sur échantillon physique',
    );
    expect(ar['materials.previewDisclaimer'].trim().length).toBeGreaterThan(0);
  });
});
