import express, { type NextFunction, type Request, type Response } from 'express';
import {
  createAuthGuards,
  resolveStaffRole,
  type AuthenticatedRequest,
  type TokenVerifier,
} from './middleware/auth.ts';
import { compressionMiddleware } from './middleware/compression.ts';
import { sendApiError } from './middleware/errorResponse.ts';
import { createRateLimiter } from './middleware/rateLimit.ts';
import { securityHeadersMiddleware } from './middleware/securityHeaders.ts';
import { registerAdminRoutes } from './routes/adminRoutes.ts';
import { registerDiagnosticRoutes } from './routes/diagnosticRoutes.ts';
import { registerDocumentRoutes, type DocumentAnalyzerFn } from './routes/documentRoutes.ts';
import { registerPublicRoutes } from './routes/publicRoutes.ts';
import { buildRobotsTxt, buildSitemapXml } from './seo.ts';
import type { ObjectStorageAdapter } from './services/objectStorage.ts';
import { createDataStoreSync, type DataStore } from './stores/store.ts';

export interface CreateAppOptions {
  store?: DataStore;
  storePath?: string;
  uploadBaseDir?: string;
  objectStorage?: ObjectStorageAdapter;
  disableRateLimit?: boolean;
  documentAnalyzer?: DocumentAnalyzerFn;
  tokenVerifier?: TokenVerifier;
}

export function createApp(options?: CreateAppOptions) {
  const app = express();
  const store = options?.store ?? createDataStoreSync({ storePath: options?.storePath });
  const guards = createAuthGuards(options?.tokenVerifier);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(securityHeadersMiddleware);
  app.use(compressionMiddleware);

  const estimateLimiter = options?.disableRateLimit
    ? (_req: Request, _res: Response, next: NextFunction) => next()
    : createRateLimiter({ windowMs: 60_000, maxRequests: 60, keyPrefix: 'estimate' });

  const submitLimiter = options?.disableRateLimit
    ? (_req: Request, _res: Response, next: NextFunction) => next()
    : createRateLimiter({ windowMs: 60_000, maxRequests: 15, keyPrefix: 'submit' });

  const uploadLimiter = options?.disableRateLimit
    ? (_req: Request, _res: Response, next: NextFunction) => next()
    : createRateLimiter({ windowMs: 60_000, maxRequests: 12, keyPrefix: 'upload' });

  const adminPasscodeLimiter = options?.disableRateLimit
    ? (_req: Request, _res: Response, next: NextFunction) => next()
    : createRateLimiter({ windowMs: 15 * 60_000, maxRequests: 10, keyPrefix: 'admin-passcode' });

  registerPublicRoutes(app, store, { estimateLimiter, submitLimiter });
  registerDocumentRoutes(app, store, {
    uploadLimiter,
    uploadBaseDir: options?.uploadBaseDir,
    objectStorage: options?.objectStorage,
    analyzer: options?.documentAnalyzer,
    requireAdmin: guards.requireAdmin,
  });
  registerAdminRoutes(app, store, guards.requireAdmin, { passcodeLimiter: adminPasscodeLimiter });
  registerDiagnosticRoutes(app, store, {
    requireAdmin: guards.requireAdmin,
    requireVerifiedUser: guards.requireVerifiedUser,
    verifyBearer: guards.verifyBearer,
    resolveStaffRole,
    uploadBaseDir: options?.uploadBaseDir,
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl =
      process.env.PUBLIC_BASE_URL?.trim() ||
      process.env.APP_URL?.trim() ||
      `${req.protocol}://${req.get('host') ?? 'localhost:3000'}`;
    res.type('text/plain').send(buildRobotsTxt(baseUrl));
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl =
      process.env.PUBLIC_BASE_URL?.trim() ||
      process.env.APP_URL?.trim() ||
      `${req.protocol}://${req.get('host') ?? 'localhost:3000'}`;
    res.type('application/xml').send(buildSitemapXml(baseUrl));
  });

  app.use('/api', (_req: Request, res: Response) => {
    sendApiError(res, 404, 'API_ROUTE_NOT_FOUND');
  });

  app.use(
    '/api',
    (
      err: Error & { status?: number; type?: string },
      req: AuthenticatedRequest,
      res: Response,
      _next: NextFunction
    ) => {
      if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
        sendApiError(res, 400, 'INVALID_JSON', { correlationId: req.correlationId });
        return;
      }
      if (err.status && err.status >= 400 && err.status < 500) {
        sendApiError(res, err.status, 'BAD_REQUEST', { correlationId: req.correlationId });
        return;
      }
      console.error(
        JSON.stringify({ event: 'api_error', correlationId: req.correlationId, message: err.message })
      );
      sendApiError(res, 500, 'INTERNAL_SERVER_ERROR', { correlationId: req.correlationId });
    }
  );

  return app;
}
