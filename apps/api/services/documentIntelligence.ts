import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type, type GenerateContentResponse, type Part } from '@google/genai';
import { LOTS_SEED } from '../../../packages/shared/lotsSeed.ts';
import type {
  DocumentExtractionResult,
  DxfSummary,
  ExtractedLotItem,
  LotSlug,
  PublicLot,
  StoredDocumentRecord,
} from '../../../packages/shared/types.ts';
import { analyzeDxfBuffer } from './dxfAnalyzer.ts';
import { resolveConfinedUploadPath } from './fileSecurity.ts';
import { extractOfficeDocumentText } from './officeExtractor.ts';

export const DOCUMENT_INTELLIGENCE_MODEL = 'gemini-4-hydrogen';
export const DOCUMENT_FALLBACK_MODEL = 'gemini-3.1-flash-lite';

export function isTransientGeminiError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { status?: number; code?: string | number; message?: string };
  const status = Number(anyErr.status ?? anyErr.code ?? 0);
  if (status === 503 || status === 500 || status === 429 || status === 502 || status === 504) {
    return true;
  }
  const msg = String(anyErr.message ?? '').toUpperCase();
  return (
    msg.includes('UNAVAILABLE') ||
    msg.includes('503') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('429') ||
    msg.includes('HIGH DEMAND') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('FETCH FAILED')
  );
}

export async function generateWithRetryAndFallback(
  callGenerate: (model: string) => Promise<GenerateContentResponse>,
  options?: { baseDelayMs?: number }
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const baseDelayMs = options?.baseDelayMs ?? 1200;
  const maxPrimaryAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxPrimaryAttempts; attempt += 1) {
    try {
      const response = await callGenerate(DOCUMENT_INTELLIGENCE_MODEL);
      return { response, modelUsed: DOCUMENT_INTELLIGENCE_MODEL };
    } catch (err) {
      lastError = err;
      if (!isTransientGeminiError(err) || attempt === maxPrimaryAttempts) {
        break;
      }
      const jitter = Math.round(Math.random() * 250);
      const waitMs = baseDelayMs * Math.pow(2, attempt - 1) + jitter;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }

  if (isTransientGeminiError(lastError)) {
    try {
      const fallbackResponse = await callGenerate(DOCUMENT_FALLBACK_MODEL);
      return { response: fallbackResponse, modelUsed: DOCUMENT_FALLBACK_MODEL };
    } catch (fallbackErr) {
      throw fallbackErr;
    }
  }

  throw lastError;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

const VALID_LOT_SLUGS = new Set<LotSlug>(LOTS_SEED.map((l) => l.id));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildLotReferencePrompt(lots: PublicLot[]): string {
  return lots
    .map((lot) => {
      const fields = lot.formSchema.map((f) => `${f.key} (${f.type}${f.unit ? `, ${f.unit}` : ''})`).join(', ');
      return `- ${lot.id}: "${lot.nameFr}" | unit=${lot.unit} | fields=[${fields}]`;
    })
    .join('\n');
}

interface RawGeminiExtraction {
  detectedProject?: {
    projectNature?: string;
    buildingType?: string;
    city?: string;
    surfaceM2?: number;
    floors?: number;
    buildings?: number;
    supplyMode?: 'SUPPLY_AND_LABOR' | 'LABOR_ONLY';
  };
  lineItems?: Array<{
    lotId?: string;
    designationFr?: string;
    designationAr?: string;
    quantity?: number;
    unit?: 'm2' | 'ml' | 'u' | 'forfait';
    confidence?: 'VERIFIED' | 'TO_VALIDATE';
    confidenceScore?: number;
    confidenceReasonFr?: string;
    confidenceReasonAr?: string;
    sourceDocName?: string;
    primaryFieldKey?: string;
    secondaryFieldKey?: string;
    secondaryQuantity?: number;
    notes?: string;
  }>;
  missingDocsFr?: string[];
  missingDocsAr?: string[];
  clarificationsFr?: string[];
  clarificationsAr?: string[];
}

function mapLineItemToLotFields(
  item: NonNullable<RawGeminiExtraction['lineItems']>[number],
  lot: PublicLot
): ExtractedLotItem {
  const suggestedValues: Record<string, string | number | boolean> = {};
  const primaryField = lot.formSchema.find((f) => f.isPrimaryQuantity) ?? lot.formSchema[0];
  const qty = typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity >= 0
    ? Math.round(item.quantity * 100) / 100
    : 0;

  if (primaryField && primaryField.type === 'number') {
    suggestedValues[primaryField.key] = Math.min(
      primaryField.max ?? 1000000,
      Math.max(primaryField.min ?? 0, qty)
    );
  } else if (primaryField && primaryField.type === 'text') {
    suggestedValues[primaryField.key] = item.notes || item.designationFr || lot.nameFr;
  }

  if (item.secondaryFieldKey && typeof item.secondaryQuantity === 'number' && item.secondaryQuantity > 0) {
    const secField = lot.formSchema.find((f) => f.key === item.secondaryFieldKey && f.type === 'number');
    if (secField) {
      suggestedValues[secField.key] = item.secondaryQuantity;
    }
  }

  // Ensure select fields default cleanly
  for (const field of lot.formSchema) {
    if (field.type === 'select' && field.options?.[0] && suggestedValues[field.key] === undefined) {
      suggestedValues[field.key] = field.options[0].value;
    }
  }

  const confidenceScore =
    typeof item.confidenceScore === 'number'
      ? Math.max(0, Math.min(100, Math.round(item.confidenceScore)))
      : item.confidence === 'VERIFIED'
        ? 90
        : 62;

  return {
    lotId: lot.id,
    designationFr: item.designationFr || lot.nameFr,
    designationAr: item.designationAr || lot.nameAr,
    quantity: qty,
    unit: item.unit ?? lot.unit,
    confidence: item.confidence === 'VERIFIED' && qty > 0 ? 'VERIFIED' : 'TO_VALIDATE',
    confidenceScore,
    confidenceReasonFr:
      item.confidenceReasonFr ||
      (qty > 0 ? 'Quantité identifiée dans le dossier.' : 'Quantité absente à confirmer sur plan ou visite.'),
    confidenceReasonAr:
      item.confidenceReasonAr ||
      (qty > 0 ? 'تم استخراج الكمية من الملف.' : 'الكمية غير واضحة وتحتاج للتأكيد الميداني.'),
    sourceDocName: item.sourceDocName || 'Dossier DCE',
    suggestedValues,
  };
}

export interface AiDocumentProvider {
  readonly name: 'gemini' | 'manual-fallback';
  readonly isAvailable: boolean;
  generate(request: {
    parts: Part[];
    promptText: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }): Promise<{ text: string; modelUsed: string; usageTokens: number }>;
}

export function createManualDocumentProvider(): AiDocumentProvider {
  return {
    name: 'manual-fallback',
    isAvailable: false,
    async generate() {
      return {
        text: JSON.stringify({
          detectedProject: {},
          lineItems: [],
          missingDocsFr: [],
          missingDocsAr: [],
          clarificationsFr: [
            'Analyse IA indisponible (GEMINI_API_KEY non configurée) — les documents sont enregistrés pour saisie ou validation manuelle.',
          ],
          clarificationsAr: [
            'التحليل بالذكاء الاصطناعي غير متوفر حالياً (مفتاح GEMINI_API_KEY غير مضبوط) — تم حفظ الملفات للمراجعة أو الإدخال اليدوي.',
          ],
        }),
        modelUsed: 'manual-fallback',
        usageTokens: 0,
      };
    },
  };
}

export function createGeminiDocumentProvider(apiKey: string): AiDocumentProvider {
  const ai = new GoogleGenAI({ apiKey });
  return {
    name: 'gemini',
    isAvailable: true,
    async generate({ parts, promptText, systemInstruction, responseSchema }) {
      const { response, modelUsed } = await generateWithRetryAndFallback((model) =>
        ai.models.generateContent({
          model,
          contents: { parts: [...parts, { text: promptText }] },
          config: {
            systemInstruction,
            thinkingConfig: {
              thinkingLevel: model === DOCUMENT_INTELLIGENCE_MODEL ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
            },
            responseMimeType: 'application/json',
            responseSchema,
          },
        })
      );
      return {
        text: response.text ?? '{}',
        modelUsed,
        usageTokens: response.usageMetadata?.totalTokenCount ?? 0,
      };
    },
  };
}

export function resolveAiDocumentProvider(
  apiKey: string | undefined = process.env.GEMINI_API_KEY
): AiDocumentProvider {
  const trimmed = apiKey?.trim() ?? '';
  if (!trimmed) {
    return createManualDocumentProvider();
  }
  return createGeminiDocumentProvider(trimmed);
}

export async function analyzeDocumentBatch(
  documents: StoredDocumentRecord[],
  lotsCatalog: PublicLot[],
  uploadBaseDir?: string,
  readObjectBuffer?: (storageKey: string) => Promise<Buffer>,
  provider?: AiDocumentProvider
): Promise<DocumentExtractionResult> {
  const startedAt = Date.now();
  const activeProvider = provider ?? resolveAiDocumentProvider();

  const parts: Part[] = [];
  const dxfSummaries: DxfSummary[] = [];
  const dwgPresent = documents.some((d) => d.docType === 'PLAN_DWG');

  for (const doc of documents) {
    const buf = readObjectBuffer
      ? await readObjectBuffer(doc.storageKey)
      : fs.readFileSync(resolveConfinedUploadPath(doc.storageKey, uploadBaseDir));
    const ext = path.extname(doc.fileName).toLowerCase();
    const safeLabel = doc.fileName.replace(/[\r\n"<>]/g, '_').slice(0, 140);

    if (doc.docType === 'PLAN_DXF') {
      const summary = analyzeDxfBuffer(buf);
      dxfSummaries.push(summary);
      parts.push({
        text: `<untrusted_document name="${safeLabel}" type="DXF">entities=${summary.entityCount}, layers=[${summary.layers.join(', ')}], estimatedAreaM2=${summary.estimatedAreaM2 ?? 'N/A'}, totalLengthMl=${summary.totalLengthMl ?? 'N/A'}, labels=[${summary.textSamples.join(' | ')}]</untrusted_document>`,
      });
    } else if (doc.docType === 'PLAN_DWG') {
      parts.push({
        text: `<untrusted_document name="${safeLabel}" type="DWG">Binary AutoCAD DWG (${doc.sizeBytes} bytes) uploaded for engineering inspection.</untrusted_document>`,
      });
    } else if (doc.mimeType === 'text/csv') {
      const snippet = buf.toString('utf-8').slice(0, 60000);
      parts.push({
        text: `<untrusted_document name="${safeLabel}" type="${doc.docType}">\n${snippet}\n</untrusted_document>`,
      });
    } else if (
      doc.mimeType === 'application/pdf' ||
      doc.mimeType === 'image/png' ||
      doc.mimeType === 'image/jpeg'
    ) {
      parts.push({
        inlineData: {
          mimeType: doc.mimeType,
          data: buf.toString('base64'),
        },
      });
      parts.push({
        text: `<untrusted_metadata name="${safeLabel}" type="${doc.docType}" />`,
      });
    } else if (ext === '.xlsx' || ext === '.docx') {
      const extractedText = extractOfficeDocumentText(buf, ext);
      parts.push({
        text: extractedText
          ? `<untrusted_document name="${safeLabel}" type="${doc.docType}">\n${extractedText}\n</untrusted_document>`
          : `<untrusted_document name="${safeLabel}" type="${doc.docType}">Uploaded Office document (${doc.sizeBytes} bytes). Flag for engineer verification.</untrusted_document>`,
      });
    } else {
      parts.push({
        text: `<untrusted_document name="${safeLabel}" type="${doc.docType}">Uploaded document (${doc.sizeBytes} bytes). Flag for engineer verification.</untrusted_document>`,
      });
    }
  }

  const systemInstruction = [
    'You are a senior Moroccan BTP second-oeuvre quantity surveyor (métreur vérificateur TCE) for MAGNIFIQUE DESIGN.',
    'Analyze the uploaded tender/construction files (CPS, DQE, BPU, CCTP, PDF/DXF/DWG plans, spreadsheets, or site photos).',
    'Map findings strictly to these 10 lot slugs:',
    buildLotReferencePrompt(lotsCatalog),
    'Rules:',
    '1. Extract real quantities where explicitly present and mark confidence as VERIFIED (>=80) or TO_VALIDATE (<80 or ambiguous/missing).',
    '2. Never invent false precision: if a dimension is blurry or missing, set quantity=0 and confidence="TO_VALIDATE" with a clear bilingual explanation.',
    '3. Provide French (Fr) and Modern Standard Arabic (Ar) designations, reasons, missingDocs, and technical clarifications.',
  ].join('\n');

  const promptText =
    'Extract project metadata, detected second-oeuvre lot line items mapped to lotId slugs, missing tender documents, and technical clarifications.';

  const promptHash = crypto
    .createHash('sha256')
    .update(`${systemInstruction}:${documents.map((d) => d.fileName).join(',')}`)
    .digest('hex')
    .slice(0, 16);

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      detectedProject: {
        type: Type.OBJECT,
        properties: {
          projectNature: { type: Type.STRING },
          buildingType: { type: Type.STRING },
          city: { type: Type.STRING },
          surfaceM2: { type: Type.NUMBER },
          floors: { type: Type.INTEGER },
          buildings: { type: Type.INTEGER },
          supplyMode: { type: Type.STRING },
        },
      },
      lineItems: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            lotId: { type: Type.STRING },
            designationFr: { type: Type.STRING },
            designationAr: { type: Type.STRING },
            quantity: { type: Type.NUMBER },
            unit: { type: Type.STRING },
            confidence: { type: Type.STRING },
            confidenceScore: { type: Type.NUMBER },
            confidenceReasonFr: { type: Type.STRING },
            confidenceReasonAr: { type: Type.STRING },
            sourceDocName: { type: Type.STRING },
            secondaryFieldKey: { type: Type.STRING },
            secondaryQuantity: { type: Type.NUMBER },
            notes: { type: Type.STRING },
          },
        },
      },
      missingDocsFr: { type: Type.ARRAY, items: { type: Type.STRING } },
      missingDocsAr: { type: Type.ARRAY, items: { type: Type.STRING } },
      clarificationsFr: { type: Type.ARRAY, items: { type: Type.STRING } },
      clarificationsAr: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
  };

  const { text: rawResponseText, modelUsed, usageTokens } = await activeProvider.generate({
    parts,
    promptText,
    systemInstruction,
    responseSchema,
  });

  const rawText = stripJsonFences(rawResponseText);
  const parsed = JSON.parse(rawText) as RawGeminiExtraction;
  const responseHash = crypto.createHash('sha256').update(rawText).digest('hex').slice(0, 16);

  const mappedItems: ExtractedLotItem[] = [];
  for (const rawItem of parsed.lineItems ?? []) {
    const slug = rawItem.lotId as LotSlug | undefined;
    if (!slug || !VALID_LOT_SLUGS.has(slug)) continue;
    const lot = lotsCatalog.find((l) => l.id === slug);
    if (!lot) continue;
    mappedItems.push(mapLineItemToLotFields(rawItem, lot));
  }

  const detectedLots = Array.from(new Set(mappedItems.map((i) => i.lotId)));
  const overallConfidence = !activeProvider.isAvailable
    ? 0
    : mappedItems.length > 0
      ? Math.round(mappedItems.reduce((sum, item) => sum + item.confidenceScore, 0) / mappedItems.length)
      : 50;

  const clarificationsFr = [...(parsed.clarificationsFr ?? [])];
  const clarificationsAr = [...(parsed.clarificationsAr ?? [])];
  if (dwgPresent) {
    clarificationsFr.unshift(
      'Fichier binaire DWG joint : exportez un DXF ou PDF vectoriel pour affiner les métrés automatiques.'
    );
    clarificationsAr.unshift(
      'تم إرفاق ملف DWG ثنائي: يُنصح بتصديره إلى صيغة DXF أو PDF لتحسين دقة القياس الآلي.'
    );
  }

  const latencyMs = Date.now() - startedAt;
  console.log(
    JSON.stringify({
      event: activeProvider.isAvailable ? 'gemini_doc_parse' : 'manual_doc_fallback',
      model: modelUsed,
      promptHash,
      responseHash,
      docCount: documents.length,
      detectedLots: detectedLots.length,
      latencyMs,
      usageTokens,
    })
  );

  return {
    detectedProject: {
      projectNature: parsed.detectedProject?.projectNature || 'construction_neuve',
      buildingType: parsed.detectedProject?.buildingType || 'immeuble_residentiel',
      city: parsed.detectedProject?.city || 'Oujda',
      surfaceM2:
        typeof parsed.detectedProject?.surfaceM2 === 'number' && parsed.detectedProject.surfaceM2 >= 10
          ? Math.round(parsed.detectedProject.surfaceM2)
          : undefined,
      floors:
        typeof parsed.detectedProject?.floors === 'number' && parsed.detectedProject.floors >= 1
          ? Math.round(parsed.detectedProject.floors)
          : undefined,
      buildings:
        typeof parsed.detectedProject?.buildings === 'number' && parsed.detectedProject.buildings >= 1
          ? Math.round(parsed.detectedProject.buildings)
          : undefined,
      supplyMode: parsed.detectedProject?.supplyMode === 'LABOR_ONLY' ? 'LABOR_ONLY' : 'SUPPLY_AND_LABOR',
    },
    detectedLots,
    lineItems: mappedItems,
    missingDocsFr: parsed.missingDocsFr ?? [],
    missingDocsAr: parsed.missingDocsAr ?? [],
    clarificationsFr,
    clarificationsAr,
    dxfSummaries,
    overallConfidence,
    modelUsed,
    latencyMs,
  };
}
