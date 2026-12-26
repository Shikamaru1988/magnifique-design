import { useState, type FormEvent } from 'react';
import { Download, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { generateReceptionPdf } from '../../lib/pdfExport.ts';
import { AppLink } from '../../lib/router.tsx';
import type {
  CheckpointStatus,
  DiagnosticProject,
  DiagnosticProjectStatus,
  LotSlug,
  MaterialReference,
  MaterialVisaRecord,
  MaterialVisaStatus,
  MilestoneStatus,
  PublicSettings,
  SiteReserveItem,
  SiteTrackingStepRecord,
  SiteTrackingStepStatus,
} from '../../../../../packages/shared/types.ts';
import { AdminReceptionSection } from './AdminReceptionSection.tsx';

const TRACKING_STEP_LABELS = [
  { step: 1, key: 'portal.step1' },
  { step: 2, key: 'portal.step2' },
  { step: 3, key: 'portal.step3' },
  { step: 4, key: 'portal.step4' },
  { step: 5, key: 'portal.step5' },
] as const;

interface AdminProjectsTabProps {
  token: string;
  projects: DiagnosticProject[];
  materials: MaterialReference[];
  settings: PublicSettings;
  onUpdated: (project: DiagnosticProject) => void;
}

export function AdminProjectsTab({
  token,
  projects,
  materials,
  settings,
  onUpdated,
}: AdminProjectsTabProps) {
  const { t } = useAppPreferences();
  const [selectedId, setSelectedId] = useState<string>(projects[0]?.id ?? '');
  const active = projects.find((p) => p.id === selectedId) ?? projects[0];

  const [logNotes, setLogNotes] = useState('');
  const [logWeather, setLogWeather] = useState('Ensoleillé 24°C');
  const [logPhotos, setLogPhotos] = useState<File[]>([]);
  const [cpLot, setCpLot] = useState<LotSlug>('peinture');
  const [cpLabel, setCpLabel] = useState('');
  const [cpStatus, setCpStatus] = useState<CheckpointStatus>('PASS');
  const [resZone, setResZone] = useState('');
  const [resLot, setResLot] = useState<LotSlug>('habillage_exterieur_facade');
  const [resDesc, setResDesc] = useState('');
  const [visaDrafts, setVisaDrafts] = useState<
    Record<string, { status: MaterialVisaStatus; reviewer: string; note: string }>
  >({});
  const [busy, setBusy] = useState(false);

  if (projects.length === 0) {
    return (
      <div className="p-8 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] text-sm text-[#5C606B] dark:text-[#9BA1AE]">
        {t('admin.noProjects')}
      </div>
    );
  }

  const handleAddLog = async (e: FormEvent) => {
    e.preventDefault();
    if (!active || !logNotes.trim()) return;
    setBusy(true);
    try {
      const res = await api.adminAddSiteLog(token, active.id, {
        logDate: new Date().toISOString().slice(0, 10),
        notes: logNotes.trim(),
        weather: logWeather.trim() || 'Clair',
        photos: logPhotos,
      });
      onUpdated(res.project);
      setLogNotes('');
      setLogPhotos([]);
    } finally {
      setBusy(false);
    }
  };

  const handleAddCheckpoint = async (e: FormEvent) => {
    e.preventDefault();
    if (!active || !cpLabel.trim()) return;
    setBusy(true);
    try {
      const res = await api.adminAddCheckpoint(token, active.id, {
        lotId: cpLot,
        label: cpLabel.trim(),
        status: cpStatus,
      });
      onUpdated(res.project);
      setCpLabel('');
    } finally {
      setBusy(false);
    }
  };

  const getVisaDraft = (slug: string) => {
    const key = `${active?.id ?? ''}:${slug}`;
    if (visaDrafts[key]) return visaDrafts[key];
    const existing = active?.materialVisas?.find((v) => v.materialSlug === slug);
    return {
      status: existing?.status ?? ('pending_review' as MaterialVisaStatus),
      reviewer: existing?.reviewer ?? '',
      note: existing?.note ?? '',
    };
  };

  const handleSaveVisa = async (slug: string) => {
    if (!active) return;
    const draft = getVisaDraft(slug);
    const prev = active.materialVisas ?? [];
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
      const res = await api.adminUpdateProjectStatus(token, active.id, {
        status: active.status,
        materialVisas: next,
      });
      onUpdated(res.project);
    } finally {
      setBusy(false);
    }
  };

  const handleAddReserve = async (e: FormEvent) => {
    e.preventDefault();
    if (!active || !resZone.trim() || !resDesc.trim()) return;
    const item: SiteReserveItem = {
      id: `res_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      zone: resZone.trim(),
      lotId: resLot,
      description: resDesc.trim(),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    const next = [...(active.siteReserves ?? []), item];
    setBusy(true);
    try {
      const res = await api.adminUpdateProjectStatus(token, active.id, {
        status: active.status,
        siteReserves: next,
      });
      onUpdated(res.project);
      setResZone('');
      setResDesc('');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReserve = async (reserveId: string) => {
    if (!active) return;
    const next = (active.siteReserves ?? []).map((r) =>
      r.id === reserveId
        ? {
            ...r,
            status: (r.status === 'open' ? 'resolved' : 'open') as SiteReserveItem['status'],
            resolvedAt: r.status === 'open' ? new Date().toISOString() : undefined,
          }
        : r
    );
    setBusy(true);
    try {
      const res = await api.adminUpdateProjectStatus(token, active.id, {
        status: active.status,
        siteReserves: next,
      });
      onUpdated(res.project);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteReserve = async (reserveId: string) => {
    if (!active) return;
    const next = (active.siteReserves ?? []).filter((r) => r.id !== reserveId);
    setBusy(true);
    try {
      const res = await api.adminUpdateProjectStatus(token, active.id, {
        status: active.status,
        siteReserves: next,
      });
      onUpdated(res.project);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 border border-[#E5E2DC] dark:border-[#232834] rounded-xl bg-white dark:bg-[#14171F] divide-y divide-[#E5E2DC] dark:divide-[#232834]">
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelectedId(p.id)}
            className={`w-full p-4 text-start transition-colors hover:bg-[#F8F7F4] dark:hover:bg-[#1C202B] ${
              active?.id === p.id ? 'bg-[#F8F7F4] dark:bg-[#1C202B]' : ''
            }`}
          >
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="font-semibold text-[#9C5B25]">{p.reference}</span>
              <span>{p.progressPercent}%</span>
            </div>
            <div className="text-sm font-semibold mt-1">{p.name}</div>
            <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">
              {p.clientName} · {p.status}
            </div>
          </button>
        ))}
      </div>

      {active && (
        <div className="lg:col-span-8 p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DC] dark:border-[#232834] pb-4">
            <div>
              <h2 className="font-display text-xl font-bold font-mono-tabular">
                {active.reference} · {active.name}
              </h2>
              <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE] font-mono-tabular">
                {active.clientName} ({active.clientEmail}) · Devis {active.quoteReference}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AppLink
                to={`/portal?ref=${encodeURIComponent(active.reference)}&token=${encodeURIComponent(active.publicPortalToken)}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834]"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Portail client</span>
              </AppLink>
              <button
                type="button"
                onClick={() => generateReceptionPdf(active, settings)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834]"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PV PDF</span>
              </button>
              <select
                value={active.status}
                onChange={(e) => {
                  const status = e.target.value as DiagnosticProjectStatus;
                  api.adminUpdateProjectStatus(token, active.id, { status }).then((r) => onUpdated(r.project));
                }}
                className="px-2.5 py-2 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="RECEPTION">RECEPTION</option>
                <option value="WARRANTY">WARRANTY</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>
          </div>

          {/* Validated Metres verification */}
          <div className="space-y-2">
            <div className="text-sm font-semibold">Métrés vérifiés sur chantier</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {active.validatedMetres.map((m) => (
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
                        .adminUpdateProjectStatus(token, active.id, {
                          status: active.status,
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
                  active.trackingSteps?.find((s) => s.step === step)?.status ?? 'PENDING';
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
                                : active.trackingSteps?.find((s) => s.step === item.step)?.status ??
                                  'PENDING',
                          })
                        );
                        api
                          .adminUpdateProjectStatus(token, active.id, {
                            status: active.status,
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
                  const selected = (active.selectedMaterialSlugs ?? []).includes(mat.slug);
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
                          const prev = active.selectedMaterialSlugs ?? [];
                          const next = selected
                            ? prev.filter((slug) => slug !== mat.slug)
                            : [...prev, mat.slug];
                          api
                            .adminUpdateProjectStatus(token, active.id, {
                              status: active.status,
                              selectedMaterialSlugs: next,
                            })
                            .then((r) => onUpdated(r.project));
                        }}
                      />
                    </label>
                  );
                })}
              </div>

              {/* Per-material Visa / Sample Workflow */}
              {(active.selectedMaterialSlugs?.length ?? 0) > 0 && (
                <div className="pt-3 space-y-2">
                  <div className="text-xs font-semibold text-[#5C606B] dark:text-[#9BA1AE]">
                    {t('admin.visaTitle')}
                  </div>
                  <div className="space-y-2">
                    {(active.selectedMaterialSlugs ?? []).map((slug) => {
                      const mat = materials.find((m) => m.slug === slug);
                      if (!mat) return null;
                      const key = `${active.id}:${slug}`;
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

          {/* Milestones progress */}
          <div className="space-y-2 pt-3 border-t border-[#E5E2DC] dark:border-[#232834]">
            <div className="text-sm font-semibold">Jalons & Avancement ({active.progressPercent}%)</div>
            <div className="space-y-2">
              {active.milestones.map((ms) => (
                <div
                  key={ms.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-lg bg-[#F8F7F4] dark:bg-[#0C0E12] text-xs"
                >
                  <span className="font-medium">{ms.titleFr}</span>
                  <div className="flex items-center gap-2 font-mono-tabular">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={ms.progressPercent}
                      onChange={(e) => {
                        const pct = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                        api
                          .adminUpdateMilestone(token, active.id, ms.id, {
                            progressPercent: pct,
                            status: pct === 100 ? 'COMPLETED' : pct > 0 ? 'IN_PROGRESS' : 'PENDING',
                          })
                          .then((r) => onUpdated(r.project));
                      }}
                      className="w-16 px-2 py-1 rounded border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]"
                    />
                    <span>%</span>
                    <select
                      value={ms.status}
                      onChange={(e) =>
                        api
                          .adminUpdateMilestone(token, active.id, ms.id, {
                            status: e.target.value as MilestoneStatus,
                          })
                          .then((r) => onUpdated(r.project))
                      }
                      className="px-2 py-1 rounded border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="BLOCKED">BLOCKED</option>
                      <option value="COMPLETED">COMPLETED</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Site Log + Checkpoint Forms */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#E5E2DC] dark:border-[#232834]">
            <form onSubmit={handleAddLog} className="space-y-2">
              <div className="text-xs font-semibold">Nouveau journal de chantier</div>
              <input
                type="text"
                value={logWeather}
                onChange={(e) => setLogWeather(e.target.value)}
                placeholder="Météo / Effectif"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              />
              <textarea
                rows={2}
                required
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                placeholder="Compte rendu terrain…"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              />
              <input
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.webp"
                onChange={(e) => setLogPhotos(Array.from(e.target.files ?? []).slice(0, 4))}
                className="block w-full text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#17181C] dark:bg-[#F2F2F0] text-white dark:text-[#17181C]"
              >
                Ajouter au journal
              </button>
            </form>

            <form onSubmit={handleAddCheckpoint} className="space-y-2">
              <div className="text-xs font-semibold">Ajouter un point de contrôle qualité</div>
              <select
                value={cpLot}
                onChange={(e) => setCpLot(e.target.value as LotSlug)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              >
                {active.validatedMetres.map((m) => (
                  <option key={m.lineId} value={m.lotId}>
                    {m.lotId}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={cpLabel}
                onChange={(e) => setCpLabel(e.target.value)}
                placeholder="Ex: Test planéité règle 2m"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              />
              <select
                value={cpStatus}
                onChange={(e) => setCpStatus(e.target.value as CheckpointStatus)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              >
                <option value="PASS">PASS (Conforme)</option>
                <option value="FAIL">FAIL (Non conforme)</option>
                <option value="NA">NA</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#17181C] dark:bg-[#F2F2F0] text-white dark:text-[#17181C]"
              >
                Enregistrer contrôle
              </button>
            </form>
          </div>

          {/* Zone-level Site Reserves (Punch list) */}
          <div className="space-y-3 pt-3 border-t border-[#E5E2DC] dark:border-[#232834]">
            <div className="text-sm font-semibold">{t('admin.reservesTitle')}</div>
            <form onSubmit={handleAddReserve} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                required
                value={resZone}
                onChange={(e) => setResZone(e.target.value)}
                placeholder={t('admin.reservesZonePlaceholder')}
                className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              />
              <select
                value={resLot}
                onChange={(e) => setResLot(e.target.value as LotSlug)}
                className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              >
                {active.validatedMetres.map((m) => (
                  <option key={m.lineId} value={m.lotId}>
                    {m.lotId}
                  </option>
                ))}
                {!active.validatedMetres.some((m) => m.lotId === 'habillage_exterieur_facade') && (
                  <option value="habillage_exterieur_facade">habillage_exterieur_facade</option>
                )}
              </select>
              <input
                type="text"
                required
                value={resDesc}
                onChange={(e) => setResDesc(e.target.value)}
                placeholder={t('admin.reservesDescPlaceholder')}
                className="sm:col-span-4 px-2.5 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
              />
              <button
                type="submit"
                disabled={busy}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-[#17181C] dark:bg-[#F2F2F0] text-white dark:text-[#17181C]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('admin.reservesAddBtn')}</span>
              </button>
            </form>

            {(active.siteReserves?.length ?? 0) === 0 ? (
              <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">{t('admin.reservesEmpty')}</p>
            ) : (
              <div className="space-y-2">
                {(active.siteReserves ?? []).map((res) => (
                  <div
                    key={res.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F8F7F4] dark:bg-[#0C0E12] text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-tabular font-semibold text-[#9C5B25] dark:text-[#E09250] me-2">
                        {res.zone}
                      </span>
                      <span className="text-[#5C606B] dark:text-[#9BA1AE] me-2">({res.lotId})</span>
                      <span>{res.description}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleReserve(res.id)}
                        className={`px-2 py-1 rounded border font-semibold ${
                          res.status === 'resolved'
                            ? 'border-[var(--md-success)]/40 bg-[var(--md-success-soft)] text-[var(--md-success)]'
                            : 'border-[var(--md-warning)]/40 bg-[var(--md-warning-soft)] text-[var(--md-warning)]'
                        }`}
                      >
                        {res.status === 'resolved' ? t('portal.reserveResolved') : t('portal.reserveOpen')}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteReserve(res.id)}
                        aria-label={t('admin.delete')}
                        className="p-1 rounded text-[var(--md-error)] hover:bg-[var(--md-error-soft)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <AdminReceptionSection key={active.id} token={token} project={active} onUpdated={onUpdated} />
        </div>
      )}
    </div>
  );
}
