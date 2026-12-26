import { useAppPreferences } from '../lib/i18nContext.tsx';
import { pickLocalized } from '../../../../packages/shared/i18n/index.ts';
import type { PublicSettings } from '../../../../packages/shared/types.ts';

export function LegalPage({ settings }: { settings: PublicSettings }) {
  const { locale, t } = useAppPreferences();
  const legalParts = [
    settings.ice?.trim() ? `ICE : ${settings.ice.trim()}` : '',
    settings.rc?.trim() ? settings.rc.trim() : '',
    settings.taxId?.trim() ? `IF : ${settings.taxId.trim()}` : '',
    settings.patente?.trim() ? `Patente : ${settings.patente.trim()}` : '',
    settings.city?.trim() || '',
  ].filter(Boolean);
  const addressText = pickLocalized(
    locale,
    settings.addressFr?.trim() || '',
    settings.addressAr?.trim() || ''
  );
  const tvaRate = settings.tvaRatePercent ?? 20;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="font-display text-3xl font-bold">{t('legal.title')}</h1>
      <div className="p-8 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] space-y-4 text-sm text-[var(--md-muted)] leading-relaxed">
        <p>
          <strong className="text-[var(--md-text)]">{settings.brandName}</strong> —{' '}
          {pickLocalized(
            locale,
            `Entreprise spécialisée en second œuvre et lots de finition BTP au Maroc, dirigée par ${settings.founderName}.`,
            `شركة متخصصة في أشغال التشطيب الثانوي للبناء بالمغرب، بإدارة ${settings.founderName}.`
          )}
        </p>
        {legalParts.length > 0 && <p className="font-mono-tabular">{legalParts.join(' · ')}</p>}
        {addressText && <p>{addressText}</p>}
        <p>
          {pickLocalized(
            locale,
            `Les fourchettes affichées sur le configurateur public sont strictement indicatives (en MAD, HT et TTC avec TVA marocaine à ${tvaRate} %) avant validation technique et visite métrée.`,
            `النطاقات السعرية المعروضة بالدرهم المغربي استرشادية (HT وTTC مع ضريبة القيمة المضافة ${tvaRate} %) قبل المعاينة الميدانية والاعتماد التقني النهائي.`
          )}
        </p>
      </div>
    </div>
  );
}

export function PrivacyPage({ settings }: { settings: PublicSettings }) {
  const { locale, t } = useAppPreferences();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="font-display text-3xl font-bold">{t('privacy.title')}</h1>
      <div className="md-card p-6 sm:p-8 space-y-4 text-sm text-[var(--md-muted)] leading-relaxed">
        <p>
          {pickLocalized(
            locale,
            `${settings.brandName} collecte uniquement les coordonnées et données techniques nécessaires à l’établissement de vos devis estimatifs et au suivi de vos chantiers conformément à la loi 09-08 au Maroc.`,
            `تجمع ${settings.brandName} فقط البيانات التقنية وبيانات التواصل اللازمة لإعداد عروض الأسعار وتتبع الأوراش طبقاً للقانون المغربي 09-08.`
          )}
        </p>
        <p>
          {pickLocalized(
            locale,
            'Aucune donnée commerciale confidentielle n’est exposée publiquement. Les accès administration sont protégés par authentification vérifiée et journal d’audit.',
            'لا يتم نشر أي بيانات سرية للعملاء، وتخضع لوحة الإدارة لمصادقة محمية وسجل تدقيق.'
          )}
        </p>
        <p>
          {pickLocalized(
            locale,
            'Mesure d’audience : cette application n’utilise aucun cookie publicitaire ni traceur tiers. La collecte d’événements anonymisés est désactivée par défaut et reste soumise à votre consentement explicite.',
            'قياس التصفح: لا يستخدم هذا التطبيق أي ملفات تعريف ارتباط إعلانية أو أدوات تتبع خارجية، ويظل جمع أحداث الاستخدام المجهولة معطلاً افتراضياً إلى حين موافقتك الصريحة.'
          )}
        </p>
      </div>
    </div>
  );
}
