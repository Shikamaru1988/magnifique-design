import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import multer from 'multer';
import type { DocumentType } from '../../../packages/shared/types.ts';

export const TEMP_UPLOAD_DIR = path.join(os.tmpdir(), 'magnifique-design-uploads');

export function createTempUploadStorage(): multer.StorageEngine {
  return multer.diskStorage({
    destination(_req, _file, cb) {
      try {
        fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true, mode: 0o700 });
        cb(null, TEMP_UPLOAD_DIR);
      } catch (err) {
        cb(err instanceof Error ? err : new Error(String(err)), TEMP_UPLOAD_DIR);
      }
    },
    filename(_req, _file, cb) {
      cb(null, `${process.pid}-${crypto.randomUUID()}.tmp`);
    },
  });
}

export function cleanupTempFiles(files: Array<{ path?: string }>): void {
  for (const file of files) {
    if (!file.path) continue;
    try {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    } catch {
      // Best-effort cleanup of temp upload file.
    }
  }
}

import {
  getMaxUploadBatchBytes,
  getMaxUploadFileBytes,
} from '../config.ts';

export { getMaxUploadBatchBytes, getMaxUploadFileBytes };
export const MAX_FILE_BYTES = getMaxUploadFileBytes();
export const MAX_BATCH_BYTES = getMaxUploadBatchBytes();
export const MAX_BATCH_FILES = 10;

/**
 * Strict target allowlist for AWS EC2 + S3 document ingestion:
 * PDF, DXF, DWG, XLSX, DOCX, CSV, PNG, JPG/JPEG.
 */
export const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.dxf',
  '.dwg',
  '.xlsx',
  '.docx',
  '.csv',
  '.png',
  '.jpg',
  '.jpeg',
]);

export const EXTENSION_ALLOWED_MIMES: Record<string, ReadonlySet<string>> = {
  '.pdf': new Set(['application/pdf', 'application/octet-stream']),
  '.dxf': new Set(['application/dxf', 'image/vnd.dxf', 'text/plain', 'application/octet-stream']),
  '.dwg': new Set(['application/acad', 'image/vnd.dwg', 'application/x-dwg', 'application/octet-stream']),
  '.xlsx': new Set([
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/octet-stream',
  ]),
  '.docx': new Set([
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/octet-stream',
  ]),
  '.csv': new Set(['text/csv', 'text/plain', 'application/csv', 'application/vnd.ms-excel', 'application/octet-stream']),
  '.png': new Set(['image/png', 'application/octet-stream']),
  '.jpg': new Set(['image/jpeg', 'image/jpg', 'application/octet-stream']),
  '.jpeg': new Set(['image/jpeg', 'image/jpg', 'application/octet-stream']),
};

const LOCAL_STORAGE_KEY_RE = /^doc_[0-9a-f-]{8,64}\.(pdf|dxf|dwg|xlsx|docx|csv|png|jpe?g)$/;
const S3_PRIVATE_KEY_RE = /^private\/documents\/[0-9a-f]{2}\/[0-9a-f]{64}\.(pdf|dxf|dwg|xlsx|docx|csv|png|jpe?g)$/;

export function computeSha256Hex(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function isClientMimeCompatible(ext: string, clientMime: string | undefined): boolean {
  const allowed = EXTENSION_ALLOWED_MIMES[ext];
  if (!allowed) return false;
  if (!clientMime || !clientMime.trim()) return true;
  const normalized = clientMime.split(';')[0].trim().toLowerCase();
  return allowed.has(normalized);
}

export function resolveUploadBaseDir(customBaseDir?: string): string {
  if (customBaseDir) return path.resolve(customBaseDir);
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'magnifique-design-data', 'uploads');
  }
  return path.resolve(path.join(process.cwd(), '.data', 'uploads'));
}

export function sanitizeOriginalFileName(rawName: string): string {
  const base = path
    .basename(rawName.replace(/\\/g, '/'))
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^\w.\-() ]+/g, '_')
    .replace(/^\.+/, '')
    .replace(/[. ]+$/, '')
    .trim();
  return base.slice(0, 140) || 'document';
}

export function buildSafeAttachmentHeader(fileName: string): string {
  const sanitized = sanitizeOriginalFileName(fileName);
  const asciiFallback = sanitized.replace(/["\\;\r\n]/g, '_').replace(/[^\x20-\x7e]/g, '_') || 'document';
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(sanitized)}`;
}

/**
 * Strictly validates and confines local storage keys inside the upload root.
 * Explicitly blocks traversal segments, separators, null bytes, and symlink escapes.
 */
export function resolveConfinedUploadPath(storageKey: string, baseDir?: string): string {
  if (
    !storageKey ||
    storageKey.includes('\0') ||
    storageKey.includes('..') ||
    storageKey.includes('/') ||
    storageKey.includes('\\')
  ) {
    throw new Error('PATH_TRAVERSAL_BLOCKED');
  }

  const root = resolveUploadBaseDir(baseDir);
  const resolved = path.resolve(root, storageKey);
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error('PATH_TRAVERSAL_BLOCKED');
  }

  // Guard against symlinks escaping the upload root on EC2 filesystems.
  if (fs.existsSync(root) && fs.existsSync(resolved)) {
    const realRoot = fs.realpathSync(root);
    const realResolved = fs.realpathSync(resolved);
    if (!realResolved.startsWith(realRoot + path.sep)) {
      throw new Error('PATH_TRAVERSAL_BLOCKED');
    }
  }

  return resolved;
}

export function buildS3PrivateObjectKey(sha256: string, ext: string): string {
  const cleanHash = sha256.toLowerCase();
  const cleanExt = ext.toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleanHash) || !ALLOWED_EXTENSIONS.has(cleanExt)) {
    throw new Error('INVALID_S3_OBJECT_KEY');
  }
  const key = `private/documents/${cleanHash.slice(0, 2)}/${cleanHash}${cleanExt}`;
  return validateS3PrivateObjectKey(key);
}

export function validateS3PrivateObjectKey(storageKey: string): string {
  if (
    !storageKey ||
    storageKey.includes('\0') ||
    storageKey.includes('..') ||
    storageKey.includes('\\') ||
    storageKey.includes('//') ||
    storageKey.startsWith('/') ||
    !S3_PRIVATE_KEY_RE.test(storageKey)
  ) {
    throw new Error('PATH_TRAVERSAL_BLOCKED');
  }
  return storageKey;
}

export function isValidLocalStorageKey(storageKey: string): boolean {
  return LOCAL_STORAGE_KEY_RE.test(storageKey);
}

function hasOoxmlStructure(buf: Buffer, requiredPrefix: 'xl/' | 'word/'): boolean {
  // Verify PK\x03\x04 local header and confirm OOXML content entries exist in central directory.
  if (buf.length < 30 || buf.readUInt32LE(0) !== 0x04034b50) {
    return false;
  }
  const minOffset = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return false;

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buf.readUInt32LE(eocdOffset + 16);
  if (totalEntries === 0 || totalEntries > 500 || centralDirOffset >= buf.length) {
    return false;
  }

  let cursor = centralDirOffset;
  let hasContentTypes = false;
  let hasExpectedPrefix = false;
  for (let i = 0; i < totalEntries && cursor + 46 <= buf.length; i += 1) {
    if (buf.readUInt32LE(cursor) !== 0x02014b50) return false;
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    if (cursor + 46 + nameLen > buf.length) return false;
    const name = buf.toString('utf-8', cursor + 46, cursor + 46 + nameLen);
    if (name === '[Content_Types].xml') hasContentTypes = true;
    if (name.startsWith(requiredPrefix)) hasExpectedPrefix = true;
    if (hasContentTypes && hasExpectedPrefix) return true;
    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return hasContentTypes && hasExpectedPrefix;
}

export function verifyMagicBytes(ext: string, buffer: Buffer): { valid: boolean; normalizedMime: string } {
  if (buffer.length === 0) {
    return { valid: false, normalizedMime: 'application/octet-stream' };
  }

  if (ext === '.pdf') {
    const valid = buffer.length >= 8 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    return { valid, normalizedMime: 'application/pdf' };
  }
  if (ext === '.png') {
    const valid =
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;
    return { valid, normalizedMime: 'image/png' };
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    const valid = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    return { valid, normalizedMime: 'image/jpeg' };
  }
  if (ext === '.dxf') {
    const sample = buffer.subarray(0, 4096).toString('utf-8');
    const valid =
      !buffer.subarray(0, 1024).includes(0x00) &&
      (sample.includes('SECTION') || sample.includes('HEADER') || sample.includes('ENTITIES'));
    return { valid, normalizedMime: 'application/dxf' };
  }
  if (ext === '.dwg') {
    const header = buffer.subarray(0, 6).toString('ascii');
    const valid = /^AC10\d{2}/.test(header) || header.startsWith('AC10');
    return { valid, normalizedMime: 'application/acad' };
  }
  if (ext === '.xlsx') {
    const valid = hasOoxmlStructure(buffer, 'xl/');
    return {
      valid,
      normalizedMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };
  }
  if (ext === '.docx') {
    const valid = hasOoxmlStructure(buffer, 'word/');
    return {
      valid,
      normalizedMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
  }
  if (ext === '.csv') {
    const sample = buffer.subarray(0, 2048);
    const hasNull = sample.includes(0x00);
    return { valid: !hasNull, normalizedMime: 'text/csv' };
  }

  return { valid: false, normalizedMime: 'application/octet-stream' };
}

export function inferDocumentType(fileName: string, explicitType?: DocumentType): DocumentType {
  if (explicitType) return explicitType;
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.dxf')) return 'PLAN_DXF';
  if (lower.endsWith('.dwg')) return 'PLAN_DWG';
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return 'PHOTO';
  }
  if (lower.endsWith('.csv') || lower.endsWith('.xlsx')) return 'SPREADSHEET';
  if (lower.includes('dqe')) return 'DQE';
  if (lower.includes('bpu')) return 'BPU';
  if (lower.includes('cps')) return 'CPS';
  if (lower.includes('cctp')) return 'CCTP';
  return 'PLAN_PDF';
}

export function persistUploadedFile(
  buffer: Buffer,
  ext: string,
  baseDir?: string,
  contentSha256?: string
): { storageKey: string; fullPath: string; deduplicated: boolean } {
  const cleanExt = ext.toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(cleanExt)) {
    throw new Error('UNSUPPORTED_FILE_EXTENSION');
  }
  const root = resolveUploadBaseDir(baseDir);
  fs.mkdirSync(root, { recursive: true });
  const hash = contentSha256 ?? computeSha256Hex(buffer);
  const storageKey = `doc_${hash}${cleanExt}`;
  const fullPath = resolveConfinedUploadPath(storageKey, root);
  if (fs.existsSync(fullPath)) {
    return { storageKey, fullPath, deduplicated: true };
  }
  const tmpPath = path.join(root, `.${storageKey}.${crypto.randomUUID()}.tmp`);
  try {
    fs.writeFileSync(tmpPath, buffer);
    fs.renameSync(tmpPath, fullPath);
  } catch (error) {
    if (fs.existsSync(tmpPath)) {
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup failure
      }
    }
    throw error;
  }
  return { storageKey, fullPath, deduplicated: false };
}
