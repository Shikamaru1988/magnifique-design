import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import firebaseConfig from '../../../firebase-applet-config.json' with { type: 'json' };
import type { StaffRole } from '../../../packages/shared/types.ts';
import { getServerConfig } from '../config.ts';
import { sendApiError } from './errorResponse.ts';

let cachedAdminAuth: Auth | null = null;

export function getFirebaseAdminAuth(): Auth {
  if (!cachedAdminAuth) {
    if (!getApps().length) {
      initializeApp({
        projectId: firebaseConfig.projectId,
      });
    }
    cachedAdminAuth = getAuth();
  }
  return cachedAdminAuth;
}

export const ADMIN_SESSION_COOKIE_NAME = 'md_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

// Documented fallback owner email when ADMIN_BOOTSTRAP_EMAILS is not explicitly configured.
const DEFAULT_BOOTSTRAP_ADMIN_EMAILS = ['reda.hamioui@gmail.com'];

// Ephemeral CSPRNG fallback signing key when ADMIN_SESSION_SECRET is not provided in env.
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = getServerConfig().adminSessionSecret;
  return configured.length >= 16 ? configured : EPHEMERAL_SESSION_SECRET;
}

export function getExpectedAdminPasscode(): string {
  const configured = getServerConfig().adminPasscode;
  return configured.length > 0 ? configured : 'admin123456';
}

export function validateProductionAuthConfig(): void {
  const { adminSessionSecret, adminPasscode } = getServerConfig();
  if (adminSessionSecret.length < 32) {
    throw new Error(
      'INVALID_AUTH_CONFIG: ADMIN_SESSION_SECRET must be set to at least 32 characters in production.'
    );
  }
  if (adminPasscode.length < 12 || adminPasscode === 'admin123456') {
    throw new Error(
      'INVALID_AUTH_CONFIG: ADMIN_PASSCODE must be set to at least 12 characters and must not use the default passcode in production.'
    );
  }
}

function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function verifyAdminPasscode(provided: string): boolean {
  if (typeof provided !== 'string' || provided.length === 0) {
    return false;
  }
  const expected = getExpectedAdminPasscode();
  return crypto.timingSafeEqual(sha256Digest(provided), sha256Digest(expected));
}

export function parseBootstrapAdminEmails(raw: string | undefined = process.env.ADMIN_BOOTSTRAP_EMAILS): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0 && entry.includes('@'));
}

export interface VerifiedTokenPayload {
  uid: string;
  email?: string;
  email_verified?: boolean;
}

export type TokenVerifier = (idToken: string) => Promise<VerifiedTokenPayload>;

export interface AuthContext {
  uid: string;
  email: string;
  emailVerified: boolean;
  role: StaffRole | 'CLIENT';
  staffRole: StaffRole | null;
  authMethod?: 'firebase' | 'passcode';
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthContext;
  correlationId?: string;
}

interface AdminSessionPayload {
  uid: string;
  email: string;
  role: StaffRole;
  authMethod: 'passcode';
  iat: number;
  exp: number;
}

// null means "read dynamically from process.env.ADMIN_BOOTSTRAP_EMAILS (with fallback owner)".
// Set to a Map explicitly only when setStaffAllowlist() is called (e.g., unit tests).
let manualStaffAllowlist: Map<string, StaffRole> | null = null;
let loggedFallbackWarning = false;

export function reloadStaffAllowlistFromEnv(raw: string | undefined = process.env.ADMIN_BOOTSTRAP_EMAILS): void {
  const parsed = parseBootstrapAdminEmails(raw);
  if (raw !== undefined) {
    manualStaffAllowlist = new Map<string, StaffRole>();
    for (const email of parsed) {
      manualStaffAllowlist.set(email, 'OWNER');
    }
    return;
  }
  manualStaffAllowlist = null;
}

export function setStaffAllowlist(entries: Array<{ email: string; role: StaffRole }>): void {
  manualStaffAllowlist = new Map<string, StaffRole>();
  for (const item of entries) {
    const normalized = item.email.trim().toLowerCase();
    if (normalized) {
      manualStaffAllowlist.set(normalized, item.role);
    }
  }
}

export function resolveStaffRole(email: string | undefined): StaffRole | null {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();

  if (manualStaffAllowlist !== null) {
    return manualStaffAllowlist.get(normalized) ?? null;
  }

  const configured = parseBootstrapAdminEmails(process.env.ADMIN_BOOTSTRAP_EMAILS);
  if (configured.length > 0) {
    return configured.includes(normalized) ? 'OWNER' : null;
  }

  if (process.env.NODE_ENV === 'production' && !loggedFallbackWarning) {
    loggedFallbackWarning = true;
    console.warn(
      JSON.stringify({
        event: 'admin_bootstrap_fallback_active',
        message: 'ADMIN_BOOTSTRAP_EMAILS is unset; using documented fallback owner email.',
      })
    );
  }
  return DEFAULT_BOOTSTRAP_ADMIN_EMAILS.includes(normalized) ? 'OWNER' : null;
}

function getPrimaryAdminEmail(): string {
  const configured = parseBootstrapAdminEmails(process.env.ADMIN_BOOTSTRAP_EMAILS);
  return configured[0] ?? DEFAULT_BOOTSTRAP_ADMIN_EMAILS[0];
}

function signSessionPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload, 'utf8')
    .digest('base64url');
}

export function createAdminSessionCookieValue(role: StaffRole = 'OWNER'): {
  token: string;
  payload: AdminSessionPayload;
} {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    uid: 'passcode-admin',
    email: getPrimaryAdminEmail(),
    role,
    authMethod: 'passcode',
    iat: nowSec,
    exp: nowSec + ADMIN_SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signSessionPayload(encodedPayload);
  return { token: `${encodedPayload}.${signature}`, payload };
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

export type SessionCookieCheck =
  | { status: 'missing' }
  | { status: 'invalid' }
  | { status: 'valid'; payload: AdminSessionPayload };

export function verifyAdminSessionCookie(req: Request): SessionCookieCheck {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[ADMIN_SESSION_COOKIE_NAME];
  if (!raw) return { status: 'missing' };

  const dotIndex = raw.indexOf('.');
  if (dotIndex <= 0 || dotIndex !== raw.lastIndexOf('.')) {
    return { status: 'invalid' };
  }
  const encodedPayload = raw.slice(0, dotIndex);
  const providedSig = raw.slice(dotIndex + 1);
  if (!encodedPayload || !providedSig) return { status: 'invalid' };

  const expectedSig = signSessionPayload(encodedPayload);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { status: 'invalid' };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as Partial<AdminSessionPayload>;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      parsed.authMethod !== 'passcode' ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.role !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowSec
    ) {
      return { status: 'invalid' };
    }
    return {
      status: 'valid',
      payload: parsed as AdminSessionPayload,
    };
  } catch {
    return { status: 'invalid' };
  }
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] ?? '').toLowerCase();
  return proto.split(',')[0].trim() === 'https';
}

export function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${ADMIN_SESSION_TTL_SECONDS}`,
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearAdminSessionCookie(req: Request, res: Response): void {
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function isSameOriginMutationAllowed(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return true;
  }
  const secFetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }
  const hostHeader = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!hostHeader) return true;

  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.length > 0) {
    try {
      return new URL(origin).host.toLowerCase() === hostHeader;
    } catch {
      return false;
    }
  }

  const referer = req.headers.referer;
  if (typeof referer === 'string' && referer.length > 0) {
    try {
      return new URL(referer).host.toLowerCase() === hostHeader;
    } catch {
      return false;
    }
  }

  // Non-browser / same-origin proxy calls may omit both Origin and Referer;
  // SameSite=Lax cookie + Sec-Fetch-Site check above still block cross-site CSRF.
  return true;
}

export async function verifyBearerToken(
  req: Request,
  verifier?: TokenVerifier
): Promise<VerifiedTokenPayload | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    return null;
  }
  const fn: TokenVerifier = verifier ?? ((t) => getFirebaseAdminAuth().verifyIdToken(t));
  return fn(token);
}

export function createAuthGuards(verifier?: TokenVerifier) {
  function requireAdmin(allowedRoles: StaffRole[] = ['OWNER', 'ADMIN', 'PM', 'SALES', 'VIEWER']) {
    return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      const hasBearerHeader = Boolean(
        req.headers.authorization && req.headers.authorization.startsWith('Bearer ')
      );

      if (hasBearerHeader) {
        try {
          const decoded = await verifyBearerToken(req, verifier);
          if (!decoded) {
            sendApiError(res, 401, 'AUTH_REQUIRED', { correlationId: req.correlationId });
            return;
          }

          if (decoded.email_verified !== true) {
            sendApiError(res, 403, 'EMAIL_NOT_VERIFIED', {
              message: 'Veuillez vérifier votre adresse email avant d’accéder à cet espace.',
              correlationId: req.correlationId,
            });
            return;
          }

          const staffRole = resolveStaffRole(decoded.email);
          if (!staffRole || !allowedRoles.includes(staffRole)) {
            sendApiError(res, 403, 'FORBIDDEN_ROLE', { correlationId: req.correlationId });
            return;
          }

          req.auth = {
            uid: decoded.uid,
            email: decoded.email ?? '',
            emailVerified: true,
            role: staffRole,
            staffRole,
            authMethod: 'firebase',
          };
          next();
        } catch {
          sendApiError(res, 401, 'INVALID_TOKEN', { correlationId: req.correlationId });
        }
        return;
      }

      // Parallel signed HttpOnly cookie session check for passcode login
      const sessionCheck = verifyAdminSessionCookie(req);
      if (sessionCheck.status === 'invalid') {
        sendApiError(res, 401, 'INVALID_SESSION', { correlationId: req.correlationId });
        return;
      }
      if (sessionCheck.status === 'valid') {
        if (!isSameOriginMutationAllowed(req)) {
          sendApiError(res, 403, 'ORIGIN_MISMATCH', { correlationId: req.correlationId });
          return;
        }
        if (!allowedRoles.includes(sessionCheck.payload.role)) {
          sendApiError(res, 403, 'FORBIDDEN_ROLE', { correlationId: req.correlationId });
          return;
        }
        req.auth = {
          uid: sessionCheck.payload.uid,
          email: sessionCheck.payload.email,
          emailVerified: true,
          role: sessionCheck.payload.role,
          staffRole: sessionCheck.payload.role,
          authMethod: 'passcode',
        };
        next();
        return;
      }

      sendApiError(res, 401, 'AUTH_REQUIRED', { correlationId: req.correlationId });
    };
  }

  function requireVerifiedUser() {
    return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        const decoded = await verifyBearerToken(req, verifier);
        if (!decoded) {
          sendApiError(res, 401, 'AUTH_REQUIRED', { correlationId: req.correlationId });
          return;
        }

        if (decoded.email_verified !== true || !decoded.email) {
          sendApiError(res, 403, 'EMAIL_NOT_VERIFIED', {
            message: 'Veuillez vérifier votre adresse email avant d’accéder à votre espace client.',
            correlationId: req.correlationId,
          });
          return;
        }

        const staffRole = resolveStaffRole(decoded.email);
        req.auth = {
          uid: decoded.uid,
          email: decoded.email,
          emailVerified: true,
          role: staffRole ?? 'CLIENT',
          staffRole,
          authMethod: 'firebase',
        };
        next();
      } catch {
        sendApiError(res, 401, 'INVALID_TOKEN', { correlationId: req.correlationId });
      }
    };
  }

  return {
    requireAdmin,
    requireVerifiedUser,
    verifyBearer: (req: Request) => verifyBearerToken(req, verifier),
  };
}

const defaultGuards = createAuthGuards();
export const requireAdmin = defaultGuards.requireAdmin;
export const requireVerifiedUser = defaultGuards.requireVerifiedUser;
