import { Check } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import type { LotSlug, PublicLot } from '../../../../../packages/shared/types.ts';
import { LotIcon } from '../LotIcon.tsx';
import { LotImage } from '../LotImage.tsx';

interface LotSelectionStepProps {
  lots: PublicLot[];
  selectedLotIds: LotSlug[];
  onToggleLot: (lotId: LotSlug) => void;
  onPrev: () => void;
  onNext: () => void;
}

export function LotSelectionStep({
  lots,
  selectedLotIds,
  onToggleLot,
  onPrev,
  onNext,
}: LotSelectionStepProps) {
  const { locale, t } = useAppPreferences();

  return (
    <div className="p-4 sm:p-8 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{t('cfg.selectLotsHint')}</p>
        <span className="font-mono-tabular text-xs text-[var(--md-accent)]">
          {selectedLotIds.length} {t('cfg.selectedCount')}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {lots.map((lot) => {
          const selected = selectedLotIds.includes(lot.id);
          const title = pickLocalized(locale, lot.nameFr, lot.nameAr);
          return (
            <button
              key={lot.id}
              type="button"
              onClick={() => onToggleLot(lot.id)}
              className={`p-3 rounded-xl border text-start transition-colors flex items-start gap-3 ${
                selected
                  ? 'border-[var(--md-border-accent)] bg-[var(--md-accent-soft)]'
                  : 'border-[var(--md-border-subtle)] hover:border-[var(--md-border-accent)]/60'
              }`}
            >
              <LotImage
                slug={lot.id}
                imageUrl={lot.imageUrl}
                alt={title}
                sizes="112px"
                className="w-24 sm:w-28 shrink-0 rounded-lg border border-[var(--md-border-subtle)]"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <LotIcon slug={lot.id} className="w-3.5 h-3.5 text-[var(--md-accent)] shrink-0" />
                    <span className="text-sm font-semibold leading-snug line-clamp-2">
                      {title}
                    </span>
                  </div>
                  <span
                    className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                      selected
                        ? 'bg-[var(--md-accent-cta)] border-[var(--md-border-accent)] text-white'
                        : 'border-[var(--md-border-subtle)]'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  </span>
                </div>
                <p className="text-xs text-[var(--md-muted)] line-clamp-2">
                  {pickLocalized(locale, lot.shortDescriptionFr, lot.shortDescriptionAr)}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-between pt-2">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-3 text-sm font-medium rounded-lg border border-[var(--md-border-subtle)]"
        >
          {t('cfg.prev')}
        </button>
        <button
          type="button"
          disabled={selectedLotIds.length === 0}
          onClick={onNext}
          className="px-6 py-3 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90 disabled:opacity-40"
        >
          {t('cfg.next')}
        </button>
      </div>
    </div>
  );
}
