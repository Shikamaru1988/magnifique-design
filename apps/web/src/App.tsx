/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BrandLogo } from './components/BrandLogo.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Layout } from './components/Layout.tsx';
import { trackEvent } from './lib/analytics.ts';
import { api } from './lib/api.ts';
import { AppPreferencesProvider, useAppPreferences } from './lib/i18nContext.tsx';
import { AppLink, RouterProvider, useRouter } from './lib/router.tsx';
import { HomePage } from './pages/HomePage.tsx';
import {
  DEFAULT_PUBLIC_SETTINGS,
  REALIZATIONS_SEED,
} from '../../../packages/shared/catalogData.ts';
import { LOTS_SEED } from '../../../packages/shared/lotsSeed.ts';
import type {
  MaterialReference,
  PartnerSupplier,
  PublicLot,
  PublicRealization,
  PublicSettings,
} from '../../../packages/shared/types.ts';

const ExpertisesPage = lazy(() =>
  import('./pages/ExpertisesPage.tsx').then((m) => ({ default: m.ExpertisesPage }))
);
const LotDetailPage = lazy(() =>
  import('./pages/LotDetailPage.tsx').then((m) => ({ default: m.LotDetailPage }))
);
const RealisationsPage = lazy(() =>
  import('./pages/RealisationsPage.tsx').then((m) => ({ default: m.RealisationsPage }))
);
const MethodePage = lazy(() =>
  import('./pages/MethodePage.tsx').then((m) => ({ default: m.MethodePage }))
);
const SolutionsPage = lazy(() =>
  import('./pages/SolutionsPage.tsx').then((m) => ({ default: m.SolutionsPage }))
);
const AuditPage = lazy(() =>
  import('./pages/AuditPage.tsx').then((m) => ({ default: m.AuditPage }))
);
const ConfiguratorPage = lazy(() =>
  import('./pages/ConfiguratorPage.tsx').then((m) => ({ default: m.ConfiguratorPage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage.tsx').then((m) => ({ default: m.ContactPage }))
);
const LegalPage = lazy(() =>
  import('./pages/LegalPages.tsx').then((m) => ({ default: m.LegalPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/LegalPages.tsx').then((m) => ({ default: m.PrivacyPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage.tsx').then((m) => ({ default: m.AdminPage }))
);
const PortalPage = lazy(() =>
  import('./pages/PortalPage.tsx').then((m) => ({ default: m.PortalPage }))
);
const MaterialsPage = lazy(() =>
  import('./pages/MaterialsPage.tsx').then((m) => ({ default: m.MaterialsPage }))
);

function RouteLoadingFallback() {
  const { t } = useAppPreferences();
  return (
    <div
      role="status"
      aria-live="polite"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-16 min-h-[85vh]"
    >
      <div className="flex items-center gap-3 mb-5">
        <BrandLogo variant="monogram" className="w-7 h-7 min-w-[20px] opacity-80" />
        <Loader2
          className="w-4 h-4 animate-spin text-[var(--md-accent)]"
          aria-hidden="true"
        />
        <span className="text-sm text-[var(--md-muted)]">{t('common.loading')}</span>
      </div>
      <div className="h-8 w-56 rounded bg-[var(--md-surface-elevated)] animate-pulse mb-4" />
      <div className="h-4 w-96 max-w-full rounded bg-[var(--md-surface-elevated)] animate-pulse" />
    </div>
  );
}

function NotFoundView() {
  const { t } = useAppPreferences();
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
      <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--md-accent)]">404</p>
      <h1 className="font-display text-3xl font-bold">{t('notFound.title')}</h1>
      <p className="text-sm text-[var(--md-muted)]">{t('notFound.subtitle')}</p>
      <div className="pt-2">
        <AppLink
          to="/"
          className="inline-flex items-center px-5 py-2.5 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
        >
          {t('notFound.backHome')}
        </AppLink>
      </div>
    </div>
  );
}

function AppShell() {
  const { pathname } = useRouter();
  const [lots, setLots] = useState<PublicLot[]>(LOTS_SEED);
  const [realizations, setRealizations] = useState<PublicRealization[]>(REALIZATIONS_SEED);
  const [materials, setMaterials] = useState<MaterialReference[]>([]);
  const [partners, setPartners] = useState<PartnerSupplier[]>([]);
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);

  const [materialsLoaded, setMaterialsLoaded] = useState(false);

  const refreshCoreData = useCallback(async () => {
    try {
      const [lotsRes, realRes, settingsRes] = await Promise.all([
        api.getLots(),
        api.getRealizations(),
        api.getPublicSettings(),
      ]);
      if (lotsRes.lots.length > 0) setLots(lotsRes.lots);
      if (realRes.realizations.length > 0) setRealizations(realRes.realizations);
      setSettings(settingsRes.settings);
    } catch {
      // Fall back cleanly to initial seed data if offline
    }
  }, []);

  const refreshCatalogExtras = useCallback(async () => {
    try {
      const [matRes, prtRes] = await Promise.all([
        api.getMaterials(),
        api.getPartners(),
      ]);
      if (matRes.materials.length > 0) setMaterials(matRes.materials);
      if (prtRes.partners.length > 0) setPartners(prtRes.partners);
      if (matRes.materials.length === 0 || prtRes.partners.length === 0) {
        const seed = await import('../../../packages/shared/materialsSeed.ts');
        if (matRes.materials.length === 0) setMaterials(seed.MATERIALS_SEED);
        if (prtRes.partners.length === 0) setPartners(seed.PARTNERS_SEED);
      }
      setMaterialsLoaded(true);
    } catch {
      try {
        const seed = await import('../../../packages/shared/materialsSeed.ts');
        setMaterials((prev) => (prev.length > 0 ? prev : seed.MATERIALS_SEED));
        setPartners((prev) => (prev.length > 0 ? prev : seed.PARTNERS_SEED));
      } catch {
        // Ignore offline dynamic import failure
      }
    }
  }, []);

  const refreshPublicData = useCallback(async () => {
    await Promise.all([refreshCoreData(), refreshCatalogExtras()]);
  }, [refreshCoreData, refreshCatalogExtras]);

  useEffect(() => {
    void refreshCoreData();
  }, [refreshCoreData]);

  useEffect(() => {
    if (
      !materialsLoaded &&
      (pathname === '/materiaux' || pathname.startsWith('/portal') || pathname.startsWith('/admin'))
    ) {
      void refreshCatalogExtras();
    }
  }, [pathname, materialsLoaded, refreshCatalogExtras]);

  useEffect(() => {
    const color = settings.accentColor;
    if (/^#[0-9a-fA-F]{6}$/.test(color)) {
      const root = document.documentElement;
      root.style.setProperty('--md-accent-cta', color);
      root.style.setProperty('--md-accent-light', color);
      const isDark = root.classList.contains('dark');
      if (!isDark) {
        root.style.setProperty('--md-accent', color);
      }
    }
  }, [settings.accentColor]);

  const normalizedPath = useMemo(() => {
    if (pathname.length > 1 && pathname.endsWith('/')) {
      return pathname.slice(0, -1);
    }
    return pathname;
  }, [pathname]);

  useEffect(() => {
    trackEvent('page_view', { path: normalizedPath });
  }, [normalizedPath]);

  const renderRoute = () => {
    if (normalizedPath === '/') {
      return <HomePage lots={lots} realizations={realizations} settings={settings} />;
    }
    if (normalizedPath === '/expertises') {
      return <ExpertisesPage lots={lots} />;
    }
    if (normalizedPath.startsWith('/expertises/')) {
      const slug = normalizedPath.slice('/expertises/'.length);
      const lot = lots.find((item) => item.slug === slug || item.id === slug);
      return <LotDetailPage lot={lot} />;
    }
    if (normalizedPath === '/realisations') {
      return <RealisationsPage realizations={realizations} />;
    }
    if (normalizedPath === '/methode') {
      return <MethodePage />;
    }
    if (normalizedPath === '/solutions') {
      return <SolutionsPage />;
    }
    if (normalizedPath === '/audit') {
      return <AuditPage />;
    }
    if (normalizedPath === '/configurateur') {
      return <ConfiguratorPage lots={lots} settings={settings} />;
    }
    if (normalizedPath === '/contact') {
      return <ContactPage settings={settings} />;
    }
    if (normalizedPath === '/legal') {
      return <LegalPage settings={settings} />;
    }
    if (normalizedPath === '/privacy') {
      return <PrivacyPage settings={settings} />;
    }
    if (normalizedPath === '/admin') {
      return <AdminPage settings={settings} onPublicDataChanged={refreshPublicData} />;
    }
    if (normalizedPath === '/materiaux') {
      return <MaterialsPage materials={materials} partners={partners} settings={settings} />;
    }
    if (normalizedPath === '/portal') {
      return <PortalPage settings={settings} materials={materials} />;
    }
    return <NotFoundView />;
  };

  return (
    <Layout settings={settings}>
      <Suspense fallback={<RouteLoadingFallback />}>{renderRoute()}</Suspense>
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppPreferencesProvider>
        <RouterProvider>
          <AppShell />
        </RouterProvider>
      </AppPreferencesProvider>
    </ErrorBoundary>
  );
}
