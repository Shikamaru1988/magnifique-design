import { describe, expect, it } from 'vitest';
import { OUVRAGES_SEED } from '../apps/api/services/pricingCatalog.ts';
import {
  applySupplyModeMultiplier,
  computeConfidenceTier,
  computeFullQuote,
  computePublicEstimate,
  computeRetentionAmounts,
  computeValidUntilIso,
  estimateSiteDurationWeeks,
  LABOR_ONLY_MULTIPLIER,
  LOT_WASTE_FACTOR_PERCENT,
  MAD_TO_EUR_RATE,
  TVA_RATE,
} from '../apps/api/services/pricingEngine.ts';
import { LOTS_SEED } from '../packages/shared/lotsSeed.ts';
import type { ProjectClassificationInput, SelectedLotInput } from '../packages/shared/types.ts';

const baseProject: ProjectClassificationInput = {
  projectNature: 'construction_neuve',
  buildingType: 'immeuble_residentiel',
  city: 'Oujda',
  surfaceM2: 320,
  floors: 3,
  buildings: 1,
  progressStage: 'gros_oeuvre_en_cours',
  supplyMode: 'SUPPLY_AND_LABOR',
};

describe('PricingEngine', () => {
  it('applies exact 0.55 labor-only multiplier across eligible lots', () => {
    expect(LABOR_ONLY_MULTIPLIER).toBe(0.55);
    expect(applySupplyModeMultiplier(200, 'SUPPLY_AND_LABOR')).toBe(200);
    expect(applySupplyModeMultiplier(200, 'LABOR_ONLY')).toBe(110);

    const lotsInput: SelectedLotInput[] = [
      {
        lotId: 'peinture',
        values: { surfaceMurs: 200, surfacePlafonds: 80, finition: 'satinee_lavable' },
      },
      {
        lotId: 'carrelage_faience',
        values: { surfaceSol: 120, surfaceMurFaience: 40, format: '60x60', poseColle: true },
      },
    ];

    const supplyQuote = computeFullQuote({
      project: { ...baseProject, supplyMode: 'SUPPLY_AND_LABOR' },
      selectedLots: lotsInput,
      lotsCatalog: LOTS_SEED,
      ouvragesCatalog: OUVRAGES_SEED,
    });

    const laborQuote = computeFullQuote({
      project: { ...baseProject, supplyMode: 'LABOR_ONLY' },
      selectedLots: lotsInput,
      lotsCatalog: LOTS_SEED,
      ouvragesCatalog: OUVRAGES_SEED,
    });

    expect(laborQuote.subtotalHt).toBeCloseTo(supplyQuote.subtotalHt * 0.55, 1);
    expect(laborQuote.tva).toBeCloseTo(laborQuote.subtotalHt * TVA_RATE, 2);
    expect(laborQuote.totalTtc).toBeCloseTo(laborQuote.subtotalHt * (1 + TVA_RATE), 2);
  });

  it('computes all 11 finishing and façade lots with TVA 20% and EUR conversion while hiding internal prices in publicResult', () => {
    const allLotsInput: SelectedLotInput[] = [
      { lotId: 'etancheite', values: { surface: 150, typeSupport: 'terrasse_accessible' } },
      { lotId: 'cloisons', values: { lineaireMl: 80, hauteur: 3, type: 'ba13_hydrofuge' } },
      { lotId: 'faux_plafonds', values: { surface: 240, systeme: 'acoustique' } },
      { lotId: 'revetements_sols', values: { surface: 180, materiau: 'marbre' } },
      { lotId: 'carrelage_faience', values: { surfaceSol: 140, surfaceMurFaience: 60, format: '120x120' } },
      { lotId: 'peinture', values: { surfaceMurs: 500, surfacePlafonds: 200, finition: 'decorative' } },
      { lotId: 'menuiserie_bois', values: { nbPortes: 12, nbFenetresBois: 4, essence: 'chene' } },
      { lotId: 'menuiserie_aluminium', values: { nbChassis: 10, gamme: 'rupture_pont' } },
      { lotId: 'revetements_muraux', values: { surface: 90, type: 'bois_tasseaux' } },
      {
        lotId: 'habillage_exterieur_facade',
        values: { surfaceFacade: 250, systemeFacade: 'alucobond_a2', hauteurEchafaudage: 'r3_r5' },
      },
      { lotId: 'autres', values: { description: 'Habillage façade HPL + garde-corps verre' } },
    ];

    const full = computeFullQuote({
      project: { ...baseProject, surfaceM2: 1800, projectNature: 'marche_public' },
      selectedLots: allLotsInput,
      lotsCatalog: LOTS_SEED,
      ouvragesCatalog: OUVRAGES_SEED,
    });

    expect(full.internalLines).toHaveLength(11);
    expect(full.publicResult.lines).toHaveLength(11);
    expect(full.publicResult.tier).toBe('L3');
    expect(full.publicResult.reviewHours).toBe(72);
    expect(full.publicResult.tvaMin).toBeCloseTo(full.publicResult.publicMinHt * TVA_RATE, 2);
    expect(full.publicResult.totalMaxTtc).toBeCloseTo(full.publicResult.publicMaxHt * 1.2, 2);
    expect(full.publicResult.eurMinTtc).toBe(Math.round(full.publicResult.totalMinTtc * MAD_TO_EUR_RATE));

    // Lot 'autres' has showPublicEstimate=false -> status 'to_calculate'
    const customLine = full.publicResult.lines.find((l) => l.lotId === 'autres');
    expect(customLine?.publicEstimateStatus).toBe('to_calculate');

    // Public estimate DTO must never contain internalUnitPrice, unitPriceHt, or marginPercent
    const serializedPublic = JSON.stringify(
      computePublicEstimate({
        project: baseProject,
        selectedLots: allLotsInput,
        lotsCatalog: LOTS_SEED,
        ouvragesCatalog: OUVRAGES_SEED,
      })
    );
    expect(serializedPublic).not.toContain('internalUnitPrice');
    expect(serializedPublic).not.toContain('unitPriceHt');
    expect(serializedPublic).not.toContain('marginPercent');
  });

  it('assigns L1 / L2 / L3 confidence tiers deterministically', () => {
    expect(computeConfidenceTier(baseProject, 1, 'GUIDED')).toEqual({ tier: 'L1', reviewHours: 24 });
    expect(computeConfidenceTier(baseProject, 4, 'GUIDED')).toEqual({ tier: 'L2', reviewHours: 48 });
    expect(computeConfidenceTier({ ...baseProject, buildings: 3 }, 2, 'GUIDED')).toEqual({
      tier: 'L3',
      reviewHours: 72,
    });
  });

  it('estimates indicative site duration in weeks transparently from lots, surface, and facade scope', () => {
    expect(estimateSiteDurationWeeks([], baseProject)).toEqual({ min: 0, max: 0 });

    const smallQuote = computeFullQuote({
      project: { ...baseProject, surfaceM2: 120, floors: 1, buildings: 1 },
      selectedLots: [{ lotId: 'peinture', values: { surfaceMurs: 150, finition: 'mat' } }],
      lotsCatalog: LOTS_SEED,
      ouvragesCatalog: OUVRAGES_SEED,
    });

    const facadeQuote = computeFullQuote({
      project: { ...baseProject, surfaceM2: 900, floors: 4, buildings: 2 },
      selectedLots: [
        { lotId: 'peinture', values: { surfaceMurs: 600, finition: 'mat' } },
        { lotId: 'carrelage_faience', values: { surfaceSol: 350 } },
        { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 400, systemeFacade: 'alucobond_a2' } },
      ],
      lotsCatalog: LOTS_SEED,
      ouvragesCatalog: OUVRAGES_SEED,
    });

    expect(smallQuote.publicResult.estimatedDurationWeeksMin).toBeGreaterThanOrEqual(2);
    expect(smallQuote.publicResult.estimatedDurationWeeksMax).toBeGreaterThan(
      smallQuote.publicResult.estimatedDurationWeeksMin ?? 0
    );
    expect(facadeQuote.publicResult.estimatedDurationWeeksMin ?? 0).toBeGreaterThan(
      smallQuote.publicResult.estimatedDurationWeeksMin ?? 0
    );
    expect(facadeQuote.publicResult.estimatedDurationWeeksMax ?? 0).toBeGreaterThan(
      facadeQuote.publicResult.estimatedDurationWeeksMin ?? 0
    );
  });

  it('computes offer validity, retention guarantee (without changing HT/TVA/TTC), waste factor, and exposure warnings', () => {
    const validUntil = computeValidUntilIso('2026-12-01T10:00:00.000Z', 30);
    expect(validUntil).toBe('2026-12-31T10:00:00.000Z');

    expect(LOT_WASTE_FACTOR_PERCENT.habillage_exterieur_facade).toBe(10);
    expect(computeRetentionAmounts(10000, 20000, 7)).toEqual({
      percent: 7,
      minMad: 700,
      maxMad: 1400,
    });

    const baseFacade = computeFullQuote({
      project: { ...baseProject, exposureZone: 'standard', retentionGuaranteePercent: 0 },
      selectedLots: [
        { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 200, systemeFacade: 'alucobond_a2' } },
      ],
      lotsCatalog: LOTS_SEED,
      ouvragesCatalog: OUVRAGES_SEED,
    });

    const coastalRetentionFacade = computeFullQuote({
      project: { ...baseProject, exposureZone: 'coastal_saline', retentionGuaranteePercent: 7 },
      selectedLots: [
        { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 200, systemeFacade: 'alucobond_a2' } },
      ],
      lotsCatalog: LOTS_SEED,
      ouvragesCatalog: OUVRAGES_SEED,
    });

    // Retention never modifies HT / TVA / TTC math
    expect(coastalRetentionFacade.subtotalHt).toBe(baseFacade.subtotalHt);
    expect(coastalRetentionFacade.tva).toBe(baseFacade.tva);
    expect(coastalRetentionFacade.totalTtc).toBe(baseFacade.totalTtc);
    expect(coastalRetentionFacade.publicResult.retentionPercent).toBe(7);
    expect(coastalRetentionFacade.publicResult.retentionMinMad).toBeCloseTo(
      coastalRetentionFacade.publicResult.totalMinTtc * 0.07,
      1
    );
    expect(coastalRetentionFacade.publicResult.exposureWarningFr).toBeTruthy();
    expect(coastalRetentionFacade.publicResult.exposureWarningAr).toBeTruthy();

    const facadeLine = coastalRetentionFacade.publicResult.lines[0];
    expect(facadeLine.netQuantity).toBe(200);
    expect(facadeLine.wasteFactorPercent).toBe(10);
    expect(facadeLine.estimatedWithWasteQuantity).toBe(220);

    const uvQuote = computeFullQuote({
      project: { ...baseProject, exposureZone: 'high_uv_thermal' },
      selectedLots: [
        { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 100, systemeFacade: 'trespa_hpl' } },
      ],
      lotsCatalog: LOTS_SEED,
      ouvragesCatalog: OUVRAGES_SEED,
    });
    expect(uvQuote.publicResult.exposureWarningFr).toBeTruthy();
    expect(uvQuote.publicResult.exposureWarningAr).toBeTruthy();
  });
});
