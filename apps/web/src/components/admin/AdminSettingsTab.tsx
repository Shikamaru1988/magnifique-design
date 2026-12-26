import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../lib/api.ts';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import type { AuditLogRecord, FaqItem, PublicSettings } from '../../../../../packages/shared/types.ts';
import { CertsSection } from './settings/CertsSection.tsx';
import { ContactSection } from './settings/ContactSection.tsx';
import { HeroSection } from './settings/HeroSection.tsx';
import { IdentitySection } from './settings/IdentitySection.tsx';
import { PricingSection } from './settings/PricingSection.tsx';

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

        {section === 'identity' && <IdentitySection form={form} setForm={setForm} inputClass={inputClass} />}
        {section === 'contact' && <ContactSection form={form} setForm={setForm} inputClass={inputClass} />}
        {section === 'hero' && (
          <HeroSection
            form={form}
            setForm={setForm}
            faqItems={faqItems}
            onAddFaq={handleAddFaq}
            onUpdateFaq={handleUpdateFaq}
            onRemoveFaq={handleRemoveFaq}
            inputClass={inputClass}
          />
        )}
        {section === 'pricing' && <PricingSection form={form} setForm={setForm} inputClass={inputClass} />}
        {section === 'certs' && (
          <CertsSection
            form={form}
            setForm={setForm}
            certsText={certsText}
            setCertsText={setCertsText}
            inputClass={inputClass}
          />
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
