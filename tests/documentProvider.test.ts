import { afterEach, describe, expect, it } from 'vitest';
import {
  analyzeDocumentBatch,
  resolveAiDocumentProvider,
} from '../apps/api/services/documentIntelligence.ts';
import { LOTS_SEED } from '../packages/shared/lotsSeed.ts';
import type { StoredDocumentRecord } from '../packages/shared/types.ts';

describe('AiDocumentProvider abstraction and manual fallback', () => {
  const origKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (origKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = origKey;
  });

  it('selects manual-fallback provider when GEMINI_API_KEY is missing', () => {
    delete process.env.GEMINI_API_KEY;
    const provider = resolveAiDocumentProvider();
    expect(provider.name).toBe('manual-fallback');
    expect(provider.isAvailable).toBe(false);
  });

  it('selects gemini provider when GEMINI_API_KEY is configured', () => {
    process.env.GEMINI_API_KEY = 'test-key-placeholder';
    const provider = resolveAiDocumentProvider();
    expect(provider.name).toBe('gemini');
    expect(provider.isAvailable).toBe(true);
  });

  it('returns deterministic degraded result without throwing when GEMINI_API_KEY is absent', async () => {
    delete process.env.GEMINI_API_KEY;
    const doc: StoredDocumentRecord = {
      id: 'doc_test',
      batchId: 'bat_test',
      accessToken: 'tok_test',
      fileName: 'plan.dxf',
      mimeType: 'application/dxf',
      sizeBytes: 32,
      docType: 'PLAN_DXF',
      storageKey: 'doc_test.dxf',
      storageProvider: 'local',
      sha256: '0'.repeat(64),
      deduplicated: false,
      parseStatus: 'PENDING',
      jobId: 'job_test',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = await analyzeDocumentBatch(
      [doc],
      LOTS_SEED,
      undefined,
      async () => Buffer.from('0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nEOF\n')
    );

    expect(result.modelUsed).toBe('manual-fallback');
    expect(result.overallConfidence).toBe(0);
    expect(result.dxfSummaries).toHaveLength(1);
    expect(result.clarificationsFr[0]).toMatch(/GEMINI_API_KEY/);
    expect(result.clarificationsAr[0]).toMatch(/GEMINI_API_KEY/);
  });
});
