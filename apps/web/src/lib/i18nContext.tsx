import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { formatCurrency, formatDate, formatNumber, translate, type TranslationKey } from '../../../../packages/shared/i18n/index.ts';
import type { Currency, Locale } from '../../../../packages/shared/types.ts';

interface AppPreferencesContextValue {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  currency: Currency;
  darkMode: boolean;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  setCurrency: (next: Currency) => void;
  toggleTheme: () => void;
  t: (key: TranslationKey) => string;
  fmtMoney: (amount: number, overrideCurrency?: Currency) => string;
  fmtNum: (value: number) => string;
  fmtDate: (iso: string) => string;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie.split('; ');
  for (const part of parts) {
    const [key, value] = part.split('=');
    if (key === name && value) {
      return decodeURIComponent(value);
    }
  }
  return null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

export function AppPreferencesProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = readCookie('md_locale');
    return saved === 'ar' ? 'ar' : 'fr';
  });

  const [currency, setCurrency] = useState<Currency>('MAD');

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = readCookie('md_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const dir: 'ltr' | 'rtl' = locale === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    writeCookie('md_locale', locale);
  }, [locale, dir]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    writeCookie('md_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => (prev === 'fr' ? 'ar' : 'fr'));
  }, []);

  const toggleTheme = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  const t = useCallback((key: TranslationKey) => translate(locale, key), [locale]);
  const fmtMoney = useCallback(
    (amount: number, overrideCurrency?: Currency) =>
      formatCurrency(amount, overrideCurrency ?? currency, locale),
    [currency, locale]
  );
  const fmtNum = useCallback((value: number) => formatNumber(value, locale), [locale]);
  const fmtDate = useCallback((iso: string) => formatDate(iso, locale), [locale]);

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      locale,
      dir,
      currency,
      darkMode,
      setLocale,
      toggleLocale,
      setCurrency,
      toggleTheme,
      t,
      fmtMoney,
      fmtNum,
      fmtDate,
    }),
    [locale, dir, currency, darkMode, setLocale, toggleLocale, toggleTheme, t, fmtMoney, fmtNum, fmtDate]
  );

  return <AppPreferencesContext.Provider value={value}>{children}</AppPreferencesContext.Provider>;
}

export function useAppPreferences(): AppPreferencesContextValue {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    throw new Error('useAppPreferences must be used within AppPreferencesProvider');
  }
  return ctx;
}
