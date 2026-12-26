import { useState, type FormEvent } from 'react';
import { api } from '../../../lib/api.ts';
import type {
  CheckpointStatus,
  DiagnosticProject,
  LotSlug,
  MilestoneStatus,
} from '../../../../../../packages/shared/types.ts';

interface ProjectExecutionSectionProps {
  token: string;
  project: DiagnosticProject;
  busy: boolean;
  setBusy: (b: boolean) => void;
  onUpdated: (project: DiagnosticProject) => void;
}

export function ProjectExecutionSection({
  token,
  project,
  busy,
  setBusy,
  onUpdated,
}: ProjectExecutionSectionProps) {
  const [logNotes, setLogNotes] = useState('');
  const [logWeather, setLogWeather] = useState('Ensoleillé 24°C');
  const [logPhotos, setLogPhotos] = useState<File[]>([]);
  const [cpLot, setCpLot] = useState<LotSlug>('peinture');
  const [cpLabel, setCpLabel] = useState('');
  const [cpStatus, setCpStatus] = useState<CheckpointStatus>('PASS');

  const handleAddLog = async (e: FormEvent) => {
    e.preventDefault();
    if (!logNotes.trim()) return;
    setBusy(true);
    try {
      const res = await api.adminAddSiteLog(token, project.id, {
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
    if (!cpLabel.trim()) return;
    setBusy(true);
    try {
      const res = await api.adminAddCheckpoint(token, project.id, {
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

  return (
    <>
      <div className="space-y-2 pt-3 border-t border-[#E5E2DC] dark:border-[#232834]">
        <div className="text-sm font-semibold">Jalons & Avancement ({project.progressPercent}%)</div>
        <div className="space-y-2">
          {project.milestones.map((ms) => (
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
                      .adminUpdateMilestone(token, project.id, ms.id, {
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
                      .adminUpdateMilestone(token, project.id, ms.id, {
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
            {project.validatedMetres.map((m) => (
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
    </>
  );
}
