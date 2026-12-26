import { useAppPreferences } from '../lib/i18nContext.tsx';
import { AppLink } from '../lib/router.tsx';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';

export function MethodePage() {
  const { locale, t } = useAppPreferences();

  const docs = [
    {
      code: 'CPS',
      titleFr: 'Cahier des Prescriptions Spéciales',
      titleAr: 'دفتر الشروط الخاصة',
      descFr: 'Clauses administratives et techniques régissant l’exécution et les pénalités.',
      descAr: 'الشروط الإدارية والتقنية المنظمة للتنفيذ والآجال.',
    },
    {
      code: 'DQE',
      titleFr: 'Détail Quantitatif Estimatif',
      titleAr: 'التفصيل الكمي والتقديري',
      descFr: 'Quantités par article et récapitulatif HT / TVA 20 % / TTC.',
      descAr: 'الكميات لكل بند والمجموع قبل وبعد الضريبة.',
    },
    {
      code: 'BPU',
      titleFr: 'Bordereau des Prix Unitaires',
      titleAr: 'جدول الأسعار الأحادية',
      descFr: 'Définition contractuelle des prix unitaires par ouvrage.',
      descAr: 'التحديد التعاقدي للأسعار الأحادية لكل عمل.',
    },
    {
      code: 'CCTP',
      titleFr: 'Cahier des Clauses Techniques Particulières',
      titleAr: 'دفتر البنود التقنية الخاصة',
      descFr: 'Normes matériaux, DTU, essais et tolérances d’exécution.',
      descAr: 'معايير المواد والاختبارات وتسامحات التنفيذ.',
    },
  ];

  const tiers = [
    {
      code: 'L1',
      delay: '24h',
      titleFr: 'Indicatif Rapide',
      titleAr: 'تقدير أولي سريع',
      descFr: 'Idéal pour cadrage budgétaire initial (1–2 lots, surface standard).',
      descAr: 'مناسب لتحديد الميزانية الأولية (حصة أو حصتان).',
    },
    {
      code: 'L2',
      delay: '48h',
      titleFr: 'Documentaire & Plans',
      titleAr: 'تقدير وثائقي وعلى المخططات',
      descFr: 'Chiffrage consolidé multi-lots (3+ lots ou surface >= 400 m²).',
      descAr: 'تسعير موحد متعدد الحصص انطلاقاً من 3 حصص أو 400 م².',
    },
    {
      code: 'L3',
      delay: '72h',
      titleFr: 'Expert TCE & Marché Public',
      titleAr: 'خبرة شاملة وصفقات عمومية',
      descFr: 'Validation ingénieur complète avec visite métrée et alignment CPS/DQE.',
      descAr: 'مراجعة هندسية كاملة مع معاينة ميدانية ومطابقة دفتر الشروط.',
    },
  ];

  return (
    <div className="md-container py-8 md:py-10 space-y-8">
      <div className="max-w-3xl space-y-1.5">
        <h1 className="font-display md-heading-page font-bold">
          {t('methode.title')}
        </h1>
        <p className="text-sm sm:text-base text-[var(--md-muted)]">{t('methode.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: t('method.p1Title'), desc: t('method.p1Desc') },
          { title: t('method.p2Title'), desc: t('method.p2Desc') },
          { title: t('method.p3Title'), desc: t('method.p3Desc') },
          { title: t('method.p4Title'), desc: t('method.p4Desc') },
        ].map((phase) => (
          <div key={phase.title} className="md-card p-4 space-y-1.5">
            <h2 className="font-display text-sm font-semibold">{phase.title}</h2>
            <p className="text-xs sm:text-sm text-[var(--md-muted)] leading-relaxed">{phase.desc}</p>
          </div>
        ))}
      </div>

      <section className="space-y-4">
        <h2 className="font-display md-heading-section font-bold">{t('methode.docsTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {docs.map((doc) => (
            <div key={doc.code} className="md-card p-4 space-y-1">
              <div className="font-mono-tabular text-xs font-semibold text-[var(--md-accent)]">{doc.code}</div>
              <h3 className="font-display text-sm font-semibold">
                {pickLocalized(locale, doc.titleFr, doc.titleAr)}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--md-muted)] leading-relaxed">
                {pickLocalized(locale, doc.descFr, doc.descAr)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display md-heading-section font-bold">{t('methode.tiersTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {tiers.map((tier) => (
            <div key={tier.code} className="md-card p-4 space-y-1.5">
              <div className="font-mono-tabular text-xs font-semibold text-[var(--md-accent)]">
                {tier.code} · {tier.delay}
              </div>
              <h3 className="font-display text-base font-semibold">
                {pickLocalized(locale, tier.titleFr, tier.titleAr)}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--md-muted)] leading-relaxed">
                {pickLocalized(locale, tier.descFr, tier.descAr)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-2.5">
        <AppLink to="/configurateur" className="md-btn-primary">
          {t('home.heroCtaPrimary')}
        </AppLink>
        <AppLink to="/audit" className="md-btn-secondary">
          {t('controls.audit')}
        </AppLink>
      </div>
    </div>
  );
}
