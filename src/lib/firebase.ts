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
import {
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { TranslationKey } from '../shared/i18n/fr.ts';
import type { AdminQuoteRecord, PublicLot, PublicRealization, PublicSettings } from '../shared/types.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  code?: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

function buildErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : undefined;
  return {
    error: error instanceof Error ? error.message : String(error),
    ...(code ? { code } : {}),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildErrorInfo(error, operationType, path);
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function logFirestoreSyncWarning(path: string, error: unknown): void {
  const errInfo = buildErrorInfo(error, OperationType.WRITE, path);
  console.warn(
    JSON.stringify({
      event: 'firestore_sync_failed',
      ...errInfo,
    })
  );
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase Firestore client appears offline.');
    }
  }
}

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

function shouldAttemptFirestoreSync(path: string): boolean {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    console.info(
      JSON.stringify({
        event: 'firestore_sync_skipped',
        path,
        reason: auth.currentUser ? 'EMAIL_NOT_VERIFIED' : 'NO_FIREBASE_USER',
      })
    );
    return false;
  }
  return true;
}

export async function syncPublicLotToFirestore(lot: PublicLot): Promise<void> {
  const path = `publicLots/${lot.id}`;
  if (!shouldAttemptFirestoreSync(path)) return;
  try {
    await setDoc(doc(db, 'publicLots', lot.id), {
      ...lot,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    logFirestoreSyncWarning(path, error);
  }
}

export async function syncRealizationToFirestore(real: PublicRealization): Promise<void> {
  const path = `realizations/${real.id}`;
  if (!shouldAttemptFirestoreSync(path)) return;
  try {
    await setDoc(doc(db, 'realizations', real.id), {
      ...real,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    logFirestoreSyncWarning(path, error);
  }
}

export async function syncSettingsToFirestore(settings: PublicSettings): Promise<void> {
  const path = 'publicSettings/main';
  if (!shouldAttemptFirestoreSync(path)) return;
  try {
    await setDoc(doc(db, 'publicSettings', 'main'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    logFirestoreSyncWarning(path, error);
  }
}

export async function syncQuoteToFirestore(quote: AdminQuoteRecord, adminUid: string): Promise<void> {
  const path = `quotes/${quote.id}`;
  if (!shouldAttemptFirestoreSync(path)) return;
  try {
    await setDoc(doc(db, 'quotes', quote.id), {
      reference: quote.reference,
      ownerUid: adminUid,
      path: quote.path,
      tier: quote.tier,
      status: quote.status,
      ...(quote.quoteKind ? { quoteKind: quote.quoteKind } : {}),
      ...(quote.parentQuoteRef ? { parentQuoteRef: quote.parentQuoteRef } : {}),
      ...(typeof quote.validityDays === 'number' ? { validityDays: quote.validityDays } : {}),
      ...(quote.validUntil ? { validUntil: quote.validUntil } : {}),
      clientName: quote.clientName,
      clientEmail: quote.clientEmail,
      clientPhone: quote.clientPhone,
      ...(quote.clientCompany ? { clientCompany: quote.clientCompany } : {}),
      clientRole: quote.clientRole,
      city: quote.project.city,
      projectNature: quote.project.projectNature,
      buildingType: quote.project.buildingType,
      surfaceM2: quote.project.surfaceM2,
      floors: quote.project.floors,
      buildings: quote.project.buildings,
      progressStage: quote.project.progressStage,
      supplyMode: quote.project.supplyMode,
      publicMinHt: quote.estimate.publicMinHt,
      publicMaxHt: quote.estimate.publicMaxHt,
      subtotalHt: quote.subtotalHt,
      tva: quote.tva,
      totalTtc: quote.totalTtc,
      eurMin: quote.estimate.eurMinTtc,
      eurMax: quote.estimate.eurMaxTtc,
      currency: 'MAD',
      internalNotes: quote.internalNotes,
      commercialAdjustmentPercent: quote.commercialAdjustmentPercent,
      lines: quote.internalLines.slice(0, 25),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    logFirestoreSyncWarning(path, error);
  }
}
