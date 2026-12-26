import type {
  ClientRole,
  ExtractedLotItem,
  LotSlug,
  ProjectClassificationInput,
  PublicLot,
} from '../../../../packages/shared/types.ts';

export function buildDefaultLotValues(lot: PublicLot): Record<string, string | number | boolean> {
  const defaults: Record<string, string | number | boolean> = {};
  for (const field of lot.formSchema) {
    if (field.type === 'number') {
      defaults[field.key] = field.isPrimaryQuantity ? Math.max(field.min ?? 10, 40) : field.min ?? 3;
    } else if (field.type === 'select' && field.options?.[0]) {
      defaults[field.key] = field.options[0].value;
    } else if (field.type === 'boolean') {
      defaults[field.key] = false;
    } else {
      defaults[field.key] = '';
    }
  }
  return defaults;
}

export function buildInitialLotValuesMap(
  lots: PublicLot[]
): Record<string, Record<string, string | number | boolean>> {
  const init: Record<string, Record<string, string | number | boolean>> = {};
  for (const lot of lots) {
    init[lot.id] = buildDefaultLotValues(lot);
  }
  return init;
}

export const DEFAULT_PROJECT_STATE: ProjectClassificationInput = {
  projectNature: 'construction_neuve',
  buildingType: 'immeuble_residentiel',
  city: 'Oujda',
  surfaceM2: 280,
  floors: 2,
  buildings: 1,
  desiredStartDate: '',
  progressStage: 'plans_prets',
  supplyMode: 'SUPPLY_AND_LABOR',
  exposureZone: 'standard',
  retentionGuaranteePercent: 0,
};

export interface HydratedClientFields {
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  clientCompany?: string;
  clientRole?: ClientRole;
}

export function extractBatchHydration(
  detectedLots: LotSlug[],
  lineItems: ExtractedLotItem[],
  prevValues: Record<string, Record<string, string | number | boolean>>
): {
  nextHints: Partial<Record<LotSlug, ExtractedLotItem>>;
  mergedValues: Record<string, Record<string, string | number | boolean>>;
  hasLots: boolean;
} {
  const nextHints: Partial<Record<LotSlug, ExtractedLotItem>> = {};
  const mergedValues: Record<string, Record<string, string | number | boolean>> = { ...prevValues };

  for (const item of lineItems) {
    nextHints[item.lotId] = item;
    mergedValues[item.lotId] = {
      ...(mergedValues[item.lotId] ?? {}),
      ...item.suggestedValues,
    };
  }

  return {
    nextHints,
    mergedValues,
    hasLots: detectedLots.length > 0,
  };
}
