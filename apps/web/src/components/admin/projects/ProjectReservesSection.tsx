import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../../lib/api.ts';
import { useAppPreferences } from '../../../lib/i18nContext.tsx';
import type {
  DiagnosticProject,
  LotSlug,
  SiteReserveItem,
} from '../../../../../../packages/shared/types.ts';

interface ProjectReservesSectionProps {
  token: string;
  project: DiagnosticProject;
  busy: boolean;
  setBusy: (b: boolean) => void;
  onUpdated: (project: DiagnosticProject) => void;
}

export function ProjectReservesSection({
  token,
  project,
  busy,
  setBusy,
  onUpdated,
}: ProjectReservesSectionProps) {
  const { t } = useAppPreferences();
  const [resZone, setResZone] = useState('');
  const [resLot, setResLot] = useState<LotSlug>('habillage_exterieur_facade');
  const [resDesc, setResDesc] = useState('');

  const handleAddReserve = async (e: FormEvent) => {
    e.preventDefault();
    if (!resZone.trim() || !resDesc.trim()) return;
    const item: SiteReserveItem = {
      id: `res_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      zone: resZone.trim(),
      lotId: resLot,
      description: resDesc.trim(),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    const next = [...(project.siteReserves ?? []), item];
    setBusy(true);
    try {
      const res = await api.adminUpdateProjectStatus(token, project.id, {
        status: project.status,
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
    const next = (project.siteReserves ?? []).map((r) =>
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
      const res = await api.adminUpdateProjectStatus(token, project.id, {
        status: project.status,
        siteReserves: next,
      });
      onUpdated(res.project);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteReserve = async (reserveId: string) => {
    const next = (project.siteReserves ?? []).filter((r) => r.id !== reserveId);
    setBusy(true);
    try {
      const res = await api.adminUpdateProjectStatus(token, project.id, {
        status: project.status,
        siteReserves: next,
      });
      onUpdated(res.project);
    } finally {
      setBusy(false);
    }
  };

  return (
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
          {project.validatedMetres.map((m) => (
            <option key={m.lineId} value={m.lotId}>
              {m.lotId}
            </option>
          ))}
          {!project.validatedMetres.some((m) => m.lotId === 'habillage_exterieur_facade') && (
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

      {(project.siteReserves?.length ?? 0) === 0 ? (
        <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">{t('admin.reservesEmpty')}</p>
      ) : (
        <div className="space-y-2">
          {(project.siteReserves ?? []).map((res) => (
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
  );
}
