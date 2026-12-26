import zlib from 'node:zlib';
import type { NextFunction, Request, Response } from 'express';

const COMPRESSIBLE_CONTENT_TYPE =
  /^(text\/|application\/(json|javascript|xml|x-javascript|manifest\+json)|image\/svg\+xml)/i;

/**
 * Zero-dependency Brotli/Gzip response compression for text, JS, CSS, SVG & JSON.
 */
export function compressionMiddleware(req: Request, res: Response, next: NextFunction): void {
  const acceptEncoding = String(req.headers['accept-encoding'] ?? '');
  const useBrotli = acceptEncoding.includes('br');
  const useGzip = acceptEncoding.includes('gzip');
  if ((!useBrotli && !useGzip) || req.method === 'HEAD') {
    next();
    return;
  }

  const origSend = res.send.bind(res);

  res.send = ((body?: unknown) => {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return origSend(body);
    }
    const contentType = String(res.getHeader('Content-Type') ?? '');
    const buf = Buffer.isBuffer(body)
      ? body
      : typeof body === 'string'
        ? Buffer.from(body, 'utf-8')
        : null;
    if (!buf || buf.length < 1024 || (contentType && !COMPRESSIBLE_CONTENT_TYPE.test(contentType))) {
      return origSend(body);
    }
    res.setHeader('Vary', 'Accept-Encoding');
    if (useBrotli) {
      const compressed = zlib.brotliCompressSync(buf, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
      });
      res.setHeader('Content-Encoding', 'br');
      res.setHeader('Content-Length', String(compressed.length));
      return origSend(compressed);
    }
    const compressed = zlib.gzipSync(buf, { level: 6 });
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', String(compressed.length));
    return origSend(compressed);
  }) as Response['send'];

  next();
}
