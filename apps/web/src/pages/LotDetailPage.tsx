import { ArrowLeft } from 'lucide-react';
import { LotIcon } from '../components/LotIcon.tsx';
import { LotImage } from '../components/LotImage.tsx';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import { AppLink } from '../lib/router.tsx';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';
import type { PublicLot } from '../../../../packages/shared/types.ts';

export function LotDetailPage({ lot }: { lot?: PublicLot }) {
  const { locale, t } = useAppPreferences();

  if (!lot) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-4">
        <h1 className="font-display text-2xl font-bold">{t('expertises.title')}</h1>
        <AppLink to="/expertises" className="text-sm text-[var(--md-accent)] hover:underline">
          {t('expertises.backToList')}
        </AppLink>
      </div>
    );
  }

  const lotTitle = pickLocalized(locale, lot.nameFr, lot.nameAr);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-7 md:py-9 space-y-5">
      <AppLink
        to="/expertises"
        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--md-muted)] hover:text-[var(--md-text)] transition-colors duration-150"
      >
        <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
        <span>{t('expertises.backToList')}</span>
      </AppLink>

      <div className="md-card overflow-hidden">
        <figure>
          <LotImage
            slug={lot.id}
            imageUrl={lot.imageUrl}
            alt={lotTitle}
            aspectClassName="aspect-[16/9] max-h-[400px] w-full"
            sizes="(max-width: 896px) 100vw, 896px"
            priority
          />
          <figcaption className="px-5 py-2 text-xs text-[var(--md-muted)] border-b border-[var(--md-border-subtle)] bg-[var(--md-canvas)]">
            {t('expertises.illustrativeCaption')}
          </figcaption>
        </figure>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <span className="font-mono-tabular text-xs text-[var(--md-muted)]">
              {String(lot.sortOrder).padStart(2, '0')} · {t('expertises.unitLabel')}: {lot.unit}
            </span>
            <LotIcon slug={lot.id} className="w-5 h-5 text-[var(--md-accent)]" />
          </div>

          <div className="space-y-2">
            <h1 className="font-display md-heading-page font-bold">
              {lotTitle}
            </h1>
            <p className="text-sm sm:text-base text-[var(--md-muted)] leading-relaxed max-w-2xl">
              {pickLocalized(locale, lot.shortDescriptionFr, lot.shortDescriptionAr)}
            </p>
          </div>

          <div className="pt-4 border-t border-[var(--md-border-subtle)] space-y-1.5">
            <h2 className="font-display text-base font-semibold">{t('expertises.scopeTitle')}</h2>
            <p className="text-sm text-[var(--md-muted)] leading-relaxed">
              {pickLocalized(locale, lot.technicalScopeFr, lot.technicalScopeAr)}
            </p>
          </div>

          <div className="pt-4 border-t border-[var(--md-border-subtle)] space-y-2">
            <h2 className="font-display text-base font-semibold">{t('expertises.fieldsTitle')}</h2>
            <ul className="divide-y divide-[var(--md-border-subtle)]">
              {lot.formSchema.map((field) => (
                <li
                  key={field.key}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm py-2"
                >
                  <span className="font-medium">{pickLocalized(locale, field.labelFr, field.labelAr)}</span>
                  <span className="text-xs text-[var(--md-muted)] font-mono-tabular">
                    {field.unit ? field.unit : field.type}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[var(--md-border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--md-muted)]">
              <span>
                {t('expertises.supplyLabel')}: {t('cfg.supplyAndLabor')} · {t('cfg.laborOnly')}
              </span>
              {(lot.id === 'habillage_exterieur_facade' ||
                lot.id === 'menuiserie_aluminium' ||
                lot.id === 'revetements_muraux') && (
                <AppLink
                  to="/materiaux"
                  className="font-semibold text-[var(--md-accent)] hover:underline"
                >
                  {t('materials.openLibraryLink')}
                </AppLink>
              )}
            </div>
            <AppLink
              to={`/configurateur?lot=${lot.slug}`}
              className="md-btn-primary"
            >
              {t('expertises.configureLot')}
            </AppLink>
          </div>
        </div>
      </div>
    </div>
  );
}
