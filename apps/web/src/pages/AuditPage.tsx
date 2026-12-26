import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertTriangle,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { ExtractionReportCard } from '../components/audit/ExtractionReportCard.tsx';
import { trackEvent } from '../lib/analytics.ts';
import { api } from '../lib/api.ts';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import { AppLink, useRouter } from '../lib/router.tsx';
import type {
  DocumentExtractionResult,
  DocumentParseStatus,
  DocumentType,
} from '../../../../packages/shared/types.ts';

interface QueuedFile {
  id: string;
  file: File;
  docType: DocumentType;
}

const DOC_TYPES: DocumentType[] = [
  'DQE',
  'CPS',
  'BPU',
  'CCTP',
  'PLAN_PDF',
  'PLAN_DXF',
  'PLAN_DWG',
  'SPREADSHEET',
  'PHOTO',
];

function guessDocType(fileName: string): DocumentType {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.dxf')) return 'PLAN_DXF';
  if (lower.endsWith('.dwg')) return 'PLAN_DWG';
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return 'PHOTO';
  }
  if (lower.endsWith('.csv') || lower.endsWith('.xlsx')) return 'SPREADSHEET';
  if (lower.includes('dqe')) return 'DQE';
  if (lower.includes('bpu')) return 'BPU';
  if (lower.includes('cps')) return 'CPS';
  if (lower.includes('cctp')) return 'CCTP';
  return 'PLAN_PDF';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AuditPage() {
  const { t } = useAppPreferences();
  const { navigate } = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [batchId, setBatchId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [jobStatus, setJobStatus] = useState<DocumentParseStatus | null>(null);
  const [extraction, setExtraction] = useState<DocumentExtractionResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next: QueuedFile[] = [];
    for (let i = 0; i < list.length; i += 1) {
      const f = list.item(i);
      if (!f) continue;
      if (f.size > 25 * 1024 * 1024) {
        setErrorMsg(`${f.name}: > 25 Mo`);
        continue;
      }
      next.push({
        id: `${f.name}-${f.size}-${Date.now()}-${i}`,
        file: f,
        docType: guessDocType(f.name),
      });
    }
    setQueuedFiles((prev) => [...prev, ...next].slice(0, 10));
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files);
    e.target.value = '';
  };

  const handleStartAnalysis = async () => {
    if (queuedFiles.length === 0) return;
    setUploading(true);
    setErrorMsg('');
    setExtraction(null);
    trackEvent('audit_upload_started', { fileCount: queuedFiles.length });
    try {
      const res = await api.uploadDocuments(
        queuedFiles.map((q) => ({ file: q.file, docType: q.docType }))
      );
      setBatchId(res.batchId);
      setAccessToken(res.accessToken);
      setJobStatus(res.status);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UPLOAD_FAILED';
      setErrorMsg(`${t('common.error')} (${code})`);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    if (!batchId || !accessToken) return;
    if (jobStatus === 'DONE' || jobStatus === 'FAILED') return;

    const timer = window.setInterval(() => {
      api
        .getDocumentBatchStatus(batchId, accessToken)
        .then((res) => {
          setJobStatus(res.status);
          if (res.extraction) {
            setExtraction(res.extraction);
          }
          if (res.error) {
            const errorKey =
              res.error === 'GEMINI_SERVICE_UNAVAILABLE'
                ? 'audit.errorUnavailable'
                : res.error === 'GEMINI_QUOTA_EXCEEDED'
                  ? 'audit.errorQuota'
                  : res.error === 'GEMINI_API_KEY_INVALID' || res.error === 'GEMINI_API_KEY_MISSING'
                    ? 'audit.errorApiKey'
                    : 'audit.failed';
            setErrorMsg(`${t(errorKey)} (${res.error})`);
          }
        })
        .catch(() => {
          // Retry on next poll tick
        });
    }, 1500);

    return () => window.clearInterval(timer);
  }, [batchId, accessToken, jobStatus, t]);

  const hasDwg = queuedFiles.some((f) => f.docType === 'PLAN_DWG');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 md:py-9 space-y-5">
      <div className="space-y-1.5 max-w-3xl">
        <span className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--md-accent)]">
          CPS · DQE · BPU · CCTP · PDF · DXF
        </span>
        <h1 className="font-display md-heading-page font-bold">
          {t('audit.title')}
        </h1>
        <p className="text-sm sm:text-base text-[var(--md-muted)] leading-relaxed">
          {t('audit.subtitle')}
        </p>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`p-5 sm:p-6 rounded-xl border-2 border-dashed transition-colors duration-150 bg-[var(--md-surface)] ${
          dragging
            ? 'border-[var(--md-accent)] bg-[var(--md-accent-soft)]'
            : 'border-[var(--md-border)]'
        }`}
      >
        <div className="flex flex-col items-center text-center space-y-2">
          <UploadCloud className="w-8 h-8 text-[var(--md-accent)]" aria-hidden="true" />
          <div className="font-display text-base font-semibold">{t('audit.dropzoneTitle')}</div>
          <p className="text-xs text-[var(--md-muted)] max-w-xl">
            {t('audit.dropzoneHint')}
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.dxf,.dwg,.csv,.xlsx,.docx"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-1 md-btn-secondary"
          >
            {t('audit.selectFiles')}
          </button>
        </div>

        {queuedFiles.length > 0 && (
          <div className="mt-6 pt-6 border-t border-[var(--md-border-subtle)] space-y-3">
            {queuedFiles.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[var(--md-canvas)] border border-[var(--md-border-subtle)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileSpreadsheet className="w-4 h-4 text-[var(--md-accent)] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{item.file.name}</div>
                    <div className="text-xs font-mono-tabular text-[var(--md-muted)]">
                      {formatFileSize(item.file.size)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={t('audit.docTypeLabel')}
                    value={item.docType}
                    onChange={(e) => {
                      const nextType = e.target.value as DocumentType;
                      setQueuedFiles((prev) =>
                        prev.map((q) => (q.id === item.id ? { ...q, docType: nextType } : q))
                      );
                    }}
                    className="px-2.5 py-1.5 text-xs rounded border border-[var(--md-border-subtle)] bg-[var(--md-surface)]"
                  >
                    {DOC_TYPES.map((dt) => (
                      <option key={dt} value={dt}>
                        {dt}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label="Retirer"
                    onClick={() =>
                      setQueuedFiles((prev) => prev.filter((q) => q.id !== item.id))
                    }
                    className="p-1.5 text-[var(--md-muted)] hover:text-[var(--md-error)]"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}

            {hasDwg && (
              <div
                role="status"
                className="p-3 rounded-lg border border-[var(--md-warning)]/50 bg-[var(--md-warning-soft)] text-xs text-[var(--md-warning)] flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('audit.dwgNote')}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <AppLink
                to="/configurateur"
                className="text-xs font-medium text-[var(--md-muted)] hover:underline"
              >
                {t('audit.goConfigurator')}
              </AppLink>
              <button
                type="button"
                disabled={uploading || jobStatus === 'PENDING' || jobStatus === 'PROCESSING'}
                onClick={handleStartAnalysis}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90 disabled:opacity-50"
              >
                {(uploading || jobStatus === 'PENDING' || jobStatus === 'PROCESSING') && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>{uploading ? t('audit.uploading') : t('audit.startAnalysis')}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-xl border border-[var(--md-error)]/50 bg-[var(--md-error-soft)] text-sm text-[var(--md-error)] flex flex-wrap items-center justify-between gap-3"
        >
          <span>{errorMsg}</span>
          {jobStatus === 'FAILED' && queuedFiles.length > 0 && !uploading && (
            <button
              type="button"
              onClick={handleStartAnalysis}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--md-error)] text-white hover:bg-[var(--md-error-hover)] shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('audit.retryAnalysis')}</span>
            </button>
          )}
        </div>
      )}

      {(jobStatus === 'PENDING' || jobStatus === 'PROCESSING') && (
        <div className="p-6 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] flex items-center gap-3 text-sm">
          <Loader2 className="w-5 h-5 text-[var(--md-accent)] animate-spin shrink-0" aria-hidden="true" />
          <span>{t('audit.processing')}</span>
        </div>
      )}

      {jobStatus === 'DONE' && extraction && (
        <ExtractionReportCard
          extraction={extraction}
          onLaunchHybrid={() =>
            navigate(
              `/configurateur?batch=${encodeURIComponent(batchId)}&token=${encodeURIComponent(accessToken)}`
            )
          }
        />
      )}
    </div>
  );
}
