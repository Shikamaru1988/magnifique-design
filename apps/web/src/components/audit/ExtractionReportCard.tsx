import { AlertTriangle, ArrowRight, CheckCircle2, FileText } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import type { DocumentExtractionResult } from '../../../../../packages/shared/types.ts';

interface ExtractionReportCardProps {
  extraction: DocumentExtractionResult;
  onLaunchHybrid: () => void;
}

export function ExtractionReportCard({
  extraction,
  onLaunchHybrid,
}: ExtractionReportCardProps) {
  const { locale, fmtNum, t } = useAppPreferences();

  return (
    <div className="space-y-6">
      <div className="p-6 sm:p-8 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--md-border-subtle)] pb-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--md-success)]">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{t('audit.completed')}</span>
            </div>
            <h2 className="font-display text-2xl font-bold mt-1">{t('audit.detectedLotsTitle')}</h2>
            <p className="text-xs font-mono-tabular text-[var(--md-muted)] mt-1">
              {t('audit.confidenceScore')}: {extraction.overallConfidence}% · {extraction.modelUsed} ·{' '}
              {extraction.latencyMs} ms
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchHybrid}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
          >
            <span>{t('audit.launchHybrid')}</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>

        {extraction.lineItems.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--md-border-subtle)] text-xs text-[var(--md-muted)]">
                  <th className="py-2 text-start font-medium">Lot</th>
                  <th className="py-2 text-start font-medium">Source</th>
                  <th className="py-2 text-end font-medium">Quantité</th>
                  <th className="py-2 text-end font-medium">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
                {extraction.lineItems.map((item, idx) => (
                  <tr key={`${item.lotId}-${idx}`}>
                    <td className="py-3 pe-4">
                      <div className="font-semibold">
                        {pickLocalized(locale, item.designationFr, item.designationAr)}
                      </div>
                      <div className="text-xs text-[var(--md-muted)]">
                        {pickLocalized(locale, item.confidenceReasonFr, item.confidenceReasonAr)}
                      </div>
                    </td>
                    <td className="py-3 text-xs text-[var(--md-muted)]">
                      {item.sourceDocName}
                    </td>
                    <td className="py-3 text-end font-mono-tabular whitespace-nowrap">
                      {fmtNum(item.quantity)} {item.unit}
                    </td>
                    <td className="py-3 text-end">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          item.confidence === 'VERIFIED' ? 'text-[var(--md-success)]' : 'text-[var(--md-warning)]'
                        }`}
                      >
                        {item.confidence === 'VERIFIED' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {item.confidence === 'VERIFIED'
                            ? t('audit.verifiedBadge')
                            : t('audit.toValidateBadge')}
                        </span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {extraction.dxfSummaries.length > 0 && (
          <div className="p-4 rounded-lg bg-[var(--md-canvas)] border border-[var(--md-border-subtle)] space-y-2">
            <div className="text-xs font-semibold">{t('audit.dxfMetricsTitle')}</div>
            {extraction.dxfSummaries.map((dxf, i) => (
              <div key={i} className="text-xs font-mono-tabular text-[var(--md-muted)]">
                Entités: {dxf.entityCount} · Calques: {dxf.layers.slice(0, 8).join(', ')}
                {dxf.totalLengthMl !== undefined ? ` · Linéaire: ${dxf.totalLengthMl} ml` : ''}
                {dxf.estimatedAreaM2 !== undefined ? ` · Surface fermée: ${dxf.estimatedAreaM2} m²` : ''}
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {extraction.missingDocsFr.length > 0 && (
            <div className="p-4 rounded-lg border border-[var(--md-border-subtle)] space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <FileText className="w-4 h-4 text-[var(--md-accent)]" aria-hidden="true" />
                <span>{t('audit.missingDocsTitle')}</span>
              </div>
              <ul className="text-xs text-[var(--md-muted)] space-y-1 list-disc ps-4">
                {(locale === 'ar' ? extraction.missingDocsAr : extraction.missingDocsFr).map(
                  (doc, i) => (
                    <li key={i}>{doc}</li>
                  )
                )}
              </ul>
            </div>
          )}

          {extraction.clarificationsFr.length > 0 && (
            <div className="p-4 rounded-lg border border-[var(--md-border-subtle)] space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4 text-[var(--md-warning)]" aria-hidden="true" />
                <span>{t('audit.clarificationsTitle')}</span>
              </div>
              <ul className="text-xs text-[var(--md-muted)] space-y-1 list-disc ps-4">
                {(locale === 'ar' ? extraction.clarificationsAr : extraction.clarificationsFr).map(
                  (clr, i) => (
                    <li key={i}>{clr}</li>
                  )
                )}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
