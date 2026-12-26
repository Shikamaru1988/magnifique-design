import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import type { MaterialReference, PartnerSupplier } from '../../../../../packages/shared/types.ts';

interface AdminPartnersTabProps {
  token: string;
  partners: PartnerSupplier[];
  materials: MaterialReference[];
  onRefresh: () => void;
}

function createEmptyPartnerForm(): Omit<PartnerSupplier, 'id'> & { id?: string } {
  return {
    slug: '',
    name: '',
    roleFr: '',
    roleAr: '',
    specialtyFr: '',
    specialtyAr: '',
    origin: 'Maroc / Europe',
    materialSlugs: [],
    websiteUrl: '',
    active: true,
    sortOrder: 10,
  };
}

export function AdminPartnersTab({
  token,
  partners,
  materials,
  onRefresh,
}: AdminPartnersTabProps) {
  const { t } = useAppPreferences();
  const [form, setForm] = useState<Omit<PartnerSupplier, 'id'> & { id?: string }>(
    createEmptyPartnerForm()
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const handleSelectEdit = (partner: PartnerSupplier) => {
    setForm({
      ...partner,
      websiteUrl: partner.websiteUrl ?? '',
    });
    setFeedback('');
    setError('');
  };

  const handleReset = () => {
    setForm(createEmptyPartnerForm());
    setFeedback('');
    setError('');
  };

  const handleToggleMaterial = (slug: string) => {
    setForm((prev) => ({
      ...prev,
      materialSlugs: prev.materialSlugs.includes(slug)
        ? prev.materialSlugs.filter((s) => s !== slug)
        : [...prev.materialSlugs, slug],
    }));
  };

  const handleToggleActive = async (partner: PartnerSupplier) => {
    setBusy(true);
    setError('');
    try {
      await api.adminSavePartner(token, {
        ...partner,
        websiteUrl: partner.websiteUrl ?? '',
        active: !partner.active,
      });
      setFeedback(t('admin.saved'));
      onRefresh();
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    setError('');
    try {
      await api.adminDeletePartner(token, id);
      if (form.id === id) handleReset();
      onRefresh();
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setError('');
    try {
      await api.adminSavePartner(token, {
        ...form,
        slug:
          form.slug.trim() ||
          form.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, ''),
        websiteUrl: form.websiteUrl?.trim() ?? '',
      });
      setFeedback(t('admin.saved'));
      handleReset();
      onRefresh();
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">
            {t('admin.tabPartners')} ({partners.length})
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834] hover:border-[var(--md-accent)]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('admin.newItem')}</span>
          </button>
        </div>

        <div className="divide-y divide-[#E5E2DC] dark:divide-[#232834] rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F]">
          {partners.map((partner) => (
            <div key={partner.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectEdit(partner)}
                  className="text-start space-y-0.5 hover:opacity-80 min-w-0"
                >
                  <div className="text-sm font-semibold truncate">{partner.name}</div>
                  <div className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">
                    {partner.roleFr} · {partner.origin}
                  </div>
                </button>
                <span
                  className={`px-2 py-0.5 text-[11px] font-medium rounded border shrink-0 ${
                    partner.active
                      ? 'border-[var(--md-success)]/40 bg-[var(--md-success-soft)] text-[var(--md-success)]'
                      : 'border-[#E5E2DC] dark:border-[#232834] text-[#5C606B] dark:text-[#9BA1AE]'
                  }`}
                >
                  {partner.active ? t('admin.statusActive') : t('admin.statusInactive')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSelectEdit(partner)}
                  className="px-2.5 py-1 text-xs rounded border border-[#E5E2DC] dark:border-[#232834]"
                >
                  {t('admin.edit')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleActive(partner)}
                  className="px-2.5 py-1 text-xs rounded border border-[#E5E2DC] dark:border-[#232834]"
                >
                  {partner.active ? t('admin.deactivate') : t('admin.activate')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelete(partner.id)}
                  className="ms-auto p-1 text-[var(--md-error)] hover:bg-[var(--md-error-soft)] rounded"
                  aria-label={t('admin.delete')}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4"
      >
        <h3 className="font-display text-base font-semibold">
          {form.id ? `${t('admin.edit')} : ${form.name}` : t('admin.createPartner')}
        </h3>

        {error && (
          <div className="p-3 rounded-lg border border-[var(--md-error)] bg-[var(--md-error-soft)] text-xs text-[var(--md-error)]">
            {error}
          </div>
        )}
        {feedback && <div className="text-xs text-[var(--md-success)]">{feedback}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span>Nom du partenaire / fournisseur *</span>
            <input
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>Slug *</span>
            <input
              required
              minLength={2}
              value={form.slug}
              placeholder="ex: alucobond-3a"
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>Rôle (FR) *</span>
            <input
              required
              minLength={2}
              value={form.roleFr}
              onChange={(e) => setForm({ ...form, roleFr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>الدور (AR) *</span>
            <input
              required
              minLength={2}
              dir="rtl"
              value={form.roleAr}
              onChange={(e) => setForm({ ...form, roleAr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span>Spécialité (FR) *</span>
            <input
              required
              minLength={4}
              value={form.specialtyFr}
              onChange={(e) => setForm({ ...form, specialtyFr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span>التخصص (AR) *</span>
            <input
              required
              minLength={4}
              dir="rtl"
              value={form.specialtyAr}
              onChange={(e) => setForm({ ...form, specialtyAr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>Origine *</span>
            <input
              required
              minLength={2}
              value={form.origin}
              onChange={(e) => setForm({ ...form, origin: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>Site web (optionnel)</span>
            <input
              type="url"
              value={form.websiteUrl ?? ''}
              placeholder="https://..."
              onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
        </div>

        <div className="space-y-2 text-xs">
          <div className="font-medium">Matériaux / Fiches associées</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {materials.map((mat) => (
              <label
                key={mat.id}
                className="flex items-center gap-2 p-2 rounded border border-[#E5E2DC] dark:border-[#232834] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form.materialSlugs.includes(mat.slug)}
                  onChange={() => handleToggleMaterial(mat.slug)}
                />
                <span className="truncate">{mat.nameFr}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            <span>{t('admin.activeVisibleLabel')}</span>
          </label>
          <div className="flex gap-2">
            {form.id && (
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834]"
              >
                {t('admin.cancel')}
              </button>
            )}
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90 disabled:opacity-50"
            >
              {busy ? t('common.loading') : t('admin.save')}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
