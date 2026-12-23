import type { TranslationKey } from './i18n/fr.ts';
import type { MaterialCategory, MaterialReference } from './types.ts';

/**
 * Optimized responsive WebP assets served from /public/images/materials/
 * with matching -640.webp variants for srcset.
 */
export const MATERIAL_FAMILY_IMAGES: Record<MaterialCategory, string> = {
  fibrociment: '/images/materials/material_fibrociment.webp',
  alucobond: '/images/materials/material_alucobond.webp',
  mur_rideau: '/images/materials/material_mur_rideau.webp',
  trespa_hpl: '/images/materials/material_trespa_hpl.webp',
};

export function getMaterialImage(category: MaterialCategory): string {
  return MATERIAL_FAMILY_IMAGES[category];
}

export type SectionLayerKind =
  | 'monolithic_panel'
  | 'acp_sandwich'
  | 'insulated_glazing'
  | 'hpl_compact';

export interface MaterialThicknessOption {
  mm: number;
  inRange: boolean;
  /** Indicative surface weight in kg/m² (panel/glazing only, excluding substructure). */
  weightKgM2: number;
  /** Ventilated cavity depth (mm) or insulating gas space for curtain walls. */
  airGapMm: number;
  /** Return edge / cassette fold / joint depth indicator (mm). */
  returnEdgeMm: number;
  /** Outer skin / glass pane thickness (mm) when layered. */
  skinFrontMm?: number;
  /** Inner balancing skin / glass pane thickness (mm) when layered. */
  skinBackMm?: number;
  /** Core thickness (mm). */
  coreMm: number;
  usageKey: TranslationKey;
  outOfRangeKey?: TranslationKey;
}

export interface MaterialThicknessProfile {
  kind: SectionLayerKind;
  rangeLabel: string;
  defaultMm: number;
  minMm: number;
  maxMm: number;
  facingLabelKey: TranslationKey;
  coreLabelKey: TranslationKey;
  backLabelKey?: TranslationKey;
  airGapLabelKey: TranslationKey;
  returnEdgeLabelKey: TranslationKey;
  options: MaterialThicknessOption[];
}

const FIBROCIMENT_PROFILE: MaterialThicknessProfile = {
  kind: 'monolithic_panel',
  rangeLabel: '8–12 mm',
  defaultMm: 8,
  minMm: 8,
  maxMm: 12,
  facingLabelKey: 'thickness.layer.mineralFinish',
  coreLabelKey: 'thickness.layer.fiberCementCore',
  airGapLabelKey: 'thickness.layer.ventilatedAirGap',
  returnEdgeLabelKey: 'thickness.layer.openJointReturn',
  options: [
    {
      mm: 6,
      inRange: false,
      weightKgM2: 10.9,
      airGapMm: 20,
      returnEdgeMm: 8,
      coreMm: 6,
      usageKey: 'thickness.usage.fibrociment.6',
      outOfRangeKey: 'thickness.warn.fibrociment.6',
    },
    {
      mm: 8,
      inRange: true,
      weightKgM2: 14.5,
      airGapMm: 30,
      returnEdgeMm: 8,
      coreMm: 8,
      usageKey: 'thickness.usage.fibrociment.8',
    },
    {
      mm: 10,
      inRange: true,
      weightKgM2: 18.2,
      airGapMm: 30,
      returnEdgeMm: 10,
      coreMm: 10,
      usageKey: 'thickness.usage.fibrociment.10',
    },
    {
      mm: 12,
      inRange: true,
      weightKgM2: 21.8,
      airGapMm: 40,
      returnEdgeMm: 12,
      coreMm: 12,
      usageKey: 'thickness.usage.fibrociment.12',
    },
  ],
};

const ALUCOBOND_PLUS_PROFILE: MaterialThicknessProfile = {
  kind: 'acp_sandwich',
  rangeLabel: '3–4 mm',
  defaultMm: 4,
  minMm: 3,
  maxMm: 4,
  facingLabelKey: 'thickness.layer.aluSkinFront',
  coreLabelKey: 'thickness.layer.mineralCorePlus',
  backLabelKey: 'thickness.layer.aluSkinBack',
  airGapLabelKey: 'thickness.layer.ventilatedAirGap',
  returnEdgeLabelKey: 'thickness.layer.cassetteReturn',
  options: [
    {
      mm: 3,
      inRange: true,
      weightKgM2: 5.9,
      airGapMm: 25,
      returnEdgeMm: 18,
      skinFrontMm: 0.5,
      skinBackMm: 0.5,
      coreMm: 2,
      usageKey: 'thickness.usage.alucobond.3',
    },
    {
      mm: 4,
      inRange: true,
      weightKgM2: 7.6,
      airGapMm: 30,
      returnEdgeMm: 22,
      skinFrontMm: 0.5,
      skinBackMm: 0.5,
      coreMm: 3,
      usageKey: 'thickness.usage.alucobond.4',
    },
    {
      mm: 6,
      inRange: false,
      weightKgM2: 10.9,
      airGapMm: 35,
      returnEdgeMm: 25,
      skinFrontMm: 0.5,
      skinBackMm: 0.5,
      coreMm: 5,
      usageKey: 'thickness.usage.alucobond.6',
      outOfRangeKey: 'thickness.warn.alucobond.6',
    },
  ],
};

const ALUCOBOND_A2_PROFILE: MaterialThicknessProfile = {
  kind: 'acp_sandwich',
  rangeLabel: '4 mm',
  defaultMm: 4,
  minMm: 4,
  maxMm: 4,
  facingLabelKey: 'thickness.layer.aluSkinFront',
  coreLabelKey: 'thickness.layer.mineralCoreA2',
  backLabelKey: 'thickness.layer.aluSkinBack',
  airGapLabelKey: 'thickness.layer.ventilatedAirGap',
  returnEdgeLabelKey: 'thickness.layer.cassetteReturn',
  options: [
    {
      mm: 3,
      inRange: false,
      weightKgM2: 6.2,
      airGapMm: 25,
      returnEdgeMm: 18,
      skinFrontMm: 0.5,
      skinBackMm: 0.5,
      coreMm: 2,
      usageKey: 'thickness.usage.alucobondA2.3',
      outOfRangeKey: 'thickness.warn.alucobondA2.3',
    },
    {
      mm: 4,
      inRange: true,
      weightKgM2: 8.0,
      airGapMm: 30,
      returnEdgeMm: 22,
      skinFrontMm: 0.5,
      skinBackMm: 0.5,
      coreMm: 3,
      usageKey: 'thickness.usage.alucobondA2.4',
    },
    {
      mm: 6,
      inRange: false,
      weightKgM2: 11.4,
      airGapMm: 35,
      returnEdgeMm: 25,
      skinFrontMm: 0.5,
      skinBackMm: 0.5,
      coreMm: 5,
      usageKey: 'thickness.usage.alucobondA2.6',
      outOfRangeKey: 'thickness.warn.alucobondA2.6',
    },
  ],
};

const MUR_RIDEAU_PROFILE: MaterialThicknessProfile = {
  kind: 'insulated_glazing',
  rangeLabel: '28–44 mm',
  defaultMm: 32,
  minMm: 28,
  maxMm: 44,
  facingLabelKey: 'thickness.layer.glassOuter',
  coreLabelKey: 'thickness.layer.argonCavity',
  backLabelKey: 'thickness.layer.glassInner',
  airGapLabelKey: 'thickness.layer.thermalBreakZone',
  returnEdgeLabelKey: 'thickness.layer.mullionReturn',
  options: [
    {
      mm: 24,
      inRange: false,
      weightKgM2: 20.0,
      airGapMm: 12,
      returnEdgeMm: 50,
      skinFrontMm: 6,
      skinBackMm: 6,
      coreMm: 12,
      usageKey: 'thickness.usage.curtain.24',
      outOfRangeKey: 'thickness.warn.curtain.24',
    },
    {
      mm: 28,
      inRange: true,
      weightKgM2: 25.0,
      airGapMm: 16,
      returnEdgeMm: 50,
      skinFrontMm: 6,
      skinBackMm: 6,
      coreMm: 16,
      usageKey: 'thickness.usage.curtain.28',
    },
    {
      mm: 32,
      inRange: true,
      weightKgM2: 30.0,
      airGapMm: 16,
      returnEdgeMm: 52,
      skinFrontMm: 8,
      skinBackMm: 8,
      coreMm: 16,
      usageKey: 'thickness.usage.curtain.32',
    },
    {
      mm: 40,
      inRange: true,
      weightKgM2: 38.0,
      airGapMm: 18,
      returnEdgeMm: 52,
      skinFrontMm: 10,
      skinBackMm: 12,
      coreMm: 18,
      usageKey: 'thickness.usage.curtain.40',
    },
    {
      mm: 44,
      inRange: true,
      weightKgM2: 42.0,
      airGapMm: 20,
      returnEdgeMm: 52,
      skinFrontMm: 12,
      skinBackMm: 12,
      coreMm: 20,
      usageKey: 'thickness.usage.curtain.44',
    },
    {
      mm: 52,
      inRange: false,
      weightKgM2: 48.0,
      airGapMm: 24,
      returnEdgeMm: 52,
      skinFrontMm: 14,
      skinBackMm: 14,
      coreMm: 24,
      usageKey: 'thickness.usage.curtain.52',
      outOfRangeKey: 'thickness.warn.curtain.52',
    },
  ],
};

const TRESPA_HPL_PROFILE: MaterialThicknessProfile = {
  kind: 'hpl_compact',
  rangeLabel: '6–10 mm',
  defaultMm: 8,
  minMm: 6,
  maxMm: 10,
  facingLabelKey: 'thickness.layer.ebcDecorSurface',
  coreLabelKey: 'thickness.layer.phenolicCore',
  backLabelKey: 'thickness.layer.ebcBackSurface',
  airGapLabelKey: 'thickness.layer.ventilatedAirGap',
  returnEdgeLabelKey: 'thickness.layer.chamferReturn',
  options: [
    {
      mm: 4,
      inRange: false,
      weightKgM2: 5.4,
      airGapMm: 20,
      returnEdgeMm: 8,
      skinFrontMm: 0.4,
      skinBackMm: 0.4,
      coreMm: 3.2,
      usageKey: 'thickness.usage.trespa.4',
      outOfRangeKey: 'thickness.warn.trespa.4',
    },
    {
      mm: 6,
      inRange: true,
      weightKgM2: 8.1,
      airGapMm: 25,
      returnEdgeMm: 8,
      skinFrontMm: 0.4,
      skinBackMm: 0.4,
      coreMm: 5.2,
      usageKey: 'thickness.usage.trespa.6',
    },
    {
      mm: 8,
      inRange: true,
      weightKgM2: 10.8,
      airGapMm: 30,
      returnEdgeMm: 10,
      skinFrontMm: 0.4,
      skinBackMm: 0.4,
      coreMm: 7.2,
      usageKey: 'thickness.usage.trespa.8',
    },
    {
      mm: 10,
      inRange: true,
      weightKgM2: 13.5,
      airGapMm: 35,
      returnEdgeMm: 10,
      skinFrontMm: 0.4,
      skinBackMm: 0.4,
      coreMm: 9.2,
      usageKey: 'thickness.usage.trespa.10',
    },
    {
      mm: 12,
      inRange: false,
      weightKgM2: 16.2,
      airGapMm: 40,
      returnEdgeMm: 12,
      skinFrontMm: 0.4,
      skinBackMm: 0.4,
      coreMm: 11.2,
      usageKey: 'thickness.usage.trespa.12',
      outOfRangeKey: 'thickness.warn.trespa.12',
    },
  ],
};

const SLUG_PROFILE_OVERRIDES: Record<string, MaterialThicknessProfile> = {
  'alucobond-a2-incombustible': ALUCOBOND_A2_PROFILE,
  'alucobond-plus-acp': ALUCOBOND_PLUS_PROFILE,
};

const CATEGORY_DEFAULT_PROFILES: Record<MaterialCategory, MaterialThicknessProfile> = {
  fibrociment: FIBROCIMENT_PROFILE,
  alucobond: ALUCOBOND_PLUS_PROFILE,
  mur_rideau: MUR_RIDEAU_PROFILE,
  trespa_hpl: TRESPA_HPL_PROFILE,
};

export function getMaterialThicknessProfile(
  material: Pick<MaterialReference, 'slug' | 'category'>,
): MaterialThicknessProfile {
  return SLUG_PROFILE_OVERRIDES[material.slug] ?? CATEGORY_DEFAULT_PROFILES[material.category];
}

export function resolveThicknessOption(
  profile: MaterialThicknessProfile,
  selectedMm: number,
): MaterialThicknessOption {
  return (
    profile.options.find((opt) => opt.mm === selectedMm) ??
    profile.options.find((opt) => opt.mm === profile.defaultMm) ??
    profile.options[0]
  );
}
