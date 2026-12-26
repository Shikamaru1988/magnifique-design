import { useState } from 'react';
import { api } from '../../../lib/api.ts';
import { useAppPreferences } from '../../../lib/i18nContext.tsx';
import type {
  DiagnosticProject,
  MaterialReference,
  MaterialVisaRecord,
  MaterialVisaStatus,
  SiteTrackingStepRecord,
  SiteTrackingStepStatus,
} from '../../../../../../packages/shared/types.ts';

const TRACKING_STEP_LABELS = [
  { step: 1, key: 'portal.step1' },
  { step: 2, key: 'portal.step2' },
  { step: 3, key: 'portal.step3' },
  { step: 4, key: 'portal.step4' },
  { step: 5, key: 'portal.step5' },
] as const;

interface ProjectTrackingSectionProps {
  token: string;
  project: DiagnosticProject;
  materials: MaterialReference[];
  busy: boolean;
  setBusy: (b: boolean) => void;
  onUpdated: (project: DiagnosticProject) => void;
}

export function ProjectTrackingSection({
  token,
  project,
  materials,
  busy,
  setBusy,
  onUpdated,
}: ProjectTrackingSectionProps) {
  const { t } = useAppPreferences();
  const [visaDrafts, setVisaDrafts] = useState<
    Record<string, { status: MaterialVisaStatus; reviewer: string; note: string }>
  >({});

  const getVisaDraft = (slug: string) => {
    const key = `${project.id}:${slug}`;
    if (visaDrafts[key]) return visaDrafts[key];
    const existing = project.materialVisas?.find((v) => v.materialSlug === slug);
    return {
      status: existing?.status ?? ('pending_review' as MaterialVisaStatus),
      reviewer: existing?.reviewer ?? '',
      note: existing?.note ?? '',
    };
  };

  const handleSaveVisa = async (slug: string) => {
    const draft = getVisaDraft(slug);
    const prev = project.materialVisas ?? [];
    const record: MaterialVisaRecord = {
      materialSlug: slug,
      status: draft.status,
      reviewer: draft.reviewer.trim() || undefined,
      note: draft.note.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    const next = prev.some((v) => v.materialSlug === slug)
      ? prev.map((v) => (v.materialSlug === slug ? record : v))
      : [...prev, record];
    setBusy(true);
    try {
      const res = await api.adminUpdateProjectStatus(token, project.id, {
        status: project.status,
        materialVisas: next,
      });
      onUpdated(res.project);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* Validated Metres verification */}
      <div className="space-y-2">
        <div className="text-sm font-semibold">Métrés vérifiés sur chantier</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {project.validatedMetres.map((m) => (
            <label
              key={m.lineId}
              className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F8F7F4] dark:bg-[#0C0E12] text-xs cursor-pointer"
            >
              <span>
                {m.designationFr} ({m.quantity} {m.unit})
              </span>
              <input
                type="checkbox"
                checked={m.verifiedOnSite}
                onChange={() =>
                  api
                    .adminUpdateProjectStatus(token, project.id, {
                      status: project.status,
                      verifiedMetreLineId: m.lineId,
                      verifiedOnSite: !m.verifiedOnSite,
                    })
                    .then((r) => onUpdated(r.project))
                }
              />
            </label>
          ))}
        </div>
      </div>

      {/* 5-step site tracking controls (linked to /portal) */}
      <div className="space-y-3 pt-3 border-t border-[#E5E2DC] dark:border-[#232834]">
        <div className="text-sm font-semibold">{t('admin.trackingStepsTitle')}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {TRACKING_STEP_LABELS.map(({ step, key }) => {
            const current =
              project.trackingSteps?.find((s) => s.step === step)?.status ?? 'PENDING';
            return (
              <div
                key={step}
                className="p-2.5 rounded-lg bg-[#F8F7F4] dark:bg-[#0C0E12] space-y-1.5 text-xs"
              >
                <div className="font-medium leading-tight">
                  0{step}. {t(key)}
                </div>
                <select
                  aria-label={`Étape ${step} ${t(key)}`}
                  value={current}
                  onChange={(e) => {
                    const nextStatus = e.target.value as SiteTrackingStepStatus;
                    const nextSteps: SiteTrackingStepRecord[] = TRACKING_STEP_LABELS.map(
                      (item) => ({
                        step: item.step,
                        status:
                          item.step === step
                            ? nextStatus
                            : project.trackingSteps?.find((s) => s.step === item.step)?.status ??
                              'PENDING',
                      })
                    );
                    api
                      .adminUpdateProjectStatus(token, project.id, {
                        status: project.status,
                        trackingSteps: nextSteps,
                      })
                      .then((r) => onUpdated(r.project));
                  }}
                  className="w-full px-2 py-1 text-[11px] rounded border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]"
                >
                  <option value="PENDING">{t('portal.stepPending')}</option>
                  <option value="IN_PROGRESS">{t('portal.stepInProgress')}</option>
                  <option value="VALIDATED">{t('portal.stepValidated')}</option>
                </select>
              </div>
            );
          })}
        </div>
      </div>

      {/* Retained materials selection (linked to /portal) */}
      {materials.length > 0 && (
        <div className="space-y-2 pt-3 border-t border-[#E5E2DC] dark:border-[#232834]">
          <div className="text-sm font-semibold">{t('admin.retainedMaterialsTitle')}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {materials.map((mat) => {
              const selected = (project.selectedMaterialSlugs ?? []).includes(mat.slug);
              return (
                <label
                  key={mat.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F8F7F4] dark:bg-[#0C0E12] text-xs cursor-pointer"
                >
                  <span className="truncate">
                    {mat.nameFr} · {mat.fireRating}
                  </span>
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => {
                      const prev = project.selectedMaterialSlugs ?? [];
                      const next = selected
                        ? prev.filter((slug) => slug !== mat.slug)
                        : [...prev, mat.slug];
                      api
                        .adminUpdateProjectStatus(token, project.id, {
                          status: project.status,
                          selectedMaterialSlugs: next,
                        })
                        .then((r) => onUpdated(r.project));
                    }}
                  />
                </label>
              );
            })}
          </div>

          {(project.selectedMaterialSlugs?.length ?? 0) > 0 && (
            <div className="pt-3 space-y-2">
              <div className="text-xs font-semibold text-[#5C606B] dark:text-[#9BA1AE]">
                {t('admin.visaTitle')}
              </div>
              <div className="space-y-2">
                {(project.selectedMaterialSlugs ?? []).map((slug) => {
                  const mat = materials.find((m) => m.slug === slug);
                  if (!mat) return null;
                  const key = `${project.id}:${slug}`;
                  const draft = getVisaDraft(slug);
                  return (
                    <div
                      key={slug}
                      className="p-3 rounded-lg bg-[#F8F7F4] dark:bg-[#0C0E12] border border-[#E5E2DC] dark:border-[#232834] space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">{mat.nameFr}</span>
                        <span className="font-mono-tabular text-[11px] text-[#5C606B] dark:text-[#9BA1AE]">
                          {mat.fireRating}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          aria-label={`${t('admin.visaTitle')} ${mat.nameFr}`}
                          value={draft.status}
                          onChange={(e) =>
                            setVisaDrafts((prev) => ({
                              ...prev,
                              [key]: { ...draft, status: e.target.value as MaterialVisaStatus },
                            }))
                          }
                          className="px-2 py-1.5 rounded border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]"
                        >
                          <option value="pending_review">{t('portal.visa.pending_review')}</option>
                          <option value="sample_requested">{t('portal.visa.sample_requested')}</option>
                          <option value="sample_delivered">{t('portal.visa.sample_delivered')}</option>
                          <option value="approved">{t('portal.visa.approved')}</option>
                          <option value="equivalence_proposed">{t('portal.visa.equivalence_proposed')}</option>
                        </select>
                        <input
                          type="text"
                          value={draft.reviewer}
                          onChange={(e) =>
                            setVisaDrafts((prev) => ({
                              ...prev,
                              [key]: { ...draft, reviewer: e.target.value },
                            }))
                          }
                          placeholder={t('admin.visaReviewerPlaceholder')}
                          className="px-2 py-1.5 rounded border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]"
                        />
                        <input
                          type="text"
                          value={draft.note}
                          onChange={(e) =>
                            setVisaDrafts((prev) => ({
                              ...prev,
                              [key]: { ...draft, note: e.target.value },
                            }))
                          }
                          placeholder={t('admin.visaNotePlaceholder')}
                          className="px-2 py-1.5 rounded border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {draft.status === 'equivalence_proposed' ? (
                          <span className="text-[11px] text-[var(--md-error)]">
                            {t('portal.visaNoSilentSubstitution')}
                          </span>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSaveVisa(slug)}
                          className="px-3 py-1 rounded bg-[#17181C] dark:bg-[#F2F2F0] text-white dark:text-[#17181C] font-semibold"
                        >
                          {t('admin.visaSaveBtn')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
