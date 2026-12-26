import { useState, type FormEvent } from 'react';
import { api } from '../../lib/api.ts';
import type { DiagnosticProject, LotSlug, ReserveStatus } from '../../../../../packages/shared/types.ts';

interface AdminReceptionSectionProps {
  token: string;
  project: DiagnosticProject;
  onUpdated: (project: DiagnosticProject) => void;
}

export function AdminReceptionSection({
  token,
  project,
  onUpdated,
}: AdminReceptionSectionProps) {
  const [receptionDate, setReceptionDate] = useState(
    project.reception?.receptionDate ?? new Date().toISOString().slice(0, 10)
  );
  const [signedByClientName, setSignedByClientName] = useState(
    project.reception?.signedByClientName ?? project.clientName
  );
  const [signedByEngineer, setSignedByEngineer] = useState(
    project.reception?.signedByEngineer ?? 'AHMAD LAMCHACH'
  );
  const [warrantyMonths, setWarrantyMonths] = useState(
    project.reception?.warrantyMonths ?? 12
  );
  const [reserves, setReserves] = useState(project.reception?.reserves ?? []);
  const [newReserveLot, setNewReserveLot] = useState<LotSlug>(
    project.validatedMetres[0]?.lotId ?? 'peinture'
  );
  const [newReserveDesc, setNewReserveDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddReserve = () => {
    if (!newReserveDesc.trim()) return;
    setReserves((prev) => [
      ...prev,
      {
        id: `res_${Date.now()}`,
        lotId: newReserveLot,
        description: newReserveDesc.trim(),
        status: 'OPEN' as ReserveStatus,
      },
    ]);
    setNewReserveDesc('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.adminUpsertReception(token, project.id, {
        receptionDate,
        signedByClientName,
        signedByEngineer,
        warrantyMonths,
        reserves: reserves.map((r) => ({
          id: r.id,
          lotId: r.lotId,
          description: r.description,
          status: r.status,
        })),
      });
      onUpdated(res.project);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="pt-4 border-t border-[#E5E2DC] dark:border-[#232834] space-y-4"
    >
      <div className="text-sm font-semibold">Réception, Réserves & Garanties</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          type="date"
          value={receptionDate}
          onChange={(e) => setReceptionDate(e.target.value)}
          className="px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
        />
        <input
          type="text"
          value={signedByClientName}
          onChange={(e) => setSignedByClientName(e.target.value)}
          placeholder="Maître d'ouvrage"
          className="px-3 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
        />
        <input
          type="text"
          value={signedByEngineer}
          onChange={(e) => setSignedByEngineer(e.target.value)}
          placeholder="Ingénieur / Conducteur"
          className="px-3 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
        />
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={120}
          value={warrantyMonths}
          onChange={(e) => setWarrantyMonths(Number(e.target.value) || 12)}
          placeholder="Garantie (mois)"
          className="min-h-[40px] px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <select
          value={newReserveLot}
          onChange={(e) => setNewReserveLot(e.target.value as LotSlug)}
          className="min-h-[40px] px-2.5 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
        >
          {project.validatedMetres.map((m) => (
            <option key={m.lineId} value={m.lotId}>
              {m.lotId}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={newReserveDesc}
          onChange={(e) => setNewReserveDesc(e.target.value)}
          placeholder="Ajouter une réserve (ex: retouche joint angle salon)"
          className="w-full sm:w-auto sm:flex-1 min-w-0 min-h-[40px] px-3 py-2 text-xs rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
        />
        <button
          type="button"
          onClick={handleAddReserve}
          className="min-h-[40px] px-3 py-2 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834]"
        >
          + Réserve
        </button>
      </div>

      {reserves.length > 0 && (
        <div className="space-y-2">
          {reserves.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 text-xs p-2.5 rounded-lg bg-[#F8F7F4] dark:bg-[#0C0E12]"
            >
              <span>
                <strong className="font-mono-tabular me-2">{r.lotId}</strong>
                {r.description}
              </span>
              <button
                type="button"
                onClick={() =>
                  setReserves((prev) =>
                    prev.map((item) =>
                      item.id === r.id
                        ? { ...item, status: item.status === 'OPEN' ? 'RESOLVED' : 'OPEN' }
                        : item
                    )
                  )
                }
                className={`px-2.5 py-1 rounded border text-xs font-semibold ${
                  r.status === 'RESOLVED'
                    ? 'border-[var(--md-success)] text-[var(--md-success)]'
                    : 'border-[var(--md-warning)] text-[var(--md-warning)]'
                }`}
              >
                {r.status === 'RESOLVED' ? 'Levée' : 'Ouverte'}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
        >
          {saving ? 'Enregistrement…' : 'Valider le PV de Réception'}
        </button>
      </div>
    </form>
  );
}
