import { ApiError } from './api.ts';
import type { TranslationKey } from '../../../../packages/shared/i18n/fr.ts';

export function formatApiAuthError(
  error: unknown,
  t: (key: TranslationKey) => string
): { code: string; status?: number; message: string } {
  const code =
    error instanceof ApiError
      ? error.code
      : error instanceof Error
        ? error.message
        : 'UNKNOWN_ERROR';
  const status = error instanceof ApiError ? error.status : undefined;

  const map: Record<string, TranslationKey> = {
    AUTH_REQUIRED: 'auth.errAuthRequired',
    INVALID_TOKEN: 'auth.errInvalidToken',
    INVALID_SESSION: 'auth.errInvalidSession',
    EMAIL_NOT_VERIFIED: 'auth.errEmailNotVerified',
    FORBIDDEN_ROLE: 'auth.errForbiddenRole',
    INVALID_PASSCODE: 'auth.errInvalidPasscode',
    INVALID_PASSCODE_INPUT: 'auth.errInvalidPasscode',
    RATE_LIMIT_EXCEEDED: 'auth.errRateLimit',
    INTERNAL_SERVER_ERROR: 'auth.errServer',
    PORTAL_PROJECT_NOT_FOUND: 'portal.invalidLinkDesc',
  };

  if (status && status >= 500) {
    return { code: code || `HTTP_${status}`, status, message: t('auth.errServer') };
  }

  const key = map[code];
  if (key) {
    return { code, status, message: t(key) };
  }

  return {
    code,
    status,
    message: status ? `${t('common.error')} (${status} · ${code})` : `${t('common.error')} (${code})`,
  };
}
