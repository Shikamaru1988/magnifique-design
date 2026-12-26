import { Download, Printer } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { generateQuotePdf } from '../../lib/pdfExport.ts';
import { AppLink } from '../../lib/router.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import type { PublicSettings, SubmittedQuoteReceipt } from '../../../../../packages/shared/types.ts';

interface QuoteReceiptViewProps {
  receipt: SubmittedQuoteReceipt;
  settings: PublicSettings;
  onStartNew: () => void;
}

export function QuoteReceiptView({ receipt, settings, onStartNew }: QuoteReceiptViewProps) {
  const { locale, fmtMoney, fmtNum, fmtDate, t } = useAppPreferences();
  const isAmendment = receipt.quoteKind === 'amendment';
  const validityDays = receipt.validityDays ?? receipt.estimate.validityDays ?? 30;
  const retentionPct = receipt.estimate.retentionPercent ?? 0;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="p-8 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--md-border-subtle)] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold text-[var(--md-success)]">{t('cfg.receiptTitle')}</p>
              <span className="px-2 py-0.5 text-xs font-medium rounded border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]">
                {isAmendment ? t('cfg.quoteKind.amendment') : t('cfg.quoteKind.initial')}
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold font-mono-tabular mt-1">
              {t('cfg.receiptRef')}: {receipt.reference}
            </h1>
            {isAmendment && receipt.parentQuoteRef && (
              <p className="text-xs font-mono-tabular text-[var(--md-muted)]">
                {t('cfg.parentQuoteRefLabel')}: {receipt.parentQuoteRef}
              </p>
            )}
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => generateQuotePdf(receipt, settings)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{t('cfg.downloadPdf')}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border border-[var(--md-border-subtle)]"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>{t('cfg.printView')}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="font-semibold">{receipt.clientName}</div>
            <div className="text-[var(--md-muted)]">
              {receipt.clientEmail} · {receipt.clientPhone}
            </div>
          </div>
          <div className="font-mono-tabular text-xs sm:text-end text-[var(--md-muted)] space-y-1">
            <div>
              {receipt.project.city} · {fmtNum(receipt.project.surfaceM2)} m² · {receipt.tier} (
              {receipt.estimate.reviewHours}h)
            </div>
            <div>
              {t('cfg.validUntilLabel')}:{' '}
              {receipt.validUntil ? fmtDate(receipt.validUntil) : `${validityDays} ${t('cfg.daysUnit')}`}{' '}
              ({validityDays} {t('cfg.daysUnit')})
            </div>
          </div>
        </div>

        {receipt.estimate.exposureWarningFr && (
          <div className="p-3.5 rounded-lg border border-[var(--md-warning)]/50 bg-[var(--md-warning-soft)] text-xs text-[var(--md-warning)] leading-relaxed">
            {pickLocalized(
              locale,
              receipt.estimate.exposureWarningFr,
              receipt.estimate.exposureWarningAr ?? receipt.estimate.exposureWarningFr
            )}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--md-border-subtle)] text-xs text-[var(--md-muted)]">
                <th className="py-2 text-start font-medium">{t('cfg.colLot')}</th>
                <th className="py-2 text-end font-medium">{t('cfg.colQty')}</th>
                <th className="py-2 text-end font-medium">{t('cfg.colEstimateHt')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
              {receipt.estimate.lines.map((line) => (
                <tr key={line.lineId}>
                  <td className="py-3 font-medium">
                    <div>{pickLocalized(locale, line.designationFr, line.designationAr)}</div>
                    {line.wasteFactorPercent && line.estimatedWithWasteQuantity ? (
                      <div className="text-xs font-mono-tabular font-normal text-[var(--md-muted)]">
                        {t('cfg.netQtyLabel')} {fmtNum(line.netQuantity ?? line.quantity)} {line.unit} ·{' '}
                        {t('cfg.withWasteLabel')} (+{line.wasteFactorPercent}%):{' '}
                        {fmtNum(line.estimatedWithWasteQuantity)} {line.unit}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-3 text-end font-mono-tabular">
                    {fmtNum(line.quantity)} {line.unit}
                  </td>
                  <td className="py-3 text-end font-mono-tabular">
                    {line.publicEstimateStatus === 'to_calculate'
                      ? t('cfg.toCalculate')
                      : `${fmtMoney(line.publicEstimateMin, 'MAD')} – ${fmtMoney(line.publicEstimateMax, 'MAD')}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pt-4 border-t border-[var(--md-border-subtle)] flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5 text-sm">
            <div className="font-semibold font-mono-tabular">
              {t('cfg.totalTtc')}: {fmtMoney(receipt.estimate.totalMinTtc, 'MAD')} –{' '}
              {fmtMoney(receipt.estimate.totalMaxTtc, 'MAD')}
            </div>
            {settings.showEurEstimate === true && (
              <div className="text-xs font-mono-tabular text-[var(--md-muted)]">
                {t('cfg.eurIndicative')}: {fmtMoney(receipt.estimate.eurMinTtc, 'EUR')} –{' '}
                {fmtMoney(receipt.estimate.eurMaxTtc, 'EUR')}
              </div>
            )}
            {retentionPct > 0 && (
              <div className="text-xs font-mono-tabular text-[var(--md-muted)]">
                {t('cfg.retentionLabel')} ({retentionPct}%):{' '}
                {fmtMoney(receipt.estimate.retentionMinMad ?? 0, 'MAD')} –{' '}
                {fmtMoney(receipt.estimate.retentionMaxMad ?? 0, 'MAD')} ({t('cfg.retentionHint')})
              </div>
            )}
            {receipt.estimate.milestonesIndicative && receipt.estimate.milestonesIndicative.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1 text-xs font-mono-tabular text-[var(--md-muted)]">
                {receipt.estimate.milestonesIndicative.map((m) => (
                  <span
                    key={m.key}
                    className="px-2 py-0.5 rounded bg-[var(--md-canvas)] border border-[var(--md-border-subtle)]"
                  >
                    {t(`cfg.milestone.${m.key}`)} {m.percent}%
                  </span>
                ))}
              </div>
            )}
            {receipt.estimate.estimatedDurationWeeksMin &&
            receipt.estimate.estimatedDurationWeeksMax ? (
              <div className="text-xs font-mono-tabular text-[var(--md-muted)]">
                {t('cfg.durationLabel')}: {receipt.estimate.estimatedDurationWeeksMin}–
                {receipt.estimate.estimatedDurationWeeksMax} {t('cfg.durationWeeks')}
              </div>
            ) : null}
          </div>
          <div className="no-print flex flex-wrap gap-3">
            <AppLink
              to="/portal"
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[var(--md-border-subtle)]"
            >
              {t('cfg.chantierAuditCta')}
            </AppLink>
            <button
              type="button"
              onClick={onStartNew}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[var(--md-text)] text-[var(--md-canvas)]"
            >
              {t('cfg.newQuote')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
