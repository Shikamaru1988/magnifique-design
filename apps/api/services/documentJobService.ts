import type { DocumentExtractionResult, PublicLot, StoredDocumentRecord } from '../../../packages/shared/types.ts';
import type { ObjectStorageAdapter } from './objectStorage.ts';
import type { ServerDataStore } from '../stores/store.ts';

export type DocumentAnalyzerFn = (
  docs: StoredDocumentRecord[],
  lotsCatalog: PublicLot[],
  uploadBaseDir?: string,
  readObjectBuffer?: (storageKey: string) => Promise<Buffer>
) => Promise<DocumentExtractionResult>;

export function classifyDocumentParseError(error: unknown): {
  safeError: string;
  status: number;
  detail: string;
} {
  const rawMessage = error instanceof Error ? error.message : String(error ?? 'DOCUMENT_PARSE_FAILED');
  const upper = rawMessage.toUpperCase();
  const status =
    error && typeof error === 'object' && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : 0;
  const safeError = upper.includes('GEMINI_API_KEY_MISSING')
    ? 'GEMINI_API_KEY_MISSING'
    : upper.includes('API_KEY_INVALID') || upper.includes('PERMISSION_DENIED') || status === 400 || status === 403
      ? 'GEMINI_API_KEY_INVALID'
      : upper.includes('429') || upper.includes('RESOURCE_EXHAUSTED') || status === 429
        ? 'GEMINI_QUOTA_EXCEEDED'
        : upper.includes('503') || upper.includes('UNAVAILABLE') || upper.includes('HIGH DEMAND') || status === 503
          ? 'GEMINI_SERVICE_UNAVAILABLE'
          : 'DOCUMENT_PARSE_FAILED';
  return { safeError, status, detail: rawMessage.slice(0, 180) };
}

export async function runDocumentBatchJob(
  store: ServerDataStore,
  batchId: string,
  analyzer: DocumentAnalyzerFn,
  objectStorage: ObjectStorageAdapter,
  uploadBaseDir?: string
): Promise<void> {
  const docs = store.getDocumentsByBatch(batchId);
  if (docs.length === 0) return;

  store.updateBatchStatus(batchId, 'PROCESSING');
  try {
    const extraction = await analyzer(
      docs,
      store.getPublicLots(),
      uploadBaseDir,
      (storageKey) => objectStorage.getObjectBuffer(storageKey)
    );
    store.updateBatchStatus(batchId, 'DONE', extraction);
  } catch (error) {
    const { safeError, status, detail } = classifyDocumentParseError(error);
    console.error(
      JSON.stringify({
        event: 'doc_parse_failed',
        batchId,
        error: safeError,
        status: status || undefined,
        detail,
      })
    );
    store.updateBatchStatus(batchId, 'FAILED', undefined, safeError);
  }
}

export function runDocumentBatchJobAsync(
  store: ServerDataStore,
  batchId: string,
  analyzer: DocumentAnalyzerFn,
  objectStorage: ObjectStorageAdapter,
  uploadBaseDir?: string
): void {
  setImmediate(() => {
    void runDocumentBatchJob(store, batchId, analyzer, objectStorage, uploadBaseDir);
  });
}
