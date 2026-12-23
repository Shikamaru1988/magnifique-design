import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { syncRealizationToFirestore } from '../../lib/firebase.ts';
import type { PublicRealization } from '../../shared/types.ts';

interface AdminRealizationsTabProps {
  token: string;
  realizations: PublicRealization[];
  onRefresh: () => void;
}

export function AdminRealizationsTab({
  token,
  realizations,
  onRefresh,
}: AdminRealizationsTabProps) {
  const [titleFr, setTitleFr] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [city, setCity] = useState('Oujda');
  const [surfaceM2, setSurfaceM2] = useState(320);
  const [marketType, setMarketType] = useState<'PRIVATE' | 'PUBLIC'>('PRIVATE');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!titleFr.trim()) return;
    setSaving(true);
    try {
      const slug = titleFr
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const res = await api.adminSaveRealization(token, {
        slug: slug || `projet-${Date.now()}`,
        titleFr: titleFr.trim(),
        titleAr: titleAr.trim() || titleFr.trim(),
        city,
        marketType,
        buildingType: 'Résidentiel / Tertiaire',
        lotIds: ['carrelage_faience', 'peinture'],
        surfaceM2,
        year: new Date().getFullYear(),
        clientContextFr: 'Projet second œuvre suivi via Diagnostic Chantier.',
        clientContextAr: 'مشروع تشطيب متابع عبر نظام تشخيص الورش (Diagnostic Chantier).',
        beforeDescFr: 'Gros œuvre brut livré avant finitions.',
        beforeDescAr: 'هيكل خرساني خام قبل التشطيب.',
        afterDescFr: 'Finitions complètes livrées sans réserves.',
        afterDescAr: 'تسليم التشطيبات الكاملة بدون تحفظات.',
        beforeImageUrl: '/images/realizations/realization_villa_before.webp',
        afterImageUrl: '/images/realizations/realization_villa_after.webp',
        featuredOnHome: false,
        sortOrder: realizations.length + 1,
        published: true,
      });
      await syncRealizationToFirestore(res.realization);
      setTitleFr('');
      setTitleAr('');
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.adminDeleteRealization(token, id);
    onRefresh();
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleAdd}
        className="p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4"
      >
        <h2 className="font-display text-lg font-semibold">Ajouter une réalisation Avant / Après</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <input
            required
            placeholder="Titre FR"
            value={titleFr}
            onChange={(e) => setTitleFr(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
          />
          <input
            placeholder="Titre AR"
            value={titleAr}
            onChange={(e) => setTitleAr(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
          />
          <input
            required
            placeholder="Ville"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={10}
              value={surfaceM2}
              onChange={(e) => setSurfaceM2(Number(e.target.value) || 100)}
              className="w-24 px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
            <select
              value={marketType}
              onChange={(e) => setMarketType(e.target.value as 'PRIVATE' | 'PUBLIC')}
              className="flex-1 px-2 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            >
              <option value="PRIVATE">Privé</option>
              <option value="PUBLIC">Public</option>
            </select>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
        >
          Publier la réalisation
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {realizations.map((item) => (
          <div
            key={item.id}
            className="p-5 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] flex items-start justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono-tabular text-[#5C606B] dark:text-[#9BA1AE]">
                {item.city} · {item.marketType} · {item.surfaceM2} m²
              </div>
              <div className="font-semibold text-sm">{item.titleFr}</div>
              <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">{item.titleAr}</div>
            </div>
            <button
              type="button"
              onClick={() => handleDelete(item.id)}
              aria-label={`Supprimer ${item.titleFr}`}
              className="p-2 rounded-lg text-[var(--md-error)] hover:bg-[var(--md-error-soft)]"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
