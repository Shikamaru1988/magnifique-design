import { AlertTriangle, CheckCircle2, Clock, FileText, Loader2 } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { AppLink } from '../../lib/router.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import { MATERIALS_SEED } from '../../../../../packages/shared/materialsSeed.ts';
import type {
  DiagnosticProject,
  MaterialReference,
  MaterialVisaStatus,
} from '../../../../../packages/shared/types.ts';

type StepState = 'PENDING' | 'IN_PROGRESS' | 'VALIDATED';

interface TimelineStep {
  number: number;
  labelKey:
    | 'portal.step1'
    | 'portal.step2'
    | 'portal.step3'
    | 'portal.step4'
    | 'portal.step5';
  state: StepState;
}

function deriveTrackingSteps(project: DiagnosticProject): TimelineStep[] {
  const pct = project.progressPercent;
  const isReceptionOrLater =
    project.status === 'RECEPTION' || project.status === 'WARRANTY' || project.status === 'CLOSED';
  const hasSignedReception = Boolean(project.reception);
  const allMetresVerified =
    project.validatedMetres.length > 0 && project.validatedMetres.every((m) => m.verifiedOnSite);

  const step1: StepState =
    allMetresVerified || pct >= 15 || isReceptionOrLater ? 'VALIDATED' : 'IN_PROGRESS';
  const step2: StepState =
    pct >= 35 || isReceptionOrLater
      ? 'VALIDATED'
      : step1 === 'VALIDATED'
        ? 'IN_PROGRESS'
        : 'PENDING';
  const step3: StepState =
    pct >= 65 || isReceptionOrLater
      ? 'VALIDATED'
      : step2 === 'VALIDATED'
        ? 'IN_PROGRESS'
        : 'PENDING';
  const step4: StepState =
    pct >= 100 || isReceptionOrLater
      ? 'VALIDATED'
      : step3 === 'VALIDATED'
        ? 'IN_PROGRESS'
        : 'PENDING';
  const step5: StepState =
    hasSignedReception || project.status === 'WARRANTY' || project.status === 'CLOSED'
      ? 'VALIDATED'
      : project.status === 'RECEPTION'
        ? 'IN_PROGRESS'
        : 'PENDING';

  const derived: TimelineStep[] = [
    { number: 1, labelKey: 'portal.step1', state: step1 },
    { number: 2, labelKey: 'portal.step2', state: step2 },
    { number: 3, labelKey: 'portal.step3', state: step3 },
    { number: 4, labelKey: 'portal.step4', state: step4 },
    { number: 5, labelKey: 'portal.step5', state: step5 },
  ];

  if (project.trackingSteps && project.trackingSteps.length > 0) {
    const byStep = new Map(project.trackingSteps.map((item) => [item.step, item.status]));
    return derived.map((d) => ({
      ...d,
      state: byStep.get(d.number) ?? d.state,
    }));
  }

  return derived;
}

function resolveProjectMaterials(
  project: DiagnosticProject,
  catalog: MaterialReference[]
): MaterialReference[] {
  if (project.selectedMaterialSlugs?.length) {
    return catalog.filter((m) => project.selectedMaterialSlugs?.includes(m.slug));
  }
  const projectLots = new Set(project.validatedMetres.map((m) => m.lotId));
  return catalog.filter((mat) => mat.relatedLotIds.some((lotId) => projectLots.has(lotId)));
}

interface SiteTrackingTimelineProps {
  project: DiagnosticProject;
  materials?: MaterialReference[];
}

export function SiteTrackingTimeline({
  project,
  materials = MATERIALS_SEED,
}: SiteTrackingTimelineProps) {
  const { locale, t } = useAppPreferences();
  const steps = deriveTrackingSteps(project);
  const retainedMaterials = resolveProjectMaterials(project, materials);

  const badgeLabel = (state: StepState) =>
    state === 'VALIDATED'
      ? t('portal.stepValidated')
      : state === 'IN_PROGRESS'
        ? t('portal.stepInProgress')
        : t('portal.stepPending');

  const badgeClass = (state: StepState) =>
    state === 'VALIDATED'
      ? 'border-[var(--md-success)]/40 bg-[var(--md-success-soft)] text-[var(--md-success)]'
      : state === 'IN_PROGRESS'
        ? 'border-[#9C5B25]/40 bg-[#9C5B25]/10 text-[#9C5B25] dark:text-[#E09250]'
        : 'border-[#E5E2DC] dark:border-[#232834] text-[#5C606B] dark:text-[#9BA1AE]';

  return (
    <section className="p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-6">
      <div className="space-y-1">
        <h3 className="font-display text-lg font-semibold">{t('portal.trackingTitle')}</h3>
        <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">{t('portal.trackingSubtitle')}</p>
      </div>

      {/* 5-step tracking timeline */}
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {steps.map((step) => (
          <li
            key={step.number}
            className={`p-4 rounded-lg border flex flex-col justify-between gap-3 ${
              step.state === 'IN_PROGRESS'
                ? 'border-[#9C5B25] bg-[#9C5B25]/5'
                : step.state === 'VALIDATED'
                  ? 'border-[var(--md-success)]/40 bg-[var(--md-success-soft)]'
                  : 'border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-xs font-semibold text-[#5C606B] dark:text-[#9BA1AE]">
                0{step.number}
              </span>
              {step.state === 'VALIDATED' ? (
                <CheckCircle2 className="w-4 h-4 text-[var(--md-success)]" aria-hidden="true" />
              ) : step.state === 'IN_PROGRESS' ? (
                <Loader2 className="w-4 h-4 text-[#9C5B25] dark:text-[#E09250]" aria-hidden="true" />
              ) : (
                <Clock className="w-4 h-4 text-[#5C606B] dark:text-[#9BA1AE]" aria-hidden="true" />
              )}
            </div>
            <div className="text-sm font-semibold leading-snug">{t(step.labelKey)}</div>
            <span
              className={`w-fit px-2 py-0.5 text-[11px] font-medium rounded border ${badgeClass(step.state)}`}
            >
              {badgeLabel(step.state)}
            </span>
          </li>
        ))}
      </ol>

      {/* Retained Materials for this site */}
      <div className="pt-5 border-t border-[#E5E2DC] dark:border-[#232834] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold">{t('portal.retainedMaterialsTitle')}</h4>
          <AppLink
            to="/materiaux"
            className="text-xs font-medium text-[#9C5B25] dark:text-[#E09250] hover:underline"
          >
            {t('portal.browseAllMaterials')}
          </AppLink>
        </div>

        {retainedMaterials.length === 0 ? (
          <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">
            {t('portal.retainedMaterialsEmpty')}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {retainedMaterials.map((mat) => {
              const visa = project.materialVisas?.find((v) => v.materialSlug === mat.slug);
              const visaStatus: MaterialVisaStatus = visa?.status ?? 'pending_review';
              const visaLabel = t(`portal.visa.${visaStatus}` as Parameters<typeof t>[0]);
              const visaClass =
                visaStatus === 'approved'
                  ? 'border-[var(--md-success)]/40 bg-[var(--md-success-soft)] text-[var(--md-success)]'
                  : visaStatus === 'equivalence_proposed'
                    ? 'border-[var(--md-error)]/40 bg-[var(--md-error-soft)] text-[var(--md-error)]'
                    : visaStatus === 'sample_delivered' || visaStatus === 'sample_requested'
                      ? 'border-[#9C5B25]/40 bg-[#9C5B25]/10 text-[#9C5B25] dark:text-[#E09250]'
                      : 'border-[#E5E2DC] dark:border-[#232834] text-[#5C606B] dark:text-[#9BA1AE]';

              return (
                <div
                  key={mat.id}
                  className="p-3.5 rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <AppLink
                        to={`/materiaux?sheet=${encodeURIComponent(mat.slug)}`}
                        className="text-sm font-medium truncate block hover:text-[#9C5B25] dark:hover:text-[#E09250]"
                      >
                        {pickLocalized(locale, mat.nameFr, mat.nameAr)}
                      </AppLink>
                      <div className="text-xs font-mono-tabular text-[#5C606B] dark:text-[#9BA1AE]">
                        {mat.brandOrSupplier} · {mat.fireRating}
                      </div>
                    </div>
                    <AppLink
                      to={`/materiaux?sheet=${encodeURIComponent(mat.slug)}`}
                      aria-label={t('materials.openSheet')}
                      className="text-[#9C5B25] dark:text-[#E09250] shrink-0 mt-0.5"
                    >
                      <FileText className="w-4 h-4" aria-hidden="true" />
                    </AppLink>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className={`px-2 py-0.5 font-semibold rounded border ${visaClass}`}>
                      {visaLabel}
                    </span>
                    {visa?.reviewer && (
                      <span className="text-[#5C606B] dark:text-[#9BA1AE]">
                        {t('portal.visaReviewerLabel')} : {visa.reviewer}
                      </span>
                    )}
                  </div>

                  {visa?.note && (
                    <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE] leading-relaxed">
                      {visa.note}
                    </p>
                  )}

                  {visaStatus === 'equivalence_proposed' && (
                    <div className="flex items-start gap-1.5 text-[11px] text-[var(--md-error)] font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{t('portal.visaNoSilentSubstitution')}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
