import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import type { LotSlug, MaterialCategory, MaterialReference } from '../../../../../packages/shared/types.ts';

interface AdminMaterialsTabProps {
  token: string;
  materials: MaterialReference[];
  onRefresh: () => void;
}

const CATEGORY_LABELS: Record<MaterialCategory, { fr: string; ar: string }> = {
  fibrociment: { fr: 'Habillage extérieur · Fibrociment', ar: 'تكسية خارجية · فيبروسمنت' },
  alucobond: { fr: 'Habillage extérieur · ACP', ar: 'تكسية خارجية · ألواح ألمنيوم مركب' },
  mur_rideau: { fr: 'Menuiserie & Façade · Mur-rideau', ar: 'النجارة والواجهات · واجهة ستائرية' },
  trespa_hpl: { fr: 'Habillage extérieur · HPL', ar: 'تكسية خارجية · صفائح HPL' },
};

const ALL_LOT_OPTIONS: LotSlug[] = [
  'habillage_exterieur_facade',
  'menuiserie_aluminium',
  'revetements_muraux',
  'etancheite',
  'cloisons',
  'faux_plafonds',
  'revetements_sols',
  'carrelage_faience',
  'peinture',
  'menuiserie_bois',
  'autres',
];

function createEmptyMaterialForm(): Omit<MaterialReference, 'id'> & { id?: string } {
  return {
    slug: '',
    category: 'fibrociment',
    categoryLabelFr: CATEGORY_LABELS.fibrociment.fr,
    categoryLabelAr: CATEGORY_LABELS.fibrociment.ar,
    nameFr: '',
    nameAr: '',
    brandOrSupplier: '',
    shortSpecFr: '',
    shortSpecAr: '',
    fireRating: 'A2-s1,d0',
    standards: ['EN 13501-1'],
    thicknessOrDimensions: '',
    applicationsFr: '',
    applicationsAr: '',
    datasheetUrl: '',
    relatedLotIds: ['habillage_exterieur_facade'],
    active: true,
    sortOrder: 10,
  };
}

export function AdminMaterialsTab({ token, materials, onRefresh }: AdminMaterialsTabProps) {
  const { t } = useAppPreferences();
  const [form, setForm] = useState<Omit<MaterialReference, 'id'> & { id?: string }>(
    createEmptyMaterialForm()
  );
  const [standardsText, setStandardsText] = useState('EN 13501-1');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const handleSelectEdit = (mat: MaterialReference) => {
    setForm({
      ...mat,
      datasheetUrl: mat.datasheetUrl ?? '',
    });
    setStandardsText(mat.standards.join(', '));
    setFeedback('');
    setError('');
  };

  const handleReset = () => {
    setForm(createEmptyMaterialForm());
    setStandardsText('EN 13501-1');
    setFeedback('');
    setError('');
  };

  const handleToggleActive = async (mat: MaterialReference) => {
    setBusy(true);
    setError('');
    try {
      await api.adminSaveMaterial(token, {
        ...mat,
        datasheetUrl: mat.datasheetUrl ?? '',
        active: !mat.active,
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
      await api.adminDeleteMaterial(token, id);
      if (form.id === id) handleReset();
      onRefresh();
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLot = (lotId: LotSlug) => {
    setForm((prev) => {
      const exists = prev.relatedLotIds.includes(lotId);
      const next = exists
        ? prev.relatedLotIds.filter((id) => id !== lotId)
        : [...prev.relatedLotIds, lotId];
      return { ...prev, relatedLotIds: next.length > 0 ? next : [lotId] };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setError('');
    try {
      const standards = standardsText
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length >= 2);
      await api.adminSaveMaterial(token, {
        ...form,
        slug:
          form.slug.trim() ||
          form.nameFr
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, ''),
        standards: standards.length > 0 ? standards : ['EN 13501-1'],
        datasheetUrl: form.datasheetUrl?.trim() ?? '',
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
      {/* Existing materials list */}
      <div className="lg:col-span-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">
            {t('admin.tabMaterials')} ({materials.length})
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
          {materials.map((mat) => (
            <div key={mat.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectEdit(mat)}
                  className="text-start space-y-0.5 hover:opacity-80 min-w-0"
                >
                  <div className="text-sm font-semibold truncate">{mat.nameFr}</div>
                  <div className="text-xs font-mono-tabular text-[#5C606B] dark:text-[#9BA1AE]">
                    {mat.brandOrSupplier} · {mat.fireRating} · {mat.category}
                  </div>
                </button>
                <span
                  className={`px-2 py-0.5 text-[11px] font-medium rounded border shrink-0 ${
                    mat.active
                      ? 'border-[var(--md-success)]/40 bg-[var(--md-success-soft)] text-[var(--md-success)]'
                      : 'border-[#E5E2DC] dark:border-[#232834] text-[#5C606B] dark:text-[#9BA1AE]'
                  }`}
                >
                  {mat.active ? t('admin.statusActive') : t('admin.statusInactive')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSelectEdit(mat)}
                  className="px-2.5 py-1 text-xs rounded border border-[#E5E2DC] dark:border-[#232834]"
                >
                  {t('admin.edit')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleActive(mat)}
                  className="px-2.5 py-1 text-xs rounded border border-[#E5E2DC] dark:border-[#232834]"
                >
                  {mat.active ? t('admin.deactivate') : t('admin.activate')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelete(mat.id)}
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

      {/* Create / Edit form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4"
      >
        <h3 className="font-display text-base font-semibold">
          {form.id ? `${t('admin.edit')} : ${form.nameFr}` : t('admin.createMaterial')}
        </h3>

        {error && (
          <div className="p-3 rounded-lg border border-[var(--md-error)] bg-[var(--md-error-soft)] text-xs text-[var(--md-error)]">
            {error}
          </div>
        )}
        {feedback && <div className="text-xs text-[var(--md-success)]">{feedback}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span>Nom (FR) *</span>
            <input
              required
              minLength={2}
              value={form.nameFr}
              onChange={(e) => setForm({ ...form, nameFr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>الاسم (AR) *</span>
            <input
              required
              minLength={2}
              dir="rtl"
              value={form.nameAr}
              onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>Slug *</span>
            <input
              required
              minLength={2}
              value={form.slug}
              placeholder="ex: alucobond-a2"
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>Catégorie</span>
            <select
              value={form.category}
              onChange={(e) => {
                const cat = e.target.value as MaterialCategory;
                setForm({
                  ...form,
                  category: cat,
                  categoryLabelFr: CATEGORY_LABELS[cat].fr,
                  categoryLabelAr: CATEGORY_LABELS[cat].ar,
                });
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            >
              <option value="fibrociment">Fibrociment</option>
              <option value="alucobond">Alucobond® (ACP)</option>
              <option value="mur_rideau">Mur-rideau Aluminium</option>
              <option value="trespa_hpl">Trespa® HPL</option>
            </select>
          </label>
          <label className="space-y-1">
            <span>Fabricant / Fournisseur *</span>
            <input
              required
              minLength={2}
              value={form.brandOrSupplier}
              onChange={(e) => setForm({ ...form, brandOrSupplier: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>Classement feu *</span>
            <input
              required
              value={form.fireRating}
              placeholder="A2-s1,d0"
              onChange={(e) => setForm({ ...form, fireRating: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>Épaisseur / Dimensions *</span>
            <input
              required
              minLength={2}
              value={form.thicknessOrDimensions}
              placeholder="4 mm · 1500 x 3200 mm"
              onChange={(e) => setForm({ ...form, thicknessOrDimensions: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="space-y-1">
            <span>Normes (séparées par virgule) *</span>
            <input
              required
              value={standardsText}
              placeholder="EN 13501-1, NF EN 494"
              onChange={(e) => setStandardsText(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span>{t('admin.datasheetUrlLabel')}</span>
            <input
              type="url"
              value={form.datasheetUrl ?? ''}
              placeholder="https://... (laisser vide si fournie sur demande)"
              onChange={(e) => setForm({ ...form, datasheetUrl: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span>Descriptif technique (FR) *</span>
            <textarea
              rows={2}
              required
              minLength={4}
              value={form.shortSpecFr}
              onChange={(e) => setForm({ ...form, shortSpecFr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span>الوصف التقني (AR) *</span>
            <textarea
              rows={2}
              required
              minLength={4}
              dir="rtl"
              value={form.shortSpecAr}
              onChange={(e) => setForm({ ...form, shortSpecAr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span>Applications (FR) *</span>
            <input
              required
              minLength={4}
              value={form.applicationsFr}
              onChange={(e) => setForm({ ...form, applicationsFr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span>مجالات الاستخدام (AR) *</span>
            <input
              required
              minLength={4}
              dir="rtl"
              value={form.applicationsAr}
              onChange={(e) => setForm({ ...form, applicationsAr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]"
            />
          </label>
        </div>

        <div className="space-y-2 text-xs">
          <div className="font-medium">Lots associés</div>
          <div className="flex flex-wrap gap-2">
            {ALL_LOT_OPTIONS.map((lotId) => (
              <label
                key={lotId}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#E5E2DC] dark:border-[#232834] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form.relatedLotIds.includes(lotId)}
                  onChange={() => handleToggleLot(lotId)}
                />
                <span className="font-mono-tabular">{lotId}</span>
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
