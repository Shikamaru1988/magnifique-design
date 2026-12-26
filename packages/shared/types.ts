export type Locale = 'fr' | 'ar';
export type Currency = 'MAD' | 'EUR';
export type SupplyMode = 'SUPPLY_AND_LABOR' | 'LABOR_ONLY';
export type SupplyRule = 'SUPPLY_AND_LABOR' | 'LABOR_ONLY' | 'BOTH';
export type ConfidenceTier = 'L1' | 'L2' | 'L3';
export type QuotePath = 'GUIDED' | 'DOCUMENTARY' | 'HYBRID';
export type QuoteStatus = 'NEW' | 'REVIEWING' | 'SENT' | 'ACCEPTED' | 'REFUSED';
export type QuoteKind = 'initial' | 'amendment';
export type ClimateExposure = 'standard' | 'coastal_saline' | 'high_uv_thermal';
export type ClientRole =
  | 'PROMOTEUR'
  | 'ARCHITECTE'
  | 'EG'
  | 'MO'
  | 'ACHETEUR_PUBLIC'
  | 'PARTICULIER';
export type StaffRole = 'OWNER' | 'ADMIN' | 'PM' | 'SALES' | 'VIEWER';
export type UnitType = 'm2' | 'ml' | 'u' | 'forfait';

export type LotSlug =
  | 'etancheite'
  | 'cloisons'
  | 'faux_plafonds'
  | 'revetements_sols'
  | 'carrelage_faience'
  | 'peinture'
  | 'menuiserie_bois'
  | 'menuiserie_aluminium'
  | 'revetements_muraux'
  | 'habillage_exterieur_facade'
  | 'autres';

export interface FormFieldOption {
  value: string;
  labelFr: string;
  labelAr: string;
  costWeight: number;
}

export interface FormFieldSchema {
  key: string;
  type: 'number' | 'select' | 'boolean' | 'text';
  labelFr: string;
  labelAr: string;
  placeholderFr?: string;
  placeholderAr?: string;
  helpFr: string;
  helpAr: string;
  unit?: string;
  min?: number;
  max?: number;
  required: boolean;
  isPrimaryQuantity?: boolean;
  costWeight?: number;
  options?: FormFieldOption[];
}

export interface PublicLot {
  id: LotSlug;
  slug: LotSlug;
  nameFr: string;
  nameAr: string;
  shortDescriptionFr: string;
  shortDescriptionAr: string;
  technicalScopeFr: string;
  technicalScopeAr: string;
  unit: UnitType;
  supplyRule: SupplyRule;
  showPublicEstimate: boolean;
  sortOrder: number;
  active: boolean;
  imageUrl?: string;
  formSchema: FormFieldSchema[];
}

export interface OuvrageRecord {
  id: string;
  lotId: LotSlug;
  code: string;
  designationFr: string;
  designationAr: string;
  unit: UnitType;
  internalUnitPrice: number;
  marginPercent: number;
  defaultSupplyMode: SupplyMode;
  active: boolean;
}

export interface PublicRealization {
  id: string;
  slug: string;
  titleFr: string;
  titleAr: string;
  city: string;
  marketType: 'PUBLIC' | 'PRIVATE';
  buildingType: string;
  lotIds: LotSlug[];
  surfaceM2: number;
  year: number;
  clientContextFr: string;
  clientContextAr: string;
  beforeDescFr: string;
  beforeDescAr: string;
  afterDescFr: string;
  afterDescAr: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  featuredOnHome: boolean;
  sortOrder: number;
  published: boolean;
}

export interface FaqItem {
  qFr: string;
  aFr: string;
  qAr: string;
  aAr: string;
}

export interface PublicSettings {
  brandName: string;
  taglineFr: string;
  taglineAr: string;
  accentColor: string;
  founderName: string;
  city: string;
  phone: string;
  whatsapp: string;
  email: string;
  ice: string;
  rc: string;
  taxId?: string;
  patente?: string;
  decennale?: string;
  logoUrl?: string;
  ogImageUrl?: string;
  addressFr?: string;
  addressAr?: string;
  hoursFr?: string;
  hoursAr?: string;
  instagramUrl?: string;
  linkedinUrl?: string;
  facebookUrl?: string;
  heroTitleFr?: string;
  heroTitleAr?: string;
  heroSubtitleFr?: string;
  heroSubtitleAr?: string;
  heroCtaPrimaryFr?: string;
  heroCtaPrimaryAr?: string;
  heroCtaSecondaryFr?: string;
  heroCtaSecondaryAr?: string;
  heroImageUrl?: string;
  faqItems?: FaqItem[];
  showEurEstimate?: boolean;
  defaultValidityDays?: number;
  tvaRatePercent?: number;
  defaultRetentionPercent?: number;
  laborOnlyMultiplier?: number;
  defaultWasteMarginPercent?: number;
  pdfFooterFr?: string;
  pdfFooterAr?: string;
  companyCertificates?: string[];
}

export interface ProjectClassificationInput {
  projectNature: string;
  buildingType: string;
  city: string;
  surfaceM2: number;
  floors: number;
  buildings: number;
  desiredStartDate?: string;
  progressStage: string;
  supplyMode: SupplyMode;
  exposureZone?: ClimateExposure;
  retentionGuaranteePercent?: number;
}

export interface SelectedLotInput {
  lotId: LotSlug;
  values: Record<string, string | number | boolean>;
}

export interface PublicEstimateLine {
  lineId: string;
  lotId: LotSlug;
  designationFr: string;
  designationAr: string;
  quantity: number;
  netQuantity?: number;
  wasteFactorPercent?: number;
  estimatedWithWasteQuantity?: number;
  unit: UnitType;
  supplyMode: SupplyMode;
  publicEstimateMin: number;
  publicEstimateMax: number;
  publicEstimateStatus: 'exact' | 'range' | 'to_calculate';
}

export interface PublicEstimateResult {
  lines: PublicEstimateLine[];
  publicMinHt: number;
  publicMaxHt: number;
  tvaMin: number;
  tvaMax: number;
  totalMinTtc: number;
  totalMaxTtc: number;
  eurMinTtc: number;
  eurMaxTtc: number;
  tier: ConfidenceTier;
  reviewHours: 24 | 48 | 72;
  supplyMode: SupplyMode;
  laborOnlyMultiplier: number;
  estimatedDurationWeeksMin?: number;
  estimatedDurationWeeksMax?: number;
  validityDays?: number;
  retentionPercent?: number;
  retentionMinMad?: number;
  retentionMaxMad?: number;
  exposureWarningFr?: string;
  exposureWarningAr?: string;
  milestonesIndicative?: Array<{
    key: 'mobilisation' | 'avancement' | 'reception';
    percent: number;
  }>;
}

export interface ApprovedQuoteSnapshot {
  approvedAt: string;
  subtotalHt: number;
  tva: number;
  totalTtc: number;
  tvaRatePercent: number;
  legalMentions: {
    brandTitle: string;
    founderName?: string;
    ice?: string;
    rc?: string;
    taxId?: string;
    patente?: string;
    decennale?: string;
    pdfFooterFr?: string;
  };
  integrityHash: string;
}

export interface SubmittedQuoteReceipt {
  id: string;
  reference: string;
  publicToken: string;
  path: QuotePath;
  tier: ConfidenceTier;
  status: QuoteStatus;
  quoteKind?: QuoteKind;
  parentQuoteRef?: string;
  validityDays?: number;
  validUntil?: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientCompany?: string;
  clientRole: ClientRole;
  project: ProjectClassificationInput;
  estimate: PublicEstimateResult;
  approvedSnapshot?: ApprovedQuoteSnapshot;
  createdAt: string;
}

export interface AdminQuoteRecord extends SubmittedQuoteReceipt {
  subtotalHt: number;
  tva: number;
  totalTtc: number;
  internalNotes: string;
  commercialAdjustmentPercent: number;
  internalLines: Array<{
    lineId: string;
    lotId: LotSlug;
    designationFr: string;
    quantity: number;
    unit: UnitType;
    unitPriceHt: number;
    lineHt: number;
    supplyMode: SupplyMode;
  }>;
  updatedAt: string;
}

export interface ContactLeadRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  company?: string;
  role: string;
  city: string;
  message: string;
  status: 'NEW' | 'CONTACTED' | 'ARCHIVED';
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export type DocumentType =
  | 'CPS'
  | 'DQE'
  | 'BPU'
  | 'CCTP'
  | 'PLAN_PDF'
  | 'PLAN_DXF'
  | 'PLAN_DWG'
  | 'PHOTO'
  | 'SPREADSHEET';

export type DocumentParseStatus = 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED';
export type LineConfidenceStatus = 'VERIFIED' | 'TO_VALIDATE';

export interface DxfSummary {
  entityCount: number;
  layers: string[];
  estimatedAreaM2?: number;
  totalLengthMl?: number;
  textSamples: string[];
}

export interface ExtractedLotItem {
  lotId: LotSlug;
  designationFr: string;
  designationAr: string;
  quantity: number;
  unit: UnitType;
  confidence: LineConfidenceStatus;
  confidenceScore: number;
  confidenceReasonFr: string;
  confidenceReasonAr: string;
  sourceDocName: string;
  suggestedValues: Record<string, string | number | boolean>;
}

export interface DocumentExtractionResult {
  detectedProject: Partial<ProjectClassificationInput>;
  detectedLots: LotSlug[];
  lineItems: ExtractedLotItem[];
  missingDocsFr: string[];
  missingDocsAr: string[];
  clarificationsFr: string[];
  clarificationsAr: string[];
  dxfSummaries: DxfSummary[];
  overallConfidence: number;
  modelUsed: string;
  latencyMs: number;
}

export interface PublicDocumentRecord {
  id: string;
  batchId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  docType: DocumentType;
  parseStatus: DocumentParseStatus;
  jobId: string;
  sha256?: string;
  deduplicated?: boolean;
  extraction?: DocumentExtractionResult;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredDocumentRecord extends PublicDocumentRecord {
  accessToken: string;
  storageKey: string;
  storageProvider?: 'local' | 's3';
}

export interface DocumentBatchJob {
  jobId: string;
  batchId: string;
  accessToken: string;
  status: DocumentParseStatus;
  documentIds: string[];
  extraction?: DocumentExtractionResult;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export type DiagnosticProjectStatus = 'ACTIVE' | 'RECEPTION' | 'WARRANTY' | 'CLOSED';
export type MilestoneStatus = 'PENDING' | 'IN_PROGRESS' | 'BLOCKED' | 'COMPLETED';
export type CheckpointStatus = 'PASS' | 'FAIL' | 'NA';
export type ReserveStatus = 'OPEN' | 'RESOLVED';

export interface ValidatedMetreLine {
  lineId: string;
  lotId: LotSlug;
  designationFr: string;
  designationAr: string;
  quantity: number;
  unit: UnitType;
  supplyMode: SupplyMode;
  verifiedOnSite: boolean;
}

export interface DiagnosticMilestone {
  id: string;
  lotId: LotSlug;
  titleFr: string;
  titleAr: string;
  plannedStart: string;
  plannedEnd: string;
  actualStart?: string;
  actualEnd?: string;
  progressPercent: number;
  status: MilestoneStatus;
  checklist: string[];
}

export interface DiagnosticLog {
  id: string;
  milestoneId?: string;
  authorEmail: string;
  logDate: string;
  notes: string;
  weather: string;
  blockers?: string;
  photoKeys: string[];
  createdAt: string;
}

export interface QualityCheckpoint {
  id: string;
  milestoneId?: string;
  lotId: LotSlug;
  label: string;
  status: CheckpointStatus;
  notes?: string;
  photoKey?: string;
  checkedByEmail: string;
  checkedAt: string;
}

export interface ReceptionReserve {
  id: string;
  lotId: LotSlug;
  description: string;
  status: ReserveStatus;
  resolvedAt?: string;
}

export interface DiagnosticReception {
  receptionDate: string;
  signedByClientName: string;
  signedByEngineer: string;
  warrantyMonths: number;
  warrantyExpiresAt: string;
  reserves: ReceptionReserve[];
  updatedAt: string;
}

export type SiteTrackingStepStatus = 'PENDING' | 'IN_PROGRESS' | 'VALIDATED';

export interface SiteTrackingStepRecord {
  step: number;
  status: SiteTrackingStepStatus;
}

export type MaterialVisaStatus =
  | 'pending_review'
  | 'sample_requested'
  | 'sample_delivered'
  | 'approved'
  | 'equivalence_proposed';

export interface MaterialVisaRecord {
  materialSlug: string;
  status: MaterialVisaStatus;
  note?: string;
  reviewer?: string;
  updatedAt: string;
}

export type SiteReserveStatus = 'open' | 'resolved';

export interface SiteReserveItem {
  id: string;
  zone: string;
  lotId: LotSlug;
  description: string;
  status: SiteReserveStatus;
  createdAt: string;
  resolvedAt?: string;
}

export interface DiagnosticProject {
  id: string;
  reference: string;
  publicPortalToken: string;
  quoteId: string;
  quoteReference: string;
  name: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientCompany?: string;
  city: string;
  buildingType: string;
  surfaceM2: number;
  status: DiagnosticProjectStatus;
  progressPercent: number;
  validatedMetres: ValidatedMetreLine[];
  milestones: DiagnosticMilestone[];
  logs: DiagnosticLog[];
  checkpoints: QualityCheckpoint[];
  reception?: DiagnosticReception;
  selectedMaterialSlugs?: string[];
  trackingSteps?: SiteTrackingStepRecord[];
  materialVisas?: MaterialVisaRecord[];
  siteReserves?: SiteReserveItem[];
  createdAt: string;
  updatedAt: string;
}

export type MaterialCategory =
  | 'fibrociment'
  | 'alucobond'
  | 'mur_rideau'
  | 'trespa_hpl';

export interface MaterialReference {
  id: string;
  slug: string;
  category: MaterialCategory;
  categoryLabelFr: string;
  categoryLabelAr: string;
  nameFr: string;
  nameAr: string;
  brandOrSupplier: string;
  shortSpecFr: string;
  shortSpecAr: string;
  fireRating: string;
  standards: string[];
  thicknessOrDimensions: string;
  applicationsFr: string;
  applicationsAr: string;
  datasheetUrl?: string;
  relatedLotIds: LotSlug[];
  active: boolean;
  sortOrder: number;
}

export interface PartnerSupplier {
  id: string;
  slug: string;
  name: string;
  roleFr: string;
  roleAr: string;
  specialtyFr: string;
  specialtyAr: string;
  origin: string;
  materialSlugs: string[];
  websiteUrl?: string;
  active: boolean;
  sortOrder: number;
}
