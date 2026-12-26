export const DEFAULT_MAX_UPLOAD_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MIN_UPLOAD_FILE_BYTES = 1024 * 1024; // 1 MB
export const MAX_ALLOWED_UPLOAD_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export interface ServerConfig {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  maxUploadFileBytes: number;
  maxUploadBatchBytes: number;
  adminSessionSecret: string;
  adminPasscode: string;
  adminBootstrapEmailsRaw: string | undefined;
  publicBaseUrl: string | undefined;
}

export function getMaxUploadFileBytes(env: NodeJS.ProcessEnv = process.env): number {
  const raw = Number(env.MAX_UPLOAD_FILE_BYTES ?? DEFAULT_MAX_UPLOAD_FILE_BYTES);
  return Number.isFinite(raw) && raw >= MIN_UPLOAD_FILE_BYTES && raw <= MAX_ALLOWED_UPLOAD_FILE_BYTES
    ? Math.floor(raw)
    : DEFAULT_MAX_UPLOAD_FILE_BYTES;
}

export function getMaxUploadBatchBytes(env: NodeJS.ProcessEnv = process.env): number {
  return Math.min(100 * 1024 * 1024, getMaxUploadFileBytes(env) * 4);
}

export function getServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const nodeEnv = env.NODE_ENV ?? 'development';
  const maxUploadFileBytes = getMaxUploadFileBytes(env);
  const parsedPort = Number(env.PORT ?? 3000);
  return {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000,
    maxUploadFileBytes,
    maxUploadBatchBytes: Math.min(100 * 1024 * 1024, maxUploadFileBytes * 4),
    adminSessionSecret: env.ADMIN_SESSION_SECRET?.trim() ?? '',
    adminPasscode: env.ADMIN_PASSCODE?.trim() ?? '',
    adminBootstrapEmailsRaw: env.ADMIN_BOOTSTRAP_EMAILS,
    publicBaseUrl: env.PUBLIC_BASE_URL?.trim() || env.APP_URL?.trim() || undefined,
  };
}
