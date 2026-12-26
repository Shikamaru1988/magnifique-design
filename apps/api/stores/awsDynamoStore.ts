// INACTIVE — Phase 3 future adapter (selected only when STORAGE_DRIVER=dynamodb via async createDataStore()).
import crypto from 'node:crypto';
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
import {
  DYNAMO_PK,
  DYNAMO_SK,
  type DynamoClientAdapter,
  type DynamoItem,
  type DynamoTransactItem,
} from './dynamoClient.ts';

const DYNAMO_TRANSACT_LIMIT = 100;

export interface AwsDynamoStoreOptions {
  client: DynamoClientAdapter;
  tableName: string;
  onWriteError?: (error: Error, operation: string) => void;
}

/**
 * AWS DynamoDB single-table implementation of DataStore.
 *
 * Route handlers in server/routes/* are synchronous, so AwsDynamoStore uses a
 * hydrate-on-boot read model paired with a serialized write-through queue that
 * issues atomic DynamoDB Put/Update/Delete and TransactWrite commands.
 */
export class AwsDynamoStore implements DataStore {
  readonly driver: StorageDriver = 'dynamodb';
  private readonly client: DynamoClientAdapter;
  private readonly tableName: string;
  private readonly onWriteError?: (error: Error, operation: string) => void;

  private state: StoreState = createInitialStoreState();
  private initialized = false;
  private readonly versions = new Map<string, number>();
  private writeQueue: Promise<void> = Promise.resolve();
  private pendingErrors: Array<{ operation: string; error: Error; at: string }> = [];

  constructor(options: AwsDynamoStoreOptions) {
    this.client = options.client;
    this.tableName = options.tableName;
    this.onWriteError = options.onWriteError;
  }

  private assertInitialized(): void {
    if (!this.initialized) {
      throw new Error('DYNAMO_STORE_NOT_INITIALIZED: Call await store.init() before serving requests.');
    }
  }

  private itemKey(pk: string, sk: string): string {
    return `${pk}\u0000${sk}`;
  }

  private nextVersion(pk: string, sk: string): { expected?: number; next: number } {
    const key = this.itemKey(pk, sk);
    const expected = this.versions.get(key);
    const next = (expected ?? 0) + 1;
    this.versions.set(key, next);
    return { expected, next };
  }

  private enqueue(operation: string, task: () => Promise<void>): void {
    this.writeQueue = this.writeQueue
      .then(task)
      .catch((err: unknown) => {
        const error = err instanceof Error ? err : new Error(String(err));
        this.pendingErrors.push({ operation, error, at: new Date().toISOString() });
        console.error(
          JSON.stringify({
            event: 'dynamodb_write_error',
            operation,
            tableName: this.tableName,
            message: error.message,
          })
        );
        this.onWriteError?.(error, operation);
      });
  }

  private async runTransact(items: DynamoTransactItem[]): Promise<void> {
    for (let i = 0; i < items.length; i += DYNAMO_TRANSACT_LIMIT) {
      await this.client.transactWrite(items.slice(i, i + DYNAMO_TRANSACT_LIMIT));
    }
  }

  getWriteErrors(): Array<{ operation: string; error: Error; at: string }> {
    return [...this.pendingErrors];
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    const allItems: DynamoItem[] = [];
    let lastKey: Record<string, unknown> | undefined;

    do {
      const page = await this.client.scan({
        TableName: this.tableName,
        ConsistentRead: true,
        ...(lastKey ? { ExclusiveStartKey: lastKey } : {}),
      });
      if (page.Items?.length) {
        allItems.push(...page.Items);
      }
      lastKey = page.LastEvaluatedKey;
    } while (lastKey);

    if (allItems.length === 0) {
      const initial = createInitialStoreState();
      this.state = initial;
      await this.seedEmptyTable(initial);
      this.initialized = true;
      return;
    }

    const partial: Partial<StoreState> = {
      lots: [],
      ouvrages: [],
      realizations: [],
      materials: [],
      partners: [],
      quotes: [],
      drafts: [],
      contacts: [],
      newsletter: [],
      auditLogs: [],
      documents: [],
      documentJobs: [],
      projects: [],
    };

    for (const item of allItems) {
      if (typeof item.version === 'number') {
        this.versions.set(this.itemKey(item.PK, item.SK), item.version);
      }
      switch (item.entityType) {
        case 'COUNTER_QUOTE':
          partial.quoteSeq = typeof item.seq === 'number' ? item.seq : 0;
          break;
        case 'COUNTER_PROJECT':
          partial.projectSeq = typeof item.seq === 'number' ? item.seq : 0;
          break;
        case 'SETTINGS':
          if (item.data) partial.settings = item.data as PublicSettings;
          break;
        case 'LOT':
          if (item.data) partial.lots!.push(item.data as PublicLot);
          break;
        case 'OUVRAGE':
          if (item.data) partial.ouvrages!.push(item.data as OuvrageRecord);
          break;
        case 'REALIZATION':
          if (item.data) partial.realizations!.push(item.data as PublicRealization);
          break;
        case 'MATERIAL':
          if (item.data) partial.materials!.push(item.data as MaterialReference);
          break;
        case 'PARTNER':
          if (item.data) partial.partners!.push(item.data as PartnerSupplier);
          break;
        case 'QUOTE':
          if (item.data) partial.quotes!.push(item.data as AdminQuoteRecord);
          break;
        case 'DRAFT':
          if (item.data) partial.drafts!.push(item.data as StoredDraft);
          break;
        case 'CONTACT':
          if (item.data) partial.contacts!.push(item.data as ContactLeadRecord);
          break;
        case 'NEWSLETTER':
          if (item.data) partial.newsletter!.push(item.data as NewsletterSubscriber);
          break;
        case 'AUDIT_LOG':
          if (item.data) partial.auditLogs!.push(item.data as AuditLogRecord);
          break;
        case 'DOCUMENT':
          if (item.data) partial.documents!.push(item.data as StoredDocumentRecord);
          break;
        case 'DOCUMENT_JOB':
          if (item.data) partial.documentJobs!.push(item.data as DocumentBatchJob);
          break;
        case 'PROJECT':
          if (item.data) partial.projects!.push(item.data as DiagnosticProject);
          break;
        default:
          break;
      }
    }

    // Maintain newest-first ordering matching ServerDataStore JSON semantics.
    partial.quotes!.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    partial.contacts!.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    partial.auditLogs!.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    partial.documents!.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    partial.documentJobs!.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    partial.projects!.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    this.state = hydrateStateWithSeeds(partial);
    this.initialized = true;
  }

  private async seedEmptyTable(initial: StoreState): Promise<void> {
    const seedPuts: DynamoItem[] = [
      { PK: DYNAMO_PK.COUNTER_QUOTE, SK: DYNAMO_SK.SEQ, entityType: 'COUNTER_QUOTE', seq: 0, version: 1 },
      { PK: DYNAMO_PK.COUNTER_PROJECT, SK: DYNAMO_SK.SEQ, entityType: 'COUNTER_PROJECT', seq: 0, version: 1 },
      {
        PK: DYNAMO_PK.SETTINGS,
        SK: DYNAMO_SK.PUBLIC,
        entityType: 'SETTINGS',
        version: 1,
        data: structuredClone(initial.settings),
      },
      ...initial.lots.map((lot) => ({
        PK: DYNAMO_PK.lot(lot.id),
        SK: DYNAMO_SK.META,
        entityType: 'LOT',
        version: 1,
        data: structuredClone(lot),
      })),
      ...initial.ouvrages.map((ouv) => ({
        PK: DYNAMO_PK.ouvrage(ouv.id),
        SK: DYNAMO_SK.META,
        entityType: 'OUVRAGE',
        version: 1,
        data: structuredClone(ouv),
      })),
      ...initial.realizations.map((real) => ({
        PK: DYNAMO_PK.realization(real.id),
        SK: DYNAMO_SK.META,
        entityType: 'REALIZATION',
        version: 1,
        data: structuredClone(real),
      })),
      ...initial.materials.map((mat) => ({
        PK: DYNAMO_PK.material(mat.id),
        SK: DYNAMO_SK.META,
        entityType: 'MATERIAL',
        version: 1,
        data: structuredClone(mat),
      })),
      ...initial.partners.map((prt) => ({
        PK: DYNAMO_PK.partner(prt.id),
        SK: DYNAMO_SK.META,
        entityType: 'PARTNER',
        version: 1,
        data: structuredClone(prt),
      })),
    ];

    for (const item of seedPuts) {
      try {
        await this.client.put({
          TableName: this.tableName,
          Item: item,
          ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)',
        });
        this.versions.set(this.itemKey(item.PK, item.SK), 1);
      } catch (err: unknown) {
        const name =
          err && typeof err === 'object' && 'name' in err
            ? String((err as { name?: unknown }).name)
            : '';
        if (name !== 'ConditionalCheckFailedException') {
          throw err;
        }
      }
    }
  }

  async flush(): Promise<void> {
    await this.writeQueue;
    if (this.pendingErrors.length > 0) {
      const errors = [...this.pendingErrors];
      this.pendingErrors = [];
      const first = errors[0];
      throw new Error(
        `DYNAMO_WRITE_FAILED (${errors.length} error(s), first in ${first.operation}): ${first.error.message}`
      );
    }
  }

  private putVersioned(
    operation: string,
    pk: string,
    sk: string,
    entityType: string,
    data: unknown,
    extra?: Partial<DynamoItem>
  ): void {
    const { expected, next } = this.nextVersion(pk, sk);
    const item: DynamoItem = {
      PK: pk,
      SK: sk,
      entityType,
      version: next,
      updatedAt: new Date().toISOString(),
      ...extra,
      data: structuredClone(data),
    };
    this.enqueue(operation, () =>
      this.client.put({
        TableName: this.tableName,
        Item: item,
        ...(expected !== undefined
          ? {
              ConditionExpression: 'attribute_not_exists(#v) OR #v = :expected',
              ExpressionAttributeNames: { '#v': 'version' },
              ExpressionAttributeValues: { ':expected': expected },
            }
          : {}),
      })
    );
  }

  getPublicLots(): PublicLot[] {
    this.assertInitialized();
    return this.state.lots
      .filter((lot) => lot.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((lot) => structuredClone(lot));
  }

  getAllLots(): PublicLot[] {
    this.assertInitialized();
    return [...this.state.lots]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((lot) => structuredClone(lot));
  }

  getPublicLotBySlug(slug: string): PublicLot | undefined {
    this.assertInitialized();
    const found = this.state.lots.find((lot) => lot.slug === slug && lot.active);
    return found ? structuredClone(found) : undefined;
  }

  getOuvrages(): OuvrageRecord[] {
    this.assertInitialized();
    return this.state.ouvrages.map((o) => structuredClone(o));
  }

  getPublicRealizations(): PublicRealization[] {
    this.assertInitialized();
    return this.state.realizations
      .filter((item) => item.published)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getAllRealizations(): PublicRealization[] {
    this.assertInitialized();
    return [...this.state.realizations]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getPublicSettings(): PublicSettings {
    this.assertInitialized();
    return structuredClone(this.state.settings);
  }

  getPublicMaterials(): MaterialReference[] {
    this.assertInitialized();
    return this.state.materials
      .filter((item) => item.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getAllMaterials(): MaterialReference[] {
    this.assertInitialized();
    return [...this.state.materials]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getPublicMaterialBySlug(slug: string): MaterialReference | undefined {
    this.assertInitialized();
    const found = this.state.materials.find((item) => item.slug === slug && item.active);
    return found ? structuredClone(found) : undefined;
  }

  getPublicPartners(): PartnerSupplier[] {
    this.assertInitialized();
    return this.state.partners
      .filter((item) => item.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  getAllPartners(): PartnerSupplier[] {
    this.assertInitialized();
    return [...this.state.partners]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => structuredClone(item));
  }

  nextQuoteReference(): string {
    this.assertInitialized();
    this.state.quoteSeq += 1;
    const reference = formatQuoteReference(this.state.quoteSeq);
    this.enqueue('nextQuoteReference', async () => {
      await this.client.update({
        TableName: this.tableName,
        Key: { PK: DYNAMO_PK.COUNTER_QUOTE, SK: DYNAMO_SK.SEQ },
        UpdateExpression: 'SET #et = :et ADD #seq :inc',
        ExpressionAttributeNames: { '#et': 'entityType', '#seq': 'seq' },
        ExpressionAttributeValues: { ':et': 'COUNTER_QUOTE', ':inc': 1 },
        ReturnValues: 'UPDATED_NEW',
      });
    });
    return reference;
  }

  saveQuote(quote: AdminQuoteRecord): AdminQuoteRecord {
    this.assertInitialized();
    const normalized = normalizeQuoteRecord(quote);
    this.state.quotes.unshift(normalized);

    const pk = DYNAMO_PK.quote(normalized.id);
    const sk = DYNAMO_SK.META;
    this.versions.set(this.itemKey(pk, sk), 1);

    this.enqueue('saveQuote', () =>
      this.client.put({
        TableName: this.tableName,
        Item: {
          PK: pk,
          SK: sk,
          entityType: 'QUOTE',
          reference: normalized.reference,
          createdAt: normalized.createdAt,
          updatedAt: normalized.updatedAt,
          version: 1,
          data: structuredClone(normalized),
        },
        ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)',
      })
    );

    return structuredClone(normalized);
  }

  getPublicQuoteByReference(reference: string, token: string): AdminQuoteRecord | undefined {
    this.assertInitialized();
    const found = this.state.quotes.find(
      (q) => q.reference === reference && safeTokenMatch(token, q.publicToken)
    );
    return found ? structuredClone(found) : undefined;
  }

  getQuotes(): AdminQuoteRecord[] {
    this.assertInitialized();
    return this.state.quotes.map((q) => structuredClone(q));
  }

  getQuoteById(id: string): AdminQuoteRecord | undefined {
    this.assertInitialized();
    const found = this.state.quotes.find((q) => q.id === id);
    return found ? structuredClone(found) : undefined;
  }

  updateQuote(id: string, updated: AdminQuoteRecord): void {
    this.assertInitialized();
    const idx = this.state.quotes.findIndex((q) => q.id === id);
    if (idx === -1) return;

    const existing = this.state.quotes[idx];
    const normalized = normalizeQuoteRecord({
      ...updated,
      id: existing.id,
      createdAt: updated.createdAt || existing.createdAt,
    });
    this.state.quotes[idx] = normalized;
    this.putVersioned('updateQuote', DYNAMO_PK.quote(id), DYNAMO_SK.META, 'QUOTE', normalized, {
      reference: normalized.reference,
      createdAt: normalized.createdAt,
      updatedAt: normalized.updatedAt,
    });
  }

  upsertDraft(draft: Omit<StoredDraft, 'token' | 'updatedAt'> & { token?: string }): StoredDraft {
    this.assertInitialized();
    const token = draft.token || crypto.randomBytes(16).toString('hex');
    const record: StoredDraft = {
      ...structuredClone(draft),
      token,
      updatedAt: new Date().toISOString(),
    };
    const idx = this.state.drafts.findIndex((d) => d.token === token);
    if (idx !== -1) {
      this.state.drafts[idx] = record;
    } else {
      this.state.drafts.push(record);
    }
    this.putVersioned('upsertDraft', DYNAMO_PK.draft(token), DYNAMO_SK.META, 'DRAFT', record, {
      updatedAt: record.updatedAt,
    });
    return structuredClone(record);
  }

  getDraft(token: string): StoredDraft | undefined {
    this.assertInitialized();
    const found = this.state.drafts.find((d) => d.token === token);
    return found ? structuredClone(found) : undefined;
  }

  addContact(contact: Omit<ContactLeadRecord, 'id' | 'status' | 'createdAt'>): ContactLeadRecord {
    this.assertInitialized();
    const record: ContactLeadRecord = {
      ...structuredClone(contact),
      id: `lead_${crypto.randomUUID().slice(0, 12)}`,
      status: 'NEW',
      createdAt: new Date().toISOString(),
    };
    this.state.contacts.unshift(record);
    const pk = DYNAMO_PK.contact(record.id);
    this.versions.set(this.itemKey(pk, DYNAMO_SK.META), 1);
    this.enqueue('addContact', () =>
      this.client.put({
        TableName: this.tableName,
        Item: {
          PK: pk,
          SK: DYNAMO_SK.META,
          entityType: 'CONTACT',
          createdAt: record.createdAt,
          version: 1,
          data: structuredClone(record),
        },
        ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)',
      })
    );
    return structuredClone(record);
  }

  getContacts(): ContactLeadRecord[] {
    this.assertInitialized();
    return this.state.contacts.map((c) => structuredClone(c));
  }

  addNewsletter(email: string, locale: 'fr' | 'ar'): NewsletterSubscriber {
    this.assertInitialized();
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
    this.state.newsletter.push(record);
    const pk = DYNAMO_PK.newsletter(record.id);
    this.versions.set(this.itemKey(pk, DYNAMO_SK.META), 1);
    this.enqueue('addNewsletter', () =>
      this.client.put({
        TableName: this.tableName,
        Item: {
          PK: pk,
          SK: DYNAMO_SK.META,
          entityType: 'NEWSLETTER',
          emailLower: email.toLowerCase(),
          createdAt: record.createdAt,
          version: 1,
          data: structuredClone(record),
        },
        ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)',
      })
    );
    return structuredClone(record);
  }

  updateLot(lotId: string, patch: Partial<PublicLot>): PublicLot | undefined {
    this.assertInitialized();
    const idx = this.state.lots.findIndex((l) => l.id === lotId);
    if (idx === -1) return undefined;
    const updated: PublicLot = {
      ...this.state.lots[idx],
      ...structuredClone(patch),
      id: this.state.lots[idx].id,
    };
    this.state.lots[idx] = updated;
    this.putVersioned('updateLot', DYNAMO_PK.lot(lotId), DYNAMO_SK.META, 'LOT', updated);
    return structuredClone(updated);
  }

  updateOuvrage(ouvrageId: string, patch: Partial<OuvrageRecord>): OuvrageRecord | undefined {
    this.assertInitialized();
    const idx = this.state.ouvrages.findIndex((o) => o.id === ouvrageId);
    if (idx === -1) return undefined;
    const updated: OuvrageRecord = {
      ...this.state.ouvrages[idx],
      ...structuredClone(patch),
      id: this.state.ouvrages[idx].id,
    };
    this.state.ouvrages[idx] = updated;
    this.putVersioned(
      'updateOuvrage',
      DYNAMO_PK.ouvrage(ouvrageId),
      DYNAMO_SK.META,
      'OUVRAGE',
      updated
    );
    return structuredClone(updated);
  }

  upsertRealization(input: Omit<PublicRealization, 'id'> & { id?: string }): PublicRealization {
    this.assertInitialized();
    const id = input.id || `real_${crypto.randomUUID().slice(0, 10)}`;
    const record: PublicRealization = { ...structuredClone(input), id };
    const idx = this.state.realizations.findIndex((r) => r.id === id);
    if (idx !== -1) {
      this.state.realizations[idx] = record;
    } else {
      this.state.realizations.push(record);
    }
    this.putVersioned(
      'upsertRealization',
      DYNAMO_PK.realization(id),
      DYNAMO_SK.META,
      'REALIZATION',
      record
    );
    return structuredClone(record);
  }

  deleteRealization(id: string): boolean {
    this.assertInitialized();
    const before = this.state.realizations.length;
    this.state.realizations = this.state.realizations.filter((r) => r.id !== id);
    if (this.state.realizations.length === before) return false;

    const pk = DYNAMO_PK.realization(id);
    this.versions.delete(this.itemKey(pk, DYNAMO_SK.META));
    this.enqueue('deleteRealization', () =>
      this.client.delete({ TableName: this.tableName, Key: { PK: pk, SK: DYNAMO_SK.META } })
    );
    return true;
  }

  updateSettings(patch: Partial<PublicSettings>): PublicSettings {
    this.assertInitialized();
    const updated: PublicSettings = { ...this.state.settings, ...structuredClone(patch) };
    this.state.settings = updated;
    this.putVersioned('updateSettings', DYNAMO_PK.SETTINGS, DYNAMO_SK.PUBLIC, 'SETTINGS', updated);
    return structuredClone(updated);
  }

  upsertMaterial(input: Omit<MaterialReference, 'id'> & { id?: string }): MaterialReference {
    this.assertInitialized();
    const id = input.id || `mat_${crypto.randomUUID().slice(0, 10)}`;
    const record: MaterialReference = {
      ...structuredClone(input),
      id,
      datasheetUrl: input.datasheetUrl?.trim() ? input.datasheetUrl.trim() : undefined,
    };
    const idx = this.state.materials.findIndex((m) => m.id === id);
    if (idx !== -1) {
      this.state.materials[idx] = record;
    } else {
      this.state.materials.push(record);
    }
    this.putVersioned('upsertMaterial', DYNAMO_PK.material(id), DYNAMO_SK.META, 'MATERIAL', record);
    return structuredClone(record);
  }

  deleteMaterial(id: string): boolean {
    this.assertInitialized();
    const before = this.state.materials.length;
    this.state.materials = this.state.materials.filter((m) => m.id !== id);
    if (this.state.materials.length === before) return false;

    const pk = DYNAMO_PK.material(id);
    this.versions.delete(this.itemKey(pk, DYNAMO_SK.META));
    this.enqueue('deleteMaterial', () =>
      this.client.delete({ TableName: this.tableName, Key: { PK: pk, SK: DYNAMO_SK.META } })
    );
    return true;
  }

  upsertPartner(input: Omit<PartnerSupplier, 'id'> & { id?: string }): PartnerSupplier {
    this.assertInitialized();
    const id = input.id || `prt_${crypto.randomUUID().slice(0, 10)}`;
    const record: PartnerSupplier = {
      ...structuredClone(input),
      id,
      websiteUrl: input.websiteUrl?.trim() ? input.websiteUrl.trim() : undefined,
    };
    const idx = this.state.partners.findIndex((p) => p.id === id);
    if (idx !== -1) {
      this.state.partners[idx] = record;
    } else {
      this.state.partners.push(record);
    }
    this.putVersioned('upsertPartner', DYNAMO_PK.partner(id), DYNAMO_SK.META, 'PARTNER', record);
    return structuredClone(record);
  }

  deletePartner(id: string): boolean {
    this.assertInitialized();
    const before = this.state.partners.length;
    this.state.partners = this.state.partners.filter((p) => p.id !== id);
    if (this.state.partners.length === before) return false;

    const pk = DYNAMO_PK.partner(id);
    this.versions.delete(this.itemKey(pk, DYNAMO_SK.META));
    this.enqueue('deletePartner', () =>
      this.client.delete({ TableName: this.tableName, Key: { PK: pk, SK: DYNAMO_SK.META } })
    );
    return true;
  }

  /**
   * Strict append-only audit log: every entry is written as an immutable DynamoDB
   * item guarded by attribute_not_exists(PK) AND attribute_not_exists(SK).
   * In-memory cache retains the latest AUDIT_LOG_CACHE_LIMIT entries.
   */
  appendAuditLog(entry: Omit<AuditLogRecord, 'id' | 'createdAt'>): AuditLogRecord {
    this.assertInitialized();
    const record = buildAuditLogRecord(entry);
    this.state.auditLogs.unshift(record);
    if (this.state.auditLogs.length > AUDIT_LOG_CACHE_LIMIT) {
      this.state.auditLogs = this.state.auditLogs.slice(0, AUDIT_LOG_CACHE_LIMIT);
    }
    this.enqueue('appendAuditLog', () =>
      this.client.put({
        TableName: this.tableName,
        Item: {
          PK: DYNAMO_PK.AUDIT_LOG,
          SK: DYNAMO_SK.audit(record.createdAt, record.id),
          entityType: 'AUDIT_LOG',
          createdAt: record.createdAt,
          data: structuredClone(record),
        },
        ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)',
      })
    );
    return structuredClone(record);
  }

  getAuditLogs(): AuditLogRecord[] {
    this.assertInitialized();
    return this.state.auditLogs.map((entry) => structuredClone(entry));
  }

  /**
   * Atomically persists batch job and all associated documents via TransactWrite.
   */
  saveDocumentBatch(docs: StoredDocumentRecord[], job: DocumentBatchJob): void {
    this.assertInitialized();
    const clonedDocs = docs.map((d) => structuredClone(d));
    const clonedJob = structuredClone(job);
    this.state.documents.unshift(...clonedDocs);
    this.state.documentJobs.unshift(clonedJob);

    const txItems: DynamoTransactItem[] = [
      {
        Put: {
          TableName: this.tableName,
          Item: {
            PK: DYNAMO_PK.docJob(clonedJob.batchId),
            SK: DYNAMO_SK.META,
            entityType: 'DOCUMENT_JOB',
            batchId: clonedJob.batchId,
            createdAt: clonedJob.createdAt,
            updatedAt: clonedJob.updatedAt,
            version: 1,
            data: structuredClone(clonedJob),
          },
          ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)',
        },
      },
      ...clonedDocs.map((doc) => ({
        Put: {
          TableName: this.tableName,
          Item: {
            PK: DYNAMO_PK.doc(doc.id),
            SK: DYNAMO_SK.META,
            entityType: 'DOCUMENT',
            batchId: doc.batchId,
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt,
            version: 1,
            data: structuredClone(doc),
          },
          ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)',
        },
      })),
    ];

    this.versions.set(this.itemKey(DYNAMO_PK.docJob(clonedJob.batchId), DYNAMO_SK.META), 1);
    for (const doc of clonedDocs) {
      this.versions.set(this.itemKey(DYNAMO_PK.doc(doc.id), DYNAMO_SK.META), 1);
    }

    this.enqueue('saveDocumentBatch', () => this.runTransact(txItems));
  }

  getDocumentById(id: string): StoredDocumentRecord | undefined {
    this.assertInitialized();
    const found = this.state.documents.find((d) => d.id === id);
    return found ? structuredClone(found) : undefined;
  }

  getDocumentsByBatch(batchId: string): StoredDocumentRecord[] {
    this.assertInitialized();
    return this.state.documents
      .filter((d) => d.batchId === batchId)
      .map((d) => structuredClone(d));
  }

  getBatchJob(batchId: string): DocumentBatchJob | undefined {
    this.assertInitialized();
    const found = this.state.documentJobs.find((j) => j.batchId === batchId);
    return found ? structuredClone(found) : undefined;
  }

  updateBatchStatus(
    batchId: string,
    status: DocumentParseStatus,
    extraction?: DocumentExtractionResult,
    error?: string
  ): void {
    this.assertInitialized();
    const now = new Date().toISOString();
    const txItems: DynamoTransactItem[] = [];

    const job = this.state.documentJobs.find((j) => j.batchId === batchId);
    if (job) {
      job.status = status;
      job.extraction = extraction ? structuredClone(extraction) : undefined;
      job.error = error;
      job.updatedAt = now;
      const pk = DYNAMO_PK.docJob(batchId);
      const { expected, next } = this.nextVersion(pk, DYNAMO_SK.META);
      txItems.push({
        Put: {
          TableName: this.tableName,
          Item: {
            PK: pk,
            SK: DYNAMO_SK.META,
            entityType: 'DOCUMENT_JOB',
            batchId,
            createdAt: job.createdAt,
            updatedAt: now,
            version: next,
            data: structuredClone(job),
          },
          ...(expected !== undefined
            ? {
                ConditionExpression: 'attribute_not_exists(#v) OR #v = :expected',
                ExpressionAttributeNames: { '#v': 'version' },
                ExpressionAttributeValues: { ':expected': expected },
              }
            : {}),
        },
      });
    }

    for (const doc of this.state.documents) {
      if (doc.batchId === batchId) {
        doc.parseStatus = status;
        doc.extraction = extraction ? structuredClone(extraction) : undefined;
        doc.error = error;
        doc.updatedAt = now;
        const pk = DYNAMO_PK.doc(doc.id);
        const { expected, next } = this.nextVersion(pk, DYNAMO_SK.META);
        txItems.push({
          Put: {
            TableName: this.tableName,
            Item: {
              PK: pk,
              SK: DYNAMO_SK.META,
              entityType: 'DOCUMENT',
              batchId,
              createdAt: doc.createdAt,
              updatedAt: now,
              version: next,
              data: structuredClone(doc),
            },
            ...(expected !== undefined
              ? {
                  ConditionExpression: 'attribute_not_exists(#v) OR #v = :expected',
                  ExpressionAttributeNames: { '#v': 'version' },
                  ExpressionAttributeValues: { ':expected': expected },
                }
              : {}),
          },
        });
      }
    }

    if (txItems.length > 0) {
      this.enqueue('updateBatchStatus', () => this.runTransact(txItems));
    }
  }

  getAllPublicDocuments(): PublicDocumentRecord[] {
    this.assertInitialized();
    return this.state.documents.map(({ accessToken: _t, storageKey: _k, ...pub }) =>
      structuredClone(pub)
    );
  }

  getProjects(): DiagnosticProject[] {
    this.assertInitialized();
    return this.state.projects.map((p) => structuredClone(p));
  }

  getProjectsForClient(email: string): DiagnosticProject[] {
    this.assertInitialized();
    const clean = email.trim().toLowerCase();
    return this.state.projects
      .filter((p) => p.clientEmail.toLowerCase() === clean)
      .map((p) => structuredClone(p));
  }

  getProjectById(id: string): DiagnosticProject | undefined {
    this.assertInitialized();
    const found = this.state.projects.find((p) => p.id === id);
    return found ? structuredClone(found) : undefined;
  }

  getProjectByQuoteId(quoteId: string): DiagnosticProject | undefined {
    this.assertInitialized();
    const found = this.state.projects.find((p) => p.quoteId === quoteId);
    return found ? structuredClone(found) : undefined;
  }

  getPublicProjectByReference(reference: string, token: string): DiagnosticProject | undefined {
    this.assertInitialized();
    const project = this.state.projects.find((p) => p.reference === reference);
    if (!project) return undefined;
    return safeTokenMatch(token, project.publicPortalToken) ? structuredClone(project) : undefined;
  }

  /**
   * Atomically converts a quote to a DiagnosticProject inside a single
   * DynamoDB TransactWrite (put project + accept quote + increment counter).
   */
  convertQuoteToProject(quoteId: string): DiagnosticProject | undefined {
    this.assertInitialized();
    const existing = this.getProjectByQuoteId(quoteId);
    if (existing) return existing;

    const quote = this.state.quotes.find((q) => q.id === quoteId);
    if (!quote) return undefined;

    this.state.projectSeq += 1;
    const nextSeq = this.state.projectSeq;
    const project = buildDiagnosticProjectFromQuote(quote, nextSeq, this.state.lots);
    quote.status = 'ACCEPTED';
    quote.updatedAt = project.createdAt;
    this.state.projects.unshift(project);

    const projectPk = DYNAMO_PK.project(project.id);
    const quotePk = DYNAMO_PK.quote(quote.id);
    const quoteVersion = this.nextVersion(quotePk, DYNAMO_SK.META);
    this.versions.set(this.itemKey(projectPk, DYNAMO_SK.META), 1);

    const txItems: DynamoTransactItem[] = [
      {
        Update: {
          TableName: this.tableName,
          Key: { PK: DYNAMO_PK.COUNTER_PROJECT, SK: DYNAMO_SK.SEQ },
          UpdateExpression: 'SET #et = :et, #seq = :seq',
          ExpressionAttributeNames: { '#et': 'entityType', '#seq': 'seq' },
          ExpressionAttributeValues: { ':et': 'COUNTER_PROJECT', ':seq': nextSeq },
        },
      },
      {
        Put: {
          TableName: this.tableName,
          Item: {
            PK: projectPk,
            SK: DYNAMO_SK.META,
            entityType: 'PROJECT',
            reference: project.reference,
            quoteId: project.quoteId,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt,
            version: 1,
            data: structuredClone(project),
          },
          ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)',
        },
      },
      {
        Put: {
          TableName: this.tableName,
          Item: {
            PK: quotePk,
            SK: DYNAMO_SK.META,
            entityType: 'QUOTE',
            reference: quote.reference,
            createdAt: quote.createdAt,
            updatedAt: quote.updatedAt,
            version: quoteVersion.next,
            data: structuredClone(quote),
          },
          ...(quoteVersion.expected !== undefined
            ? {
                ConditionExpression: 'attribute_not_exists(#v) OR #v = :expected',
                ExpressionAttributeNames: { '#v': 'version' },
                ExpressionAttributeValues: { ':expected': quoteVersion.expected },
              }
            : {}),
        },
      },
    ];

    this.enqueue('convertQuoteToProject', () => this.runTransact(txItems));
    return structuredClone(project);
  }

  saveProject(updated: DiagnosticProject): DiagnosticProject {
    this.assertInitialized();
    const synced = normalizeProjectRecord(updated);
    const idx = this.state.projects.findIndex((p) => p.id === synced.id);
    if (idx !== -1) {
      this.state.projects[idx] = synced;
    } else {
      this.state.projects.unshift(synced);
    }
    this.putVersioned(
      'saveProject',
      DYNAMO_PK.project(synced.id),
      DYNAMO_SK.META,
      'PROJECT',
      synced,
      {
        reference: synced.reference,
        quoteId: synced.quoteId,
        createdAt: synced.createdAt,
        updatedAt: synced.updatedAt,
      }
    );
    return structuredClone(synced);
  }
}
