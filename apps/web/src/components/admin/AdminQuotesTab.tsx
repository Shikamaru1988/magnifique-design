import { useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { syncQuoteToFirestore } from '../../lib/firebase.ts';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { generateQuotePdf } from '../../lib/pdfExport.ts';
import type {
  AdminQuoteRecord,
  DiagnosticProject,
  PublicSettings,
  QuoteKind,
  QuoteStatus,
} from '../../shared/types.ts';

interface AdminQuotesTabProps {
  token: string;
  adminUid: string;
  quotes: AdminQuoteRecord[];
  settings: PublicSettings;
  onUpdated: (quote: AdminQuoteRecord) => void;
  onConverted?: (project: DiagnosticProject) => void;
}

export function AdminQuotesTab({
  token,
  adminUid,
  quotes,
  settings,
  onUpdated,
  onConverted,
}: AdminQuotesTabProps) {
  const { fmtMoney, fmtDate, t } = useAppPreferences();
  const [selectedId, setSelectedId] = useState<string>(quotes[0]?.id ?? '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const active = quotes.find((q) => q.id === selectedId) ?? quotes[0];
  const [status, setStatus] = useState<QuoteStatus>(active?.status ?? 'NEW');
  const [notes, setNotes] = useState<string>(active?.internalNotes ?? '');
  const [adj, setAdj] = useState<number>(active?.commercialAdjustmentPercent ?? 0);
  const [quoteKind, setQuoteKind] = useState<QuoteKind>(active?.quoteKind ?? 'initial');
  const [parentQuoteRef, setParentQuoteRef] = useState<string>(active?.parentQuoteRef ?? '');
  const [validityDays, setValidityDays] = useState<number>(active?.validityDays ?? 30);

  const selectQuote = (q: AdminQuoteRecord) => {
    setSelectedId(q.id);
    setStatus(q.status);
    setNotes(q.internalNotes);
    setAdj(q.commercialAdjustmentPercent);
    setQuoteKind(q.quoteKind ?? 'initial');
    setParentQuoteRef(q.parentQuoteRef ?? '');
    setValidityDays(q.validityDays ?? 30);
    setFeedback('');
  };

  if (quotes.length === 0) {
    return (
      <div className="p-8 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] text-sm text-[#5C606B] dark:text-[#9BA1AE]">
        {t('admin.noQuotes')}
      </div>
    );
  }

  const handleSave = async () => {
    if (!active) return;
    setSaving(true);
    setFeedback('');
    try {
      const res = await api.adminUpdateQuote(token, active.id, {
        status,
        internalNotes: notes,
        commercialAdjustmentPercent: adj,
        quoteKind,
        ...(quoteKind === 'amendment' && parentQuoteRef.trim()
          ? { parentQuoteRef: parentQuoteRef.trim() }
          : {}),
        validityDays,
      });
      await syncQuoteToFirestore(res.quote, adminUid);
      onUpdated(res.quote);
      setFeedback(t('admin.saved'));
    } catch {
      setFeedback(t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 border border-[#E5E2DC] dark:border-[#232834] rounded-xl bg-white dark:bg-[#14171F] divide-y divide-[#E5E2DC] dark:divide-[#232834]">
        {quotes.map((q) => (
          <button
            key={q.id}
            type="button"
            onClick={() => selectQuote(q)}
            className={`w-full p-4 text-start transition-colors hover:bg-[#F8F7F4] dark:hover:bg-[#1C202B] ${
              active?.id === q.id ? 'bg-[#F8F7F4] dark:bg-[#1C202B]' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
              <span className="font-semibold text-[#9C5B25]">
                {q.reference}
                {q.quoteKind === 'amendment' ? ` · ${t('cfg.quoteKind.amendment')}` : ''}
              </span>
              <span>{q.status}</span>
            </div>
            <div className="text-sm font-semibold mt-1">{q.clientName}</div>
            <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE] font-mono-tabular">
              {q.project.city} · {fmtMoney(q.totalTtc, 'MAD')} · {fmtDate(q.createdAt)}
            </div>
          </button>
        ))}
      </div>

      {active && (
        <div className="lg:col-span-7 p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DC] dark:border-[#232834] pb-4">
            <div>
              <h2 className="font-display text-xl font-bold font-mono-tabular">{active.reference}</h2>
              <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">
                {active.clientName} · {active.clientEmail} · {active.clientPhone}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  setFeedback('');
                  try {
                    const res = await api.adminConvertQuoteToProject(token, active.id);
                    setFeedback(`${t('admin.convertedOk')} (${res.project.reference})`);
                    onConverted?.(res.project);
                  } catch {
                    setFeedback(t('common.error'));
                  } finally {
                    setSaving(false);
                  }
                }}
                className="px-3 py-2 text-xs font-semibold rounded-lg border border-[#9C5B25] text-[#9C5B25] hover:bg-[#9C5B25]/10"
              >
                {t('admin.convertToProject')}
              </button>
              <button
                type="button"
                onClick={() => generateQuotePdf(active, settings)}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834]"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PDF</span>
              </button>
            </div>
          </div>

          <div className="md:hidden space-y-2">
            {active.internalLines.map((line) => (
              <div
                key={line.lineId}
                className="p-3 rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12] space-y-1.5 text-xs"
              >
                <div className="font-medium text-[#17181C] dark:text-[#F2F2F0]">
                  {line.designationFr}
                </div>
                <div className="flex items-center justify-between gap-2 font-mono-tabular text-[#5C606B] dark:text-[#9BA1AE]">
                  <span>
                    {line.quantity} {line.unit} × {fmtMoney(line.unitPriceHt, 'MAD')}
                  </span>
                  <span className="font-semibold text-[#17181C] dark:text-[#F2F2F0]">
                    {fmtMoney(line.lineHt, 'MAD')}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E5E2DC] dark:border-[#232834] text-[#5C606B] dark:text-[#9BA1AE]">
                  <th className="py-2 text-start">Lot</th>
                  <th className="py-2 text-end">Qté</th>
                  <th className="py-2 text-end">PU HT</th>
                  <th className="py-2 text-end">Total HT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60 font-mono-tabular">
                {active.internalLines.map((line) => (
                  <tr key={line.lineId}>
                    <td className="py-2 font-sans">{line.designationFr}</td>
                    <td className="py-2 text-end">
                      {line.quantity} {line.unit}
                    </td>
                    <td className="py-2 text-end">{fmtMoney(line.unitPriceHt, 'MAD')}</td>
                    <td className="py-2 text-end">{fmtMoney(line.lineHt, 'MAD')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5E2DC] dark:border-[#232834]">
            <div className="space-y-1.5">
              <label htmlFor="adm-q-status" className="block text-xs font-medium">
                Statut
              </label>
              <select
                id="adm-q-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as QuoteStatus)}
                className="w-full px-3 min-h-[44px] py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              >
                <option value="NEW">NEW</option>
                <option value="REVIEWING">REVIEWING</option>
                <option value="SENT">SENT</option>
                <option value="ACCEPTED">ACCEPTED</option>
                <option value="REFUSED">REFUSED</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adm-q-adj" className="block text-xs font-medium">
                Ajustement commercial (%)
              </label>
              <input
                id="adm-q-adj"
                type="number"
                inputMode="decimal"
                min={-50}
                max={100}
                value={adj}
                onChange={(e) => setAdj(Number(e.target.value) || 0)}
                className="w-full px-3 min-h-[44px] py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adm-q-kind" className="block text-xs font-medium">
                {t('cfg.quoteKindLabel')}
              </label>
              <select
                id="adm-q-kind"
                value={quoteKind}
                onChange={(e) => setQuoteKind(e.target.value as QuoteKind)}
                className="w-full px-3 min-h-[44px] py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              >
                <option value="initial">{t('cfg.quoteKind.initial')}</option>
                <option value="amendment">{t('cfg.quoteKind.amendment')}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adm-q-validity" className="block text-xs font-medium">
                {t('cfg.validityDaysLabel')}
              </label>
              <input
                id="adm-q-validity"
                type="number"
                inputMode="numeric"
                min={7}
                max={180}
                value={validityDays}
                onChange={(e) => setValidityDays(Math.max(7, Math.min(180, Number(e.target.value) || 30)))}
                className="w-full px-3 min-h-[44px] py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              />
            </div>
            {quoteKind === 'amendment' && (
              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="adm-q-parent" className="block text-xs font-medium">
                  {t('cfg.parentQuoteRefLabel')}
                </label>
                <input
                  id="adm-q-parent"
                  value={parentQuoteRef}
                  placeholder="ex: MD-2026-0001"
                  onChange={(e) => setParentQuoteRef(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
                />
              </div>
            )}
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="adm-q-notes" className="block text-xs font-medium">
                Notes internes
              </label>
              <textarea
                id="adm-q-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="text-xs font-mono-tabular">
              Total TTC interne: <strong>{fmtMoney(active.totalTtc, 'MAD')}</strong>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
            >
              {saving ? t('common.loading') : t('admin.save')}
            </button>
          </div>
          {feedback && <p className="text-xs text-[var(--md-success)]">{feedback}</p>}
        </div>
      )}
    </div>
  );
}
