import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Globe, Menu, Moon, Sun, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo.tsx';
import { trackEvent } from '../lib/analytics.ts';
import { api } from '../lib/api.ts';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import { AppLink, useRouter } from '../lib/router.tsx';
import { toMoroccanE164 } from '../../../../packages/shared/catalogData.ts';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';
import type { PublicSettings } from '../../../../packages/shared/types.ts';

interface LayoutProps {
  settings: PublicSettings;
  children: ReactNode;
}

export function Layout({ settings, children }: LayoutProps) {
  const { locale, darkMode, toggleLocale, toggleTheme, t } = useAppPreferences();
  const { pathname } = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLogoError(false);
  }, [settings.logoUrl]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const drawerEl = drawerRef.current;
    const getFocusable = () =>
      drawerEl
        ? Array.from(
            drawerEl.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          ).filter((el) => el.offsetParent !== null)
        : [];

    const first = getFocusable()[0];
    first?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        menuBtnRef.current?.focus();
        return;
      }
      if (e.key === 'Tab') {
        const items = getFocusable();
        if (items.length === 0) return;
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [drawerOpen]);

  const handleNewsletter = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!trimmed || newsletterSubmitting) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterDone(false);
      setNewsletterError(t('common.error'));
      return;
    }
    setNewsletterSubmitting(true);
    setNewsletterError('');
    try {
      await api.subscribeNewsletter({ email: trimmed, locale });
      setNewsletterDone(true);
      setNewsletterEmail('');
      trackEvent('newsletter_subscribed', { locale });
    } catch {
      setNewsletterDone(false);
      setNewsletterError(t('common.error'));
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  const navItems = [
    { to: '/expertises', label: t('nav.expertises') },
    { to: '/materiaux', label: t('nav.materiaux') },
    { to: '/realisations', label: t('nav.realisations') },
    { to: '/methode', label: t('nav.methode') },
    { to: '/solutions', label: t('nav.solutions') },
    { to: '/contact', label: t('nav.contact') },
  ];

  const customLogo = settings.logoUrl?.trim() && !logoError ? settings.logoUrl.trim() : '';
  const legalParts = [
    settings.ice?.trim() ? `ICE ${settings.ice.trim()}` : '',
    settings.rc?.trim() ? settings.rc.trim() : '',
    settings.taxId?.trim() ? `IF ${settings.taxId.trim()}` : '',
    settings.patente?.trim() ? `Patente ${settings.patente.trim()}` : '',
  ].filter(Boolean);
  const addressText = pickLocalized(
    locale,
    settings.addressFr?.trim() || '',
    settings.addressAr?.trim() || ''
  );
  const hoursText = pickLocalized(
    locale,
    settings.hoursFr?.trim() || '',
    settings.hoursAr?.trim() || ''
  );
  const socialLinks = [
    { label: 'Instagram', url: settings.instagramUrl?.trim() || '' },
    { label: 'LinkedIn', url: settings.linkedinUrl?.trim() || '' },
    { label: 'Facebook', url: settings.facebookUrl?.trim() || '' },
  ].filter((item) => Boolean(item.url));

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[var(--md-canvas)] text-[var(--md-text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--md-accent-cta)] focus:text-white focus:rounded-lg"
      >
        {t('nav.skip')}
      </a>

      {/* Strict Top Bar */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--md-border-subtle)] bg-[var(--md-canvas)]/95 backdrop-blur-sm">
        <div className="md-container h-[var(--md-header-h)] lg:h-[var(--md-header-h-lg)] flex items-center justify-between gap-3 lg:gap-4 xl:gap-8">
          {/* Zone 1: Architectural lockup (monogram <640px, horizontal >=640px) */}
          <AppLink
            to="/"
            dir="ltr"
            aria-label={settings.brandName}
            className="inline-flex items-center whitespace-nowrap shrink-0 py-2"
          >
            {customLogo ? (
              <img
                src={customLogo}
                alt={settings.brandName}
                onError={() => setLogoError(true)}
                className="h-9 sm:h-10 xl:h-11 w-auto max-w-[160px] xl:max-w-[220px] object-contain shrink-0"
              />
            ) : (
              <>
                <BrandLogo variant="monogram" className="sm:hidden h-9 w-9 shrink-0" />
                <BrandLogo
                  variant="horizontal"
                  className="hidden sm:block h-9 xl:h-11 min-w-[160px] w-auto shrink-0"
                />
              </>
            )}
          </AppLink>

          {/* Zone 2: Concise single-line nav tabs riding header bottom rail */}
          <nav
            aria-label="MAGNIFIQUE DESIGN"
            className="hidden lg:flex items-stretch h-full gap-4 xl:gap-6 text-sm"
          >
            {navItems.map((item) => {
              const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
              return (
                <AppLink
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className="md-tab h-full px-1"
                >
                  {item.label}
                </AppLink>
              );
            })}
          </nav>

          {/* Zone 3: Desktop preferences + 1 primary action + mobile menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t('controls.langToggle')}
              title={t('controls.langToggle')}
              className="hidden xl:inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-sm font-medium rounded-lg border border-[var(--md-border-strong)] text-[var(--md-text)] transition-colors duration-150 hover:border-[var(--md-border-accent)] whitespace-nowrap shrink-0"
            >
              <Globe className="w-4 h-4" aria-hidden="true" />
              <span>{t('controls.langToggle')}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? t('controls.themeLight') : t('controls.themeDark')}
              title={darkMode ? t('controls.themeLight') : t('controls.themeDark')}
              className="hidden xl:inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[var(--md-border-strong)] text-[var(--md-text)] transition-colors duration-150 hover:border-[var(--md-border-accent)] shrink-0"
            >
              {darkMode ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <AppLink
              to="/configurateur"
              style={{ backgroundColor: settings.accentColor }}
              className="md-btn-primary px-4 sm:px-5 text-sm shrink-0"
            >
              {t('nav.cta')}
            </AppLink>

            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? t('nav.menuClose') : t('nav.menuOpen')}
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[var(--md-border-strong)] text-[var(--md-text)] transition-colors duration-150 hover:border-[var(--md-border-accent)] shrink-0"
            >
              {drawerOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div
            ref={drawerRef}
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.menuOpen')}
            className="md-drawer-panel lg:hidden border-t border-[var(--md-border-subtle)] bg-[var(--md-surface)] px-4 py-4 space-y-4 max-h-[calc(100dvh-var(--md-header-h))] overflow-y-auto"
          >
            <div className="px-2 pb-3 border-b border-[var(--md-border-subtle)] flex items-center justify-between">
              <BrandLogo variant="monogram" className="w-7 h-7 min-w-[24px]" />
              <span className="font-mono-tabular text-xs tracking-widest text-[var(--md-muted)]">
                MAGNIFIQUE DESIGN
              </span>
            </div>
            <nav aria-label="Menu mobile" className="flex flex-col gap-1">
              {navItems.map((item) => {
                const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
                return (
                  <AppLink
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[44px] flex items-center px-3 py-2 rounded-lg border-s-2 text-sm transition-colors duration-150 hover:bg-[var(--md-surface-elevated)] ${
                      active
                        ? 'border-[var(--md-border-accent)] font-semibold text-[var(--md-text)] bg-[var(--md-surface-elevated)]'
                        : 'border-transparent font-medium text-[var(--md-text)]'
                    }`}
                  >
                    {item.label}
                  </AppLink>
                );
              })}
              <AppLink
                to="/audit"
                className="min-h-[44px] flex items-center px-3 py-2 rounded-lg border-s-2 border-transparent text-sm font-medium text-[var(--md-muted)] transition-colors duration-150 hover:bg-[var(--md-surface-elevated)] hover:text-[var(--md-text)]"
              >
                {t('controls.audit')}
              </AppLink>
              <AppLink
                to="/portal"
                className="min-h-[44px] flex items-center px-3 py-2 rounded-lg border-s-2 border-transparent text-sm font-medium text-[var(--md-muted)] transition-colors duration-150 hover:bg-[var(--md-surface-elevated)] hover:text-[var(--md-text)]"
              >
                {t('controls.portal')}
              </AppLink>
            </nav>
            <div className="pt-3 border-t border-[var(--md-border-subtle)] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={toggleLocale}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 text-sm font-medium rounded-lg border border-[var(--md-border-strong)] text-[var(--md-text)] transition-colors duration-150 hover:border-[var(--md-border-accent)]"
              >
                <Globe className="w-4 h-4" aria-hidden="true" />
                <span>{t('controls.langToggle')}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 text-sm font-medium rounded-lg border border-[var(--md-border-strong)] text-[var(--md-text)] transition-colors duration-150 hover:border-[var(--md-border-accent)]"
              >
                {darkMode ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
                <span>{darkMode ? t('controls.themeLight') : t('controls.themeDark')}</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Viewport */}
      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Architectural 4-Column Footer */}
      <footer className="no-print border-t border-[var(--md-border-subtle)] bg-[var(--md-surface)]">
        <div className="md-container py-12 md:py-16 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10">
          <div className="md:col-span-4 space-y-4">
            <div dir="ltr" className="w-fit">
              {customLogo ? (
                <img
                  src={customLogo}
                  alt={settings.brandName}
                  onError={() => setLogoError(true)}
                  className="h-11 w-auto max-w-[220px] object-contain"
                />
              ) : (
                <BrandLogo variant="horizontal" className="h-11 min-w-[160px] w-auto" />
              )}
            </div>
            <p className="text-sm text-[var(--md-muted)] max-w-sm leading-relaxed">
              {pickLocalized(locale, settings.taglineFr, settings.taglineAr)}
            </p>
            <div className="text-xs text-[var(--md-muted)] space-y-1 font-mono-tabular">
              <div>
                {[settings.founderName, settings.city].filter(Boolean).join(' · ')}
              </div>
              {addressText && <div className="font-sans">{addressText}</div>}
              <div>
                {[settings.phone, settings.email].filter(Boolean).join(' · ')}
              </div>
              {settings.whatsapp?.trim() && settings.whatsapp.trim() !== settings.phone.trim() && (
                <div>
                  <a
                    href={`https://wa.me/${toMoroccanE164(settings.whatsapp.trim()).replace(/^\+/, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    WhatsApp : {settings.whatsapp.trim()}
                  </a>
                </div>
              )}
              {hoursText && <div className="font-sans">{hoursText}</div>}
              {legalParts.length > 0 && <div>{legalParts.join(' · ')}</div>}
            </div>
            {socialLinks.length > 0 && (
              <div className="flex flex-wrap gap-4 pt-1 text-sm font-medium text-[var(--md-muted)]">
                {socialLinks.map((item) => (
                  <a
                    key={item.label}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-accent)] hover:underline"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-6 md:contents">
            <div className="md:col-span-2 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--md-text)]">
                {t('nav.expertises')}
              </h2>
              <nav aria-label={t('nav.expertises')} className="flex flex-col text-sm text-[var(--md-muted)]">
                <AppLink to="/expertises" className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-text)]">
                  {t('nav.expertises')}
                </AppLink>
                <AppLink to="/materiaux" className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-text)]">
                  {t('nav.materiaux')}
                </AppLink>
                <AppLink to="/realisations" className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-text)]">
                  {t('nav.realisations')}
                </AppLink>
                <AppLink to="/methode" className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-text)]">
                  {t('nav.methode')}
                </AppLink>
                <AppLink to="/contact" className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-text)]">
                  {t('nav.contact')}
                </AppLink>
              </nav>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--md-text)]">
                {t('nav.solutions')}
              </h2>
              <nav aria-label={t('nav.solutions')} className="flex flex-col text-sm text-[var(--md-muted)]">
                <AppLink to="/configurateur" className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-text)]">
                  {t('nav.cta')}
                </AppLink>
                <AppLink to="/audit" className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-text)]">
                  {t('controls.audit')}
                </AppLink>
                <AppLink to="/portal" className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-text)]">
                  {t('controls.portal')}
                </AppLink>
                <AppLink to="/solutions" className="inline-flex items-center min-h-[40px] transition-colors duration-150 hover:text-[var(--md-text)]">
                  {t('nav.solutions')}
                </AppLink>
              </nav>
            </div>
          </div>

          <div className="md:col-span-3 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--md-text)]">
              {t('footer.newsletterTitle')}
            </h2>
            <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="footer-newsletter" className="sr-only">
                {t('footer.newsletterTitle')}
              </label>
              <input
                id="footer-newsletter"
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => {
                  setNewsletterEmail(e.target.value);
                  if (newsletterError) setNewsletterError('');
                }}
                placeholder={t('footer.newsletterPlaceholder')}
                className="md-input flex-1 min-w-0"
              />
              <button
                type="submit"
                disabled={newsletterSubmitting}
                className="md-btn-primary shrink-0"
              >
                {newsletterSubmitting ? t('common.loading') : t('footer.newsletterSubmit')}
              </button>
            </form>
            {newsletterDone && (
              <p role="status" aria-live="polite" className="text-xs text-[var(--md-success)]">
                {t('footer.newsletterSuccess')}
              </p>
            )}
            {newsletterError && (
              <p role="alert" className="text-xs text-[var(--md-error)]">
                {newsletterError}
              </p>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleLocale}
                className="md-btn-secondary px-3.5"
              >
                <Globe className="w-4 h-4" aria-hidden="true" />
                <span>{t('controls.langToggle')}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="md-btn-secondary px-3.5"
              >
                {darkMode ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
                <span>{darkMode ? t('controls.themeLight') : t('controls.themeDark')}</span>
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-[var(--md-border-subtle)] py-5 md-container text-xs text-[var(--md-muted)] flex flex-wrap items-center justify-between gap-4">
          <span>
            © {new Date().getFullYear()} {settings.brandName}. {t('footer.rights')}
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <AppLink to="/legal" className="inline-flex items-center min-h-[36px] transition-colors duration-150 hover:text-[var(--md-text)]">
              {t('footer.legal')}
            </AppLink>
            <AppLink to="/privacy" className="inline-flex items-center min-h-[36px] transition-colors duration-150 hover:text-[var(--md-text)]">
              {t('footer.privacy')}
            </AppLink>
            <span className="font-mono-tabular">{settings.city || 'Oujda · Maroc'}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
