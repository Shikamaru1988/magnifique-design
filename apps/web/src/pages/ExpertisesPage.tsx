import { useState } from 'react';
import { LotIcon } from '../components/LotIcon.tsx';
import { LotImage } from '../components/LotImage.tsx';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import { AppLink } from '../lib/router.tsx';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';
import type { PublicLot } from '../../../../packages/shared/types.ts';

export function ExpertisesPage({ lots }: { lots: PublicLot[] }) {
  const { locale, t } = useAppPreferences();
  const [filter, setFilter] = useState<'ALL' | 'SUPPLY' | 'LABOR'>('ALL');

  const filteredLots = lots.filter((lot) => {
    if (filter === 'LABOR') return lot.supplyRule === 'BOTH' || lot.supplyRule === 'LABOR_ONLY';
    if (filter === 'SUPPLY') return lot.supplyRule === 'BOTH' || lot.supplyRule === 'SUPPLY_AND_LABOR';
    return true;
  });

  return (
    <div className="md-container md-section space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="font-display md-heading-page font-bold">
            {t('expertises.title')}
          </h1>
          <p className="text-sm sm:text-base text-[var(--md-muted)]">{t('expertises.subtitle')}</p>
          <p className="text-xs text-[var(--md-warning)]">{t('cfg.preAuditNote')}</p>
        </div>

        <div
          role="tablist"
          aria-label={t('expertises.title')}
          className="flex items-end gap-2 sm:gap-4 shadow-[inset_0_-1px_0_var(--md-border-subtle)] max-w-full overflow-x-auto snap-x"
        >
          {(
            [
              { id: 'ALL', label: t('expertises.filterAll') },
              { id: 'SUPPLY', label: t('expertises.filterSupply') },
              { id: 'LABOR', label: t('expertises.filterLabor') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className="md-tab mb-0 px-2.5 sm:px-3 text-sm snap-start"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
        {filteredLots.map((lot, idx) => (
          <article
            key={lot.id}
            className="md-card md-card-hover overflow-hidden flex flex-col justify-between"
          >
            <AppLink
              to={`/expertises/${lot.slug}`}
              className="block group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-accent)]"
            >
              <LotImage
                slug={lot.id}
                imageUrl={lot.imageUrl}
                alt={pickLocalized(locale, lot.nameFr, lot.nameAr)}
                aspectClassName="aspect-[16/10]"
                sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                priority={idx < 3}
                imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </AppLink>

            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[var(--md-muted)]">
                  <span className="font-mono-tabular">
                    {String(lot.sortOrder).padStart(2, '0')} · {lot.unit}
                  </span>
                  <LotIcon slug={lot.id} className="w-4 h-4 text-[var(--md-accent)]" />
                </div>
                <h2 className="font-display text-base font-semibold leading-snug">
                  <AppLink
                    to={`/expertises/${lot.slug}`}
                    className="transition-colors duration-150 hover:text-[var(--md-accent)]"
                  >
                    {pickLocalized(locale, lot.nameFr, lot.nameAr)}
                  </AppLink>
                </h2>
                <p className="text-sm text-[var(--md-muted)] leading-relaxed line-clamp-2">
                  {pickLocalized(locale, lot.shortDescriptionFr, lot.shortDescriptionAr)}
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--md-border-subtle)] flex items-center justify-between gap-3">
                <AppLink
                  to={`/expertises/${lot.slug}`}
                  className="inline-flex items-center min-h-[36px] text-sm font-medium text-[var(--md-text)] hover:underline"
                >
                  {t('expertises.scopeTitle')}
                </AppLink>
                <AppLink
                  to={`/configurateur?lot=${lot.slug}`}
                  className="md-btn-primary md-btn-sm shrink-0"
                >
                  {t('expertises.configureLot')}
                </AppLink>
              </div>
            </div>
          </article>
        ))}
      </div>

      <p className="text-xs text-[var(--md-muted)] text-center pt-1">
        {t('expertises.illustrativeCaption')}
      </p>
    </div>
  );
}
