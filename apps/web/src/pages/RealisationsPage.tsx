import { useState } from 'react';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider.tsx';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';
import type { PublicRealization } from '../../../../packages/shared/types.ts';

export function RealisationsPage({ realizations }: { realizations: PublicRealization[] }) {
  const { locale, fmtNum, t } = useAppPreferences();
  const [marketFilter, setMarketFilter] = useState<'ALL' | 'PRIVATE' | 'PUBLIC'>('ALL');

  const visible = realizations.filter((item) => {
    if (marketFilter === 'ALL') return true;
    return item.marketType === marketFilter;
  });

  return (
    <div className="md-container md-section space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="font-display md-heading-page font-bold">
            {t('realizations.title')}
          </h1>
          <p className="text-sm sm:text-base text-[var(--md-muted)]">{t('realizations.subtitle')}</p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-[var(--md-radius-control)] bg-[var(--md-surface-elevated)]">
          {(
            [
              { id: 'ALL', label: t('realizations.filterAll') },
              { id: 'PRIVATE', label: t('realizations.filterPrivate') },
              { id: 'PUBLIC', label: t('realizations.filterPublic') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMarketFilter(tab.id)}
              className={`px-3.5 min-h-[var(--md-control-h-sm)] py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 ${
                marketFilter === tab.id
                  ? 'bg-[var(--md-surface)] text-[var(--md-text)] shadow-xs'
                  : 'text-[var(--md-muted)] hover:text-[var(--md-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {visible.map((item) => (
          <article key={item.id} className="md-card p-5 space-y-4">
            <BeforeAfterSlider
              beforeImageUrl={item.beforeImageUrl}
              afterImageUrl={item.afterImageUrl}
              beforeAlt={pickLocalized(locale, item.beforeDescFr, item.beforeDescAr)}
              afterAlt={pickLocalized(locale, item.afterDescFr, item.afterDescAr)}
            />
            <div className="space-y-1.5">
              <div className="text-xs text-[var(--md-muted)] font-mono-tabular">
                {item.city} · {item.buildingType} · {t('realizations.surface')}: {fmtNum(item.surfaceM2)} m² · {item.year}
              </div>
              <h2 className="font-display text-lg font-semibold leading-snug">
                {pickLocalized(locale, item.titleFr, item.titleAr)}
              </h2>
              <p className="text-sm text-[var(--md-muted)] leading-relaxed">
                {pickLocalized(locale, item.clientContextFr, item.clientContextAr)}
              </p>
              <div className="pt-2.5 text-xs text-[var(--md-muted)] grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-[var(--md-border-subtle)]">
                <div>
                  <span className="font-semibold text-[var(--md-text)]">{t('realizations.before')} : </span>
                  {pickLocalized(locale, item.beforeDescFr, item.beforeDescAr)}
                </div>
                <div>
                  <span className="font-semibold text-[var(--md-text)]">{t('realizations.after')} : </span>
                  {pickLocalized(locale, item.afterDescFr, item.afterDescAr)}
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
