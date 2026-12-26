import { useAppPreferences } from '../lib/i18nContext.tsx';
import { AppLink } from '../lib/router.tsx';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';

export function SolutionsPage() {
  const { locale, t } = useAppPreferences();

  const modules = [
    {
      num: '01',
      titleFr: 'Audit initial & état des lieux',
      titleAr: 'التدقيق الأولي ومعاينة الحالة',
      descFr: 'Relevé photographique horodaté et grille de conformité des supports avant démarrage.',
      descAr: 'جرد مصور ومؤرخ وقائمة فحص جاهزية الأرضيات والجدران قبل البدء.',
    },
    {
      num: '02',
      titleFr: 'Métrés validés & devis verrouillé',
      titleAr: 'القياسات المعتمدة وعرض السعر المثبت',
      descFr: 'Quantités vérifiées sur chantier et versionnement contractuel sans dérive de prix.',
      descAr: 'كميات مدققة ميدانياً مع تثبيت النسخة التعاقدية بدون زيادات مفاجئة.',
    },
    {
      num: '03',
      titleFr: 'Planning Gantt & journal de chantier',
      titleAr: 'الجدولة الزمنية ويومية الورش',
      descFr: 'Enclenchement par lot, chemin critique, météo, effectifs et comptes rendus illustrés.',
      descAr: 'تتابع الحصص، المسار الحرج، وتقارير أسبوعية موثقة بالصور.',
    },
    {
      num: '04',
      titleFr: 'Contrôles qualité, réception & garanties',
      titleAr: 'مراقبة الجودة والاستلام والضمانات',
      descFr: 'Points d’arrêt conformes, procès-verbal de réception avec suivi des réserves et échéances.',
      descAr: 'نقاط فحص الجودة، محضر الاستلام ومتابعة رفع التحفظات والضمانات.',
    },
  ];

  return (
    <div className="md-container md-section space-y-8">
      <div className="max-w-3xl space-y-2">
        <h1 className="font-display md-heading-page font-bold">
          {t('solutions.title')}
        </h1>
        <p className="text-sm sm:text-base text-[var(--md-muted)] leading-relaxed">
          {t('solutions.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {modules.map((mod) => (
          <div key={mod.num} className="md-card p-6 space-y-2">
            <div className="font-mono-tabular text-xs font-semibold text-[var(--md-accent)]">{mod.num}</div>
            <h2 className="font-display text-lg font-semibold leading-snug">
              {pickLocalized(locale, mod.titleFr, mod.titleAr)}
            </h2>
            <p className="text-sm text-[var(--md-muted)] leading-relaxed">
              {pickLocalized(locale, mod.descFr, mod.descAr)}
            </p>
          </div>
        ))}
      </div>

      <div className="md-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <h2 className="font-display text-lg font-bold">{t('home.finalCtaTitle')}</h2>
          <p className="text-xs sm:text-sm text-[var(--md-muted)]">{t('home.finalCtaSub')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <AppLink to="/materiaux" className="md-btn-secondary">
            {t('nav.materiaux')}
          </AppLink>
          <AppLink to="/audit" className="md-btn-secondary">
            {t('controls.audit')}
          </AppLink>
          <AppLink to="/configurateur" className="md-btn-primary">
            {t('solutions.cta')}
          </AppLink>
        </div>
      </div>
    </div>
  );
}
