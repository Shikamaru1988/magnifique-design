import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../apps/api/app.ts';
import { validateProductionAuthConfig } from '../apps/api/middleware/auth.ts';
import { resolveStorageDriver } from '../apps/api/stores/store.ts';

if (process.env.NODE_ENV === 'production') {
  validateProductionAuthConfig();
}

const storageDriver = resolveStorageDriver();
if (storageDriver === 'dynamodb') {
  throw new Error(
    'ASYNC_INIT_REQUIRED: api/index.ts Vercel adapter only supports synchronous JSON /tmp demo storage; STORAGE_DRIVER=dynamodb requires async createDataStore() in apps/api/index.ts.'
  );
}

const isVercel = Boolean(process.env.VERCEL);
const runtimeDataDir = isVercel
  ? path.join(os.tmpdir(), 'magnifique-design-data')
  : path.resolve(process.cwd(), '.data');
const uploadBaseDir = path.join(runtimeDataDir, 'uploads');

if (isVercel) {
  fs.mkdirSync(uploadBaseDir, { recursive: true });
}

const app = createApp({
  storePath: path.join(runtimeDataDir, 'magnifique_store.json'),
  uploadBaseDir,
});

export default app;
