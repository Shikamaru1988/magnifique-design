import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Columns3, FileText, Flame, Info, ShieldCheck } from 'lucide-react';
import { MaterialComparator } from '../components/materials/MaterialComparator.tsx';
import { MaterialImage } from '../components/materials/MaterialImage.tsx';
import { PartnersSection } from '../components/materials/PartnersSection.tsx';
import { useAppPreferences } from '../lib/i18nContext.tsx';

const MaterialDatasheetModal = lazy(() =>
  import('../components/materials/MaterialDatasheetModal.tsx').then((m) => ({
    default: m.MaterialDatasheetModal,
  }))
);
import { AppLink, useRouter } from '../lib/router.tsx';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';
import type {
  MaterialCategory,
  MaterialReference,
  PartnerSupplier,
  PublicSettings,
} from '../../../../packages/shared/types.ts';

interface MaterialsPageProps {
  materials: MaterialReference[];
  partners: PartnerSupplier[];
  settings: PublicSettings;
}

type CategoryFilter = 'ALL' | MaterialCategory;

export function MaterialsPage({ materials, partners, settings }: MaterialsPageProps) {
  const { locale, t } = useAppPreferences();
  const { search } = useRouter();
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [activeSheet, setActiveSheet] = useState<MaterialReference | null>(null);
  const [comparedSlugs, setComparedSlugs] = useState<string[]>([]);

  const toggleCompare = (slug: string) => {
    setComparedSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((item) => item !== slug);
      if (prev.length >= 3) return prev;
      return [...prev, slug];
    });
  };

  useEffect(() => {
    const params = new URLSearchParams(search);
    const sheetSlug = params.get('sheet');
    if (sheetSlug) {
      const found = materials.find((m) => m.slug === sheetSlug);
      if (found) setActiveSheet(found);
    }
    const catParam = params.get('category') as CategoryFilter | null;
    if (
      catParam &&
      ['ALL', 'fibrociment', 'alucobond', 'mur_rideau', 'trespa_hpl'].includes(catParam)
    ) {
      setCategory(catParam);
    }
  }, [search, materials]);

  const filteredMaterials = useMemo(() => {
    if (category === 'ALL') return materials;
    return materials.filter((item) => item.category === category);
  }, [materials, category]);

  const filterTabs: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'ALL', label: t('materials.filterAll') },
    { id: 'fibrociment', label: t('materials.filterFibrociment') },
    { id: 'alucobond', label: t('materials.filterAlucobond') },
    { id: 'mur_rideau', label: t('materials.filterCurtainWall') },
    { id: 'trespa_hpl', label: t('materials.filterTrespa') },
  ];

  const companyCerts = settings.companyCertificates ?? [];

  return (
    <div className="md-container py-8 md:py-10 space-y-6">
      <div className={activeSheet ? 'no-print space-y-6' : 'space-y-6'}>
        {/* Header */}
        <div className="space-y-2 max-w-3xl">
          <span className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--md-accent)]">
            {t('materials.kicker')}
          </span>
          <h1 className="font-display md-heading-page font-bold">
            {t('materials.title')}
          </h1>
          <p className="text-sm sm:text-base text-[var(--md-muted)] leading-relaxed">
            {t('materials.subtitle')}
          </p>
        </div>

        {/* Standards disclaimer banner (no fabricated company ISO certificates) */}
        <div className="p-3.5 sm:p-4 md-card flex flex-col sm:flex-row sm:items-start gap-2.5">
          <Info className="w-4 h-4 text-[var(--md-accent)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1.5 text-xs text-[var(--md-muted)] leading-relaxed">
            <p>{t('materials.standardsDisclaimer')}</p>
            {companyCerts.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular">
                <span className="font-semibold text-[var(--md-text)] font-sans">
                  {t('materials.companyCertsLabel')} :
                </span>
                <span>{companyCerts.join(' · ')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Category filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label={t('materials.title')}
            className="flex items-end gap-2 sm:gap-4 shadow-[inset_0_-1px_0_var(--md-border-subtle)] max-w-full overflow-x-auto snap-x"
          >
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={category === tab.id}
                onClick={() => setCategory(tab.id)}
                className="md-tab mb-0 px-2.5 sm:px-3 text-sm snap-start"
              >
                {tab.label}
              </button>
            ))}
          </div>

          <AppLink
            to="/expertises/habillage_exterieur_facade"
            className="inline-flex items-center gap-1.5 min-h-[36px] text-sm font-semibold text-[var(--md-accent)] hover:underline whitespace-nowrap shrink-0"
          >
            <span>{t('materials.viewFacadeExpertise')}</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          </AppLink>
        </div>

        {/* Side-by-side quick comparator */}
        <MaterialComparator
          materials={materials}
          selectedSlugs={comparedSlugs}
          onToggle={toggleCompare}
          onClear={() => setComparedSlugs([])}
          onOpenSheet={(mat) => setActiveSheet(mat)}
        />

        {/* Material Reference Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredMaterials.map((mat) => {
            const isCompared = comparedSlugs.includes(mat.slug);
            const compareFull = comparedSlugs.length >= 3 && !isCompared;
            return (
            <article
              key={mat.id}
              className="md-card md-card-hover overflow-hidden flex flex-col justify-between"
            >
              <div>
                <button
                  type="button"
                  onClick={() => setActiveSheet(mat)}
                  aria-label={`${t('materials.openSheet')} — ${pickLocalized(locale, mat.nameFr, mat.nameAr)}`}
                  className="group relative block w-full aspect-[16/10] overflow-hidden bg-[var(--md-surface-elevated)] border-b border-[var(--md-border-subtle)] text-start cursor-pointer"
                >
                  <MaterialImage
                    category={mat.category}
                    alt={t('materials.familyVisualAlt').replace('{name}', pickLocalized(locale, mat.nameFr, mat.nameAr))}
                    className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-4 py-2.5 flex items-end justify-between gap-2">
                    <span className="text-xs font-medium text-white/95 leading-snug">
                      {t('materials.previewDisclaimer')}
                    </span>
                  </div>
                </button>

                <div className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono-tabular uppercase tracking-wider text-[var(--md-muted)]">
                      {pickLocalized(locale, mat.categoryLabelFr, mat.categoryLabelAr)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-[var(--md-accent)]">
                      <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{mat.fireRating}</span>
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <h2 className="font-display text-lg font-semibold leading-snug">
                      {pickLocalized(locale, mat.nameFr, mat.nameAr)}
                    </h2>
                    <p className="text-xs font-medium text-[var(--md-muted)]">
                      {t('materials.brandLabel')} : {mat.brandOrSupplier}
                    </p>
                  </div>

                  <p className="text-sm text-[var(--md-muted)] leading-relaxed line-clamp-2">
                    {pickLocalized(locale, mat.shortSpecFr, mat.shortSpecAr)}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--md-border-subtle)] text-xs">
                    <div>
                      <div className="text-[var(--md-muted)] text-xs mb-0.5">
                        {t('materials.dimensionsLabel')}
                      </div>
                      <div className="font-mono-tabular font-medium">{mat.thicknessOrDimensions}</div>
                    </div>
                    <div>
                      <div className="text-[var(--md-muted)] text-xs mb-0.5 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-[var(--md-accent)]" aria-hidden="true" />
                        <span>{t('materials.standardsLabel')}</span>
                      </div>
                      <div className="font-mono-tabular text-xs text-[var(--md-text)]">
                        {mat.standards.join(' · ')}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[var(--md-border-subtle)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <AppLink
                    to={`/configurateur?lot=${encodeURIComponent(mat.relatedLotIds[0] ?? 'habillage_exterieur_facade')}`}
                    className="inline-flex items-center min-h-[36px] text-xs font-semibold text-[var(--md-accent)] hover:underline whitespace-nowrap"
                  >
                    {t('materials.configureRelated')}
                  </AppLink>
                  <AppLink
                    to={`/contact?material=${encodeURIComponent(pickLocalized(locale, mat.nameFr, mat.nameAr))}`}
                    className="inline-flex items-center min-h-[36px] text-xs font-medium text-[var(--md-muted)] hover:text-[var(--md-text)] whitespace-nowrap"
                  >
                    {t('materials.requestSample')}
                  </AppLink>
                  <button
                    type="button"
                    disabled={compareFull}
                    onClick={() => toggleCompare(mat.slug)}
                    aria-pressed={isCompared}
                    className={`inline-flex items-center gap-1.5 min-h-[var(--md-control-h-sm)] px-2.5 text-xs font-medium rounded-md border transition-colors duration-150 whitespace-nowrap disabled:opacity-48 disabled:cursor-not-allowed ${
                      isCompared
                        ? 'border-[var(--md-accent)] bg-[var(--md-accent-soft)] text-[var(--md-accent)]'
                        : 'border-[var(--md-border)] text-[var(--md-muted)] hover:border-[var(--md-accent)]'
                    }`}
                  >
                    <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isCompared ? t('materials.compareSelectedBtn') : t('materials.compareToggleBtn')}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSheet(mat)}
                  className="md-btn-primary md-btn-sm shrink-0"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('materials.openSheet')}</span>
                </button>
              </div>
            </article>
            );
          })}
        </div>

        {/* Partners & Suppliers Block */}
        <PartnersSection
          partners={partners}
          materials={materials}
          onOpenMaterial={(mat) => setActiveSheet(mat)}
        />
      </div>

      {/* Printable Datasheet Modal (lazy-loaded) */}
      {activeSheet && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="w-full max-w-lg h-48 rounded-xl bg-[var(--md-surface)] animate-pulse" />
            </div>
          }
        >
          <MaterialDatasheetModal
            material={activeSheet}
            settings={settings}
            onClose={() => setActiveSheet(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
