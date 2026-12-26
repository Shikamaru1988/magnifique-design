import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../../../firebase-applet-config.json';
import type { TranslationKey } from '../../../../packages/shared/i18n/fr.ts';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signUpWithEmail(email: string, password: string): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  try {
    await sendEmailVerification(cred.user);
  } catch (error) {
    console.warn(
      JSON.stringify({
        event: 'email_verification_send_failed',
        message: error instanceof Error ? error.message : String(error),
      })
    );
  }
  return cred.user;
}

export async function resetPasswordByEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(user: User | null = auth.currentUser): Promise<void> {
  if (!user) throw new Error('AUTH_REQUIRED');
  await sendEmailVerification(user);
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function extractFirebaseErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code);
  }
  return error instanceof Error ? error.message : 'UNKNOWN_ERROR';
}

export function formatFirebaseAuthError(
  error: unknown,
  t: (key: TranslationKey) => string
): { code: string; message: string } {
  const code = extractFirebaseErrorCode(error);
  const map: Record<string, TranslationKey> = {
    'auth/popup-blocked': 'auth.errorPopupBlocked',
    'auth/popup-closed-by-user': 'auth.errorPopupClosed',
    'auth/cancelled-popup-request': 'auth.errorPopupClosed',
    'auth/unauthorized-domain': 'auth.errorUnauthorizedDomain',
    'auth/operation-not-allowed': 'auth.errorOperationNotAllowed',
    'auth/invalid-credential': 'auth.errorInvalidCredential',
    'auth/wrong-password': 'auth.errorInvalidCredential',
    'auth/user-not-found': 'auth.errorInvalidCredential',
    'auth/email-already-in-use': 'auth.errorEmailInUse',
    'auth/weak-password': 'auth.errorWeakPassword',
    'auth/invalid-email': 'auth.errorInvalidEmail',
    'auth/too-many-requests': 'auth.errorTooManyRequests',
    'auth/network-request-failed': 'auth.errorNetwork',
  };
  const key = map[code];
  return {
    code,
    message: key ? t(key) : `${t('common.error')} (${code})`,
  };
}
