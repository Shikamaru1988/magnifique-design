import { describe, expect, it } from 'vitest';
import {
  classifyDocumentParseError,
  runDocumentBatchJobAsync,
} from '../apps/api/services/documentJobService.ts';
import type { ObjectStorageAdapter } from '../apps/api/services/objectStorage.ts';
import type { ServerDataStore } from '../apps/api/stores/store.ts';
import type { StoredDocumentRecord } from '../packages/shared/types.ts';

describe('documentJobService unit tests', () => {
  it('classifies upstream Gemini and generic errors safely', () => {
    expect(classifyDocumentParseError(new Error('GEMINI_API_KEY_MISSING')).safeError).toBe(
      'GEMINI_API_KEY_MISSING'
    );
    expect(classifyDocumentParseError({ status: 403, message: 'PERMISSION_DENIED' }).safeError).toBe(
      'GEMINI_API_KEY_INVALID'
    );
    expect(classifyDocumentParseError({ status: 429, message: 'RESOURCE_EXHAUSTED' }).safeError).toBe(
      'GEMINI_QUOTA_EXCEEDED'
    );
    expect(classifyDocumentParseError({ status: 503, message: 'UNAVAILABLE' }).safeError).toBe(
      'GEMINI_SERVICE_UNAVAILABLE'
    );
    expect(classifyDocumentParseError(new Error('unexpected failure')).safeError).toBe(
      'DOCUMENT_PARSE_FAILED'
    );
  });

  it('transitions batch status PENDING -> PROCESSING -> DONE on analyzer success', async () => {
    const statuses: string[] = [];
    const doc = { id: 'doc_1', batchId: 'bat_1', storageKey: 'k1' } as StoredDocumentRecord;
    const store = {
      getDocumentsByBatch: () => [doc],
      getPublicLots: () => [],
      updateBatchStatus: (_id: string, status: string) => {
        statuses.push(status);
      },
    } as unknown as ServerDataStore;
    const storage = {
      getObjectBuffer: async () => Buffer.from('x'),
    } as unknown as ObjectStorageAdapter;

    runDocumentBatchJobAsync(store, 'bat_1', async () => ({
      detectedProject: {},
      detectedLots: [],
      lineItems: [],
      dxfSummaries: [],
      missingDocsFr: [],
      missingDocsAr: [],
      clarificationsFr: [],
      clarificationsAr: [],
      overallConfidence: 95,
      modelUsed: 'stub',
      latencyMs: 1,
    }), storage);

    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(statuses).toEqual(['PROCESSING', 'DONE']);
  });
});
