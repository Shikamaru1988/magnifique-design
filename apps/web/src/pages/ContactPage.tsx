import { useEffect, useState, type FormEvent } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { trackEvent } from '../lib/analytics.ts';
import { api } from '../lib/api.ts';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import { useRouter } from '../lib/router.tsx';
import { toMoroccanE164 } from '../../../../packages/shared/catalogData.ts';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';
import type { PublicSettings } from '../../../../packages/shared/types.ts';

export function ContactPage({ settings }: { settings: PublicSettings }) {
  const { locale, t } = useAppPreferences();
  const { search } = useRouter();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    role: 'PROMOTEUR',
    city: 'Oujda',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(search);
    const material = params.get('material');
    if (material) {
      const prefill =
        locale === 'ar'
          ? `أرغب في طلب عينة والملف التقني الكامل للمادة: ${material}.`
          : `Je souhaite demander un échantillon ainsi que le dossier technique complet pour : ${material}.`;
      setForm((prev) => (prev.message.trim() ? prev : { ...prev, message: prefill }));
    }
  }, [search, locale]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.submitContact({
        name: form.name,
        email: form.email,
        phone: form.phone,
        company: form.company || undefined,
        role: form.role,
        city: form.city,
        message: form.message,
      });
      setSent(true);
      trackEvent('contact_submitted', { role: form.role });
      setForm({
        name: '',
        email: '',
        phone: '',
        company: '',
        role: 'PROMOTEUR',
        city: 'Oujda',
        message: '',
      });
    } catch {
      setError(t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="md-container md-section grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-5">
        <div className="space-y-2">
          <h1 className="font-display md-heading-page font-bold">
            {t('contact.title')}
          </h1>
          <p className="text-sm sm:text-base text-[var(--md-muted)]">{t('contact.subtitle')}</p>
        </div>

        <div className="md-card p-6 space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 mt-0.5 text-[var(--md-accent)] shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
              <div>
                {[settings.founderName, settings.city].filter(Boolean).join(' · ')}
              </div>
              {pickLocalized(locale, settings.addressFr?.trim() || '', settings.addressAr?.trim() || '') && (
                <div className="text-xs text-[var(--md-muted)]">
                  {pickLocalized(locale, settings.addressFr?.trim() || '', settings.addressAr?.trim() || '')}
                </div>
              )}
              {pickLocalized(locale, settings.hoursFr?.trim() || '', settings.hoursAr?.trim() || '') && (
                <div className="text-xs text-[var(--md-muted)]">
                  {pickLocalized(locale, settings.hoursFr?.trim() || '', settings.hoursAr?.trim() || '')}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-4 h-4 mt-0.5 text-[var(--md-accent)] shrink-0" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <a
                href={`tel:${toMoroccanE164(settings.phone)}`}
                className="font-mono-tabular hover:underline"
              >
                {settings.phone}
              </a>
              {settings.whatsapp && settings.whatsapp !== settings.phone && (
                <a
                  href={`https://wa.me/${toMoroccanE164(settings.whatsapp).replace(/^\+/, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono-tabular text-xs text-[var(--md-muted)] hover:underline"
                >
                  WhatsApp : {settings.whatsapp}
                </a>
              )}
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-4 h-4 mt-0.5 text-[var(--md-accent)] shrink-0" aria-hidden="true" />
            <a href={`mailto:${settings.email}`} className="hover:underline">
              {settings.email}
            </a>
          </div>
          {(() => {
            const legalParts = [
              settings.ice?.trim() ? `ICE ${settings.ice.trim()}` : '',
              settings.rc?.trim() ? settings.rc.trim() : '',
              settings.taxId?.trim() ? `IF ${settings.taxId.trim()}` : '',
              settings.patente?.trim() ? `Patente ${settings.patente.trim()}` : '',
            ].filter(Boolean);
            const socials = [
              { label: 'Instagram', url: settings.instagramUrl?.trim() || '' },
              { label: 'LinkedIn', url: settings.linkedinUrl?.trim() || '' },
              { label: 'Facebook', url: settings.facebookUrl?.trim() || '' },
            ].filter((s) => Boolean(s.url));
            return (
              <>
                {legalParts.length > 0 && (
                  <div className="pt-3 border-t border-[var(--md-border)] text-xs font-mono-tabular text-[var(--md-muted)]">
                    {legalParts.join(' · ')}
                  </div>
                )}
                {socials.length > 0 && (
                  <div className="flex flex-wrap gap-4 text-sm font-medium">
                    {socials.map((item) => (
                      <a
                        key={item.label}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--md-accent)] hover:underline"
                      >
                        {item.label}
                      </a>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>

      <div className="lg:col-span-7">
        <form
          onSubmit={handleSubmit}
          className="md-card p-5 sm:p-6 space-y-3.5"
        >
          {sent && (
            <div
              role="status"
              aria-live="polite"
              className="p-4 rounded-lg border border-[var(--md-success)]/50 bg-[var(--md-success-soft)] text-sm text-[var(--md-success)]"
            >
              {t('contact.sent')}
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="p-4 rounded-lg border border-[var(--md-error)]/50 bg-[var(--md-error-soft)] text-sm text-[var(--md-error)]"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="contact-name" className="block text-sm font-medium text-[var(--md-text)]">
                {t('contact.name')}
              </label>
              <input
                id="contact-name"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="md-input"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="contact-email" className="block text-sm font-medium text-[var(--md-text)]">
                {t('contact.email')}
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="md-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="contact-phone" className="block text-sm font-medium text-[var(--md-text)]">
                {t('contact.phone')}
              </label>
              <input
                id="contact-phone"
                required
                minLength={8}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="md-input"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="contact-city" className="block text-sm font-medium text-[var(--md-text)]">
                {t('contact.city')}
              </label>
              <input
                id="contact-city"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="md-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="contact-company" className="block text-sm font-medium text-[var(--md-text)]">
                {t('contact.company')}
              </label>
              <input
                id="contact-company"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="md-input"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="contact-role" className="block text-sm font-medium text-[var(--md-text)]">
                {t('contact.role')}
              </label>
              <select
                id="contact-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="md-input"
              >
                <option value="PROMOTEUR">{t('role.promoteur')}</option>
                <option value="ARCHITECTE">{t('role.architecteBet')}</option>
                <option value="EG">{t('role.eg')}</option>
                <option value="MO">{t('role.mo')}</option>
                <option value="ACHETEUR_PUBLIC">{t('role.acheteurPublic')}</option>
                <option value="PARTICULIER">{t('role.particulier')}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-message" className="block text-sm font-medium text-[var(--md-text)]">
              {t('contact.message')}
            </label>
            <textarea
              id="contact-message"
              required
              minLength={5}
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="md-input min-h-[112px]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="md-btn-primary md-btn-lg"
          >
            {submitting ? t('common.loading') : t('contact.send')}
          </button>
        </form>
      </div>
    </div>
  );
}
