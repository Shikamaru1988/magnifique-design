import { Columns3, FileText, X } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import type { MaterialCategory, MaterialReference } from '../../../../../packages/shared/types.ts';

interface ComparatorProfile {
  usageFr: string;
  usageAr: string;
  uvLittoralFr: string;
  uvLittoralAr: string;
  maintenanceFr: string;
  maintenanceAr: string;
  leadTimeFr: string;
  leadTimeAr: string;
}

const CATEGORY_COMPARATOR_PROFILES: Record<MaterialCategory, ComparatorProfile> = {
  fibrociment: {
    usageFr: 'Bardage ventilé, façades ERP & logements collectifs',
    usageAr: 'تكسية واجهات مهواة ومباني جماعية وعمومية',
    uvLittoralFr: 'Très bonne tenue UV / ambiance marine (fixations inox A4)',
    uvLittoralAr: 'مقاومة ممتازة للأشعة والجو الساحلي (مثبتات ستانلس A4)',
    maintenanceFr: 'Faible — lavage doux annuel, teinté masse selon gamme',
    maintenanceAr: 'منخفضة — غسيل خفيف سنوي، ملون في الكتلة حسب النوع',
    leadTimeFr: '3 à 5 semaines (stock ou commande usine)',
    leadTimeAr: '3 إلى 5 أسابيع (متوفر أو بطلب من المصنع)',
  },
  alucobond: {
    usageFr: 'Façades architecturales, bureaux, bandeaux & enseignes',
    usageAr: 'واجهات معمارية ومكاتب وأشرطة وتكسية تجارية',
    uvLittoralFr: 'Excellente (PVDF) — traitement Seaside recommandé en zone côtière',
    uvLittoralAr: 'ممتازة (PVDF) — يُنصح بمعالجة ساحلية قرب البحر',
    maintenanceFr: 'Très faible — nettoyage eau + détergent neutre',
    maintenanceAr: 'منخفضة جداً — تنظيف بالماء ومنظف محايد',
    leadTimeFr: '2 à 4 semaines (+ usinage cassettes fraisage-pliage)',
    leadTimeAr: '2 إلى 4 أسابيع (+ تصنيع وتشكيل الألواح)',
  },
  mur_rideau: {
    usageFr: 'Façades vitrées tertiaires, halls, vitrines toute hauteur',
    usageAr: 'واجهات زجاجية مكتبية وبهوات ومباني تجارية كبرى',
    uvLittoralFr: 'Optimale avec labels QUALICOAT Seaside / QUALANOD',
    uvLittoralAr: 'مثلى مع شهادات QUALICOAT Seaside / QUALANOD',
    maintenanceFr: 'Modérée — contrôle joints EPDM & nettoyage vitrage périodique',
    maintenanceAr: 'متوسطة — فحص الفواصل وتنظيف دوري للزجاج',
    leadTimeFr: '6 à 10 semaines (études BET, extrusion & vitrage)',
    leadTimeAr: '6 إلى 10 أسابيع (دراسات تقنية وألمنيوم وزجاج)',
  },
  trespa_hpl: {
    usageFr: 'Façades exposées aux chocs, établissements scolaires & santé',
    usageAr: 'واجهات معرضة للصدمات ومدارس ومرافق صحية',
    uvLittoralFr: 'Excellente tenue UV/intempéries (surface EBC fermée)',
    uvLittoralAr: 'مقاومة عالية للأشعة والعوامل الجوية (سطح EBC محكم)',
    maintenanceFr: 'Très faible — non poreux, résistant aux graffitis',
    maintenanceAr: 'منخفضة جداً — غير مسامي ومقاوم للبقع والكتابة',
    leadTimeFr: '3 à 6 semaines selon teinte et format',
    leadTimeAr: '3 إلى 6 أسابيع حسب اللون والمقاس',
  },
};

interface MaterialComparatorProps {
  materials: MaterialReference[];
  selectedSlugs: string[];
  onToggle: (slug: string) => void;
  onClear: () => void;
  onOpenSheet: (mat: MaterialReference) => void;
}

export function MaterialComparator({
  materials,
  selectedSlugs,
  onToggle,
  onClear,
  onOpenSheet,
}: MaterialComparatorProps) {
  const { locale, t } = useAppPreferences();
  const selected = selectedSlugs
    .map((slug) => materials.find((m) => m.slug === slug))
    .filter((m): m is MaterialReference => Boolean(m));

  if (selected.length === 0) {
    return (
      <div className="p-4 rounded-xl border border-dashed border-[var(--md-border-subtle)] bg-[var(--md-canvas)]/60 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--md-muted)]">
        <div className="flex items-center gap-2">
          <Columns3 className="w-4 h-4 text-[var(--md-accent)] shrink-0" aria-hidden="true" />
          <span>{t('materials.compareSelectHint')}</span>
        </div>
      </div>
    );
  }

  const rows: Array<{ label: string; render: (mat: MaterialReference, profile: ComparatorProfile) => string }> = [
    {
      label: t('materials.compareCriteriaUsage'),
      render: (_m, p) => pickLocalized(locale, p.usageFr, p.usageAr),
    },
    {
      label: t('materials.compareCriteriaFire'),
      render: (m) => m.fireRating,
    },
    {
      label: t('materials.compareCriteriaUv'),
      render: (_m, p) => pickLocalized(locale, p.uvLittoralFr, p.uvLittoralAr),
    },
    {
      label: t('materials.compareCriteriaMaintenance'),
      render: (_m, p) => pickLocalized(locale, p.maintenanceFr, p.maintenanceAr),
    },
    {
      label: t('materials.compareCriteriaLeadTime'),
      render: (_m, p) => pickLocalized(locale, p.leadTimeFr, p.leadTimeAr),
    },
    {
      label: t('materials.dimensionsLabel'),
      render: (m) => m.thicknessOrDimensions,
    },
    {
      label: t('materials.standardsLabel'),
      render: (m) => m.standards.join(' · '),
    },
  ];

  return (
    <section
      id="material-comparator"
      className="p-5 sm:p-6 rounded-xl border border-[var(--md-border-accent)]/40 bg-[var(--md-surface)] space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Columns3 className="w-4 h-4 text-[var(--md-accent)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold">{t('materials.compareTitle')}</h2>
          </div>
          <p className="text-xs text-[var(--md-muted)]">
            {selected.length < 2 ? t('materials.compareAddOneMore') : t('materials.compareSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--md-border-subtle)] text-[var(--md-muted)] hover:text-[var(--md-text)]"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('materials.compareClearBtn')}</span>
        </button>
      </div>

      {/* Mobile snap cards (< 768px) — zero cramped table overflow */}
      <div className="md:hidden flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1">
        {selected.map((mat) => {
          const profile = CATEGORY_COMPARATOR_PROFILES[mat.category];
          return (
            <div
              key={mat.id}
              className="w-[82vw] max-w-[300px] shrink-0 snap-start p-4 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]/60 space-y-3"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[var(--md-border-subtle)] pb-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="font-display text-sm font-semibold text-[var(--md-text)] leading-snug">
                    {pickLocalized(locale, mat.nameFr, mat.nameAr)}
                  </div>
                  <div className="font-mono-tabular text-xs text-[var(--md-muted)]">
                    {mat.brandOrSupplier}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggle(mat.slug)}
                  aria-label={t('materials.compareRemoveBtn')}
                  className="p-2 -m-1 rounded hover:bg-[var(--md-surface-elevated)] text-[var(--md-muted)]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <dl className="space-y-2 text-xs">
                {rows.map((row) => (
                  <div key={row.label} className="space-y-0.5">
                    <dt className="text-xs text-[var(--md-muted)]">{row.label}</dt>
                    <dd className="font-medium leading-snug">{row.render(mat, profile)}</dd>
                  </div>
                ))}
              </dl>
              <button
                type="button"
                onClick={() => onOpenSheet(mat)}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('materials.openSheet')}</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Desktop side-by-side table (md+) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-xs sm:text-sm border-collapse min-w-[520px]">
          <thead>
            <tr className="border-b border-[var(--md-border-subtle)]">
              <th className="py-2.5 pe-4 text-start font-medium text-[var(--md-muted)] w-44">
                {t('materials.compareCriteriaHeader')}
              </th>
              {selected.map((mat) => (
                <th key={mat.id} className="py-2.5 px-3 text-start align-top">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-display font-semibold text-[var(--md-text)] leading-snug">
                        {pickLocalized(locale, mat.nameFr, mat.nameAr)}
                      </div>
                      <div className="font-mono-tabular text-xs font-normal text-[var(--md-muted)]">
                        {mat.brandOrSupplier}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggle(mat.slug)}
                      aria-label={t('materials.compareRemoveBtn')}
                      className="p-1 rounded hover:bg-[var(--md-surface-elevated)] text-[var(--md-muted)]"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
            {rows.map((row) => (
              <tr key={row.label}>
                <td className="py-3 pe-4 font-medium text-xs text-[var(--md-muted)] align-top">
                  {row.label}
                </td>
                {selected.map((mat) => {
                  const profile = CATEGORY_COMPARATOR_PROFILES[mat.category];
                  return (
                    <td key={mat.id} className="py-3 px-3 align-top text-xs leading-relaxed">
                      {row.render(mat, profile)}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <td className="py-3 pe-4 text-xs text-[var(--md-muted)]">
                {t('materials.openSheet')}
              </td>
              {selected.map((mat) => (
                <td key={mat.id} className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => onOpenSheet(mat)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-accent)] hover:underline"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('materials.openSheet')}</span>
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
