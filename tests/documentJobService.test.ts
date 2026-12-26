import { describe, expect, it } from 'vitest';
import { analyzeDocumentBatch } from '../apps/api/services/documentIntelligence.ts';
import {
  classifyDocumentParseError,
  runDocumentBatchJob,
  runDocumentBatchJobAsync,
} from '../apps/api/services/documentJobService.ts';
import type { ObjectStorageAdapter } from '../apps/api/services/objectStorage.ts';
import type { ServerDataStore } from '../apps/api/stores/store.ts';
import type { DocumentExtractionResult, StoredDocumentRecord } from '../packages/shared/types.ts';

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

  it('transitions batch status PROCESSING -> FAILED with GEMINI_SERVICE_UNAVAILABLE on 503', async () => {
    const updates: Array<{ status: string; error?: string }> = [];
    const doc = { id: 'doc_503', batchId: 'bat_503', storageKey: 'k503' } as StoredDocumentRecord;
    const store = {
      getDocumentsByBatch: () => [doc],
      getPublicLots: () => [],
      updateBatchStatus: (_id: string, status: string, _ext?: unknown, error?: string) => {
        updates.push({ status, error });
      },
    } as unknown as ServerDataStore;
    const storage = {
      getObjectBuffer: async () => Buffer.from('x'),
    } as unknown as ObjectStorageAdapter;

    await runDocumentBatchJob(
      store,
      'bat_503',
      async () => {
        const err = new Error('UNAVAILABLE') as Error & { status?: number };
        err.status = 503;
        throw err;
      },
      storage
    );

    expect(updates).toEqual([
      { status: 'PROCESSING', error: undefined },
      { status: 'FAILED', error: 'GEMINI_SERVICE_UNAVAILABLE' },
    ]);
  });

  it('completes with DONE and modelUsed=manual-fallback when GEMINI_API_KEY is missing', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const updates: Array<{ status: string; extraction?: DocumentExtractionResult }> = [];
      const doc = {
        id: 'doc_fb',
        batchId: 'bat_fb',
        fileName: 'plan.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 12,
        docType: 'PLAN_PDF',
        storageKey: 'doc_fb.pdf',
      } as StoredDocumentRecord;
      const store = {
        getDocumentsByBatch: () => [doc],
        getPublicLots: () => [],
        updateBatchStatus: (_id: string, status: string, extraction?: DocumentExtractionResult) => {
          updates.push({ status, extraction });
        },
      } as unknown as ServerDataStore;
      const storage = {
        getObjectBuffer: async () => Buffer.from('%PDF-1.4\n'),
      } as unknown as ObjectStorageAdapter;

      await runDocumentBatchJob(store, 'bat_fb', analyzeDocumentBatch, storage);

      expect(updates).toHaveLength(2);
      expect(updates[0].status).toBe('PROCESSING');
      expect(updates[1].status).toBe('DONE');
      expect(updates[1].extraction?.modelUsed).toBe('manual-fallback');
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });
});
