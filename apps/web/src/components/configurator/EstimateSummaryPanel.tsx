import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import type { PublicEstimateResult } from '../../../../../packages/shared/types.ts';

interface EstimateSummaryPanelProps {
  estimate: PublicEstimateResult | null;
  calculating: boolean;
  estimateError?: string;
  supplyMode: 'SUPPLY_AND_LABOR' | 'LABOR_ONLY';
  showEurEstimate?: boolean;
}

export function EstimateSummaryPanel({
  estimate,
  calculating,
  estimateError,
  supplyMode,
  showEurEstimate = false,
}: EstimateSummaryPanelProps) {
  const { locale, fmtMoney, fmtNum, t } = useAppPreferences();

  return (
    <aside className="md-card p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--md-border-subtle)] pb-2.5">
        <h2 className="font-display text-sm font-semibold">{t('cfg.estimateTitle')}</h2>
        <span className="font-mono-tabular text-xs font-semibold text-[var(--md-accent)]">
          {t('cfg.estimateBadge')}
        </span>
      </div>

      <p className="text-xs text-[var(--md-warning)] leading-relaxed">
        {t('cfg.preAuditNote')}
      </p>

      {supplyMode === 'LABOR_ONLY' && (
        <p className="text-xs text-[var(--md-warning)] leading-relaxed">{t('cfg.laborModeNote')}</p>
      )}

      {calculating && (
        <p role="status" aria-live="polite" className="text-xs text-[var(--md-muted)]">
          {t('cfg.estimateCalculating')}
        </p>
      )}

      {estimateError && (
        <p
          role="alert"
          className="p-2.5 rounded-lg border border-[var(--md-error)]/40 bg-[var(--md-error-soft)] text-xs text-[var(--md-error)]"
        >
          {estimateError}
        </p>
      )}

      {!estimate || estimate.lines.length === 0 ? (
        <p className="text-xs sm:text-sm text-[var(--md-muted)] leading-relaxed">
          {t('cfg.estimateEmpty')}
        </p>
      ) : (
        <div className="space-y-3">
          {estimate.exposureWarningFr && (
            <div className="p-3 rounded-lg border border-[var(--md-warning)]/50 bg-[var(--md-warning-soft)] text-xs text-[var(--md-warning)] leading-relaxed">
              {pickLocalized(
                locale,
                estimate.exposureWarningFr,
                estimate.exposureWarningAr ?? estimate.exposureWarningFr
              )}
            </div>
          )}

          <ul className="space-y-2.5 divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
            {estimate.lines.map((line) => (
              <li key={line.lineId} className="pt-2.5 first:pt-0 text-xs space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-[var(--md-text)]">
                    {pickLocalized(locale, line.designationFr, line.designationAr)}
                  </span>
                  <span className="font-mono-tabular text-[var(--md-muted)] shrink-0">
                    {fmtNum(line.quantity)} {line.unit}
                  </span>
                </div>
                {line.wasteFactorPercent && line.estimatedWithWasteQuantity ? (
                  <div className="font-mono-tabular text-xs text-[var(--md-muted)]">
                    {t('cfg.netQtyLabel')} {fmtNum(line.netQuantity ?? line.quantity)} {line.unit} ·{' '}
                    {t('cfg.withWasteLabel')} (+{line.wasteFactorPercent}%):{' '}
                    <span className="font-semibold text-[var(--md-text)]">
                      {fmtNum(line.estimatedWithWasteQuantity)} {line.unit}
                    </span>
                  </div>
                ) : null}
                <div className="font-mono-tabular text-[var(--md-muted)]">
                  {line.publicEstimateStatus === 'to_calculate'
                    ? t('cfg.toCalculate')
                    : `${fmtMoney(line.publicEstimateMin, 'MAD')} – ${fmtMoney(line.publicEstimateMax, 'MAD')}`}
                </div>
              </li>
            ))}
          </ul>

          <div className="pt-4 border-t border-[var(--md-border-subtle)] space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-[var(--md-muted)]">{t('cfg.subtotalHt')}</span>
              <span className="font-mono-tabular font-medium">
                {fmtMoney(estimate.publicMinHt, 'MAD')} – {fmtMoney(estimate.publicMaxHt, 'MAD')}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--md-muted)]">{t('cfg.tva20')}</span>
              <span className="font-mono-tabular">
                {fmtMoney(estimate.tvaMin, 'MAD')} – {fmtMoney(estimate.tvaMax, 'MAD')}
              </span>
            </div>
            <div className="flex justify-between gap-2 pt-2 border-t border-[var(--md-border-subtle)] text-sm font-semibold">
              <span>{t('cfg.totalTtc')}</span>
              <span className="font-mono-tabular text-[var(--md-accent)]">
                {fmtMoney(estimate.totalMinTtc, 'MAD')} – {fmtMoney(estimate.totalMaxTtc, 'MAD')}
              </span>
            </div>
            {showEurEstimate && (
              <div className="flex justify-between gap-2 text-[var(--md-muted)]">
                <span>{t('cfg.eurIndicative')}</span>
                <span className="font-mono-tabular">
                  {fmtMoney(estimate.eurMinTtc, 'EUR')} – {fmtMoney(estimate.eurMaxTtc, 'EUR')}
                </span>
              </div>
            )}
            {estimate.retentionPercent && estimate.retentionPercent > 0 ? (
              <div className="flex justify-between gap-2 pt-2 border-t border-[var(--md-border-subtle)] text-xs">
                <span className="text-[var(--md-muted)]">
                  {t('cfg.retentionLabel')} ({estimate.retentionPercent}%)
                </span>
                <span className="font-mono-tabular font-medium">
                  {fmtMoney(estimate.retentionMinMad ?? 0, 'MAD')} –{' '}
                  {fmtMoney(estimate.retentionMaxMad ?? 0, 'MAD')}
                </span>
              </div>
            ) : null}
            {estimate.milestonesIndicative && estimate.milestonesIndicative.length > 0 ? (
              <div className="pt-2 border-t border-[var(--md-border-subtle)] space-y-1 text-xs text-[var(--md-muted)]">
                <div className="font-medium text-[var(--md-text)]">
                  {t('cfg.milestonesIndicativeTitle')}
                </div>
                <div className="flex flex-wrap gap-2 font-mono-tabular">
                  {estimate.milestonesIndicative.map((m) => (
                    <span
                      key={m.key}
                      className="px-2 py-0.5 rounded bg-[var(--md-canvas)] border border-[var(--md-border-subtle)]"
                    >
                      {t(`cfg.milestone.${m.key}`)} {m.percent}%
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {estimate.estimatedDurationWeeksMin && estimate.estimatedDurationWeeksMax ? (
              <div className="flex justify-between gap-2 pt-2 border-t border-[var(--md-border-subtle)]">
                <span className="text-[var(--md-muted)]">{t('cfg.durationLabel')}</span>
                <span className="font-mono-tabular font-semibold">
                  {estimate.estimatedDurationWeeksMin}–{estimate.estimatedDurationWeeksMax} {t('cfg.durationWeeks')}
                </span>
              </div>
            ) : null}
            <div className="pt-1 text-[var(--md-muted)] font-mono-tabular">
              {t('cfg.tierLabel')}: {estimate.tier} ({estimate.reviewHours}h) ·{' '}
              {t('cfg.validityShort')} {estimate.validityDays ?? 30} {t('cfg.daysUnit')}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
