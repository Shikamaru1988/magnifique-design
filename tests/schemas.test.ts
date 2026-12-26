import { describe, expect, it } from 'vitest';
import {
  AdminOuvrageUpdateSchema,
  ContactRequestSchema,
  EstimateRequestSchema,
  SubmitQuoteRequestSchema,
} from '../packages/shared/schemas.ts';

describe('Zod validation schemas (.strict())', () => {
  it('rejects unknown extra fields on EstimateRequestSchema', () => {
    const result = EstimateRequestSchema.safeParse({
      project: {
        projectNature: 'construction_neuve',
        buildingType: 'villa',
        city: 'Oujda',
        surfaceM2: 220,
        floors: 2,
        buildings: 1,
        progressStage: 'plans_prets',
        supplyMode: 'SUPPLY_AND_LABOR',
        injectedAdminField: true,
      },
      lots: [{ lotId: 'peinture', values: { surfaceMurs: 150 } }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects negative quantities in lot values', () => {
    const result = EstimateRequestSchema.safeParse({
      project: {
        projectNature: 'construction_neuve',
        buildingType: 'villa',
        city: 'Oujda',
        surfaceM2: 220,
        floors: 2,
        buildings: 1,
        progressStage: 'plans_prets',
        supplyMode: 'SUPPLY_AND_LABOR',
      },
      lots: [{ lotId: 'peinture', values: { surfaceMurs: -10 } }],
    });
    expect(result.success).toBe(false);
  });

  it('validates clean quote submissions and rejects malformed email', () => {
    const bad = SubmitQuoteRequestSchema.safeParse({
      path: 'GUIDED',
      clientName: 'Ahmad',
      clientEmail: 'not-an-email',
      clientPhone: '0661000000',
      clientRole: 'PROMOTEUR',
      project: {
        projectNature: 'construction_neuve',
        buildingType: 'villa',
        city: 'Oujda',
        surfaceM2: 220,
        floors: 2,
        buildings: 1,
        progressStage: 'plans_prets',
        supplyMode: 'LABOR_ONLY',
      },
      lots: [{ lotId: 'cloisons', values: { lineaireMl: 40, hauteur: 3 } }],
    });
    expect(bad.success).toBe(false);

    const good = ContactRequestSchema.safeParse({
      name: 'Nadia Benali',
      email: 'nadia@promotion.ma',
      phone: '+212661223344',
      role: 'PROMOTEUR',
      city: 'Oujda',
      message: 'Besoin d’un chiffrage TCE pour un immeuble R+4.',
    });
    expect(good.success).toBe(true);
  });

  it('bounds internal price & margin updates cleanly', () => {
    expect(AdminOuvrageUpdateSchema.safeParse({ internalUnitPrice: -5 }).success).toBe(false);
    expect(AdminOuvrageUpdateSchema.safeParse({ marginPercent: 120 }).success).toBe(false);
    expect(AdminOuvrageUpdateSchema.safeParse({ internalUnitPrice: 280, marginPercent: 25 }).success).toBe(true);
  });
});
