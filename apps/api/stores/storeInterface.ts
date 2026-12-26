import type {
  AdminQuoteRecord,
  AuditLogRecord,
  ContactLeadRecord,
  DiagnosticProject,
  DocumentBatchJob,
  DocumentExtractionResult,
  DocumentParseStatus,
  MaterialReference,
  OuvrageRecord,
  PartnerSupplier,
  PublicDocumentRecord,
  PublicLot,
  PublicRealization,
  PublicSettings,
  StoredDocumentRecord,
} from '../../../packages/shared/types.ts';
import type { NewsletterSubscriber, StoredDraft } from './storeTypes.ts';

export type StorageDriver = 'json' | 'dynamodb';

/**
 * Strict persistence contract shared by ServerDataStore (JSON) and
 * AwsDynamoStore (DynamoDB). Route handlers in server/routes/* depend only on
 * this synchronous interface so drivers can be swapped without modifying routes.
 */
export interface DataStore {
  readonly driver: StorageDriver;

  /** Hydrates remote state (no-op for local JSON store). */
  init(): Promise<void>;
  /** Awaits all queued asynchronous persistence writes (no-op for sync JSON store). */
  flush(): Promise<void>;

  getPublicLots(): PublicLot[];
  getAllLots(): PublicLot[];
  getPublicLotBySlug(slug: string): PublicLot | undefined;
  getOuvrages(): OuvrageRecord[];

  getPublicRealizations(): PublicRealization[];
  getAllRealizations(): PublicRealization[];

  getPublicSettings(): PublicSettings;

  getPublicMaterials(): MaterialReference[];
  getAllMaterials(): MaterialReference[];
  getPublicMaterialBySlug(slug: string): MaterialReference | undefined;

  getPublicPartners(): PartnerSupplier[];
  getAllPartners(): PartnerSupplier[];

  nextQuoteReference(): string;
  saveQuote(quote: AdminQuoteRecord): AdminQuoteRecord;
  getPublicQuoteByReference(reference: string, token: string): AdminQuoteRecord | undefined;
  getQuotes(): AdminQuoteRecord[];
  getQuoteById(id: string): AdminQuoteRecord | undefined;
  updateQuote(id: string, updated: AdminQuoteRecord): void;

  upsertDraft(draft: Omit<StoredDraft, 'token' | 'updatedAt'> & { token?: string }): StoredDraft;
  getDraft(token: string): StoredDraft | undefined;

  addContact(contact: Omit<ContactLeadRecord, 'id' | 'status' | 'createdAt'>): ContactLeadRecord;
  getContacts(): ContactLeadRecord[];

  addNewsletter(email: string, locale: 'fr' | 'ar'): NewsletterSubscriber;

  updateLot(lotId: string, patch: Partial<PublicLot>): PublicLot | undefined;
  updateOuvrage(ouvrageId: string, patch: Partial<OuvrageRecord>): OuvrageRecord | undefined;

  upsertRealization(input: Omit<PublicRealization, 'id'> & { id?: string }): PublicRealization;
  deleteRealization(id: string): boolean;

  updateSettings(patch: Partial<PublicSettings>): PublicSettings;

  upsertMaterial(input: Omit<MaterialReference, 'id'> & { id?: string }): MaterialReference;
  deleteMaterial(id: string): boolean;

  upsertPartner(input: Omit<PartnerSupplier, 'id'> & { id?: string }): PartnerSupplier;
  deletePartner(id: string): boolean;

  appendAuditLog(entry: Omit<AuditLogRecord, 'id' | 'createdAt'>): AuditLogRecord;
  getAuditLogs(): AuditLogRecord[];

  saveDocumentBatch(docs: StoredDocumentRecord[], job: DocumentBatchJob): void;
  getDocumentById(id: string): StoredDocumentRecord | undefined;
  getDocumentsByBatch(batchId: string): StoredDocumentRecord[];
  getBatchJob(batchId: string): DocumentBatchJob | undefined;
  updateBatchStatus(
    batchId: string,
    status: DocumentParseStatus,
    extraction?: DocumentExtractionResult,
    error?: string
  ): void;
  getAllPublicDocuments(): PublicDocumentRecord[];

  getProjects(): DiagnosticProject[];
  getProjectsForClient(email: string): DiagnosticProject[];
  getProjectById(id: string): DiagnosticProject | undefined;
  getProjectByQuoteId(quoteId: string): DiagnosticProject | undefined;
  getPublicProjectByReference(reference: string, token: string): DiagnosticProject | undefined;
  convertQuoteToProject(quoteId: string): DiagnosticProject | undefined;
  saveProject(updated: DiagnosticProject): DiagnosticProject;
}
