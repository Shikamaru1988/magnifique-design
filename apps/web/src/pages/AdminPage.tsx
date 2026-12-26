import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { AdminCatalogTab } from '../components/admin/AdminCatalogTab.tsx';
import { AdminDocumentsTab } from '../components/admin/AdminDocumentsTab.tsx';
import { AdminMaterialsTab } from '../components/admin/AdminMaterialsTab.tsx';
import { AdminPartnersTab } from '../components/admin/AdminPartnersTab.tsx';
import { AdminProjectsTab } from '../components/admin/AdminProjectsTab.tsx';
import { AdminQuotesTab } from '../components/admin/AdminQuotesTab.tsx';
import { AdminRealizationsTab } from '../components/admin/AdminRealizationsTab.tsx';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab.tsx';
import { api, ApiError } from '../lib/api.ts';
import { formatApiAuthError } from '../lib/authMessages.ts';
import {
  auth,
  formatFirebaseAuthError,
  resendVerificationEmail,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase.ts';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import type {
  AdminQuoteRecord,
  AuditLogRecord,
  DiagnosticProject,
  MaterialReference,
  OuvrageRecord,
  PartnerSupplier,
  PublicDocumentRecord,
  PublicLot,
  PublicRealization,
  PublicSettings,
  StaffRole,
} from '../../../../packages/shared/types.ts';

interface AdminPageProps {
  settings: PublicSettings;
  onPublicDataChanged: () => void;
}

interface ActiveAdminSession {
  uid: string;
  email: string;
  role: StaffRole;
  authMethod: 'firebase' | 'passcode';
}

export function AdminPage({ settings, onPublicDataChanged }: AdminPageProps) {
  const { t } = useAppPreferences();
  const tRef = useRef(t);
  tRef.current = t;

  const [authMode, setAuthMode] = useState<'passcode' | 'google'>('passcode');
  const [passcode, setPasscode] = useState('');
  const [submittingPasscode, setSubmittingPasscode] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string>('');
  const [session, setSession] = useState<ActiveAdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<{ code: string; message: string } | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  const [tab, setTab] = useState<
    'quotes' | 'projects' | 'documents' | 'catalog' | 'materials' | 'partners' | 'realizations' | 'settings'
  >('quotes');
  const [quotes, setQuotes] = useState<AdminQuoteRecord[]>([]);
  const [projects, setProjects] = useState<DiagnosticProject[]>([]);
  const [documents, setDocuments] = useState<PublicDocumentRecord[]>([]);
  const [lots, setLots] = useState<PublicLot[]>([]);
  const [ouvrages, setOuvrages] = useState<OuvrageRecord[]>([]);
  const [materials, setMaterials] = useState<MaterialReference[]>([]);
  const [partners, setPartners] = useState<PartnerSupplier[]>([]);
  const [realizations, setRealizations] = useState<PublicRealization[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  const loadWorkspace = useCallback(async (idToken: string): Promise<ActiveAdminSession> => {
    const me = await api.adminMe(idToken || undefined);
    const active: ActiveAdminSession = {
      uid: me.auth.uid,
      email: me.auth.email,
      role: me.auth.role,
      authMethod: me.auth.authMethod ?? (idToken ? 'firebase' : 'passcode'),
    };
    const [qRes, pRes, dRes, catRes, matRes, prtRes, rRes, aRes] = await Promise.all([
      api.adminQuotes(idToken),
      api.adminProjects(idToken),
      api.adminDocuments(idToken),
      api.adminCatalog(idToken),
      api.adminMaterials(idToken),
      api.adminPartners(idToken),
      api.adminRealizations(idToken),
      api.adminAuditLogs(idToken),
    ]);
    setSession(active);
    setQuotes(qRes.quotes);
    setProjects(pRes.projects);
    setDocuments(dRes.documents);
    setLots(catRes.lots);
    setOuvrages(catRes.ouvrages);
    setMaterials(matRes.materials);
    setPartners(prtRes.partners);
    setRealizations(rRes.realizations);
    setAuditLogs(aRes.logs);
    return active;
  }, []);

  const loadWithFirebaseRetry = useCallback(
    async (firebaseUser: User) => {
      let idToken = await firebaseUser.getIdToken();
      setToken(idToken);
      try {
        await loadWorkspace(idToken);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401 && err.code === 'INVALID_TOKEN') {
          idToken = await firebaseUser.getIdToken(true);
          setToken(idToken);
          await loadWorkspace(idToken);
          return;
        }
        throw err;
      }
    },
    [loadWorkspace]
  );

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setVerificationSent(false);

      if (nextUser) {
        setAuthError(null);
        try {
          await loadWithFirebaseRetry(nextUser);
        } catch (err) {
          if (!active) return;
          const formatted = formatApiAuthError(err, tRef.current);
          setAuthError({ code: formatted.code, message: formatted.message });
          setSession(null);
        } finally {
          if (active) setAuthLoading(false);
        }
        return;
      }

      // No Firebase user: check if a valid HttpOnly passcode session cookie exists
      setToken('');
      try {
        await loadWorkspace('');
        if (active) setAuthError(null);
      } catch (err) {
        if (!active) return;
        setSession(null);
        if (err instanceof ApiError && err.code !== 'AUTH_REQUIRED') {
          const formatted = formatApiAuthError(err, tRef.current);
          setAuthError({ code: formatted.code, message: formatted.message });
        } else {
          setAuthError(null);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [loadWithFirebaseRetry, loadWorkspace]);

  const handlePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    setSubmittingPasscode(true);
    setAuthError(null);
    try {
      await api.adminPasscodeLogin(passcode.trim());
      setToken('');
      setPasscode('');
      await loadWorkspace('');
    } catch (err) {
      const formatted = formatApiAuthError(err, t);
      setAuthError({ code: formatted.code, message: formatted.message });
      setSession(null);
    } finally {
      setSubmittingPasscode(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setVerificationSent(false);
    try {
      await signInWithGoogle();
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, t);
      setAuthError({ code: formatted.code, message: formatted.message });
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setAuthError(null);
    try {
      await resendVerificationEmail(user);
      setVerificationSent(true);
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, t);
      setAuthError({ code: formatted.code, message: formatted.message });
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setVerificationSent(false);
    await api.adminLogout().catch(() => undefined);
    if (auth.currentUser) {
      await signOutUser().catch(() => undefined);
    }
    setSession(null);
    setToken('');
    setQuotes([]);
    setProjects([]);
    setDocuments([]);
    setAuditLogs([]);
  };

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-sm text-[#5C606B] dark:text-[#9BA1AE]">
        {t('common.loading')}
      </div>
    );
  }

  if (!session) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 md:py-12">
        <div className="md-card p-6 space-y-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-[#9C5B25] shrink-0" aria-hidden="true" />
            <div>
              <h1 className="font-display text-2xl font-bold">{t('admin.signInTitle')}</h1>
              <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE] mt-0.5">
                {t('brand.name')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAE6DF] dark:bg-[#191D26]">
            <button
              type="button"
              onClick={() => {
                setAuthMode('passcode');
                setAuthError(null);
              }}
              className={`min-h-[40px] px-3 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 ${
                authMode === 'passcode'
                  ? 'bg-white dark:bg-[#14171F] text-[#17181C] dark:text-white shadow-sm'
                  : 'text-[#5C606B] dark:text-[#9BA1AE]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              {t('admin.authTabPasscode')}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('google');
                setAuthError(null);
              }}
              className={`min-h-[40px] px-3 text-xs font-semibold rounded-md transition-colors ${
                authMode === 'google'
                  ? 'bg-white dark:bg-[#14171F] text-[#17181C] dark:text-white shadow-sm'
                  : 'text-[#5C606B] dark:text-[#9BA1AE]'
              }`}
            >
              {t('admin.authTabGoogle')}
            </button>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-[var(--md-error)] bg-[var(--md-error-soft)] text-xs text-[var(--md-error)] space-y-1.5"
            >
              <div className="font-mono-tabular font-semibold">{authError.code}</div>
              <div>{authError.message}</div>
              {authError.code === 'EMAIL_NOT_VERIFIED' && user && (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  className="underline font-semibold hover:opacity-80"
                >
                  {t('auth.resendVerification')}
                </button>
              )}
            </div>
          )}

          {verificationSent && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 rounded-lg border border-[var(--md-success)]/40 bg-[var(--md-success-soft)] text-xs text-[var(--md-success)]"
            >
              {t('auth.verificationSent')}
            </div>
          )}

          {authMode === 'passcode' ? (
            <form onSubmit={handlePasscodeSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-passcode-input"
                  className="block text-xs font-semibold text-[#17181C] dark:text-[#E5E2DC]"
                >
                  {t('admin.passcodeLabel')}
                </label>
                <input
                  id="admin-passcode-input"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder={t('admin.passcodePlaceholder')}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#E5E2DC] dark:border-[#2A303E] bg-[#FAFAF8] dark:bg-[#0F1117] text-sm focus:outline-none focus:ring-2 focus:ring-[#9C5B25]"
                />
              </div>
              <p className="text-xs text-[#5C606B] dark:text-[#9BA1AE]">
                {t('admin.passcodeHint')}
              </p>
              <button
                type="submit"
                disabled={submittingPasscode}
                className="w-full min-h-[44px] px-5 py-3 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90 disabled:opacity-60"
              >
                {submittingPasscode ? t('common.loading') : t('admin.passcodeSubmit')}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-[#5C606B] dark:text-[#9BA1AE] leading-relaxed">
                {t('admin.signInDesc')}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="flex-1 min-h-[44px] px-5 py-3 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
                >
                  {t('admin.signInBtn')}
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="min-h-[44px] px-4 py-3 text-sm font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834]"
                  >
                    {t('admin.signOut')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const refreshAll = () => {
    const run = session.authMethod === 'firebase' && user
      ? loadWithFirebaseRetry(user)
      : loadWorkspace('');
    run.catch((err) => {
      const formatted = formatApiAuthError(err, t);
      setAuthError({ code: formatted.code, message: formatted.message });
    });
    onPublicDataChanged();
  };

  return (
    <div className="md-container py-6 md:py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--md-border-subtle)] pb-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold">{t('admin.title')}</h1>
          <p className="text-xs text-[var(--md-muted)] font-mono-tabular mt-0.5">
            {session.email} · {session.role}
            {session.authMethod === 'passcode' ? ` · ${t('admin.passcodeModeBadge')}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="px-3.5 min-h-[36px] text-xs font-medium rounded-lg border border-[var(--md-border)] hover:border-[var(--md-accent)] transition-colors duration-150"
        >
          {t('admin.signOut')}
        </button>
      </div>

      {authError && (
        <div
          role="alert"
          className="p-3 rounded-lg border border-[var(--md-error)] bg-[var(--md-error-soft)] text-xs text-[var(--md-error)] flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            <strong className="font-mono-tabular me-2">{authError.code}</strong>
            {authError.message}
          </span>
          <button
            type="button"
            onClick={refreshAll}
            className="underline font-semibold"
          >
            {t('portal.retryBtn')}
          </button>
        </div>
      )}

      <div className="sticky top-[60px] sm:top-[64px] z-20 flex items-center gap-1 p-1 rounded-lg bg-[var(--md-surface-elevated)] border border-[var(--md-border-subtle)] max-w-full overflow-x-auto snap-x">
        {(
          [
            { id: 'quotes', label: t('admin.tabQuotes') },
            { id: 'projects', label: t('admin.tabProjects') },
            { id: 'documents', label: t('admin.tabDocuments') },
            { id: 'catalog', label: t('admin.tabCatalog') },
            { id: 'materials', label: t('admin.tabMaterials') },
            { id: 'partners', label: t('admin.tabPartners') },
            { id: 'realizations', label: t('admin.tabRealizations') },
            { id: 'settings', label: t('admin.tabSettings') },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 min-h-[40px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 snap-start ${
              tab === item.id
                ? 'bg-white dark:bg-[#14171F] text-[#17181C] dark:text-white shadow-sm'
                : 'text-[#5C606B] dark:text-[#9BA1AE]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'quotes' && (
        <AdminQuotesTab
          token={token}
          adminUid={session.uid}
          quotes={quotes}
          settings={settings}
          onUpdated={(updated) => {
            setQuotes((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
            refreshAll();
          }}
          onConverted={() => {
            const run = session.authMethod === 'firebase' && user
              ? loadWithFirebaseRetry(user)
              : loadWorkspace('');
            run
              .then(() => setTab('projects'))
              .catch(() => undefined);
          }}
        />
      )}

      {tab === 'projects' && (
        <AdminProjectsTab
          token={token}
          projects={projects}
          materials={materials}
          settings={settings}
          onUpdated={(updated) => {
            setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
            refreshAll();
          }}
        />
      )}

      {tab === 'documents' && (
        <AdminDocumentsTab token={token} documents={documents} onRefresh={refreshAll} />
      )}

      {tab === 'catalog' && (
        <AdminCatalogTab token={token} lots={lots} ouvrages={ouvrages} onRefresh={refreshAll} />
      )}

      {tab === 'materials' && (
        <AdminMaterialsTab token={token} materials={materials} onRefresh={refreshAll} />
      )}

      {tab === 'partners' && (
        <AdminPartnersTab
          token={token}
          partners={partners}
          materials={materials}
          onRefresh={refreshAll}
        />
      )}

      {tab === 'realizations' && (
        <AdminRealizationsTab token={token} realizations={realizations} onRefresh={refreshAll} />
      )}

      {tab === 'settings' && (
        <AdminSettingsTab
          token={token}
          settings={settings}
          auditLogs={auditLogs}
          onUpdated={() => refreshAll()}
        />
      )}
    </div>
  );
}
