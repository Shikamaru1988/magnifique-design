import { useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { generateReceptionPdf } from '../../lib/pdfExport.ts';
import { AppLink } from '../../lib/router.tsx';
import type {
  DiagnosticProject,
  DiagnosticProjectStatus,
  MaterialReference,
  PublicSettings,
} from '../../../../../packages/shared/types.ts';
import { AdminReceptionSection } from './AdminReceptionSection.tsx';
import { ProjectExecutionSection } from './projects/ProjectExecutionSection.tsx';
import { ProjectListSidebar } from './projects/ProjectListSidebar.tsx';
import { ProjectReservesSection } from './projects/ProjectReservesSection.tsx';
import { ProjectTrackingSection } from './projects/ProjectTrackingSection.tsx';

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
  const [busy, setBusy] = useState(false);
  const active = projects.find((p) => p.id === selectedId) ?? projects[0];

  if (projects.length === 0) {
    return (
      <div className="p-8 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] text-sm text-[#5C606B] dark:text-[#9BA1AE]">
        {t('admin.noProjects')}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <ProjectListSidebar
        projects={projects}
        activeId={active?.id ?? ''}
        onSelect={setSelectedId}
      />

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

          <ProjectTrackingSection
            token={token}
            project={active}
            materials={materials}
            busy={busy}
            setBusy={setBusy}
            onUpdated={onUpdated}
          />
          <ProjectExecutionSection
            token={token}
            project={active}
            busy={busy}
            setBusy={setBusy}
            onUpdated={onUpdated}
          />
          <ProjectReservesSection
            token={token}
            project={active}
            busy={busy}
            setBusy={setBusy}
            onUpdated={onUpdated}
          />
          <AdminReceptionSection key={active.id} token={token} project={active} onUpdated={onUpdated} />
        </div>
      )}
    </div>
  );
}
