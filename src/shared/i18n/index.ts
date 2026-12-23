import { fr, type TranslationKey } from './fr.ts';
import { ar } from './ar.ts';
import type { Currency, Locale } from '../types.ts';

export type { TranslationKey };

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = {
  fr,
  ar,
};

export function translate(locale: Locale, key: TranslationKey): string {
  return DICTIONARIES[locale][key] ?? DICTIONARIES.fr[key];
}

export function pickLocalized(locale: Locale, frText: string, arText: string): string {
  return locale === 'ar' ? arText : frText;
}

export function formatCurrency(amount: number, currency: Currency, locale: Locale): string {
  const intlLocale = locale === 'ar' ? 'ar-MA' : 'fr-MA';
  const rounded = Math.round(amount);
  if (locale === 'fr') {
    const formatted = new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency,
      currencyDisplay: currency === 'MAD' ? 'code' : 'symbol',
      maximumFractionDigits: 0,
    }).format(rounded);
    return formatted.replace(/[\u00A0\u202F ]/g, '\u202F');
  }
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(rounded);
}

export function formatNumber(value: number, locale: Locale): string {
  const intlLocale = locale === 'ar' ? 'ar-MA' : 'fr-MA';
  return new Intl.NumberFormat(intlLocale, {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDate(isoDate: string, locale: Locale): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-MA' : 'fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
}
