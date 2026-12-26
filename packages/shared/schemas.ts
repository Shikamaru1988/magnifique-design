import { z } from 'zod';

export const LotSlugEnum = z.enum([
  'etancheite',
  'cloisons',
  'faux_plafonds',
  'revetements_sols',
  'carrelage_faience',
  'peinture',
  'menuiserie_bois',
  'menuiserie_aluminium',
  'revetements_muraux',
  'habillage_exterieur_facade',
  'autres',
]);

export const SupplyModeEnum = z.enum(['SUPPLY_AND_LABOR', 'LABOR_ONLY']);
export const ClientRoleEnum = z.enum([
  'PROMOTEUR',
  'ARCHITECTE',
  'EG',
  'MO',
  'ACHETEUR_PUBLIC',
  'PARTICULIER',
]);

export const QuoteKindEnum = z.enum(['initial', 'amendment']);
export const ClimateExposureEnum = z.enum(['standard', 'coastal_saline', 'high_uv_thermal']);

export const ProjectClassificationSchema = z
  .object({
    projectNature: z.string().min(2).max(80),
    buildingType: z.string().min(2).max(80),
    city: z.string().min(2).max(80),
    surfaceM2: z.number().min(10).max(500000),
    floors: z.number().int().min(1).max(80),
    buildings: z.number().int().min(1).max(100),
    desiredStartDate: z.string().max(40).optional(),
    progressStage: z.string().min(2).max(80),
    supplyMode: SupplyModeEnum,
    exposureZone: ClimateExposureEnum.optional(),
    retentionGuaranteePercent: z.number().min(0).max(20).optional(),
  })
  .strict();

export const SelectedLotInputSchema = z
  .object({
    lotId: LotSlugEnum,
    values: z.record(z.string().min(1).max(64), z.union([z.string().max(500), z.number().min(0).max(1000000), z.boolean()])),
  })
  .strict();

export const DocumentTypeEnum = z.enum([
  'CPS',
  'DQE',
  'BPU',
  'CCTP',
  'PLAN_PDF',
  'PLAN_DXF',
  'PLAN_DWG',
  'PHOTO',
  'SPREADSHEET',
]);

export const EstimateRequestSchema = z
  .object({
    path: z.enum(['GUIDED', 'DOCUMENTARY', 'HYBRID']).optional(),
    project: ProjectClassificationSchema,
    lots: z.array(SelectedLotInputSchema).min(1).max(11),
  })
  .strict();

export const SubmitQuoteRequestSchema = z
  .object({
    path: z.enum(['GUIDED', 'DOCUMENTARY', 'HYBRID']).default('GUIDED'),
    quoteKind: QuoteKindEnum.optional(),
    parentQuoteRef: z.string().trim().max(40).optional(),
    validityDays: z.number().int().min(7).max(180).optional(),
    clientName: z.string().trim().min(2).max(120),
    clientEmail: z.string().trim().email().max(160),
    clientPhone: z.string().trim().min(8).max(32),
    clientCompany: z.string().trim().max(120).optional(),
    clientRole: ClientRoleEnum,
    project: ProjectClassificationSchema,
    lots: z.array(SelectedLotInputSchema).min(1).max(11),
    draftToken: z.string().max(128).optional(),
    documentBatchId: z.string().max(64).optional(),
  })
  .strict();

export const QuoteDraftSchema = z
  .object({
    token: z.string().min(8).max(128).optional(),
    email: z.string().email().max(160).optional(),
    step: z.number().int().min(1).max(4),
    project: ProjectClassificationSchema,
    selectedLotIds: z.array(LotSlugEnum).max(11),
    lotValues: z.record(
      z.string().max(64),
      z.record(z.string().max(64), z.union([z.string().max(500), z.number().min(0).max(1000000), z.boolean()]))
    ),
  })
  .strict();

export const ContactRequestSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(160),
    phone: z.string().trim().min(8).max(32),
    company: z.string().trim().max(120).optional(),
    role: z.string().trim().min(2).max(64),
    city: z.string().trim().min(2).max(80),
    message: z.string().trim().min(5).max(2000),
  })
  .strict();

export const NewsletterRequestSchema = z
  .object({
    email: z.string().trim().email().max(160),
    locale: z.enum(['fr', 'ar']),
  })
  .strict();

export const AdminUpdateQuoteSchema = z
  .object({
    status: z.enum(['NEW', 'REVIEWING', 'SENT', 'ACCEPTED', 'REFUSED']).optional(),
    internalNotes: z.string().max(2000).optional(),
    commercialAdjustmentPercent: z.number().min(-50).max(100).optional(),
    quoteKind: QuoteKindEnum.optional(),
    parentQuoteRef: z.string().trim().max(40).optional(),
    validityDays: z.number().int().min(7).max(180).optional(),
  })
  .strict();

export const AdminQuoteAmendmentTransitionSchema = z
  .object({
    quoteKind: z.literal('amendment'),
    parentQuoteRef: z.string().trim().min(1).max(40),
    internalNotes: z.string().max(2000).optional(),
  })
  .strict();

export const AdminUpdateLotSchema = z
  .object({
    nameFr: z.string().min(2).max(120).optional(),
    nameAr: z.string().min(2).max(120).optional(),
    shortDescriptionFr: z.string().min(4).max(320).optional(),
    shortDescriptionAr: z.string().min(4).max(320).optional(),
    technicalScopeFr: z.string().min(4).max(1500).optional(),
    technicalScopeAr: z.string().min(4).max(1500).optional(),
    showPublicEstimate: z.boolean().optional(),
    active: z.boolean().optional(),
    imageUrl: z
      .string()
      .trim()
      .max(500)
      .refine(
        (val) => val === '' || val.startsWith('/') || /^https?:\/\//i.test(val),
        { message: 'URL image invalide (chemin relatif /... ou http(s)://... requis).' }
      )
      .optional(),
  })
  .strict();

export const AdminOuvrageUpdateSchema = z
  .object({
    designationFr: z.string().min(2).max(200).optional(),
    designationAr: z.string().min(2).max(200).optional(),
    internalUnitPrice: z.number().min(0).max(100000).optional(),
    marginPercent: z.number().min(0).max(95).optional(),
    defaultSupplyMode: SupplyModeEnum.optional(),
    active: z.boolean().optional(),
  })
  .strict();

export const AdminRealizationInputSchema = z
  .object({
    id: z.string().min(2).max(64).optional(),
    slug: z.string().min(2).max(100),
    titleFr: z.string().min(2).max(160),
    titleAr: z.string().min(2).max(160),
    city: z.string().min(2).max(80),
    marketType: z.enum(['PUBLIC', 'PRIVATE']),
    buildingType: z.string().min(2).max(80),
    lotIds: z.array(LotSlugEnum).min(1).max(11),
    surfaceM2: z.number().min(1).max(500000),
    year: z.number().int().min(2000).max(2100),
    clientContextFr: z.string().min(2).max(400),
    clientContextAr: z.string().min(2).max(400),
    beforeDescFr: z.string().min(4).max(600),
    beforeDescAr: z.string().min(4).max(600),
    afterDescFr: z.string().min(4).max(600),
    afterDescAr: z.string().min(4).max(600),
    beforeImageUrl: z.string().min(1).max(500),
    afterImageUrl: z.string().min(1).max(500),
    featuredOnHome: z.boolean(),
    sortOrder: z.number().int().min(0).max(999),
    published: z.boolean(),
  })
  .strict();

const safeAssetOrWebUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (val === '') return true;
      if (val.startsWith('/') && !val.startsWith('//')) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL invalide (http(s):// ou chemin relatif /... uniquement)' }
  );

const safeExternalWebUrl = z
  .string()
  .trim()
  .max(400)
  .refine(
    (val) => {
      if (val === '') return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL externe invalide (http(s):// requis)' }
  );

export const FaqItemSchema = z
  .object({
    qFr: z.string().trim().min(2).max(240),
    aFr: z.string().trim().min(2).max(800),
    qAr: z.string().trim().min(2).max(240),
    aAr: z.string().trim().min(2).max(800),
  })
  .strict();

export const AdminSettingsUpdateSchema = z
  .object({
    brandName: z.string().trim().min(2).max(80).optional(),
    taglineFr: z.string().trim().min(4).max(200).optional(),
    taglineAr: z.string().trim().min(4).max(200).optional(),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    founderName: z.string().trim().min(2).max(80).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().min(6).max(32).optional(),
    whatsapp: z.string().trim().max(32).optional(),
    email: z.string().trim().email().max(120).optional(),
    ice: z.string().trim().max(40).optional(),
    rc: z.string().trim().max(40).optional(),
    taxId: z.string().trim().max(40).optional(),
    patente: z.string().trim().max(40).optional(),
    decennale: z.string().trim().max(60).optional(),
    logoUrl: safeAssetOrWebUrl.optional(),
    ogImageUrl: safeAssetOrWebUrl.optional(),
    addressFr: z.string().trim().max(240).optional(),
    addressAr: z.string().trim().max(240).optional(),
    hoursFr: z.string().trim().max(160).optional(),
    hoursAr: z.string().trim().max(160).optional(),
    instagramUrl: safeExternalWebUrl.optional(),
    linkedinUrl: safeExternalWebUrl.optional(),
    facebookUrl: safeExternalWebUrl.optional(),
    heroTitleFr: z.string().trim().max(200).optional(),
    heroTitleAr: z.string().trim().max(200).optional(),
    heroSubtitleFr: z.string().trim().max(400).optional(),
    heroSubtitleAr: z.string().trim().max(400).optional(),
    heroCtaPrimaryFr: z.string().trim().max(80).optional(),
    heroCtaPrimaryAr: z.string().trim().max(80).optional(),
    heroCtaSecondaryFr: z.string().trim().max(80).optional(),
    heroCtaSecondaryAr: z.string().trim().max(80).optional(),
    heroImageUrl: safeAssetOrWebUrl.optional(),
    faqItems: z.array(FaqItemSchema).max(12).optional(),
    showEurEstimate: z.boolean().optional(),
    defaultValidityDays: z.number().int().min(7).max(180).optional(),
    tvaRatePercent: z.number().min(0).max(30).optional(),
    defaultRetentionPercent: z.number().min(0).max(20).optional(),
    laborOnlyMultiplier: z.number().min(0.3).max(1).optional(),
    defaultWasteMarginPercent: z.number().min(0).max(30).optional(),
    pdfFooterFr: z.string().trim().max(320).optional(),
    pdfFooterAr: z.string().trim().max(320).optional(),
    companyCertificates: z.array(z.string().trim().min(2).max(120)).max(12).optional(),
  })
  .strict();

export const DiagnosticProjectStatusEnum = z.enum(['ACTIVE', 'RECEPTION', 'WARRANTY', 'CLOSED']);
export const MilestoneStatusEnum = z.enum(['PENDING', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED']);
export const CheckpointStatusEnum = z.enum(['PASS', 'FAIL', 'NA']);

export const CreateDiagnosticMilestoneSchema = z
  .object({
    lotId: LotSlugEnum,
    titleFr: z.string().trim().min(2).max(160),
    titleAr: z.string().trim().min(2).max(160).optional(),
    plannedStart: z.string().min(4).max(32),
    plannedEnd: z.string().min(4).max(32),
    progressPercent: z.number().int().min(0).max(100).default(0),
    status: MilestoneStatusEnum.default('PENDING'),
    checklist: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  })
  .strict();

export const UpdateDiagnosticMilestoneSchema = z
  .object({
    actualStart: z.string().max(32).optional(),
    actualEnd: z.string().max(32).optional(),
    progressPercent: z.number().int().min(0).max(100).optional(),
    status: MilestoneStatusEnum.optional(),
    checklist: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  })
  .strict();

export const CreateDiagnosticLogSchema = z
  .object({
    milestoneId: z.string().max(64).optional(),
    logDate: z.string().min(4).max(32),
    notes: z.string().trim().min(2).max(2000),
    weather: z.string().trim().min(2).max(80),
    blockers: z.string().trim().max(500).optional(),
  })
  .strict();

export const CreateQualityCheckpointSchema = z
  .object({
    milestoneId: z.string().max(64).optional(),
    lotId: LotSlugEnum,
    label: z.string().trim().min(2).max(200),
    status: CheckpointStatusEnum,
    notes: z.string().trim().max(600).optional(),
  })
  .strict();

export const UpdateQualityCheckpointSchema = z
  .object({
    status: CheckpointStatusEnum,
    notes: z.string().trim().max(600).optional(),
  })
  .strict();

export const UpsertDiagnosticReceptionSchema = z
  .object({
    receptionDate: z.string().min(4).max(32),
    signedByClientName: z.string().trim().min(2).max(120),
    signedByEngineer: z.string().trim().min(2).max(120),
    warrantyMonths: z.number().int().min(1).max(120),
    reserves: z
      .array(
        z
          .object({
            id: z.string().max(64).optional(),
            lotId: LotSlugEnum,
            description: z.string().trim().min(2).max(400),
            status: z.enum(['OPEN', 'RESOLVED']).default('OPEN'),
          })
          .strict()
      )
      .max(50),
  })
  .strict();

export const SiteTrackingStepStatusEnum = z.enum(['PENDING', 'IN_PROGRESS', 'VALIDATED']);

export const SiteTrackingStepRecordSchema = z
  .object({
    step: z.number().int().min(1).max(5),
    status: SiteTrackingStepStatusEnum,
  })
  .strict();

export const MaterialVisaStatusEnum = z.enum([
  'pending_review',
  'sample_requested',
  'sample_delivered',
  'approved',
  'equivalence_proposed',
]);

export const MaterialVisaRecordSchema = z
  .object({
    materialSlug: z.string().trim().min(1).max(100),
    status: MaterialVisaStatusEnum,
    note: z.string().trim().max(500).optional(),
    reviewer: z.string().trim().max(120).optional(),
    updatedAt: z.string().max(40),
  })
  .strict();

export const SiteReserveStatusEnum = z.enum(['open', 'resolved']);

export const SiteReserveItemSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    zone: z.string().trim().min(1).max(120),
    lotId: LotSlugEnum,
    description: z.string().trim().min(2).max(500),
    status: SiteReserveStatusEnum,
    createdAt: z.string().max(40),
    resolvedAt: z.string().max(40).optional(),
  })
  .strict();

export const UpdateDiagnosticProjectStatusSchema = z
  .object({
    status: DiagnosticProjectStatusEnum.optional(),
    verifiedMetreLineId: z.string().max(64).optional(),
    verifiedOnSite: z.boolean().optional(),
    trackingSteps: z.array(SiteTrackingStepRecordSchema).max(5).optional(),
    selectedMaterialSlugs: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
    materialVisas: z.array(MaterialVisaRecordSchema).max(20).optional(),
    siteReserves: z.array(SiteReserveItemSchema).max(100).optional(),
  })
  .strict();

export const MaterialCategoryEnum = z.enum([
  'fibrociment',
  'alucobond',
  'mur_rideau',
  'trespa_hpl',
]);

export const AdminMaterialInputSchema = z
  .object({
    id: z.string().min(2).max(64).optional(),
    slug: z.string().min(2).max(100),
    category: MaterialCategoryEnum,
    categoryLabelFr: z.string().min(2).max(80),
    categoryLabelAr: z.string().min(2).max(80),
    nameFr: z.string().min(2).max(160),
    nameAr: z.string().min(2).max(160),
    brandOrSupplier: z.string().min(2).max(120),
    shortSpecFr: z.string().min(4).max(400),
    shortSpecAr: z.string().min(4).max(400),
    fireRating: z.string().min(1).max(40),
    standards: z.array(z.string().trim().min(2).max(60)).min(1).max(12),
    thicknessOrDimensions: z.string().min(2).max(120),
    applicationsFr: z.string().min(4).max(400),
    applicationsAr: z.string().min(4).max(400),
    datasheetUrl: z.union([z.string().url().max(400), z.literal('')]).optional(),
    relatedLotIds: z.array(LotSlugEnum).min(1).max(11),
    active: z.boolean(),
    sortOrder: z.number().int().min(0).max(999),
  })
  .strict();

export const AdminPartnerInputSchema = z
  .object({
    id: z.string().min(2).max(64).optional(),
    slug: z.string().min(2).max(100),
    name: z.string().min(2).max(120),
    roleFr: z.string().min(2).max(120),
    roleAr: z.string().min(2).max(120),
    specialtyFr: z.string().min(4).max(300),
    specialtyAr: z.string().min(4).max(300),
    origin: z.string().min(2).max(80),
    materialSlugs: z.array(z.string().min(2).max(100)).max(20),
    websiteUrl: z.union([z.string().url().max(400), z.literal('')]).optional(),
    active: z.boolean(),
    sortOrder: z.number().int().min(0).max(999),
  })
  .strict();
