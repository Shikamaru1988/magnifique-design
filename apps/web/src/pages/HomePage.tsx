import { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider.tsx';
import { LotIcon } from '../components/LotIcon.tsx';
import { LotImage } from '../components/LotImage.tsx';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import { AppLink } from '../lib/router.tsx';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';
import type { PublicLot, PublicRealization, PublicSettings } from '../../../../packages/shared/types.ts';

interface HomePageProps {
  lots: PublicLot[];
  realizations: PublicRealization[];
  settings: PublicSettings;
}

export function HomePage({ lots, realizations, settings }: HomePageProps) {
  const { locale, fmtNum, t } = useAppPreferences();
  // FAQ closed by default for tighter initial vertical rhythm
  const [openFaq, setOpenFaq] = useState<number>(-1);

  const featuredRealization =
    realizations.find((r) => r.featuredOnHome) ?? realizations[0] ?? null;

  const customFaqs = (settings.faqItems ?? []).filter(
    (item) => item.qFr.trim() && item.aFr.trim()
  );
  const faqs =
    customFaqs.length > 0
      ? customFaqs.map((item) => ({
          q: pickLocalized(locale, item.qFr, item.qAr || item.qFr),
          a: pickLocalized(locale, item.aFr, item.aAr || item.aFr),
        }))
      : [
          { q: t('faq.q1'), a: t('faq.a1') },
          { q: t('faq.q2'), a: t('faq.a2') },
          { q: t('faq.q3'), a: t('faq.a3') },
          { q: t('faq.q4'), a: t('faq.a4') },
        ];

  const heroTitle =
    pickLocalized(locale, settings.heroTitleFr?.trim() || '', settings.heroTitleAr?.trim() || '') ||
    t('home.heroTitle');
  const heroSubtitle =
    pickLocalized(
      locale,
      settings.heroSubtitleFr?.trim() || '',
      settings.heroSubtitleAr?.trim() || ''
    ) || t('home.heroSubtitle');
  const heroCtaPrimary =
    pickLocalized(
      locale,
      settings.heroCtaPrimaryFr?.trim() || '',
      settings.heroCtaPrimaryAr?.trim() || ''
    ) || t('home.heroCtaPrimary');
  const heroCtaSecondary =
    pickLocalized(
      locale,
      settings.heroCtaSecondaryFr?.trim() || '',
      settings.heroCtaSecondaryAr?.trim() || ''
    ) || t('home.heroCtaSecondary');
  const heroImageUrl =
    settings.heroImageUrl?.trim() || '/images/hero/hero_finishing_villa.webp';
  const heroSrcSet =
    /^\/images\/(hero|realizations)\/[^/]+\.webp$/.test(heroImageUrl) &&
    !heroImageUrl.endsWith('-640.webp')
      ? `${heroImageUrl.replace(/\.webp$/, '-640.webp')} 640w, ${heroImageUrl} 1200w`
      : undefined;

  return (
    <div>
      {/* Bounded Architectural Hero with Contrast Scrim */}
      <section className="md-container pt-6 md:pt-8">
        <div className="relative min-h-[460px] md:min-h-[520px] lg:min-h-[580px] rounded-[var(--md-radius-card)] overflow-hidden border border-[var(--md-border-subtle)] bg-[var(--md-surface-ink)] flex flex-col justify-end p-6 sm:p-10 lg:p-14">
          <img
            src={heroImageUrl}
            srcSet={heroSrcSet}
            sizes="100vw"
            alt={settings.brandName}
            width={1600}
            height={900}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[var(--md-scrim)]/90 via-[var(--md-scrim)]/68 to-[var(--md-scrim)]/28 rtl:bg-gradient-to-l"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[var(--md-scrim)]/78 via-[var(--md-scrim)]/25 to-transparent"
          />

          <div className="relative z-10 max-w-2xl space-y-4 sm:space-y-5">
            <span className="inline-block font-mono-tabular text-xs tracking-[0.06em] text-white/85">
              {t('home.heroKicker')}
            </span>
            <h1 className="font-display md-heading-hero font-bold text-white max-w-[18ch]">
              {heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
              {heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <AppLink
                to="/configurateur"
                style={{ backgroundColor: settings.accentColor }}
                className="md-btn-primary md-btn-lg"
              >
                <span>{heroCtaPrimary}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </AppLink>
              <AppLink
                to="/audit"
                className="inline-flex items-center justify-center gap-2 min-h-[var(--md-control-h-lg)] px-5 text-sm font-medium text-white rounded-[var(--md-radius-control)] border border-white/40 bg-white/10 backdrop-blur-xs hover:bg-white/20 transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <span>{t('controls.audit')}</span>
              </AppLink>
              <AppLink
                to="/solutions"
                className="inline-flex items-center min-h-[44px] px-2 text-sm font-medium text-white/85 hover:text-white underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <span>{heroCtaSecondary}</span>
              </AppLink>
            </div>
          </div>
        </div>

        {/* Full-Width Proof / Scope Strip (never truncated) */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 border border-[var(--md-border-subtle)] rounded-[var(--md-radius-card)] bg-[var(--md-surface)] divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-[var(--md-border-subtle)]">
          <div className="px-5 py-4 sm:px-6 sm:py-5 space-y-1">
            <div className="font-mono-tabular text-base font-semibold text-[var(--md-text)]">
              {t('home.statsLots')}
            </div>
            <p className="text-sm text-[var(--md-muted)] leading-snug">{t('home.statsLotsDesc')}</p>
          </div>
          <div className="px-5 py-4 sm:px-6 sm:py-5 space-y-1">
            <div className="font-mono-tabular text-base font-semibold text-[var(--md-text)]">
              {t('home.statsSla')}
            </div>
            <p className="text-sm text-[var(--md-muted)] leading-snug">{t('home.statsSlaDesc')}</p>
          </div>
          <div className="px-5 py-4 sm:px-6 sm:py-5 space-y-1">
            <div className="font-mono-tabular text-base font-semibold text-[var(--md-text)]">
              {t('home.statsTransparency')}
            </div>
            <p className="text-sm text-[var(--md-muted)] leading-snug">{t('home.statsTransparencyDesc')}</p>
          </div>
        </div>
      </section>

      {/* Condensed 11-Lot Grid (4x3 with balanced 12th CTA tile) */}
      <section className="md-container md-section">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6 md:mb-8">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="font-display md-heading-section font-bold">
              {t('home.lotsSectionTitle')}
            </h2>
            <p className="text-sm sm:text-base text-[var(--md-muted)]">
              {t('home.lotsSectionSub')}
            </p>
          </div>
          <AppLink
            to="/expertises"
            className="inline-flex items-center min-h-[40px] text-sm font-medium text-[var(--md-accent)] hover:underline whitespace-nowrap shrink-0"
          >
            {t('home.lotsViewAll')}
          </AppLink>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {lots.map((lot) => (
            <AppLink
              key={lot.id}
              to={`/expertises/${lot.slug}`}
              className="group md-card md-card-hover overflow-hidden flex flex-col"
            >
              <LotImage
                slug={lot.id}
                imageUrl={lot.imageUrl}
                alt={pickLocalized(locale, lot.nameFr, lot.nameAr)}
                aspectClassName="aspect-[16/10]"
                sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 25vw"
                imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="p-5 flex-1 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-[var(--md-muted)]">
                  <span className="font-mono-tabular">
                    {String(lot.sortOrder).padStart(2, '0')} · {lot.unit}
                  </span>
                  <LotIcon slug={lot.id} className="w-4 h-4 text-[var(--md-accent)]" />
                </div>
                <h3 className="font-display text-base font-semibold leading-snug text-[var(--md-text)] group-hover:text-[var(--md-accent)] transition-colors duration-150">
                  {pickLocalized(locale, lot.nameFr, lot.nameAr)}
                </h3>
                <p className="text-sm text-[var(--md-muted)] leading-snug line-clamp-2">
                  {pickLocalized(locale, lot.shortDescriptionFr, lot.shortDescriptionAr)}
                </p>
              </div>
            </AppLink>
          ))}

          {/* 12th tile balances 11 lots into a clean grid */}
          <AppLink
            to="/configurateur"
            className="group rounded-[var(--md-radius-card)] border border-[var(--md-border-subtle)] bg-[var(--md-surface-ink)] text-[var(--md-surface-ink-text)] p-6 flex flex-col justify-between gap-4 hover:border-[var(--md-border-accent)] transition-colors duration-150"
          >
            <div className="space-y-2">
              <div className="font-mono-tabular text-xs text-[var(--md-surface-ink-accent)]">
                11 LOTS · MAD · TVA 20 %
              </div>
              <h3 className="font-display text-lg font-bold leading-snug">
                {t('home.finalCtaTitle')}
              </h3>
              <p className="text-sm text-[var(--md-surface-ink-muted)] leading-relaxed">
                {t('home.finalCtaSub')}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--md-surface-ink-accent)] group-hover:underline">
              <span>{heroCtaPrimary}</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            </span>
          </AppLink>
        </div>
      </section>

      {/* 4-Phase Methodology */}
      <section className="md-container md-section border-t border-[var(--md-border-subtle)]">
        <div className="max-w-2xl space-y-1.5 mb-6 md:mb-8">
          <h2 className="font-display md-heading-section font-bold">
            {t('home.methodTitle')}
          </h2>
          <p className="text-sm sm:text-base text-[var(--md-muted)]">
            {t('home.methodSub')}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
          {[
            { title: t('method.p1Title'), desc: t('method.p1Desc') },
            { title: t('method.p2Title'), desc: t('method.p2Desc') },
            { title: t('method.p3Title'), desc: t('method.p3Desc') },
            { title: t('method.p4Title'), desc: t('method.p4Desc') },
          ].map((phase) => (
            <div key={phase.title} className="md-card p-5 space-y-2">
              <h3 className="font-display text-base font-semibold leading-snug">{phase.title}</h3>
              <p className="text-sm text-[var(--md-muted)] leading-relaxed">{phase.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Single Featured Avant / Apres Showcase */}
      {featuredRealization && (
        <section className="md-container md-section border-t border-[var(--md-border-subtle)]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6 md:mb-8">
            <div className="space-y-1.5">
              <h2 className="font-display md-heading-section font-bold">
                {t('home.realizationsTitle')}
              </h2>
              <p className="text-sm sm:text-base text-[var(--md-muted)]">
                {t('home.realizationsSub')}
              </p>
            </div>
            <AppLink
              to="/realisations"
              className="inline-flex items-center min-h-[40px] text-sm font-medium text-[var(--md-accent)] hover:underline whitespace-nowrap shrink-0"
            >
              {t('home.realizationsViewAll')}
            </AppLink>
          </div>

          <article className="md-card p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-7">
              <BeforeAfterSlider
                beforeImageUrl={featuredRealization.beforeImageUrl}
                afterImageUrl={featuredRealization.afterImageUrl}
                beforeAlt={pickLocalized(locale, featuredRealization.beforeDescFr, featuredRealization.beforeDescAr)}
                afterAlt={pickLocalized(locale, featuredRealization.afterDescFr, featuredRealization.afterDescAr)}
              />
            </div>
            <div className="lg:col-span-5 space-y-3">
              <div className="text-xs text-[var(--md-muted)] font-mono-tabular">
                {featuredRealization.city} · {featuredRealization.buildingType} · {fmtNum(featuredRealization.surfaceM2)} m² · {featuredRealization.year}
              </div>
              <h3 className="font-display text-lg font-semibold leading-snug">
                {pickLocalized(locale, featuredRealization.titleFr, featuredRealization.titleAr)}
              </h3>
              <p className="text-sm text-[var(--md-muted)] leading-relaxed">
                {pickLocalized(locale, featuredRealization.clientContextFr, featuredRealization.clientContextAr)}
              </p>
              <div className="pt-2 border-t border-[var(--md-border-subtle)] grid grid-cols-1 gap-2 text-xs text-[var(--md-muted)]">
                <div>
                  <span className="font-semibold text-[var(--md-text)]">{t('realizations.before')} : </span>
                  {pickLocalized(locale, featuredRealization.beforeDescFr, featuredRealization.beforeDescAr)}
                </div>
                <div>
                  <span className="font-semibold text-[var(--md-text)]">{t('realizations.after')} : </span>
                  {pickLocalized(locale, featuredRealization.afterDescFr, featuredRealization.afterDescAr)}
                </div>
              </div>
              <div className="pt-1">
                <AppLink
                  to="/realisations"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-accent)] hover:underline"
                >
                  <span>{t('home.realizationsViewAll')}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                </AppLink>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Testimonials & FAQ */}
      <section className="md-container md-section border-t border-[var(--md-border-subtle)] grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-bold tracking-tight">{t('home.testimonialsTitle')}</h2>
          <div className="space-y-4">
            <blockquote className="md-card p-6 space-y-3">
              <p className="text-sm leading-relaxed text-[var(--md-text)]">
                “{t('testimonial.1Quote')}”
              </p>
              <footer className="text-xs text-[var(--md-muted)]">
                <span className="font-semibold text-[var(--md-text)]">
                  {t('testimonial.1Author')}
                </span>{' '}
                · {t('testimonial.1Role')}
              </footer>
            </blockquote>
            <blockquote className="md-card p-6 space-y-3">
              <p className="text-sm leading-relaxed text-[var(--md-text)]">
                “{t('testimonial.2Quote')}”
              </p>
              <footer className="text-xs text-[var(--md-muted)]">
                <span className="font-semibold text-[var(--md-text)]">
                  {t('testimonial.2Author')}
                </span>{' '}
                · {t('testimonial.2Role')}
              </footer>
            </blockquote>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-bold tracking-tight">{t('home.faqTitle')}</h2>
          <div className="divide-y divide-[var(--md-border-subtle)] md-card overflow-hidden">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              const triggerId = `home-faq-trigger-${idx}`;
              const panelId = `home-faq-panel-${idx}`;
              return (
                <div key={faq.q}>
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full min-h-[48px] px-5 py-3.5 flex items-center justify-between gap-4 text-start font-medium text-sm hover:bg-[var(--md-surface-elevated)]/60 transition-colors duration-150"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[var(--md-muted)] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    data-open={isOpen ? 'true' : 'false'}
                    className="md-accordion-panel"
                  >
                    <div>
                      <p className="px-5 pb-4 text-sm text-[var(--md-muted)] leading-relaxed">
                        {faq.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Conversion Block */}
      <section className="md-container md-section pt-0 md:pt-0 lg:pt-0">
        <div className="rounded-[var(--md-radius-card)] border border-[var(--md-border-subtle)] bg-[var(--md-surface-ink)] text-[var(--md-surface-ink-text)] p-6 sm:p-8 lg:p-10 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-2xl font-bold headline-balance">{t('home.finalCtaTitle')}</h2>
            <p className="text-sm text-[var(--md-surface-ink-muted)]">{t('home.finalCtaSub')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AppLink
              to="/audit"
              className="inline-flex items-center justify-center min-h-[var(--md-control-h-lg)] px-5 text-sm font-medium text-white rounded-[var(--md-radius-control)] border border-white/35 hover:border-white/60 hover:bg-white/10 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              {t('controls.audit')}
            </AppLink>
            <AppLink
              to="/configurateur"
              style={{ backgroundColor: settings.accentColor }}
              className="md-btn-primary md-btn-lg"
            >
              <span>{heroCtaPrimary}</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            </AppLink>
          </div>
        </div>
      </section>
    </div>
  );
}
