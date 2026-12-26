import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { PortalProjectView } from '../components/portal/PortalProjectView.tsx';
import { api, ApiError } from '../lib/api.ts';
import { formatApiAuthError } from '../lib/authMessages.ts';
import {
  auth,
  formatFirebaseAuthError,
  resendVerificationEmail,
  resetPasswordByEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
} from '../lib/firebase.ts';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import { AppLink, useRouter } from '../lib/router.tsx';
import type { DiagnosticProject, MaterialReference, PublicSettings } from '../../../../packages/shared/types.ts';

interface PortalPageProps {
  settings: PublicSettings;
  materials?: MaterialReference[];
}

export function PortalPage({ settings, materials }: PortalPageProps) {
  const { t } = useAppPreferences();
  const tRef = useRef(t);
  tRef.current = t;
  const { search } = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ code: string; message: string } | null>(null);
  const [noticeMsg, setNoticeMsg] = useState('');
  const [projects, setProjects] = useState<DiagnosticProject[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');

  // Email/password auth form state
  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadClientProjects = useCallback(async (firebaseUser: User) => {
    let idToken = await firebaseUser.getIdToken();
    setToken(idToken);
    try {
      const res = await api.meProjects(idToken);
      setProjects(res.projects);
      setSelectedId(res.projects[0]?.id ?? '');
      setErrorState(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && err.code === 'INVALID_TOKEN') {
        idToken = await firebaseUser.getIdToken(true);
        setToken(idToken);
        const res = await api.meProjects(idToken);
        setProjects(res.projects);
        setSelectedId(res.projects[0]?.id ?? '');
        setErrorState(null);
        return;
      }
      throw err;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(search);
    const refParam = params.get('ref');
    const portalToken = params.get('token');

    // Reset state cleanly on every URL search transition
    setLoading(true);
    setErrorState(null);
    setNoticeMsg('');
    setProjects([]);
    setSelectedId('');

    if (refParam && portalToken) {
      setToken('');
      api
        .getPublicPortalProject(refParam, portalToken)
        .then((res) => {
          if (!active) return;
          setProjects([res.project]);
          setSelectedId(res.project.id);
        })
        .catch((err) => {
          if (!active) return;
          const formatted = formatApiAuthError(err, tRef.current);
          setErrorState({ code: formatted.code, message: formatted.message });
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setNoticeMsg('');
      if (!nextUser) {
        setToken('');
        setProjects([]);
        setSelectedId('');
        setErrorState(null);
        setLoading(false);
        return;
      }
      try {
        await loadClientProjects(nextUser);
      } catch (err) {
        if (!active) return;
        setProjects([]);
        setSelectedId('');
        const formatted = formatApiAuthError(err, tRef.current);
        setErrorState({ code: formatted.code, message: formatted.message });
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [search, loadClientProjects]);

  const handleGoogleSignIn = async () => {
    setErrorState(null);
    setNoticeMsg('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, t);
      setErrorState({ code: formatted.code, message: formatted.message });
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    setErrorState(null);
    setNoticeMsg('');
    try {
      if (emailMode === 'signup') {
        await signUpWithEmail(email, password);
        setNoticeMsg(t('auth.verificationSent'));
      } else {
        await signInWithEmail(email, password);
      }
      setPassword('');
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, t);
      setErrorState({ code: formatted.code, message: formatted.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setErrorState({ code: 'auth/invalid-email', message: t('auth.errorInvalidEmail') });
      return;
    }
    setErrorState(null);
    setNoticeMsg('');
    try {
      await resetPasswordByEmail(email);
      setNoticeMsg(t('auth.resetPasswordSent'));
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, t);
      setErrorState({ code: formatted.code, message: formatted.message });
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setErrorState(null);
    setNoticeMsg('');
    try {
      await resendVerificationEmail(user);
      setNoticeMsg(t('auth.verificationSent'));
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, t);
      setErrorState({ code: formatted.code, message: formatted.message });
    }
  };

  const handleRetry = () => {
    if (!user) return;
    setLoading(true);
    setErrorState(null);
    loadClientProjects(user)
      .catch((err) => {
        const formatted = formatApiAuthError(err, t);
        setErrorState({ code: formatted.code, message: formatted.message });
      })
      .finally(() => setLoading(false));
  };

  const activeProject = projects.find((p) => p.id === selectedId) ?? projects[0];
  const params = new URLSearchParams(search);
  const isTokenLink = Boolean(params.get('ref') && params.get('token'));

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="h-8 w-64 rounded bg-[#EAE6DF] dark:bg-[#191D26] animate-pulse mb-4" />
        <div className="h-32 w-full rounded-xl bg-[#EAE6DF] dark:bg-[#191D26] animate-pulse" />
      </div>
    );
  }

  // Private ?ref=&token= link error state (never masked as "Aucun projet")
  if (isTokenLink && errorState) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-16">
        <div
          role="alert"
          className="p-8 rounded-xl border border-[var(--md-error)]/50 bg-white dark:bg-[#14171F] space-y-4"
        >
          <AlertCircle className="w-8 h-8 text-[var(--md-error)]" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold">{t('portal.invalidLinkTitle')}</h1>
          <p className="text-sm text-[#5C606B] dark:text-[#9BA1AE] leading-relaxed">
            {errorState.message}
          </p>
          <div className="text-xs font-mono-tabular text-[var(--md-error)] bg-[var(--md-error-soft)] px-3 py-1.5 rounded inline-block">
            {errorState.code}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <AppLink
              to="/portal"
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
            >
              {t('auth.signInEmailBtn')}
            </AppLink>
            <AppLink
              to="/configurateur"
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834]"
            >
              {t('nav.cta')}
            </AppLink>
          </div>
        </div>
      </div>
    );
  }

  if (!isTokenLink && !user) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 md:py-12">
        <div className="md-card p-6 space-y-4">
          <ShieldCheck className="w-8 h-8 text-[#9C5B25]" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold">{t('portal.signInTitle')}</h1>
          <p className="text-sm text-[#5C606B] dark:text-[#9BA1AE] leading-relaxed">
            {t('portal.signInDesc')}
          </p>

          {errorState && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-[var(--md-error)] bg-[var(--md-error-soft)] text-xs text-[var(--md-error)] space-y-1"
            >
              <div className="font-mono-tabular font-semibold">{errorState.code}</div>
              <div>{errorState.message}</div>
            </div>
          )}

          {noticeMsg && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 rounded-lg border border-[var(--md-success)]/40 bg-[var(--md-success-soft)] text-xs text-[var(--md-success)]"
            >
              {noticeMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="w-full min-h-[44px] px-5 py-3 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
          >
            {t('admin.signInBtn')}
          </button>

          <div className="flex items-center gap-3 text-xs text-[#5C606B] dark:text-[#9BA1AE]">
            <div className="flex-1 h-px bg-[#E5E2DC] dark:bg-[#232834]" />
            <span>{t('auth.orDivider')}</span>
            <div className="flex-1 h-px bg-[#E5E2DC] dark:bg-[#232834]" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="portal-email"
                className="block text-xs font-semibold text-[#17181C] dark:text-[#E5E2DC]"
              >
                {t('auth.emailLabel')}
              </label>
              <input
                id="portal-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#E5E2DC] dark:border-[#2A303E] bg-[#FAFAF8] dark:bg-[#0F1117] text-sm focus:outline-none focus:ring-2 focus:ring-[#9C5B25]"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="portal-password"
                  className="block text-xs font-semibold text-[#17181C] dark:text-[#E5E2DC]"
                >
                  {t('auth.passwordLabel')}
                </label>
                {emailMode === 'signin' && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs text-[#9C5B25] hover:underline"
                  >
                    {t('auth.forgotPassword')}
                  </button>
                )}
              </div>
              <input
                id="portal-password"
                type="password"
                autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#E5E2DC] dark:border-[#2A303E] bg-[#FAFAF8] dark:bg-[#0F1117] text-sm focus:outline-none focus:ring-2 focus:ring-[#9C5B25]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-lg border border-[#E5E2DC] dark:border-[#2A303E] hover:bg-[#F5F3EF] dark:hover:bg-[#1C202B] disabled:opacity-60"
            >
              {submitting
                ? t('common.loading')
                : emailMode === 'signup'
                  ? t('auth.signUpEmailBtn')
                  : t('auth.signInEmailBtn')}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setEmailMode((m) => (m === 'signin' ? 'signup' : 'signin'));
              setErrorState(null);
              setNoticeMsg('');
            }}
            className="w-full text-xs text-center text-[#5C606B] dark:text-[#9BA1AE] hover:underline"
          >
            {emailMode === 'signin' ? t('auth.switchToSignUp') : t('auth.switchToSignIn')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="md-container py-6 md:py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--md-border-subtle)] pb-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold">{t('portal.title')}</h1>
          <p className="text-xs sm:text-sm text-[var(--md-muted)] mt-0.5">{t('portal.subtitle')}</p>
        </div>
        {user && (
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono-tabular text-[#5C606B] dark:text-[#9BA1AE]">
              {user.email}
            </span>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="px-3.5 min-h-[40px] text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834]"
            >
              {t('admin.signOut')}
            </button>
          </div>
        )}
      </div>

      {noticeMsg && (
        <div className="p-3 rounded-lg border border-emerald-600/40 bg-emerald-600/10 text-xs text-emerald-700 dark:text-emerald-300">
          {noticeMsg}
        </div>
      )}

      {errorState ? (
        <div
          role="alert"
          className="p-6 rounded-xl border border-[var(--md-error)] bg-[var(--md-error-soft)] text-[var(--md-error)] space-y-3"
        >
          <div className="flex items-center gap-2 font-semibold text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular">{errorState.code}</span>
          </div>
          <p className="text-sm leading-relaxed">{errorState.message}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            {errorState.code === 'EMAIL_NOT_VERIFIED' && user && (
              <button
                type="button"
                onClick={handleResendVerification}
                className="px-4 min-h-[40px] text-xs font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
              >
                {t('auth.resendVerification')}
              </button>
            )}
            <button
              type="button"
              onClick={handleRetry}
              className="px-4 min-h-[40px] text-xs font-medium rounded-lg border border-[var(--md-error)]/50 hover:bg-[var(--md-error-soft)]"
            >
              {t('portal.retryBtn')}
            </button>
          </div>
        </div>
      ) : projects.length === 0 ? (
        <div className="p-8 rounded-xl border border-[#E5E2DC] dark:border-[#232834] bg-white dark:bg-[#14171F] space-y-4">
          <h2 className="font-display text-xl font-semibold">{t('portal.emptyTitle')}</h2>
          <p className="text-sm text-[#5C606B] dark:text-[#9BA1AE] max-w-xl">{t('portal.emptyDesc')}</p>
          <AppLink
            to="/configurateur"
            className="inline-flex px-5 py-2.5 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
          >
            {t('nav.cta')}
          </AppLink>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {projects.length > 1 && (
            <aside className="lg:col-span-3 space-y-2 lg:sticky lg:top-20">
              {projects.map((prj) => (
                <button
                  key={prj.id}
                  type="button"
                  onClick={() => setSelectedId(prj.id)}
                  className={`w-full p-3.5 rounded-xl border text-start transition-colors duration-150 ${
                    activeProject?.id === prj.id
                      ? 'border-[var(--md-accent)] bg-[var(--md-accent-soft)]'
                      : 'border-[var(--md-border-subtle)] bg-[var(--md-surface)] hover:border-[var(--md-accent)]'
                  }`}
                >
                  <div className="font-mono-tabular text-xs text-[#9C5B25]">{prj.reference}</div>
                  <div className="font-semibold text-sm mt-0.5 truncate">{prj.name}</div>
                  <div className="font-mono-tabular text-xs text-[#5C606B] dark:text-[#9BA1AE] mt-1">
                    {prj.progressPercent}%
                  </div>
                </button>
              ))}
            </aside>
          )}
          <div className={projects.length > 1 ? 'lg:col-span-9' : 'lg:col-span-12'}>
            {activeProject && (
              <PortalProjectView
                project={activeProject}
                settings={settings}
                authToken={token}
                materials={materials}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
