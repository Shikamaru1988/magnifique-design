import { useState } from 'react';
import { LotImage } from '../LotImage.tsx';
import { api } from '../../lib/api.ts';
import { syncPublicLotToFirestore } from '../../lib/firebase.ts';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import type { OuvrageRecord, PublicLot } from '../../shared/types.ts';

interface AdminCatalogTabProps {
  token: string;
  lots: PublicLot[];
  ouvrages: OuvrageRecord[];
  onRefresh: () => void;
}

export function AdminCatalogTab({ token, lots, ouvrages, onRefresh }: AdminCatalogTabProps) {
  const { t } = useAppPreferences();
  const [savingId, setSavingId] = useState('');
  const [imageDrafts, setImageDrafts] = useState<Record<string, string>>({});
  const [imageNotice, setImageNotice] = useState<{ lotId: string; type: 'ok' | 'err'; text: string } | null>(null);

  const handleToggleLot = async (lot: PublicLot, field: 'active' | 'showPublicEstimate') => {
    setSavingId(lot.id);
    try {
      const res = await api.adminUpdateLot(token, lot.id, { [field]: !lot[field] });
      await syncPublicLotToFirestore(res.lot);
      onRefresh();
    } finally {
      setSavingId('');
    }
  };

  const handleSaveLotImage = async (lot: PublicLot, nextUrl: string) => {
    setSavingId(lot.id);
    setImageNotice(null);
    try {
      const res = await api.adminUpdateLot(token, lot.id, { imageUrl: nextUrl.trim() });
      await syncPublicLotToFirestore(res.lot);
      setImageDrafts((prev) => ({ ...prev, [lot.id]: res.lot.imageUrl ?? '' }));
      setImageNotice({ lotId: lot.id, type: 'ok', text: t('admin.saved') });
      onRefresh();
    } catch {
      setImageNotice({ lotId: lot.id, type: 'err', text: t('common.error') });
    } finally {
      setSavingId('');
    }
  };

  const handleSaveOuvrage = async (ouv: OuvrageRecord, price: number, margin: number) => {
    setSavingId(ouv.id);
    try {
      await api.adminUpdateOuvrage(token, ouv.id, {
        internalUnitPrice: price,
        marginPercent: margin,
      });
      onRefresh();
    } finally {
      setSavingId('');
    }
  };

  return (
    <div className="space-y-8">
      <div className="p-4 sm:p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold">Lots publics ({lots.length})</h2>
          <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">
            {t('expertises.illustrativeCaption')}
          </p>
        </div>

        <div className="md:hidden space-y-3">
          {lots.map((lot) => {
            const draft = imageDrafts[lot.id] ?? lot.imageUrl ?? `/images/lots/${lot.slug}.webp`;
            return (
              <div
                key={lot.id}
                className="p-3.5 rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12] space-y-3"
              >
                <div className="flex items-center gap-3">
                  <LotImage
                    slug={lot.id}
                    imageUrl={draft}
                    alt={lot.nameFr}
                    sizes="96px"
                    className="w-24 shrink-0 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{lot.nameFr}</div>
                    <div className="font-mono-tabular text-xs text-[#5C606B] dark:text-[#9BA1AE]">
                      {lot.slug} · {lot.unit}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setImageDrafts((prev) => ({ ...prev, [lot.id]: e.target.value }))}
                    placeholder={`/images/lots/${lot.slug}.webp`}
                    aria-label={`URL image ${lot.nameFr}`}
                    className="flex-1 min-w-0 min-h-[40px] px-2.5 text-xs font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]"
                  />
                  <button
                    type="button"
                    disabled={savingId === lot.id}
                    onClick={() => handleSaveLotImage(lot, draft)}
                    className="min-h-[40px] px-3 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white whitespace-nowrap shrink-0"
                  >
                    {t('admin.save')}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingId === lot.id}
                    onClick={() => handleToggleLot(lot, 'showPublicEstimate')}
                    className="flex-1 min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]"
                  >
                    Estimatif : {lot.showPublicEstimate ? t('common.yes') : t('common.no')}
                  </button>
                  <button
                    type="button"
                    disabled={savingId === lot.id}
                    onClick={() => handleToggleLot(lot, 'active')}
                    className="flex-1 min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]"
                  >
                    Actif : {lot.active ? t('common.yes') : t('common.no')}
                  </button>
                </div>
                {imageNotice?.lotId === lot.id && (
                  <p className={`text-xs ${imageNotice.type === 'ok' ? 'text-[var(--md-success)]' : 'text-[var(--md-error)]'}`}>
                    {imageNotice.text}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#E5E2DC] dark:border-[#232834] text-xs text-[#5C606B] dark:text-[#9BA1AE]">
                <th className="py-2 text-start">Visuel</th>
                <th className="py-2 text-start">Lot</th>
                <th className="py-2 text-start">URL image (remplaçable)</th>
                <th className="py-2 text-start">Unité</th>
                <th className="py-2 text-center">Estimatif public</th>
                <th className="py-2 text-center">Actif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]/60 dark:divide-[#232834]/60">
              {lots.map((lot) => {
                const defaultUrl = `/images/lots/${lot.slug}.webp`;
                const draft = imageDrafts[lot.id] ?? lot.imageUrl ?? defaultUrl;
                return (
                  <tr key={lot.id}>
                    <td className="py-2.5 pe-3">
                      <LotImage
                        slug={lot.id}
                        imageUrl={draft}
                        alt={lot.nameFr}
                        sizes="88px"
                        className="w-[88px] rounded-md border border-[#E5E2DC] dark:border-[#232834]"
                      />
                    </td>
                    <td className="py-3 pe-3 font-medium whitespace-nowrap">{lot.nameFr}</td>
                    <td className="py-3 pe-3 min-w-[260px]">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => setImageDrafts((prev) => ({ ...prev, [lot.id]: e.target.value }))}
                          placeholder={defaultUrl}
                          aria-label={`URL image ${lot.nameFr}`}
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono-tabular rounded border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
                        />
                        <button
                          type="button"
                          disabled={savingId === lot.id}
                          onClick={() => handleSaveLotImage(lot, draft)}
                          className="px-2.5 py-1.5 text-xs font-semibold rounded bg-[var(--md-accent-cta)] text-white whitespace-nowrap shrink-0"
                        >
                          {t('admin.save')}
                        </button>
                        {draft !== defaultUrl && (
                          <button
                            type="button"
                            disabled={savingId === lot.id}
                            onClick={() => handleSaveLotImage(lot, defaultUrl)}
                            className="px-2 py-1.5 text-xs rounded border border-[#E5E2DC] dark:border-[#232834] whitespace-nowrap shrink-0"
                            title="Réinitialiser"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      {imageNotice?.lotId === lot.id && (
                        <p className={`text-[11px] mt-1 ${imageNotice.type === 'ok' ? 'text-[var(--md-success)]' : 'text-[var(--md-error)]'}`}>
                          {imageNotice.text}
                        </p>
                      )}
                    </td>
                    <td className="py-3 font-mono-tabular text-xs">{lot.unit}</td>
                    <td className="py-3 text-center">
                      <button
                        type="button"
                        disabled={savingId === lot.id}
                        onClick={() => handleToggleLot(lot, 'showPublicEstimate')}
                        className="px-2.5 py-1 text-xs rounded border border-[#E5E2DC] dark:border-[#232834]"
                      >
                        {lot.showPublicEstimate ? t('common.yes') : t('common.no')}
                      </button>
                    </td>
                    <td className="py-3 text-center">
                      <button
                        type="button"
                        disabled={savingId === lot.id}
                        onClick={() => handleToggleLot(lot, 'active')}
                        className="px-2.5 py-1 text-xs rounded border border-[#E5E2DC] dark:border-[#232834]"
                      >
                        {lot.active ? t('common.yes') : t('common.no')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="p-4 sm:p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
        <h2 className="font-display text-lg font-semibold">Ouvrages & Prix Unitaires Confidentiels</h2>
        <div className="space-y-3">
          {ouvrages.map((ouv) => (
            <OuvrageRow
              key={ouv.id}
              ouvrage={ouv}
              saving={savingId === ouv.id}
              onSave={(price, margin) => handleSaveOuvrage(ouv, price, margin)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function OuvrageRow({
  ouvrage,
  saving,
  onSave,
}: {
  ouvrage: OuvrageRecord;
  saving: boolean;
  onSave: (price: number, margin: number) => void;
}) {
  const { t } = useAppPreferences();
  const [price, setPrice] = useState(ouvrage.internalUnitPrice);
  const [margin, setMargin] = useState(ouvrage.marginPercent);

  return (
    <div className="p-4 rounded-lg border border-[#E5E2DC] dark:border-[#232834] flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-0.5 max-w-md">
        <div className="font-mono-tabular text-xs text-[#9C5B25]">
          {ouvrage.code} · {ouvrage.unit}
        </div>
        <div className="text-sm font-medium">{ouvrage.designationFr}</div>
      </div>
      <div className="flex flex-wrap items-end gap-3 w-full sm:w-auto">
        <label className="text-xs space-y-1 flex-1 sm:flex-initial">
          <span className="block text-[#5C606B] dark:text-[#9BA1AE]">PU HT (MAD)</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value) || 0)}
            className="w-full sm:w-28 min-h-[44px] px-2.5 py-1.5 text-sm font-mono-tabular rounded border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
          />
        </label>
        <label className="text-xs space-y-1 flex-1 sm:flex-initial">
          <span className="block text-[#5C606B] dark:text-[#9BA1AE]">Marge (%)</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            max={95}
            value={margin}
            onChange={(e) => setMargin(Number(e.target.value) || 0)}
            className="w-full sm:w-20 min-h-[44px] px-2.5 py-1.5 text-sm font-mono-tabular rounded border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
          />
        </label>
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave(price, margin)}
          className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
        >
          {t('admin.save')}
        </button>
      </div>
    </div>
  );
}
