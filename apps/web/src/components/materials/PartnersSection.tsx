import { ArrowUpRight, Building2 } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import type { MaterialReference, PartnerSupplier } from '../../../../../packages/shared/types.ts';

interface PartnersSectionProps {
  partners: PartnerSupplier[];
  materials: MaterialReference[];
  onOpenMaterial?: (material: MaterialReference) => void;
}

export function PartnersSection({
  partners,
  materials,
  onOpenMaterial,
}: PartnersSectionProps) {
  const { locale, t } = useAppPreferences();

  if (partners.length === 0) return null;

  return (
    <section className="space-y-6 pt-10 border-t border-[var(--md-border-subtle)]">
      <div className="space-y-2 max-w-2xl">
        <span className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--md-accent)]">
          {t('partners.kicker')}
        </span>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight headline-balance">
          {t('partners.title')}
        </h2>
        <p className="text-sm sm:text-base text-[var(--md-muted)] leading-relaxed">
          {t('partners.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {partners.map((partner) => {
          const linkedMaterials = materials.filter((m) => partner.materialSlugs.includes(m.slug));
          return (
            <article
              key={partner.id}
              className="p-6 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--md-muted)]">
                  <span className="font-mono-tabular">{partner.origin}</span>
                  <Building2 className="w-4 h-4 text-[var(--md-accent)] shrink-0" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-semibold leading-snug">{partner.name}</h3>
                  <p className="text-xs font-medium text-[var(--md-accent)]">
                    {pickLocalized(locale, partner.roleFr, partner.roleAr)}
                  </p>
                </div>
                <p className="text-xs text-[var(--md-muted)] leading-relaxed">
                  {pickLocalized(locale, partner.specialtyFr, partner.specialtyAr)}
                </p>
              </div>

              {linkedMaterials.length > 0 && (
                <div className="pt-3 border-t border-[var(--md-border-subtle)] space-y-1.5">
                  <div className="text-xs uppercase tracking-wider text-[var(--md-muted)]">
                    {t('partners.linkedSheets')}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {linkedMaterials.map((mat) => (
                      <button
                        key={mat.id}
                        type="button"
                        onClick={() => onOpenMaterial?.(mat)}
                        className="inline-flex items-center justify-between gap-2 text-xs font-medium text-start text-[var(--md-text)] hover:text-[var(--md-accent)]  transition-colors"
                      >
                        <span className="truncate">{pickLocalized(locale, mat.nameFr, mat.nameAr)}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
