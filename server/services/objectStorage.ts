import fs from 'node:fs';
import {
  buildS3PrivateObjectKey,
  buildSafeAttachmentHeader,
  computeSha256Hex,
  persistUploadedFile,
  resolveConfinedUploadPath,
  validateS3PrivateObjectKey,
} from './fileSecurity.ts';

export type DocumentStorageProvider = 'local' | 's3';

export interface S3ClientAdapter {
  headObject(bucket: string, key: string): Promise<boolean>;
  putObject(input: {
    bucket: string;
    key: string;
    body: Buffer;
    contentType: string;
    sha256: string;
  }): Promise<void>;
  getObjectBuffer(bucket: string, key: string): Promise<Buffer>;
  getPresignedDownloadUrl(input: {
    bucket: string;
    key: string;
    expiresInSeconds: number;
    contentDisposition: string;
    contentType: string;
  }): Promise<string>;
}

export interface ObjectStorageAdapter {
  readonly provider: DocumentStorageProvider;
  putDeduplicated(input: {
    buffer: Buffer;
    ext: string;
    mimeType: string;
    sha256?: string;
  }): Promise<{ storageKey: string; sha256: string; deduplicated: boolean }>;
  getObjectBuffer(storageKey: string): Promise<Buffer>;
  getPresignedDownloadUrl(input: {
    storageKey: string;
    fileName: string;
    mimeType: string;
    expiresInSeconds?: number;
  }): Promise<{ url: string; expiresInSeconds: number } | null>;
  openLocalReadStream(storageKey: string): fs.ReadStream | null;
}

export function clampPresignTtl(rawSeconds?: number): number {
  const val = rawSeconds ?? Number(process.env.S3_PRESIGN_TTL_SECONDS ?? 120);
  if (!Number.isFinite(val)) return 120;
  return Math.min(300, Math.max(60, Math.floor(val)));
}

export function resolveDocumentStorageProvider(
  explicit?: string
): DocumentStorageProvider {
  const raw = (explicit ?? process.env.DOCUMENT_STORAGE_DRIVER ?? 'local').trim().toLowerCase();
  if (raw === '' || raw === 'local') return 'local';
  if (raw === 's3') return 's3';
  throw new Error(
    `INVALID_DOCUMENT_STORAGE_DRIVER: Expected "local" or "s3", received "${raw}".`
  );
}

export function createLocalObjectStorageAdapter(baseDir?: string): ObjectStorageAdapter {
  return {
    provider: 'local',
    async putDeduplicated({ buffer, ext, sha256 }) {
      const hash = sha256 ?? computeSha256Hex(buffer);
      const { storageKey, deduplicated } = persistUploadedFile(buffer, ext, baseDir, hash);
      return { storageKey, sha256: hash, deduplicated };
    },
    async getObjectBuffer(storageKey) {
      const fullPath = resolveConfinedUploadPath(storageKey, baseDir);
      return fs.readFileSync(fullPath);
    },
    async getPresignedDownloadUrl() {
      return null;
    },
    openLocalReadStream(storageKey) {
      const fullPath = resolveConfinedUploadPath(storageKey, baseDir);
      if (!fs.existsSync(fullPath)) return null;
      return fs.createReadStream(fullPath);
    },
  };
}

export function createS3ObjectStorageAdapter(options: {
  bucket: string;
  client: S3ClientAdapter;
  defaultPresignTtlSeconds?: number;
}): ObjectStorageAdapter {
  const bucket = options.bucket.trim();
  if (!bucket) {
    throw new Error('S3_DOCUMENTS_BUCKET (or S3_PRIVATE_BUCKET) is required when DOCUMENT_STORAGE_DRIVER=s3');
  }
  const defaultTtl = clampPresignTtl(options.defaultPresignTtlSeconds);

  return {
    provider: 's3',
    async putDeduplicated({ buffer, ext, mimeType, sha256 }) {
      const hash = sha256 ?? computeSha256Hex(buffer);
      const storageKey = buildS3PrivateObjectKey(hash, ext);
      const exists = await options.client.headObject(bucket, storageKey);
      if (exists) {
        return { storageKey, sha256: hash, deduplicated: true };
      }
      await options.client.putObject({
        bucket,
        key: storageKey,
        body: buffer,
        contentType: mimeType,
        sha256: hash,
      });
      return { storageKey, sha256: hash, deduplicated: false };
    },
    async getObjectBuffer(storageKey) {
      const validKey = validateS3PrivateObjectKey(storageKey);
      return options.client.getObjectBuffer(bucket, validKey);
    },
    async getPresignedDownloadUrl({ storageKey, fileName, mimeType, expiresInSeconds }) {
      const validKey = validateS3PrivateObjectKey(storageKey);
      const ttl = clampPresignTtl(expiresInSeconds ?? defaultTtl);
      const url = await options.client.getPresignedDownloadUrl({
        bucket,
        key: validKey,
        expiresInSeconds: ttl,
        contentDisposition: buildSafeAttachmentHeader(fileName),
        contentType: mimeType,
      });
      return { url, expiresInSeconds: ttl };
    },
    openLocalReadStream() {
      return null;
    },
  };
}

export async function createAwsS3ClientAdapterFromEnv(): Promise<{
  bucket: string;
  client: S3ClientAdapter;
}> {
  const bucket =
    process.env.S3_DOCUMENTS_BUCKET?.trim() ||
    process.env.S3_PRIVATE_BUCKET?.trim() ||
    '';
  const region = process.env.AWS_REGION?.trim() || process.env.AWS_DEFAULT_REGION?.trim() || '';
  const rawEndpoint = process.env.S3_ENDPOINT?.trim() || undefined;

  if (!bucket) {
    throw new Error('S3_DOCUMENTS_BUCKET (or S3_PRIVATE_BUCKET) is required when DOCUMENT_STORAGE_DRIVER=s3');
  }
  if (!region) {
    throw new Error('AWS_REGION is required when DOCUMENT_STORAGE_DRIVER=s3');
  }

  let endpoint: string | undefined;
  if (rawEndpoint) {
    let parsed: URL;
    try {
      parsed = new URL(rawEndpoint);
    } catch {
      throw new Error('S3_ENDPOINT must be a valid http(s) URL');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('S3_ENDPOINT must use http: or https: protocol');
    }
    endpoint = parsed.toString().replace(/\/+$/, '');
  }

  const s3Specifier = '@aws-sdk/client-s3';
  const presignerSpecifier = '@aws-sdk/s3-request-presigner';
  const s3Mod = (await import(/* @vite-ignore */ s3Specifier)) as Record<string, unknown>;
  const presignerMod = (await import(/* @vite-ignore */ presignerSpecifier)) as Record<string, unknown>;

  const S3Client = s3Mod.S3Client as new (opts: Record<string, unknown>) => {
    send: (cmd: unknown) => Promise<Record<string, unknown>>;
  };
  const HeadObjectCommand = s3Mod.HeadObjectCommand as new (i: Record<string, unknown>) => unknown;
  const PutObjectCommand = s3Mod.PutObjectCommand as new (i: Record<string, unknown>) => unknown;
  const GetObjectCommand = s3Mod.GetObjectCommand as new (i: Record<string, unknown>) => unknown;
  const getSignedUrl = presignerMod.getSignedUrl as (
    client: unknown,
    command: unknown,
    opts: { expiresIn: number }
  ) => Promise<string>;

  const s3 = new S3Client({
    region,
    ...(endpoint ? { endpoint } : {}),
  });

  const client: S3ClientAdapter = {
    async headObject(bkt, key) {
      try {
        await s3.send(new HeadObjectCommand({ Bucket: bkt, Key: key }));
        return true;
      } catch (err: unknown) {
        const meta = err as { name?: string; $metadata?: { httpStatusCode?: number } };
        if (meta.name === 'NotFound' || meta.$metadata?.httpStatusCode === 404) {
          return false;
        }
        throw err;
      }
    },
    async putObject({ bucket: bkt, key, body, contentType, sha256 }) {
      await s3.send(
        new PutObjectCommand({
          Bucket: bkt,
          Key: key,
          Body: body,
          ContentType: contentType,
          ServerSideEncryption: 'AES256',
          Metadata: { sha256 },
        })
      );
    },
    async getObjectBuffer(bkt, key) {
      const res = await s3.send(new GetObjectCommand({ Bucket: bkt, Key: key }));
      const body = res.Body as { transformToByteArray?: () => Promise<Uint8Array> } | undefined;
      if (!body?.transformToByteArray) {
        throw new Error('S3_EMPTY_OBJECT_BODY');
      }
      return Buffer.from(await body.transformToByteArray());
    },
    async getPresignedDownloadUrl({ bucket: bkt, key, expiresInSeconds, contentDisposition, contentType }) {
      return getSignedUrl(
        s3,
        new GetObjectCommand({
          Bucket: bkt,
          Key: key,
          ResponseContentDisposition: contentDisposition,
          ResponseContentType: contentType,
        }),
        { expiresIn: expiresInSeconds }
      );
    },
  };

  return { bucket, client };
}
