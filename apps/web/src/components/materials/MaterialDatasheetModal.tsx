import { useEffect } from 'react';
import { ExternalLink, Flame, Printer, ShieldCheck, X } from 'lucide-react';
import { BrandLogo } from '../BrandLogo.tsx';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { AppLink } from '../../lib/router.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import type { MaterialReference, PublicSettings } from '../../../../../packages/shared/types.ts';
import { ThicknessSectionPreview } from './ThicknessSectionPreview.tsx';

interface MaterialDatasheetModalProps {
  material: MaterialReference;
  settings: PublicSettings;
  onClose: () => void;
}

export function MaterialDatasheetModal({
  material,
  settings,
  onClose,
}: MaterialDatasheetModalProps) {
  const { locale, t } = useAppPreferences();

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const title = pickLocalized(locale, material.nameFr, material.nameAr);
  const categoryLabel = pickLocalized(locale, material.categoryLabelFr, material.categoryLabelAr);
  const shortSpec = pickLocalized(locale, material.shortSpecFr, material.shortSpecAr);
  const applications = pickLocalized(locale, material.applicationsFr, material.applicationsAr);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="datasheet-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] text-[var(--md-text)] shadow-xl overflow-hidden my-auto print:max-h-none print:overflow-visible print:shadow-none print:border-0 print:rounded-none print:max-w-none print:bg-white print:text-black"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar (print-safe monochrome brand mark) */}
        <div className="px-5 py-3.5 border-b border-[var(--md-border-subtle)] flex items-center justify-between gap-4 print:border-black/20">
          <div className="space-y-1">
            <div dir="ltr" className="w-fit">
              <BrandLogo variant="horizontal" className="h-7 w-auto print:hidden" />
              <BrandLogo variant="monochrome" className="hidden print:block h-7 w-auto" />
            </div>
            <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--md-accent)] print:text-black">
              {t('materials.sheetKicker')} · {categoryLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('materials.closeSheet')}
            className="no-print p-2 rounded-lg border border-[var(--md-border)] text-[var(--md-muted)] hover:border-[var(--md-accent)] transition-colors duration-150"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Datasheet Body */}
        <div className="p-5 space-y-4 overflow-y-auto print:overflow-visible">
          <div className="space-y-1">
            <h2
              id="datasheet-modal-title"
              className="font-display text-xl font-bold tracking-tight headline-balance"
            >
              {title}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[var(--md-muted)] print:text-black/70">
              {t('materials.brandLabel')} : <span className="text-[var(--md-text)] print:text-black">{material.brandOrSupplier}</span>
            </p>
          </div>

          {/* Core technical specs grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[var(--md-canvas)] border border-[var(--md-border-subtle)] print:bg-white print:border-black/20">
            <div className="space-y-0.5">
              <div className="text-xs uppercase tracking-wider text-[var(--md-muted)] print:text-black/60 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[var(--md-accent)] print:text-black" aria-hidden="true" />
                <span>{t('materials.fireRatingLabel')}</span>
              </div>
              <div className="font-mono-tabular text-sm font-semibold">{material.fireRating}</div>
            </div>
            <div className="space-y-0.5">
              <div className="text-xs uppercase tracking-wider text-[var(--md-muted)] print:text-black/60">
                {t('materials.dimensionsLabel')}
              </div>
              <div className="font-mono-tabular text-sm font-semibold">
                {material.thicknessOrDimensions}
              </div>
            </div>
          </div>

          {/* Interactive thickness cross-section & family visual */}
          <ThicknessSectionPreview material={material} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-muted)] print:text-black/60">
                {t('materials.specLabel')}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed">{shortSpec}</p>
            </div>

            <div className="space-y-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-muted)] print:text-black/60">
                {t('materials.applicationsLabel')}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed">{applications}</p>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[var(--md-border-subtle)]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-muted)] print:text-black/60 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--md-accent)] print:text-black" aria-hidden="true" />
              <span>{t('materials.standardsLabel')}</span>
            </h3>
            <p className="font-mono-tabular text-xs font-medium text-[var(--md-text)] print:text-black">
              {material.standards.join(' · ')}
            </p>
            <p className="text-xs text-[var(--md-muted)] leading-relaxed print:text-black/70">
              {t('materials.standardsDisclaimer')}
            </p>
          </div>

          <div className="pt-3.5 border-t border-[var(--md-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--md-muted)] print:border-black/20">
            <div className="space-y-0.5 min-w-0">
              <div className="font-mono-tabular truncate">
                {settings.brandName} · {settings.phone} · {settings.email}
              </div>
              {!material.datasheetUrl && (
                <div className="italic print:text-black/70">
                  {t('materials.datasheetOnRequest')}
                </div>
              )}
            </div>
            <div className="no-print flex flex-wrap items-center justify-end gap-2 shrink-0">
              {material.datasheetUrl ? (
                <a
                  href={material.datasheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium rounded-lg border border-[var(--md-border)] hover:border-[var(--md-accent)] transition-colors duration-150"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('materials.manufacturerPdf')}</span>
                </a>
              ) : null}
              <AppLink
                to={`/contact?material=${encodeURIComponent(title)}`}
                className="inline-flex items-center min-h-[34px] px-3 text-xs font-medium rounded-lg border border-[var(--md-border)] hover:border-[var(--md-accent)] transition-colors duration-150"
              >
                {t('materials.requestSample')}
              </AppLink>
              <AppLink
                to={`/configurateur?lot=${encodeURIComponent(material.relatedLotIds[0] ?? 'habillage_exterieur_facade')}`}
                className="inline-flex items-center min-h-[34px] px-3 text-xs font-medium rounded-lg border border-[var(--md-border)] hover:border-[var(--md-accent)] transition-colors duration-150"
              >
                {t('materials.configureRelated')}
              </AppLink>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3.5 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:bg-[var(--md-accent-hover)] transition-colors duration-150"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('materials.printSheet')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
