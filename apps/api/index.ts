import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import type { NextFunction, Request, Response } from 'express';
import express from 'express';
import { createApp } from './app.ts';
import { validateProductionAuthConfig } from './middleware/auth.ts';
import { injectSeoIntoHtml } from './seo.ts';
import {
  createAwsS3ClientAdapterFromEnv,
  createLocalObjectStorageAdapter,
  createS3ObjectStorageAdapter,
  resolveDocumentStorageProvider,
} from './services/objectStorage.ts';
import { createDataStore } from './stores/store.ts';

export { createApp };

async function startServer() {
  const store = await createDataStore();
  const docProvider = resolveDocumentStorageProvider();
  const objectStorage =
    docProvider === 's3'
      ? createS3ObjectStorageAdapter(await createAwsS3ClientAdapterFromEnv())
      : createLocalObjectStorageAdapter();
  const app = createApp({ store, objectStorage });
  const port = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    validateProductionAuthConfig();
  }

  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : undefined,
        ws: hmrDisabled ? false : undefined,
      },
      appType: 'custom',
    });

    if (hmrDisabled) {
      const noHmrViteClient = `
const sheetsMap = new Map();
function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
class ErrorOverlay extends HTMLElement {}
export { ErrorOverlay, createHotContext, injectQuery, removeStyle, updateStyle };
`;
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.status(200).type('application/javascript').send(noHmrViteClient);
      });
    }

    app.use(vite.middlewares);

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      if (req.originalUrl.startsWith('/api/') || (req.method !== 'GET' && req.method !== 'HEAD')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'apps/web/index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const baseUrl =
          process.env.PUBLIC_BASE_URL?.trim() ||
          process.env.APP_URL?.trim() ||
          `${req.protocol}://${req.get('host') ?? `localhost:${port}`}`;
        const html = injectSeoIntoHtml(transformed, req.path, baseUrl);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (error) {
        next(error);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const MIME_BY_EXT: Record<string, string> = {
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.svg': 'image/svg+xml; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
    };

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      const ext = path.extname(req.path).toLowerCase();
      const mime = MIME_BY_EXT[ext];
      if (!mime) {
        next();
        return;
      }
      const acceptEncoding = String(req.headers['accept-encoding'] ?? '');
      const useBrotli = acceptEncoding.includes('br');
      const useGzip = acceptEncoding.includes('gzip');
      if (!useBrotli && !useGzip) {
        next();
        return;
      }
      let safePath: string;
      try {
        safePath = path.resolve(distDir, '.' + decodeURIComponent(req.path));
      } catch {
        next();
        return;
      }
      if (!safePath.startsWith(distDir + path.sep) || !fs.existsSync(safePath)) {
        next();
        return;
      }
      const stat = fs.statSync(safePath);
      if (!stat.isFile() || stat.size < 1024) {
        next();
        return;
      }
      const isHashedAsset =
        req.path.startsWith('/assets/') && !req.path.startsWith('/src/assets/');
      res.setHeader('Content-Type', mime);
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader(
        'Cache-Control',
        isHashedAsset
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=86400, stale-while-revalidate=604800'
      );
      const stream = fs.createReadStream(safePath);
      if (useBrotli) {
        res.setHeader('Content-Encoding', 'br');
        stream
          .pipe(
            zlib.createBrotliCompress({
              params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 },
            })
          )
          .pipe(res);
        return;
      }
      res.setHeader('Content-Encoding', 'gzip');
      stream.pipe(zlib.createGzip({ level: 6 })).pipe(res);
    });

    app.use(
      express.static(distDir, {
        index: false,
        etag: true,
        setHeaders(res, filePath) {
          const normalized = filePath.replaceAll('\\', '/');
          if (normalized.includes('/assets/') && !normalized.includes('/src/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (
            normalized.includes('/brand/') ||
            normalized.includes('/src/assets/') ||
            /\.(jpg|jpeg|png|webp|avif|svg|woff2)$/i.test(normalized)
          ) {
            res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
          } else if (normalized.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          }
        },
      })
    );
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.originalUrl.startsWith('/api/') || (req.method !== 'GET' && req.method !== 'HEAD')) {
        next();
        return;
      }
      const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');
      const baseUrl =
        process.env.PUBLIC_BASE_URL?.trim() ||
        process.env.APP_URL?.trim() ||
        `${req.protocol}://${req.get('host') ?? `localhost:${port}`}`;
      res
        .status(200)
        .set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, must-revalidate',
        })
        .send(injectSeoIntoHtml(indexHtml, req.path, baseUrl));
    });
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(
      JSON.stringify({
        event: 'server_started',
        port,
        env: isProd ? 'production' : 'development',
        storageDriver: store.driver,
      })
    );
  });

  const shutdown = (signal: string) => {
    console.log(JSON.stringify({ event: 'server_stopping', signal, storageDriver: store.driver }));
    server.close(async () => {
      try {
        await store.flush();
      } catch (err) {
        console.error(
          JSON.stringify({
            event: 'store_flush_failed',
            message: err instanceof Error ? err.message : String(err),
          })
        );
      }
      process.exit(0);
    });
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

const isEntrypoint = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
