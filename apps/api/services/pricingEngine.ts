import type {
  ConfidenceTier,
  LotSlug,
  OuvrageRecord,
  ProjectClassificationInput,
  PublicEstimateLine,
  PublicEstimateResult,
  PublicLot,
  SelectedLotInput,
  SupplyMode,
} from '../../../packages/shared/types.ts';
import { LOT_RANGE_SPREAD } from './pricingCatalog.ts';

export const LABOR_ONLY_MULTIPLIER = 0.55;
export const TVA_RATE = 0.2;
export const MAD_TO_EUR_RATE = 0.092;
export const DEFAULT_QUOTE_VALIDITY_DAYS = 30;

export const LOT_WASTE_FACTOR_PERCENT: Partial<Record<LotSlug, number>> = {
  habillage_exterieur_facade: 10,
  carrelage_faience: 10,
  revetements_sols: 8,
  revetements_muraux: 8,
  cloisons: 7,
  faux_plafonds: 7,
  etancheite: 5,
};

export function computeValidUntilIso(
  createdAtIso: string,
  validityDays: number = DEFAULT_QUOTE_VALIDITY_DAYS
): string {
  const safeDays = Math.max(7, Math.min(180, Math.round(validityDays || DEFAULT_QUOTE_VALIDITY_DAYS)));
  const d = new Date(createdAtIso);
  if (Number.isNaN(d.getTime())) {
    return new Date(Date.now() + safeDays * 86400000).toISOString();
  }
  d.setUTCDate(d.getUTCDate() + safeDays);
  return d.toISOString();
}

export function computeRetentionAmounts(
  totalMinTtc: number,
  totalMaxTtc: number,
  retentionPercent: number = 0
): { percent: number; minMad: number; maxMad: number } {
  const safePercent = Math.max(0, Math.min(20, Number(retentionPercent) || 0));
  if (safePercent === 0) {
    return { percent: 0, minMad: 0, maxMad: 0 };
  }
  return {
    percent: safePercent,
    minMad: roundMad((totalMinTtc * safePercent) / 100),
    maxMad: roundMad((totalMaxTtc * safePercent) / 100),
  };
}

function computeExposureWarning(
  project: ProjectClassificationInput,
  lotIds: LotSlug[]
): { fr?: string; ar?: string } {
  const hasExteriorOrAlu =
    lotIds.includes('habillage_exterieur_facade') || lotIds.includes('menuiserie_aluminium');
  if (!hasExteriorOrAlu) return {};

  if (project.exposureZone === 'coastal_saline') {
    return {
      fr: 'Zone côtière / saline : privilégier la visserie inox A4, le label QUALICOAT Seaside et une validation renforcée du traitement de surface.',
      ar: 'منطقة ساحلية / مالحة: يُنصح باعتماد مثبتات من الفولاذ المقاوم للصدأ A4 وشهادة QUALICOAT Seaside مع التحقق المعزّز من معالجة السطح.',
    };
  }
  if (project.exposureZone === 'high_uv_thermal') {
    return {
      fr: 'Forte exposition thermique / UV : prévoir joints de dilatation adaptés, lame d’air ventilée et revêtement PVDF ou HPL haute résistance UV.',
      ar: 'تعرض حراري / أشعة فوق بنفسجية مرتفع: يُنصح باعتماد فواصل تمدد مناسبة وفراغ هوائي مهوّى وطلاء PVDF أو صفائح HPL عالية المقاومة للأشعة.',
    };
  }
  return {};
}

export interface InternalComputedLine {
  lineId: string;
  lotId: LotSlug;
  designationFr: string;
  designationAr: string;
  quantity: number;
  unit: PublicLot['unit'];
  unitPriceHt: number;
  lineHt: number;
  publicEstimateMin: number;
  publicEstimateMax: number;
  publicEstimateStatus: PublicEstimateLine['publicEstimateStatus'];
  supplyMode: SupplyMode;
}

export interface FullComputedQuote {
  publicResult: PublicEstimateResult;
  internalLines: InternalComputedLine[];
  subtotalHt: number;
  tva: number;
  totalTtc: number;
}

function roundMad(value: number): number {
  return Math.round(value * 100) / 100;
}

export function applySupplyModeMultiplier(baseUnitPrice: number, supplyMode: SupplyMode): number {
  if (supplyMode === 'LABOR_ONLY') {
    return roundMad(baseUnitPrice * LABOR_ONLY_MULTIPLIER);
  }
  return roundMad(baseUnitPrice);
}

export function computeConfidenceTier(
  project: ProjectClassificationInput,
  lotCount: number,
  path: 'GUIDED' | 'DOCUMENTARY' | 'HYBRID' = 'GUIDED'
): { tier: ConfidenceTier; reviewHours: 24 | 48 | 72 } {
  const isPublicOrComplex =
    project.projectNature.toLowerCase().includes('public') ||
    project.surfaceM2 >= 1500 ||
    project.buildings > 2 ||
    lotCount >= 6;

  if (isPublicOrComplex) {
    return { tier: 'L3', reviewHours: 72 };
  }
  if (path !== 'GUIDED' || lotCount >= 3 || project.surfaceM2 >= 400) {
    return { tier: 'L2', reviewHours: 48 };
  }
  return { tier: 'L1', reviewHours: 24 };
}

/**
 * Transparent indicative site duration estimate (in weeks) derived from
 * selected lots, declared quantities/surface, and structural complexity.
 */
export function estimateSiteDurationWeeks(
  lines: Array<{ lotId: LotSlug; quantity: number }>,
  project: Pick<ProjectClassificationInput, 'surfaceM2' | 'floors' | 'buildings'>
): { min: number; max: number } {
  if (lines.length === 0) {
    return { min: 0, max: 0 };
  }

  const effectiveSurface = Math.max(
    project.surfaceM2 || 0,
    lines.reduce((acc, line) => acc + (line.quantity || 0) * 0.25, 0)
  );

  // Base mobilization + per-lot coordination effort
  const baseWeeks = 1.5 + lines.length * 0.65;
  // Volume factor: roughly +1 week per 180 m² of effective finishing area (scaled for parallel teams)
  const volumeWeeks = Math.sqrt(Math.max(10, effectiveSurface) / 90) * 1.15;
  // Complexity factor for multi-floor / multi-building logistics
  const complexityBonus =
    Math.max(0, (project.floors || 1) - 1) * 0.45 +
    Math.max(0, (project.buildings || 1) - 1) * 0.85;
  // Exterior facade cladding adds scaffolding/lead time
  const hasFacade = lines.some((l) => l.lotId === 'habillage_exterieur_facade');
  const facadeBonus = hasFacade ? 1.5 : 0;

  const rawMin = baseWeeks + volumeWeeks + complexityBonus + facadeBonus;
  const min = Math.max(2, Math.round(rawMin));
  const max = Math.max(min + 1, Math.ceil(rawMin * 1.35));

  return { min, max };
}

function computeLotQuantityAndWeight(
  lot: PublicLot,
  values: Record<string, string | number | boolean>
): { quantity: number; weightMultiplier: number } {
  let quantity = 0;
  let weightMultiplier = 1;

  for (const field of lot.formSchema) {
    const raw = values[field.key];
    if (field.type === 'number') {
      const numeric = typeof raw === 'number' ? raw : Number(raw ?? 0);
      if (Number.isFinite(numeric) && numeric > 0) {
        if (field.isPrimaryQuantity) {
          quantity += numeric;
        } else if (lot.id === 'carrelage_faience' && field.key === 'surfaceMurFaience') {
          quantity += numeric * 0.85;
        } else if (lot.id === 'peinture' && field.key === 'surfacePlafonds') {
          quantity += numeric * 0.9;
        } else if (lot.id === 'menuiserie_bois' && field.key === 'nbFenetresBois') {
          quantity += numeric * 1.35;
        }
      }
    } else if (field.type === 'select' && field.options && typeof raw === 'string') {
      const option = field.options.find((opt) => opt.value === raw);
      if (option) {
        weightMultiplier *= option.costWeight;
      }
    } else if (field.type === 'boolean' && raw === true && field.costWeight) {
      weightMultiplier *= field.costWeight;
    }
  }

  // Convert linear meters × height into actual partition m² for cloisons
  if (lot.id === 'cloisons') {
    const hauteur = Number(values.hauteur ?? 3);
    const validHeight = Number.isFinite(hauteur) && hauteur >= 2 ? hauteur : 3;
    quantity = roundMad(quantity * validHeight);
  }

  return {
    quantity: Math.max(0, roundMad(quantity)),
    weightMultiplier: roundMad(weightMultiplier),
  };
}

export function computeFullQuote(params: {
  project: ProjectClassificationInput;
  selectedLots: SelectedLotInput[];
  lotsCatalog: PublicLot[];
  ouvragesCatalog: OuvrageRecord[];
  path?: 'GUIDED' | 'DOCUMENTARY' | 'HYBRID';
  commercialAdjustmentPercent?: number;
}): FullComputedQuote {
  const {
    project,
    selectedLots,
    lotsCatalog,
    ouvragesCatalog,
    path = 'GUIDED',
    commercialAdjustmentPercent = 0,
  } = params;

  const internalLines: InternalComputedLine[] = [];
  const publicLines: PublicEstimateLine[] = [];

  for (const entry of selectedLots) {
    const lot = lotsCatalog.find((item) => item.id === entry.lotId && item.active);
    const ouvrage = ouvragesCatalog.find((item) => item.lotId === entry.lotId && item.active);
    if (!lot || !ouvrage) {
      continue;
    }

    const { quantity, weightMultiplier } = computeLotQuantityAndWeight(lot, entry.values);
    const effectiveSupplyMode: SupplyMode =
      lot.supplyRule === 'SUPPLY_AND_LABOR' ? 'SUPPLY_AND_LABOR' : project.supplyMode;

    const unitWithWeight = ouvrage.internalUnitPrice * weightMultiplier;
    const unitWithAdjustment = unitWithWeight * (1 + commercialAdjustmentPercent / 100);
    const unitPriceHt = applySupplyModeMultiplier(unitWithAdjustment, effectiveSupplyMode);
    const lineHt = roundMad(unitPriceHt * quantity);

    const spread = LOT_RANGE_SPREAD[lot.id];
    const isToCalculate = !lot.showPublicEstimate || quantity === 0;
    const publicEstimateMin = isToCalculate ? 0 : Math.round((lineHt * spread.low) / 100) * 100;
    const publicEstimateMax = isToCalculate ? 0 : Math.round((lineHt * spread.high) / 100) * 100;
    const publicEstimateStatus: PublicEstimateLine['publicEstimateStatus'] = isToCalculate
      ? 'to_calculate'
      : 'range';

    const lineId = `line_${lot.id}`;

    internalLines.push({
      lineId,
      lotId: lot.id,
      designationFr: lot.nameFr,
      designationAr: lot.nameAr,
      quantity,
      unit: lot.unit,
      unitPriceHt,
      lineHt,
      publicEstimateMin,
      publicEstimateMax,
      publicEstimateStatus,
      supplyMode: effectiveSupplyMode,
    });

    const wastePercent = LOT_WASTE_FACTOR_PERCENT[lot.id] ?? 0;
    const estimatedWithWasteQuantity =
      wastePercent > 0 && quantity > 0
        ? roundMad(quantity * (1 + wastePercent / 100))
        : undefined;

    publicLines.push({
      lineId,
      lotId: lot.id,
      designationFr: lot.nameFr,
      designationAr: lot.nameAr,
      quantity,
      ...(wastePercent > 0 && quantity > 0
        ? {
            netQuantity: quantity,
            wasteFactorPercent: wastePercent,
            estimatedWithWasteQuantity,
          }
        : {}),
      unit: lot.unit,
      supplyMode: effectiveSupplyMode,
      publicEstimateMin,
      publicEstimateMax,
      publicEstimateStatus,
    });
  }

  const subtotalHt = roundMad(internalLines.reduce((acc, item) => acc + item.lineHt, 0));
  const tva = roundMad(subtotalHt * TVA_RATE);
  const totalTtc = roundMad(subtotalHt + tva);

  const publicMinHt = roundMad(publicLines.reduce((acc, item) => acc + item.publicEstimateMin, 0));
  const publicMaxHt = roundMad(publicLines.reduce((acc, item) => acc + item.publicEstimateMax, 0));
  const tvaMin = roundMad(publicMinHt * TVA_RATE);
  const tvaMax = roundMad(publicMaxHt * TVA_RATE);
  const totalMinTtc = roundMad(publicMinHt + tvaMin);
  const totalMaxTtc = roundMad(publicMaxHt + tvaMax);
  const eurMinTtc = Math.round(totalMinTtc * MAD_TO_EUR_RATE);
  const eurMaxTtc = Math.round(totalMaxTtc * MAD_TO_EUR_RATE);

  const { tier, reviewHours } = computeConfidenceTier(project, publicLines.length, path);
  const duration = estimateSiteDurationWeeks(publicLines, project);
  const retention = computeRetentionAmounts(
    totalMinTtc,
    totalMaxTtc,
    project.retentionGuaranteePercent ?? 0
  );
  const exposureWarning = computeExposureWarning(
    project,
    publicLines.map((l) => l.lotId)
  );
  const milestonesIndicative: NonNullable<PublicEstimateResult['milestonesIndicative']> =
    retention.percent > 0
      ? [
          { key: 'mobilisation', percent: 30 },
          { key: 'avancement', percent: Math.max(0, 70 - retention.percent) },
          { key: 'reception', percent: retention.percent },
        ]
      : [
          { key: 'mobilisation', percent: 30 },
          { key: 'avancement', percent: 60 },
          { key: 'reception', percent: 10 },
        ];

  return {
    publicResult: {
      lines: publicLines,
      publicMinHt,
      publicMaxHt,
      tvaMin,
      tvaMax,
      totalMinTtc,
      totalMaxTtc,
      eurMinTtc,
      eurMaxTtc,
      tier,
      reviewHours,
      supplyMode: project.supplyMode,
      laborOnlyMultiplier: LABOR_ONLY_MULTIPLIER,
      estimatedDurationWeeksMin: duration.min,
      estimatedDurationWeeksMax: duration.max,
      validityDays: DEFAULT_QUOTE_VALIDITY_DAYS,
      retentionPercent: retention.percent,
      retentionMinMad: retention.minMad,
      retentionMaxMad: retention.maxMad,
      ...(exposureWarning.fr ? { exposureWarningFr: exposureWarning.fr } : {}),
      ...(exposureWarning.ar ? { exposureWarningAr: exposureWarning.ar } : {}),
      milestonesIndicative,
    },
    internalLines,
    subtotalHt,
    tva,
    totalTtc,
  };
}

export function computePublicEstimate(params: {
  project: ProjectClassificationInput;
  selectedLots: SelectedLotInput[];
  lotsCatalog: PublicLot[];
  ouvragesCatalog: OuvrageRecord[];
  path?: 'GUIDED' | 'DOCUMENTARY' | 'HYBRID';
}): PublicEstimateResult {
  return computeFullQuote(params).publicResult;
}
