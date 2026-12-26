import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
import { buildDiagnosticProjectFromQuote } from '../services/projectBuilder.ts';
import type { DataStore, StorageDriver } from './storeInterface.ts';
import {
  createInitialStoreState,
  type NewsletterSubscriber,
  type StoreState,
  type StoredDraft,
} from './storeTypes.ts';
import {
  AUDIT_LOG_CACHE_LIMIT,
  buildAuditLogRecord,
  formatQuoteReference,
  hydrateStateWithSeeds,
  normalizeProjectRecord,
  normalizeQuoteRecord,
  safeTokenMatch,
} from './domainHelpers.ts';

export class JsonDataStore implements DataStore {
  readonly driver: StorageDriver = 'json';
  private readonly filePath: string;
  private state: StoreState;

  constructor(customFilePath?: string) {
    const dataDir = process.env.VERCEL
      ? path.join(os.tmpdir(), 'magnifique-design-data')
      : path.resolve(process.cwd(), '.data');
    this.filePath = customFilePath
      ? path.resolve(customFilePath)
      : path.join(dataDir, 'magnifique_store.json');
    this.state = this.load();
  }

  async init(): Promise<void> {
    // Local JSON store loads synchronously in constructor.
  }

  async flush(): Promise<void> {
    // Every write in JsonDataStore is flushed atomically to disk synchronously.
  }

  private load(): StoreState {
    if (!fs.existsSync(this.filePath)) {
      return createInitialStoreState();
    }

    const raw = fs.readFileSync(this.filePath, 'utf-8');
    try {
      const parsed = JSON.parse(raw) as Partial<StoreState>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('STORE_ROOT_NOT_OBJECT');
      }
      return hydrateStateWithSeeds(parsed);
    } catch (error) {
      const backupPath = `${this.filePath}.corrupt-${Date.now()}`;
      try {
        fs.copyFileSync(this.filePath, backupPath);
      } catch {
        // Keep original file intact even if backup copy fails.
      }
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `CORRUPT_STORE_FILE: Refusing to overwrite ${this.filePath} (backup: ${backupPath}). Detail: ${message}`
      );
    }
  }

  private persist(): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${crypto.randomUUID()}.tmp`;
    let fd: number | undefined;
    try {
      const payload = JSON.stringify(this.state, null, 2);
      fd = fs.openSync(tmpPath, 'w');
      fs.writeFileSync(fd, payload, 'utf-8');
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fd = undefined;
      fs.renameSync(tmpPath, this.filePath);
    } catch (error) {
      if (fd !== undefined) {
        try {
          fs.closeSync(fd);
        } catch {
          // ignore close error during rollback
        }
      }
      if (fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore temp cleanup failure
        }
      }
      throw error;
    }
  }

  /**
   * Executes a state mutation against a cloned snapshot, persists atomically,
   * and swaps in-memory state only after disk commit succeeds.
   */
  private transact<T>(mutator: (draft: StoreState) => T): T {
    const previous = this.state;
    const next = structuredClone(previous);
    const result = mutator(next);
    this.state = next;
    try {
      this.persist();
      return result;
    } catch (error) {
      this.state = previous;
      throw error;
    }
  }

  getPublicLots(): PublicLot[] {
    return this.state.lots
      .filter((lot) => lot.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((lot) => structuredClone(lot));
  }

  getAllLots(): PublicLot[] {
    return [...this.state.lots]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((lot) => structuredClone(lot));
  }

  getPublicLotBySlug(slug: string): PublicLot | undefined {
    const found = this.state.lots.find((lot) => lot.slug === slug && lot.active);
    return found ? structuredClone(found) : undefined;
  }

  getOuvrages(): OuvrageRecord[] {
    return this.state.ouvrages.map((o) => structuredClone(o));
  }

  getPublicRealizations(): PublicRealization[] {
    return this.state.realizations
      .filter((item) => item.published)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getAllRealizations(): PublicRealization[] {
    return [...this.state.realizations]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getPublicSettings(): PublicSettings {
    return structuredClone(this.state.settings);
  }

  getPublicMaterials(): MaterialReference[] {
    return this.state.materials
      .filter((item) => item.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getAllMaterials(): MaterialReference[] {
    return [...this.state.materials]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getPublicMaterialBySlug(slug: string): MaterialReference | undefined {
    const found = this.state.materials.find((item) => item.slug === slug && item.active);
    return found ? structuredClone(found) : undefined;
  }

  getPublicPartners(): PartnerSupplier[] {
    return this.state.partners
      .filter((item) => item.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getAllPartners(): PartnerSupplier[] {
    return [...this.state.partners]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  nextQuoteReference(): string {
    return this.transact((draft) => {
      draft.quoteSeq += 1;
      return formatQuoteReference(draft.quoteSeq);
    });
  }

  saveQuote(quote: AdminQuoteRecord): AdminQuoteRecord {
    const normalized = normalizeQuoteRecord(quote);
    return this.transact((draft) => {
      draft.quotes.unshift(normalized);
      return structuredClone(normalized);
    });
  }

  getPublicQuoteByReference(reference: string, token: string): AdminQuoteRecord | undefined {
    const found = this.state.quotes.find(
      (q) => q.reference === reference && safeTokenMatch(token, q.publicToken)
    );
    return found ? structuredClone(found) : undefined;
  }

  getQuotes(): AdminQuoteRecord[] {
    return this.state.quotes.map((q) => structuredClone(q));
  }

  getQuoteById(id: string): AdminQuoteRecord | undefined {
    const found = this.state.quotes.find((q) => q.id === id);
    return found ? structuredClone(found) : undefined;
  }

  updateQuote(id: string, updated: AdminQuoteRecord): void {
    const existing = this.state.quotes.find((q) => q.id === id);
    if (!existing) return;
    const normalized = normalizeQuoteRecord({
      ...updated,
      id: existing.id,
      createdAt: updated.createdAt || existing.createdAt,
    });
    this.transact((draft) => {
      const idx = draft.quotes.findIndex((q) => q.id === id);
      if (idx !== -1) {
        draft.quotes[idx] = normalized;
      }
    });
  }

  upsertDraft(draftInput: Omit<StoredDraft, 'token' | 'updatedAt'> & { token?: string }): StoredDraft {
    const token = draftInput.token || crypto.randomBytes(16).toString('hex');
    const record: StoredDraft = {
      ...structuredClone(draftInput),
      token,
      updatedAt: new Date().toISOString(),
    };
    return this.transact((draft) => {
      const idx = draft.drafts.findIndex((d) => d.token === token);
      if (idx !== -1) {
        draft.drafts[idx] = record;
      } else {
        draft.drafts.push(record);
      }
      return structuredClone(record);
    });
  }

  getDraft(token: string): StoredDraft | undefined {
    const found = this.state.drafts.find((d) => d.token === token);
    return found ? structuredClone(found) : undefined;
  }

  addContact(contact: Omit<ContactLeadRecord, 'id' | 'status' | 'createdAt'>): ContactLeadRecord {
    const record: ContactLeadRecord = {
      ...structuredClone(contact),
      id: `lead_${crypto.randomUUID().slice(0, 12)}`,
      status: 'NEW',
      createdAt: new Date().toISOString(),
    };
    return this.transact((draft) => {
      draft.contacts.unshift(record);
      return structuredClone(record);
    });
  }

  getContacts(): ContactLeadRecord[] {
    return this.state.contacts.map((c) => structuredClone(c));
  }

  addNewsletter(email: string, locale: 'fr' | 'ar'): NewsletterSubscriber {
    const existing = this.state.newsletter.find(
      (item) => item.email.toLowerCase() === email.toLowerCase()
    );
    if (existing) return structuredClone(existing);
    const record: NewsletterSubscriber = {
      id: `sub_${crypto.randomUUID().slice(0, 12)}`,
      email,
      locale,
      createdAt: new Date().toISOString(),
    };
    return this.transact((draft) => {
      draft.newsletter.push(record);
      return structuredClone(record);
    });
  }

  updateLot(lotId: string, patch: Partial<PublicLot>): PublicLot | undefined {
    return this.transact((draft) => {
      const idx = draft.lots.findIndex((l) => l.id === lotId);
      if (idx === -1) return undefined;
      draft.lots[idx] = { ...draft.lots[idx], ...structuredClone(patch), id: draft.lots[idx].id };
      return structuredClone(draft.lots[idx]);
    });
  }

  updateOuvrage(ouvrageId: string, patch: Partial<OuvrageRecord>): OuvrageRecord | undefined {
    return this.transact((draft) => {
      const idx = draft.ouvrages.findIndex((o) => o.id === ouvrageId);
      if (idx === -1) return undefined;
      draft.ouvrages[idx] = {
        ...draft.ouvrages[idx],
        ...structuredClone(patch),
        id: draft.ouvrages[idx].id,
      };
      return structuredClone(draft.ouvrages[idx]);
    });
  }

  upsertRealization(input: Omit<PublicRealization, 'id'> & { id?: string }): PublicRealization {
    const id = input.id || `real_${crypto.randomUUID().slice(0, 10)}`;
    const record: PublicRealization = { ...structuredClone(input), id };
    return this.transact((draft) => {
      const idx = draft.realizations.findIndex((r) => r.id === id);
      if (idx !== -1) {
        draft.realizations[idx] = record;
      } else {
        draft.realizations.push(record);
      }
      return structuredClone(record);
    });
  }

  deleteRealization(id: string): boolean {
    const exists = this.state.realizations.some((r) => r.id === id);
    if (!exists) return false;
    return this.transact((draft) => {
      const before = draft.realizations.length;
      draft.realizations = draft.realizations.filter((r) => r.id !== id);
      return draft.realizations.length !== before;
    });
  }

  updateSettings(patch: Partial<PublicSettings>): PublicSettings {
    return this.transact((draft) => {
      draft.settings = { ...draft.settings, ...structuredClone(patch) };
      return structuredClone(draft.settings);
    });
  }

  upsertMaterial(input: Omit<MaterialReference, 'id'> & { id?: string }): MaterialReference {
    const id = input.id || `mat_${crypto.randomUUID().slice(0, 10)}`;
    const record: MaterialReference = {
      ...structuredClone(input),
      id,
      datasheetUrl: input.datasheetUrl?.trim() ? input.datasheetUrl.trim() : undefined,
    };
    return this.transact((draft) => {
      const idx = draft.materials.findIndex((m) => m.id === id);
      if (idx !== -1) {
        draft.materials[idx] = record;
      } else {
        draft.materials.push(record);
      }
      return structuredClone(record);
    });
  }

  deleteMaterial(id: string): boolean {
    const exists = this.state.materials.some((m) => m.id === id);
    if (!exists) return false;
    return this.transact((draft) => {
      const before = draft.materials.length;
      draft.materials = draft.materials.filter((m) => m.id !== id);
      return draft.materials.length !== before;
    });
  }

  upsertPartner(input: Omit<PartnerSupplier, 'id'> & { id?: string }): PartnerSupplier {
    const id = input.id || `prt_${crypto.randomUUID().slice(0, 10)}`;
    const record: PartnerSupplier = {
      ...structuredClone(input),
      id,
      websiteUrl: input.websiteUrl?.trim() ? input.websiteUrl.trim() : undefined,
    };
    return this.transact((draft) => {
      const idx = draft.partners.findIndex((p) => p.id === id);
      if (idx !== -1) {
        draft.partners[idx] = record;
      } else {
        draft.partners.push(record);
      }
      return structuredClone(record);
    });
  }

  deletePartner(id: string): boolean {
    const exists = this.state.partners.some((p) => p.id === id);
    if (!exists) return false;
    return this.transact((draft) => {
      const before = draft.partners.length;
      draft.partners = draft.partners.filter((p) => p.id !== id);
      return draft.partners.length !== before;
    });
  }

  appendAuditLog(entry: Omit<AuditLogRecord, 'id' | 'createdAt'>): AuditLogRecord {
    const record = buildAuditLogRecord(entry);
    return this.transact((draft) => {
      draft.auditLogs.unshift(record);
      if (draft.auditLogs.length > AUDIT_LOG_CACHE_LIMIT) {
        draft.auditLogs = draft.auditLogs.slice(0, AUDIT_LOG_CACHE_LIMIT);
      }
      return structuredClone(record);
    });
  }

  getAuditLogs(): AuditLogRecord[] {
    return this.state.auditLogs.map((entry) => structuredClone(entry));
  }

  saveDocumentBatch(docs: StoredDocumentRecord[], job: DocumentBatchJob): void {
    const clonedDocs = docs.map((d) => structuredClone(d));
    const clonedJob = structuredClone(job);
    this.transact((draft) => {
      draft.documents.unshift(...clonedDocs);
      draft.documentJobs.unshift(clonedJob);
    });
  }

  getDocumentById(id: string): StoredDocumentRecord | undefined {
    const found = this.state.documents.find((d) => d.id === id);
    return found ? structuredClone(found) : undefined;
  }

  getDocumentsByBatch(batchId: string): StoredDocumentRecord[] {
    return this.state.documents
      .filter((d) => d.batchId === batchId)
      .map((d) => structuredClone(d));
  }

  getBatchJob(batchId: string): DocumentBatchJob | undefined {
    const found = this.state.documentJobs.find((j) => j.batchId === batchId);
    return found ? structuredClone(found) : undefined;
  }

  updateBatchStatus(
    batchId: string,
    status: DocumentParseStatus,
    extraction?: DocumentExtractionResult,
    error?: string
  ): void {
    const now = new Date().toISOString();
    this.transact((draft) => {
      const job = draft.documentJobs.find((j) => j.batchId === batchId);
      if (job) {
        job.status = status;
        job.extraction = extraction ? structuredClone(extraction) : undefined;
        job.error = error;
        job.updatedAt = now;
      }
      for (const doc of draft.documents) {
        if (doc.batchId === batchId) {
          doc.parseStatus = status;
          doc.extraction = extraction ? structuredClone(extraction) : undefined;
          doc.error = error;
          doc.updatedAt = now;
        }
      }
    });
  }

  getAllPublicDocuments(): PublicDocumentRecord[] {
    return this.state.documents.map(({ accessToken: _t, storageKey: _k, ...pub }) =>
      structuredClone(pub)
    );
  }

  getProjects(): DiagnosticProject[] {
    return this.state.projects.map((p) => structuredClone(p));
  }

  getProjectsForClient(email: string): DiagnosticProject[] {
    const clean = email.trim().toLowerCase();
    return this.state.projects
      .filter((p) => p.clientEmail.toLowerCase() === clean)
      .map((p) => structuredClone(p));
  }

  getProjectById(id: string): DiagnosticProject | undefined {
    const found = this.state.projects.find((p) => p.id === id);
    return found ? structuredClone(found) : undefined;
  }

  getProjectByQuoteId(quoteId: string): DiagnosticProject | undefined {
    const found = this.state.projects.find((p) => p.quoteId === quoteId);
    return found ? structuredClone(found) : undefined;
  }

  getPublicProjectByReference(reference: string, token: string): DiagnosticProject | undefined {
    const project = this.state.projects.find((p) => p.reference === reference);
    if (!project) return undefined;
    return safeTokenMatch(token, project.publicPortalToken) ? structuredClone(project) : undefined;
  }

  convertQuoteToProject(quoteId: string): DiagnosticProject | undefined {
    const existing = this.getProjectByQuoteId(quoteId);
    if (existing) return existing;

    const existingQuote = this.state.quotes.find((q) => q.id === quoteId);
    if (!existingQuote) return undefined;

    return this.transact((draft) => {
      const quote = draft.quotes.find((q) => q.id === quoteId);
      if (!quote) return undefined;
      draft.projectSeq += 1;
      const project = buildDiagnosticProjectFromQuote(quote, draft.projectSeq, draft.lots);
      quote.status = 'ACCEPTED';
      quote.updatedAt = project.createdAt;
      draft.projects.unshift(project);
      return structuredClone(project);
    });
  }

  saveProject(updated: DiagnosticProject): DiagnosticProject {
    const synced = normalizeProjectRecord(updated);
    return this.transact((draft) => {
      const idx = draft.projects.findIndex((p) => p.id === synced.id);
      if (idx !== -1) {
        draft.projects[idx] = synced;
      } else {
        draft.projects.unshift(synced);
      }
      return structuredClone(synced);
    });
  }
}
