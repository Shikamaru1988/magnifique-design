import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import type { AuditLogRecord, FaqItem, PublicSettings } from '../../../../../packages/shared/types.ts';

interface AdminSettingsTabProps {
  token: string;
  settings: PublicSettings;
  auditLogs: AuditLogRecord[];
  onUpdated: (settings: PublicSettings) => void;
}

type SettingsSection = 'identity' | 'contact' | 'hero' | 'pricing' | 'certs';

const SECTION_TABS: Array<{ id: SettingsSection; label: string }> = [
  { id: 'identity', label: 'Identité & Légal' },
  { id: 'contact', label: 'Coordonnées & Réseaux' },
  { id: 'hero', label: 'Hero, Médias & FAQ' },
  { id: 'pricing', label: 'Devis & Tarification' },
  { id: 'certs', label: 'Certificats & PDF' },
];

const inputClass =
  'w-full px-3 py-2 text-sm rounded-lg border border-[#E5E2DC] dark:border-[#232834] bg-[#F8F7F4] dark:bg-[#0C0E12]';

export function AdminSettingsTab({
  token,
  settings,
  auditLogs,
  onUpdated,
}: AdminSettingsTabProps) {
  const { fmtDate, t } = useAppPreferences();
  const [section, setSection] = useState<SettingsSection>('identity');
  const [form, setForm] = useState<PublicSettings>(settings);
  const [faqItems, setFaqItems] = useState<FaqItem[]>(settings.faqItems ?? []);
  const [certsText, setCertsText] = useState((settings.companyCertificates ?? []).join('\n'));
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setForm(settings);
    setFaqItems(settings.faqItems ?? []);
    setCertsText((settings.companyCertificates ?? []).join('\n'));
  }, [settings]);

  const handleAddFaq = () => {
    if (faqItems.length >= 12) return;
    setFaqItems((prev) => [...prev, { qFr: '', aFr: '', qAr: '', aAr: '' }]);
  };

  const handleUpdateFaq = (index: number, field: keyof FaqItem, value: string) => {
    setFaqItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveFaq = (index: number) => {
    setFaqItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');

    try {
      const companyCertificates = certsText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
        .slice(0, 12);

      const cleanedFaqItems = faqItems
        .map((item) => ({
          qFr: item.qFr.trim(),
          aFr: item.aFr.trim(),
          qAr: item.qAr.trim(),
          aAr: item.aAr.trim(),
        }))
        .filter((item) => item.qFr && item.aFr && item.qAr && item.aAr)
        .slice(0, 12);

      const payload: Partial<PublicSettings> = {
        brandName: form.brandName.trim(),
        taglineFr: form.taglineFr.trim(),
        taglineAr: form.taglineAr.trim(),
        accentColor: form.accentColor.trim(),
        founderName: form.founderName.trim(),
        city: form.city.trim(),
        phone: form.phone.trim(),
        whatsapp: (form.whatsapp ?? '').trim(),
        email: form.email.trim(),
        ice: (form.ice ?? '').trim(),
        rc: (form.rc ?? '').trim(),
        taxId: (form.taxId ?? '').trim(),
        patente: (form.patente ?? '').trim(),
        decennale: (form.decennale ?? '').trim(),
        logoUrl: (form.logoUrl ?? '').trim(),
        ogImageUrl: (form.ogImageUrl ?? '').trim(),
        addressFr: (form.addressFr ?? '').trim(),
        addressAr: (form.addressAr ?? '').trim(),
        hoursFr: (form.hoursFr ?? '').trim(),
        hoursAr: (form.hoursAr ?? '').trim(),
        instagramUrl: (form.instagramUrl ?? '').trim(),
        linkedinUrl: (form.linkedinUrl ?? '').trim(),
        facebookUrl: (form.facebookUrl ?? '').trim(),
        heroTitleFr: (form.heroTitleFr ?? '').trim(),
        heroTitleAr: (form.heroTitleAr ?? '').trim(),
        heroSubtitleFr: (form.heroSubtitleFr ?? '').trim(),
        heroSubtitleAr: (form.heroSubtitleAr ?? '').trim(),
        heroCtaPrimaryFr: (form.heroCtaPrimaryFr ?? '').trim(),
        heroCtaPrimaryAr: (form.heroCtaPrimaryAr ?? '').trim(),
        heroCtaSecondaryFr: (form.heroCtaSecondaryFr ?? '').trim(),
        heroCtaSecondaryAr: (form.heroCtaSecondaryAr ?? '').trim(),
        heroImageUrl: (form.heroImageUrl ?? '').trim(),
        faqItems: cleanedFaqItems,
        showEurEstimate: form.showEurEstimate === true,
        defaultValidityDays: Number(form.defaultValidityDays ?? 30),
        tvaRatePercent: Number(form.tvaRatePercent ?? 20),
        defaultRetentionPercent: Number(form.defaultRetentionPercent ?? 0),
        laborOnlyMultiplier: Number(form.laborOnlyMultiplier ?? 0.55),
        defaultWasteMarginPercent: Number(form.defaultWasteMarginPercent ?? 10),
        pdfFooterFr: (form.pdfFooterFr ?? '').trim(),
        pdfFooterAr: (form.pdfFooterAr ?? '').trim(),
        companyCertificates,
      };

      const res = await api.adminUpdateSettings(token, payload);
      onUpdated(res.settings);
      setSavedMsg(t('admin.saved'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('common.error');
      setErrorMsg(`Échec de la sauvegarde : ${msg}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-8 p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-6"
      >
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold">CMS & Paramètres (Autonomie Client)</h2>
          <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">
            Toute modification enregistrée s’applique immédiatement sur le site public, les devis et les PDF.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#EAE6DF] dark:bg-[#191D26]">
          {SECTION_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                section === item.id
                  ? 'bg-white dark:bg-[#14171F] text-[#17181C] dark:text-white shadow-sm'
                  : 'text-[#5C606B] dark:text-[#9BA1AE]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {section === 'identity' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs space-y-1">
              <span>Nom de la marque</span>
              <input
                required
                value={form.brandName}
                onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>Dirigeant / Gérant</span>
              <input
                required
                value={form.founderName}
                onChange={(e) => setForm({ ...form, founderName: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="sm:col-span-2 text-xs space-y-1">
              <span>Slogan FR</span>
              <input
                required
                value={form.taglineFr}
                onChange={(e) => setForm({ ...form, taglineFr: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="sm:col-span-2 text-xs space-y-1">
              <span>Slogan AR</span>
              <input
                required
                dir="rtl"
                value={form.taglineAr}
                onChange={(e) => setForm({ ...form, taglineAr: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>Couleur d’accent (#HEX)</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Sélecteur couleur d’accent"
                  value={/^#[0-9a-fA-F]{6}$/.test(form.accentColor) ? form.accentColor : '#9C5B25'}
                  onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                  className="h-9 w-11 rounded border border-[#E5E2DC] dark:border-[#232834] cursor-pointer"
                />
                <input
                  value={form.accentColor}
                  onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                  className={`${inputClass} font-mono-tabular`}
                />
              </div>
            </label>
            <label className="text-xs space-y-1">
              <span>URL du logo (optionnel)</span>
              <input
                value={form.logoUrl ?? ''}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="/brand/logo.svg ou https://..."
                className={`${inputClass} font-mono-tabular`}
              />
            </label>
            <label className="sm:col-span-2 text-xs space-y-1">
              <span>Image de partage social (OG Image)</span>
              <input
                value={form.ogImageUrl ?? ''}
                onChange={(e) => setForm({ ...form, ogImageUrl: e.target.value })}
                placeholder="/brand/og-card.svg"
                className={`${inputClass} font-mono-tabular`}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>ICE (Maroc)</span>
              <input
                value={form.ice}
                onChange={(e) => setForm({ ...form, ice: e.target.value })}
                className={`${inputClass} font-mono-tabular`}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>RC (Registre du Commerce)</span>
              <input
                value={form.rc}
                onChange={(e) => setForm({ ...form, rc: e.target.value })}
                className={`${inputClass} font-mono-tabular`}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>IF (Identifiant Fiscal)</span>
              <input
                value={form.taxId ?? ''}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                placeholder="À renseigner"
                className={`${inputClass} font-mono-tabular`}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>Taxe professionnelle / Patente</span>
              <input
                value={form.patente ?? ''}
                onChange={(e) => setForm({ ...form, patente: e.target.value })}
                placeholder="À renseigner"
                className={`${inputClass} font-mono-tabular`}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>Assurance décennale (si applicable)</span>
              <input
                value={form.decennale ?? ''}
                onChange={(e) => setForm({ ...form, decennale: e.target.value })}
                placeholder="N° police / assureur"
                className={`${inputClass} font-mono-tabular`}
              />
            </label>
          </div>
        )}

        {section === 'contact' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs space-y-1">
              <span>Ville / Zone d’intervention</span>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>Email de contact</span>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>Téléphone principal (+212 / 06…)</span>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={`${inputClass} font-mono-tabular`}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>WhatsApp Business</span>
              <input
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className={`${inputClass} font-mono-tabular`}
              />
            </label>
            <label className="sm:col-span-2 text-xs space-y-1">
              <span>Adresse complète FR</span>
              <input
                value={form.addressFr ?? ''}
                onChange={(e) => setForm({ ...form, addressFr: e.target.value })}
                placeholder="Boulevard..., Oujda, Maroc"
                className={inputClass}
              />
            </label>
            <label className="sm:col-span-2 text-xs space-y-1">
              <span>Adresse complète AR</span>
              <input
                dir="rtl"
                value={form.addressAr ?? ''}
                onChange={(e) => setForm({ ...form, addressAr: e.target.value })}
                placeholder="العنوان الكامل"
                className={inputClass}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>Horaires FR</span>
              <input
                value={form.hoursFr ?? ''}
                onChange={(e) => setForm({ ...form, hoursFr: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>Horaires AR</span>
              <input
                dir="rtl"
                value={form.hoursAr ?? ''}
                onChange={(e) => setForm({ ...form, hoursAr: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>Instagram (https://…)</span>
              <input
                value={form.instagramUrl ?? ''}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                placeholder="https://instagram.com/..."
                className={inputClass}
              />
            </label>
            <label className="text-xs space-y-1">
              <span>LinkedIn (https://…)</span>
              <input
                value={form.linkedinUrl ?? ''}
                onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
                placeholder="https://linkedin.com/company/..."
                className={inputClass}
              />
            </label>
            <label className="sm:col-span-2 text-xs space-y-1">
              <span>Facebook (https://…)</span>
              <input
                value={form.facebookUrl ?? ''}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                placeholder="https://facebook.com/..."
                className={inputClass}
              />
            </label>
          </div>
        )}

        {section === 'hero' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="sm:col-span-2 text-xs space-y-1">
                <span>Image principale Hero (URL https:// ou /images/…)</span>
                <input
                  value={form.heroImageUrl ?? ''}
                  onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                  className={`${inputClass} font-mono-tabular`}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Titre Hero FR (laisser vide = texte par défaut)</span>
                <input
                  value={form.heroTitleFr ?? ''}
                  onChange={(e) => setForm({ ...form, heroTitleFr: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Titre Hero AR</span>
                <input
                  dir="rtl"
                  value={form.heroTitleAr ?? ''}
                  onChange={(e) => setForm({ ...form, heroTitleAr: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Sous-titre Hero FR</span>
                <textarea
                  rows={2}
                  value={form.heroSubtitleFr ?? ''}
                  onChange={(e) => setForm({ ...form, heroSubtitleFr: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Sous-titre Hero AR</span>
                <textarea
                  rows={2}
                  dir="rtl"
                  value={form.heroSubtitleAr ?? ''}
                  onChange={(e) => setForm({ ...form, heroSubtitleAr: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Bouton principal FR</span>
                <input
                  value={form.heroCtaPrimaryFr ?? ''}
                  onChange={(e) => setForm({ ...form, heroCtaPrimaryFr: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Bouton principal AR</span>
                <input
                  dir="rtl"
                  value={form.heroCtaPrimaryAr ?? ''}
                  onChange={(e) => setForm({ ...form, heroCtaPrimaryAr: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Bouton secondaire FR</span>
                <input
                  value={form.heroCtaSecondaryFr ?? ''}
                  onChange={(e) => setForm({ ...form, heroCtaSecondaryFr: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Bouton secondaire AR</span>
                <input
                  dir="rtl"
                  value={form.heroCtaSecondaryAr ?? ''}
                  onChange={(e) => setForm({ ...form, heroCtaSecondaryAr: e.target.value })}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="pt-4 border-t border-[#E5E2DC] dark:border-[#232834] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">FAQ de la page d’accueil</h3>
                  <p className="text-[11px] text-[#5C606B] dark:text-[#9BA1AE]">
                    Laissez vide pour afficher la FAQ standard. Renseignez FR & AR pour chaque question ajoutée.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddFaq}
                  disabled={faqItems.length >= 12}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834] hover:border-[#9C5B25] disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ajouter</span>
                </button>
              </div>
              {faqItems.map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-lg border border-[#E5E2DC] dark:border-[#232834] space-y-3 bg-[#F8F7F4]/50 dark:bg-[#0C0E12]/50"
                >
                  <div className="flex justify-between items-center text-xs font-medium">
                    <span>Question {idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFaq(idx)}
                      className="text-[var(--md-error)] hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Supprimer</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      placeholder="Question FR"
                      value={item.qFr}
                      onChange={(e) => handleUpdateFaq(idx, 'qFr', e.target.value)}
                      className={inputClass}
                    />
                    <input
                      dir="rtl"
                      placeholder="السؤال AR"
                      value={item.qAr}
                      onChange={(e) => handleUpdateFaq(idx, 'qAr', e.target.value)}
                      className={inputClass}
                    />
                    <textarea
                      rows={2}
                      placeholder="Réponse FR"
                      value={item.aFr}
                      onChange={(e) => handleUpdateFaq(idx, 'aFr', e.target.value)}
                      className={inputClass}
                    />
                    <textarea
                      rows={2}
                      dir="rtl"
                      placeholder="الإجابة AR"
                      value={item.aAr}
                      onChange={(e) => handleUpdateFaq(idx, 'aAr', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'pricing' && (
          <div className="space-y-4">
            <label className="flex items-start gap-3 p-3.5 rounded-lg border border-[#E5E2DC] dark:border-[#232834] cursor-pointer">
              <input
                type="checkbox"
                checked={form.showEurEstimate === true}
                onChange={(e) => setForm({ ...form, showEurEstimate: e.target.checked })}
                className="mt-0.5"
              />
              <span className="text-xs space-y-0.5">
                <strong className="block text-[#17181C] dark:text-[#F2F2F0]">
                  Afficher l’équivalent indicatif en EUR (désactivé par défaut — marché 100 % MAD)
                </strong>
                <span className="text-[#5C606B] dark:text-[#9BA1AE]">
                  Si décoché, seuls les montants en dirhams marocains (MAD) apparaissent sur le configurateur, le reçu et le PDF.
                </span>
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="text-xs space-y-1">
                <span>Validité devis par défaut (jours)</span>
                <input
                  type="number"
                  min={7}
                  max={180}
                  value={form.defaultValidityDays ?? 30}
                  onChange={(e) =>
                    setForm({ ...form, defaultValidityDays: Number(e.target.value) || 30 })
                  }
                  className={`${inputClass} font-mono-tabular`}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>TVA Maroc (%)</span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={30}
                  value={form.tvaRatePercent ?? 20}
                  onChange={(e) =>
                    setForm({ ...form, tvaRatePercent: Number(e.target.value) || 0 })
                  }
                  className={`${inputClass} font-mono-tabular`}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Retenue de garantie par défaut (%)</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={form.defaultRetentionPercent ?? 0}
                  onChange={(e) =>
                    setForm({ ...form, defaultRetentionPercent: Number(e.target.value) || 0 })
                  }
                  className={`${inputClass} font-mono-tabular`}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Coefficient Main-d’œuvre seule (0,30–1,00)</span>
                <input
                  type="number"
                  step="0.05"
                  min={0.3}
                  max={1}
                  value={form.laborOnlyMultiplier ?? 0.55}
                  onChange={(e) =>
                    setForm({ ...form, laborOnlyMultiplier: Number(e.target.value) || 0.55 })
                  }
                  className={`${inputClass} font-mono-tabular`}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Marge de chute indicative (%)</span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={form.defaultWasteMarginPercent ?? 10}
                  onChange={(e) =>
                    setForm({ ...form, defaultWasteMarginPercent: Number(e.target.value) || 0 })
                  }
                  className={`${inputClass} font-mono-tabular`}
                />
              </label>
            </div>
          </div>
        )}

        {section === 'certs' && (
          <div className="space-y-4">
            <label className="block text-xs space-y-1">
              <span>{t('admin.companyCertificatesLabel')}</span>
              <textarea
                rows={4}
                value={certsText}
                onChange={(e) => setCertsText(e.target.value)}
                placeholder={t('admin.companyCertificatesPlaceholder')}
                className={`${inputClass} font-mono-tabular`}
              />
              <span className="block text-[11px] text-[#5C606B] dark:text-[#9BA1AE]">
                {t('admin.companyCertificatesHint')}
              </span>
            </label>
            <label className="block text-xs space-y-1">
              <span>Note de pied de page PDF (FR)</span>
              <textarea
                rows={2}
                value={form.pdfFooterFr ?? ''}
                onChange={(e) => setForm({ ...form, pdfFooterFr: e.target.value })}
                placeholder="Document estimatif non contractuel avant visite métrée et validation Diagnostic Chantier."
                className={inputClass}
              />
            </label>
            <label className="block text-xs space-y-1">
              <span>Note de pied de page PDF (AR)</span>
              <textarea
                rows={2}
                dir="rtl"
                value={form.pdfFooterAr ?? ''}
                onChange={(e) => setForm({ ...form, pdfFooterAr: e.target.value })}
                placeholder="وثيقة تقديرية غير تعاقدية قبل المعاينة الميدانية."
                className={inputClass}
              />
            </label>
          </div>
        )}

        <div className="pt-4 border-t border-[#E5E2DC] dark:border-[#232834] flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90 disabled:opacity-50"
          >
            {saving ? t('common.loading') : t('admin.save')}
          </button>
          {savedMsg && (
            <p role="status" className="text-xs font-medium text-[var(--md-success)]">
              {savedMsg}
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-[var(--md-error)]">
              {errorMsg}
            </p>
          )}
        </div>
      </form>

      <div className="lg:col-span-4 p-6 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
        <h2 className="font-display text-lg font-semibold">{t('admin.tabAudit')}</h2>
        <div className="space-y-3 max-h-[520px] overflow-y-auto">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-lg border border-[#E5E2DC] dark:border-[#232834] text-xs space-y-1"
            >
              <div className="flex justify-between gap-2 font-mono-tabular text-[#9C5B25]">
                <span className="truncate">
                  {log.action} · {log.entityType}
                </span>
                <span className="shrink-0">{fmtDate(log.createdAt)}</span>
              </div>
              <div className="text-[#17181C] dark:text-[#F2F2F0]">{log.summary}</div>
              <div className="text-[#5C606B] dark:text-[#9BA1AE]">{log.actorEmail}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
