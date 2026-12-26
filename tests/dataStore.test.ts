import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import {
  createDataStore,
  createDataStoreSync,
  resolveStorageDriver,
  type DataStore,
} from '../apps/api/stores/store.ts';
import { AwsDynamoStore } from '../apps/api/stores/awsDynamoStore.ts';
import type {
  DynamoClientAdapter,
  DynamoDeleteInput,
  DynamoItem,
  DynamoPutInput,
  DynamoScanInput,
  DynamoTransactItem,
  DynamoUpdateInput,
} from '../apps/api/stores/dynamoClient.ts';
import { JsonDataStore } from '../apps/api/stores/jsonStore.ts';
import type { AdminQuoteRecord } from '../packages/shared/types.ts';

function makeQuote(reference: string, overrides?: Partial<AdminQuoteRecord>): AdminQuoteRecord {
  const createdAt = '2026-12-20T10:00:00.000Z';
  return {
    id: `qt_${reference.replace(/[^a-zA-Z0-9]/g, '')}`,
    reference,
    publicToken: 'tok_0123456789abcdef0123456789abcdef',
    path: 'GUIDED',
    tier: 'L2',
    status: 'NEW',
    quoteKind: 'initial',
    validityDays: 30,
    validUntil: undefined,
    clientName: 'Client Test',
    clientEmail: 'client@example.ma',
    clientPhone: '+212600000000',
    clientCompany: 'Atlas Promotion',
    clientRole: 'PROMOTEUR',
    project: {
      projectNature: 'construction_neuve',
      buildingType: 'bureaux',
      progressStage: 'plans_prets',
      city: 'Casablanca',
      surfaceM2: 400,
      floors: 3,
      buildings: 1,
      supplyMode: 'SUPPLY_AND_LABOR',
      exposureZone: 'coastal_saline',
    },
    estimate: {
      lines: [
        {
          lineId: 'ln_1',
          lotId: 'habillage_exterieur_facade',
          designationFr: 'Bardage Alucobond A2',
          designationAr: 'تكسية ألوكوبوند A2',
          quantity: 200,
          unit: 'm2',
          supplyMode: 'SUPPLY_AND_LABOR',
          publicEstimateMin: 100000,
          publicEstimateMax: 120000,
          publicEstimateStatus: 'range',
        },
      ],
      publicMinHt: 100000,
      publicMaxHt: 120000,
      tvaMin: 20000,
      tvaMax: 24000,
      totalMinTtc: 120000,
      totalMaxTtc: 144000,
      eurMinTtc: 11200,
      eurMaxTtc: 13500,
      tier: 'L2',
      reviewHours: 48,
      supplyMode: 'SUPPLY_AND_LABOR',
      laborOnlyMultiplier: 1,
    },
    subtotalHt: 100000,
    tva: 20000,
    totalTtc: 120000,
    internalNotes: '',
    commercialAdjustmentPercent: 0,
    internalLines: [
      {
        lineId: 'ln_1',
        lotId: 'habillage_exterieur_facade',
        designationFr: 'Bardage Alucobond A2',
        quantity: 200,
        unit: 'm2',
        unitPriceHt: 500,
        lineHt: 100000,
        supplyMode: 'SUPPLY_AND_LABOR',
      },
    ],
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

/**
 * Faithful in-memory DynamoDB double enforcing attribute_not_exists and version
 * checks plus all-or-nothing TransactWrite semantics for contract verification.
 */
class FakeDynamoClient implements DynamoClientAdapter {
  readonly items = new Map<string, DynamoItem>();
  readonly auditHistory: DynamoItem[] = [];
  transactCalls = 0;
  failNextWrite = false;

  private k(pk: string, sk: string): string {
    return `${pk}\u0000${sk}`;
  }

  private checkCondition(
    existing: DynamoItem | undefined,
    condition?: string,
    values?: Record<string, unknown>
  ): void {
    if (!condition) return;
    if (condition.includes('attribute_not_exists(PK)') && existing) {
      const err = new Error('ConditionalCheckFailedException');
      err.name = 'ConditionalCheckFailedException';
      throw err;
    }
    if (condition.includes('#v = :expected') && existing) {
      const expected = values?.[':expected'];
      if (existing.version !== undefined && existing.version !== expected) {
        const err = new Error('ConditionalCheckFailedException');
        err.name = 'ConditionalCheckFailedException';
        throw err;
      }
    }
  }

  private applyPut(input: DynamoPutInput, map: Map<string, DynamoItem>): void {
    const key = this.k(input.Item.PK, input.Item.SK);
    const existing = map.get(key);
    this.checkCondition(existing, input.ConditionExpression, input.ExpressionAttributeValues);
    const stored = structuredClone(input.Item);
    map.set(key, stored);
    if (stored.entityType === 'AUDIT_LOG') {
      this.auditHistory.push(structuredClone(stored));
    }
  }

  private applyUpdate(
    input: DynamoUpdateInput,
    map: Map<string, DynamoItem>
  ): { Attributes?: Record<string, unknown> } {
    const key = this.k(input.Key.PK, input.Key.SK);
    const existing = map.get(key);
    this.checkCondition(existing, input.ConditionExpression, input.ExpressionAttributeValues);
    const next: DynamoItem = existing
      ? structuredClone(existing)
      : { PK: input.Key.PK, SK: input.Key.SK, entityType: String(input.ExpressionAttributeValues?.[':et'] ?? '') };

    if (input.UpdateExpression.includes('ADD #seq :inc')) {
      const inc = Number(input.ExpressionAttributeValues?.[':inc'] ?? 1);
      next.seq = Number(next.seq ?? 0) + inc;
    }
    if (input.UpdateExpression.includes('#seq = :seq')) {
      next.seq = Number(input.ExpressionAttributeValues?.[':seq'] ?? 0);
    }
    if (input.ExpressionAttributeValues?.[':et']) {
      next.entityType = String(input.ExpressionAttributeValues[':et']);
    }
    map.set(key, next);
    return { Attributes: { seq: next.seq } };
  }

  private applyDelete(input: DynamoDeleteInput, map: Map<string, DynamoItem>): void {
    map.delete(this.k(input.Key.PK, input.Key.SK));
  }

  async put(input: DynamoPutInput): Promise<void> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error('SIMULATED_DYNAMO_PUT_FAILURE');
    }
    this.applyPut(input, this.items);
  }

  async update(input: DynamoUpdateInput): Promise<{ Attributes?: Record<string, unknown> }> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error('SIMULATED_DYNAMO_UPDATE_FAILURE');
    }
    return this.applyUpdate(input, this.items);
  }

  async delete(input: DynamoDeleteInput): Promise<void> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error('SIMULATED_DYNAMO_DELETE_FAILURE');
    }
    this.applyDelete(input, this.items);
  }

  async scan(_input: DynamoScanInput) {
    return { Items: Array.from(this.items.values()).map((i) => structuredClone(i)) };
  }

  async transactWrite(items: DynamoTransactItem[]): Promise<void> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error('SIMULATED_DYNAMO_TX_FAILURE');
    }
    this.transactCalls += 1;
    const staging = new Map<string, DynamoItem>();
    for (const [k, v] of this.items.entries()) {
      staging.set(k, structuredClone(v));
    }
    for (const op of items) {
      if (op.Put) this.applyPut(op.Put, staging);
      else if (op.Update) this.applyUpdate(op.Update, staging);
      else if (op.Delete) this.applyDelete(op.Delete, staging);
    }
    this.items.clear();
    for (const [k, v] of staging.entries()) {
      this.items.set(k, v);
    }
  }
}

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function createTempJsonStore(): { store: JsonDataStore; filePath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-store-test-'));
  tempDirs.push(dir);
  const filePath = path.join(dir, 'store.json');
  return { store: new JsonDataStore(filePath), filePath };
}

describe('DataStore driver resolution & factory', () => {
  it('defaults to json and rejects invalid STORAGE_DRIVER values', () => {
    expect(resolveStorageDriver(undefined)).toBe('json');
    expect(resolveStorageDriver('json')).toBe('json');
    expect(resolveStorageDriver('dynamodb')).toBe('dynamodb');
    expect(() => resolveStorageDriver('sqlite')).toThrow(/INVALID_STORAGE_DRIVER/);
    expect(() => createDataStoreSync({ driver: 'dynamodb' })).toThrow(/ASYNC_INIT_REQUIRED/);
  });

  it('swaps cleanly between JsonDataStore and AwsDynamoStore via createDataStore', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-factory-test-'));
    tempDirs.push(dir);
    const jsonStore = await createDataStore({
      driver: 'json',
      storePath: path.join(dir, 'store.json'),
    });
    expect(jsonStore.driver).toBe('json');

    const fakeClient = new FakeDynamoClient();
    const dynamoStore = await createDataStore({
      driver: 'dynamodb',
      dynamoClient: fakeClient,
      dynamoTableName: 'magnifique-test',
    });
    expect(dynamoStore.driver).toBe('dynamodb');
    expect(fakeClient.items.size).toBeGreaterThan(0);
  });
});

describe('Shared DataStore contract parity (JSON & DynamoDB)', () => {
  const runContract = (label: string, setup: () => Promise<{ store: DataStore; fake?: FakeDynamoClient }>) => {
    it(`${label}: enforces quoteKind/parentQuoteRef, validityDays/validUntil, siteReserves, conversion, and audit append`, async () => {
      const { store, fake } = await setup();

      // 1. Reject amendment without parentQuoteRef
      expect(() =>
        store.saveQuote(makeQuote('MD-2026-0001', { quoteKind: 'amendment', parentQuoteRef: '' }))
      ).toThrow(/PARENT_QUOTE_REF_REQUIRED/);

      // 2. Persist initial quote (auto-strips stale parentQuoteRef & computes validUntil)
      const ref1 = store.nextQuoteReference();
      const savedInitial = store.saveQuote(
        makeQuote(ref1, {
          id: 'qt_initial',
          quoteKind: 'initial',
          parentQuoteRef: 'SHOULD-BE-STRIPPED',
          validityDays: 45,
          validUntil: undefined,
        })
      );
      expect(savedInitial.parentQuoteRef).toBeUndefined();
      expect(savedInitial.validityDays).toBe(45);
      expect(savedInitial.validUntil).toBeDefined();
      expect(savedInitial.estimate.validityDays).toBe(45);

      // 3. Persist valid amendment referencing parent quote
      const ref2 = store.nextQuoteReference();
      const savedAmendment = store.saveQuote(
        makeQuote(ref2, {
          id: 'qt_amendment',
          quoteKind: 'amendment',
          parentQuoteRef: `  ${ref1}  `,
          validityDays: 15,
        })
      );
      expect(savedAmendment.quoteKind).toBe('amendment');
      expect(savedAmendment.parentQuoteRef).toBe(ref1);
      expect(savedAmendment.validityDays).toBe(15);

      // 4. Atomic conversion to DiagnosticProject + idempotency
      const project = store.convertQuoteToProject('qt_initial');
      expect(project).toBeDefined();
      expect(project!.quoteId).toBe('qt_initial');
      expect(store.getQuoteById('qt_initial')?.status).toBe('ACCEPTED');
      expect(store.convertQuoteToProject('qt_initial')?.id).toBe(project!.id);

      // 5. Preserve siteReserves + defensive clone immutability
      const withReserves = store.saveProject({
        ...project!,
        siteReserves: [
          {
            id: 'res_1',
            zone: 'Façade Nord R+2',
            lotId: 'habillage_exterieur_facade',
            description: 'Joint vertical à reprendre',
            status: 'open',
            createdAt: '2026-12-21T08:00:00.000Z',
          },
        ],
      });
      withReserves.siteReserves![0].description = 'MUTATED_BY_CALLER';
      const reloaded = store.getProjectById(project!.id);
      expect(reloaded?.siteReserves).toHaveLength(1);
      expect(reloaded?.siteReserves?.[0].description).toBe('Joint vertical à reprendre');

      // 6. Append-only audit log (never overwrites prior entries)
      const a1 = store.appendAuditLog({
        actorUid: 'u1',
        actorEmail: 'admin@magnifiquedesign.ma',
        action: 'TEST_A1',
        entityType: 'Quote',
        entityId: ref1,
        summary: 'Premier événement',
      });
      const a2 = store.appendAuditLog({
        actorUid: 'u1',
        actorEmail: 'admin@magnifiquedesign.ma',
        action: 'TEST_A2',
        entityType: 'Quote',
        entityId: ref2,
        summary: 'Deuxième événement',
      });
      expect(a1.id).not.toBe(a2.id);
      expect(store.getAuditLogs().map((l) => l.action).slice(0, 2)).toEqual(['TEST_A2', 'TEST_A1']);

      await store.flush();

      if (fake) {
        expect(fake.transactCalls).toBeGreaterThanOrEqual(1);
        expect(fake.auditHistory).toHaveLength(2);

        // Verify re-hydration from DynamoDB preserves all records & invariants
        const secondInstance = new AwsDynamoStore({
          client: fake,
          tableName: 'magnifique-test',
        });
        await secondInstance.init();
        expect(secondInstance.getQuoteById('qt_amendment')?.parentQuoteRef).toBe(ref1);
        expect(secondInstance.getProjectById(project!.id)?.siteReserves?.[0].zone).toBe(
          'Façade Nord R+2'
        );
        expect(secondInstance.getAuditLogs()).toHaveLength(2);
      }
    });
  };

  runContract('JsonDataStore', async () => {
    const { store } = createTempJsonStore();
    await store.init();
    return { store };
  });

  runContract('AwsDynamoStore', async () => {
    const fake = new FakeDynamoClient();
    const store = new AwsDynamoStore({ client: fake, tableName: 'magnifique-test' });
    await store.init();
    return { store, fake };
  });
});

describe('JsonDataStore durability & AwsDynamoStore route swap without route changes', () => {
  it('backs up corrupt JSON file and refuses to overwrite it silently', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-corrupt-test-'));
    tempDirs.push(dir);
    const filePath = path.join(dir, 'store.json');
    fs.writeFileSync(filePath, '{ not valid json', 'utf-8');

    expect(() => new JsonDataStore(filePath)).toThrow(/CORRUPT_STORE_FILE/);
    const files = fs.readdirSync(dir);
    expect(files.some((f) => f.startsWith('store.json.corrupt-'))).toBe(true);
    expect(fs.readFileSync(filePath, 'utf-8')).toBe('{ not valid json');
  });

  it('serves Express routes backed by AwsDynamoStore without modifying server/routes/*', async () => {
    const fake = new FakeDynamoClient();
    const dynamoStore = await createDataStore({
      driver: 'dynamodb',
      dynamoClient: fake,
      dynamoTableName: 'magnifique-routes-test',
    });

    const app = createApp({ store: dynamoStore, disableRateLimit: true });

    const lotsRes = await request(app).get('/api/v1/lots');
    expect(lotsRes.status).toBe(200);
    expect(lotsRes.body.lots.length).toBeGreaterThanOrEqual(11);

    const quoteRes = await request(app)
      .post('/api/v1/quotes')
      .send({
        path: 'GUIDED',
        clientName: 'Architecte Dynamo',
        clientEmail: 'archi@example.ma',
        clientPhone: '+212611223344',
        clientCompany: 'Studio Casa',
        clientRole: 'ARCHITECTE',
        quoteKind: 'initial',
        validityDays: 30,
        project: {
          projectNature: 'construction_neuve',
          buildingType: 'bureaux',
          progressStage: 'plans_prets',
          city: 'Casablanca',
          surfaceM2: 300,
          floors: 2,
          buildings: 1,
          supplyMode: 'SUPPLY_AND_LABOR',
        },
        lots: [
          {
            lotId: 'peinture',
            values: { surfaceMurs: 200, surfacePlafonds: 80, finition: 'satinee_lavable' },
          },
        ],
      });
    expect(quoteRes.status).toBe(201);
    expect(quoteRes.body.receipt.reference).toMatch(/^MD-\d{4}-0001$/);
    expect(quoteRes.body.receipt.quoteKind).toBe('initial');
    expect(quoteRes.body.receipt.validUntil).toBeDefined();

    await dynamoStore.flush();
    const persistedQuotes = Array.from(fake.items.values()).filter((i) => i.entityType === 'QUOTE');
    expect(persistedQuotes).toHaveLength(1);
  });

  it('surfaces DynamoDB write errors on flush()', async () => {
    const fake = new FakeDynamoClient();
    const store = new AwsDynamoStore({ client: fake, tableName: 'magnifique-err-test' });
    await store.init();

    fake.failNextWrite = true;
    store.appendAuditLog({
      actorUid: 'u1',
      actorEmail: 'admin@magnifiquedesign.ma',
      action: 'FAIL_TEST',
      entityType: 'System',
      entityId: 'sys',
      summary: 'Test erreur écriture',
    });

    await expect(store.flush()).rejects.toThrow(/DYNAMO_WRITE_FAILED/);
  });
});
