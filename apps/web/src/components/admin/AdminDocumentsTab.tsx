import { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import type { PublicDocumentRecord } from '../../../../../packages/shared/types.ts';

interface AdminDocumentsTabProps {
  token: string;
  documents: PublicDocumentRecord[];
  onRefresh: () => void;
}

export function AdminDocumentsTab({ token, documents, onRefresh }: AdminDocumentsTabProps) {
  const { fmtDate, t } = useAppPreferences();
  const [busyId, setBusyId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleReparse = async (docId: string) => {
    setBusyId(docId);
    setErrorMsg('');
    try {
      await api.adminReparseDocument(token, docId);
      onRefresh();
    } catch {
      setErrorMsg(t('common.error'));
    } finally {
      setBusyId('');
    }
  };

  const handleDownload = async (doc: PublicDocumentRecord) => {
    setErrorMsg('');
    try {
      await api.adminDownloadDocument(token, doc.id, doc.fileName);
    } catch {
      setErrorMsg(t('common.error'));
    }
  };

  if (documents.length === 0) {
    return (
      <div className="p-8 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] text-sm text-[#5C606B] dark:text-[#9BA1AE]">
        {t('admin.noDocuments')}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-3 rounded-lg border border-[var(--md-error)] bg-[var(--md-error-soft)] text-xs text-[var(--md-error)]">
          {errorMsg}
        </div>
      )}

      {documents.map((doc) => (
        <div
          key={doc.id}
          className="p-5 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] flex flex-wrap items-center justify-between gap-4"
        >
          <div className="space-y-1 min-w-0">
            <div className="font-semibold text-sm truncate">{doc.fileName}</div>
            <div className="text-xs font-mono-tabular text-[#5C606B] dark:text-[#9BA1AE]">
              {doc.docType} · {(doc.sizeBytes / 1024).toFixed(1)} KB · {doc.parseStatus} · {doc.batchId} ·{' '}
              {fmtDate(doc.createdAt)}
            </div>
            {doc.extraction && (
              <div className="text-xs text-[var(--md-success)]">
                {doc.extraction.detectedLots.length} lots détectés · confiance {doc.extraction.overallConfidence}%
              </div>
            )}
            {doc.error && <div className="text-xs text-[var(--md-error)]">{doc.error}</div>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyId === doc.id}
              onClick={() => handleReparse(doc.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834] hover:border-[#9C5B25]"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('admin.reparseDoc')}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownload(doc)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('admin.downloadDoc')}</span>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
