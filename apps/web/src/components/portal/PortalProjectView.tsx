import { useState } from 'react';
import { CheckCircle2, Download, AlertTriangle, MinusCircle, ShieldCheck } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { generateReceptionPdf } from '../../lib/pdfExport.ts';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import type { DiagnosticProject, MaterialReference, PublicSettings } from '../../../../../packages/shared/types.ts';
import { SiteTrackingTimeline } from './SiteTrackingTimeline.tsx';

interface PortalProjectViewProps {
  project: DiagnosticProject;
  settings: PublicSettings;
  authToken?: string;
  materials?: MaterialReference[];
}

export function PortalProjectView({ project, settings, materials }: PortalProjectViewProps) {
  const { locale, fmtNum, t } = useAppPreferences();
  const [pdfBusy, setPdfBusy] = useState(false);

  const statusLabel =
    project.status === 'ACTIVE'
      ? t('portal.statusActive')
      : project.status === 'RECEPTION'
        ? t('portal.statusReception')
        : project.status === 'WARRANTY'
          ? t('portal.statusWarranty')
          : t('portal.statusClosed');

  const handleDownloadReception = async () => {
    setPdfBusy(true);
    try {
      await generateReceptionPdf(project, settings);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div dir={locale === 'ar' ? 'rtl' : 'ltr'} className="space-y-8">
      {/* Breadcrumb & KPI Header */}
      <div className="p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono-tabular text-[#5C606B] dark:text-[#9BA1AE]">
              Diagnostic Chantier / {project.reference} · Devis {project.quoteReference} · {project.city}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight">{project.name}</h2>
            <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE] font-mono-tabular">
              {project.clientName} · {fmtNum(project.surfaceM2)} m² · {statusLabel}
            </div>
          </div>

          <button
            type="button"
            disabled={pdfBusy}
            onClick={handleDownloadReception}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{t('portal.downloadReceptionPdf')}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-4 border-t border-[#E5E2DC] dark:border-[#232834]">
          <div>
            <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">{t('portal.progressLabel')}</div>
            <div className="font-mono-tabular text-2xl font-bold mt-1">{project.progressPercent}%</div>
          </div>
          <div>
            <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">Lots / Jalons</div>
            <div className="font-mono-tabular text-2xl font-bold mt-1">{project.milestones.length}</div>
          </div>
          <div>
            <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">Contrôles qualité</div>
            <div className="font-mono-tabular text-2xl font-bold mt-1">{project.checkpoints.length}</div>
          </div>
          <div>
            <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">{t('portal.reservesKpiLabel')}</div>
            <div className="font-mono-tabular text-2xl font-bold mt-1">
              {(project.reception?.reserves.filter((r) => r.status === 'OPEN').length ?? 0) +
                (project.siteReserves?.filter((r) => r.status === 'open').length ?? 0)}
            </div>
          </div>
        </div>
      </div>

      {/* 5-step Site Tracking Timeline & Retained Materials */}
      <SiteTrackingTimeline project={project} materials={materials} />

      {/* Validated Metres Table */}
      <section className="p-4 sm:p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
        <h3 className="font-display text-lg font-semibold">{t('portal.metresTitle')}</h3>
        <div className="md:hidden space-y-2.5">
          {project.validatedMetres.map((m) => (
            <div
              key={m.lineId}
              className="p-3.5 rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12] space-y-1.5"
            >
              <div className="text-sm font-medium">
                {pickLocalized(locale, m.designationFr, m.designationAr)}
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono-tabular text-[#5C606B] dark:text-[#9BA1AE]">
                  {fmtNum(m.quantity)} {m.unit}
                </span>
                <span className={m.verifiedOnSite ? 'font-semibold text-[var(--md-success)]' : 'text-[#5C606B] dark:text-[#9BA1AE]'}>
                  {m.verifiedOnSite ? t('portal.verifiedSite') : t('portal.pendingSite')}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#E5E2DC] dark:border-[#232834] text-xs text-[#5C606B] dark:text-[#9BA1AE]">
                <th className="py-2 text-start font-medium">{t('portal.colLot')}</th>
                <th className="py-2 text-end font-medium">{t('portal.colQty')}</th>
                <th className="py-2 text-end font-medium">{t('portal.colSiteStatus')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
              {project.validatedMetres.map((m) => (
                <tr key={m.lineId}>
                  <td className="py-3 pe-4 font-medium">
                    {pickLocalized(locale, m.designationFr, m.designationAr)}
                  </td>
                  <td className="py-3 text-end font-mono-tabular whitespace-nowrap">
                    {fmtNum(m.quantity)} {m.unit}
                  </td>
                  <td className="py-3 text-end text-xs font-medium">
                    <span className={m.verifiedOnSite ? 'text-[var(--md-success)]' : 'text-[#5C606B] dark:text-[#9BA1AE]'}>
                      {m.verifiedOnSite ? t('portal.verifiedSite') : t('portal.pendingSite')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Gantt / Milestones Timeline */}
      <section className="p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
        <h3 className="font-display text-lg font-semibold">{t('portal.milestonesTitle')}</h3>
        <div className="space-y-4">
          {project.milestones.map((ms) => (
            <div key={ms.id} className="space-y-2 pb-4 border-b last:border-b-0 border-[#E5E2DC]/60 dark:divide-[#232834]/60">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold">{pickLocalized(locale, ms.titleFr, ms.titleAr)}</span>
                <span className="font-mono-tabular text-xs text-[#5C606B] dark:text-[#9BA1AE]">
                  {ms.plannedStart} → {ms.plannedEnd} · {ms.progressPercent}% ({ms.status})
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#EAE6DF] dark:bg-[#232834] overflow-hidden">
                <div
                  className="h-full bg-[#9C5B25] transition-all"
                  style={{ width: `${ms.progressPercent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Quality Checkpoints & Daily Site Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
          <h3 className="font-display text-lg font-semibold">{t('portal.checkpointsTitle')}</h3>
          {project.checkpoints.length === 0 ? (
            <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">—</p>
          ) : (
            <div className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
              {project.checkpoints.map((cp) => (
                <div key={cp.id} className="py-3 flex items-start justify-between gap-3 text-sm">
                  <div>
                    <div className="font-medium">{cp.label}</div>
                    <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE] font-mono-tabular">
                      {cp.lotId} · {cp.checkedAt.slice(0, 10)}
                    </div>
                    {cp.notes && <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE] mt-1">{cp.notes}</p>}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      cp.status === 'PASS'
                        ? 'text-[var(--md-success)]'
                        : cp.status === 'FAIL'
                          ? 'text-[var(--md-error)]'
                          : 'text-[#5C606B]'
                    }`}
                  >
                    {cp.status === 'PASS' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : cp.status === 'FAIL' ? (
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {cp.status === 'PASS'
                        ? t('portal.passLabel')
                        : cp.status === 'FAIL'
                          ? t('portal.failLabel')
                          : t('portal.naLabel')}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
          <h3 className="font-display text-lg font-semibold">{t('portal.logsTitle')}</h3>
          {project.logs.length === 0 ? (
            <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">—</p>
          ) : (
            <div className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
              {project.logs.map((log) => (
                <div key={log.id} className="py-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between text-xs font-mono-tabular text-[#5C606B] dark:text-[#9BA1AE]">
                    <span>{log.logDate} · {log.weather}</span>
                    <span>{log.authorEmail}</span>
                  </div>
                  <p className="text-sm leading-relaxed">{log.notes}</p>
                  {log.blockers && (
                    <p className="text-xs text-[var(--md-warning)]">Blocage: {log.blockers}</p>
                  )}
                  {log.photoKeys.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {log.photoKeys.map((key) => (
                        <img
                          key={key}
                          src={`/api/v1/portal/photos/${encodeURIComponent(key)}?ref=${encodeURIComponent(project.reference)}&token=${encodeURIComponent(project.publicPortalToken)}`}
                          alt={`${project.reference} ${log.logDate}`}
                          loading="lazy"
                          decoding="async"
                          width={400}
                          height={224}
                          referrerPolicy="no-referrer"
                          className="w-full h-28 object-cover rounded-lg border border-[#E5E2DC] dark:border-[#232834]"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Zone-level Site Reserves (Punch list) */}
      {(project.siteReserves?.length ?? 0) > 0 && (() => {
        const reserves = project.siteReserves ?? [];
        const openCount = reserves.filter((r) => r.status === 'open').length;
        return (
          <section className="p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold">{t('portal.reservesTitle')}</h3>
              <span className="font-mono-tabular text-xs text-[#5C606B] dark:text-[#9BA1AE]">
                {openCount} / {reserves.length} {t('portal.reservesOpenCountLabel')}
              </span>
            </div>

            {openCount > 0 && (
              <div className="p-3.5 rounded-lg border border-[var(--md-warning)]/40 bg-[var(--md-warning-soft)] text-xs text-[var(--md-warning)] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t('portal.reservesOpenReminder')}</span>
              </div>
            )}

            <div className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
              {reserves.map((res) => (
                <div key={res.id} className="py-3 flex flex-wrap items-start justify-between gap-3 text-sm">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
                      <span className="font-semibold text-[#9C5B25] dark:text-[#E09250]">{res.zone}</span>
                      <span className="text-[#5C606B] dark:text-[#9BA1AE]">· {res.lotId}</span>
                    </div>
                    <p className="text-sm">{res.description}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-xs font-semibold rounded border whitespace-nowrap shrink-0 ${
                      res.status === 'resolved'
                        ? 'border-[var(--md-success)]/40 bg-[var(--md-success-soft)] text-[var(--md-success)]'
                        : 'border-[var(--md-warning)]/40 bg-[var(--md-warning-soft)] text-[var(--md-warning)]'
                    }`}
                  >
                    {res.status === 'resolved' ? t('portal.reserveResolved') : t('portal.reserveOpen')}
                  </span>
                </div>
              ))}
            </div>
          </section>
        );
      })()}

      {/* Reception Reserves & Warranty */}
      {project.reception && (
        <section className="p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className="font-display text-lg font-semibold">{t('portal.receptionTitle')}</h3>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--md-success)] font-mono-tabular">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                {t('portal.warrantyUntil')} {project.reception.warrantyExpiresAt} ({project.reception.warrantyMonths} mois)
              </span>
            </div>
          </div>

          <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE] font-mono-tabular">
            Réception le {project.reception.receptionDate} · Signataires : {project.reception.signedByClientName} / {project.reception.signedByEngineer}
          </div>

          {project.reception.reserves.length > 0 && (
            <div className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
              {project.reception.reserves.map((res) => (
                <div key={res.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <span className="font-mono-tabular text-xs text-[#9C5B25] me-2">{res.lotId}</span>
                    <span>{res.description}</span>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                      res.status === 'RESOLVED' ? 'text-[var(--md-success)]' : 'text-[var(--md-warning)]'
                    }`}
                  >
                    {res.status === 'RESOLVED' ? t('portal.reserveResolved') : t('portal.reserveOpen')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
