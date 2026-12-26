import type { DataStore, StorageDriver } from './storeInterface.ts';
import type { NewsletterSubscriber, StoreState, StoredDraft } from './storeTypes.ts';
import { AwsDynamoStore } from './stores/awsDynamoStore.ts';
import {
  createAwsDynamoClientAdapter,
  readAwsDynamoConfigFromEnv,
  type DynamoClientAdapter,
} from './stores/dynamoClient.ts';
import { JsonDataStore } from './stores/jsonStore.ts';

export type { DataStore, NewsletterSubscriber, StorageDriver, StoreState, StoredDraft };
export { AwsDynamoStore, JsonDataStore };

/**
 * Backward-compatible alias so server/routes/* files importing
 * `import type { ServerDataStore } from '../store.ts'` accept ANY DataStore
 * implementation (JsonDataStore or AwsDynamoStore) without route changes.
 * Calling `new ServerDataStore(customFilePath)` still instantiates JsonDataStore.
 */
export type ServerDataStore = DataStore;
export const ServerDataStore: new (customFilePath?: string) => DataStore = JsonDataStore;

export interface CreateDataStoreOptions {
  driver?: StorageDriver | string;
  storePath?: string;
  dynamoClient?: DynamoClientAdapter;
  dynamoTableName?: string;
  onWriteError?: (error: Error, operation: string) => void;
}

export function resolveStorageDriver(explicitDriver?: string): StorageDriver {
  const raw = (explicitDriver ?? process.env.STORAGE_DRIVER ?? 'json').trim().toLowerCase();
  if (raw === '' || raw === 'json') return 'json';
  if (raw === 'dynamodb') return 'dynamodb';
  throw new Error(
    `INVALID_STORAGE_DRIVER: Unsupported STORAGE_DRIVER="${raw}". Expected "json" or "dynamodb".`
  );
}

/**
 * Synchronous factory for tests / sync createApp() calls using the JSON driver.
 * Refuses to silently fall back if STORAGE_DRIVER=dynamodb is requested synchronously.
 */
export function createDataStoreSync(options?: CreateDataStoreOptions): DataStore {
  const driver = resolveStorageDriver(options?.driver);
  if (driver === 'dynamodb') {
    throw new Error(
      'ASYNC_INIT_REQUIRED: STORAGE_DRIVER=dynamodb requires await createDataStore() during startup.'
    );
  }
  return new JsonDataStore(options?.storePath);
}

/**
 * Async factory that selects and initializes either JsonDataStore or AwsDynamoStore
 * based on STORAGE_DRIVER=json|dynamodb (or options.driver).
 */
export async function createDataStore(options?: CreateDataStoreOptions): Promise<DataStore> {
  const driver = resolveStorageDriver(options?.driver);
  if (driver === 'json') {
    const store = new JsonDataStore(options?.storePath);
    await store.init();
    return store;
  }

  let client = options?.dynamoClient;
  let tableName = options?.dynamoTableName?.trim();

  if (!client || !tableName) {
    const config = readAwsDynamoConfigFromEnv();
    tableName = tableName || config.tableName;
    if (!client) {
      client = await createAwsDynamoClientAdapter({ ...config, tableName });
    }
  }

  const store = new AwsDynamoStore({
    client,
    tableName,
    onWriteError: options?.onWriteError,
  });
  await store.init();
  return store;
}
