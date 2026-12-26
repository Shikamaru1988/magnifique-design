/**
 * Single-table DynamoDB item shape and structural client adapter.
 * Keeps @aws-sdk/client-dynamodb and @aws-sdk/lib-dynamodb optional at runtime
 * for json-driver deployments while enforcing real AWS SDK commands in dynamodb mode.
 */

export interface DynamoItem {
  PK: string;
  SK: string;
  entityType: string;
  version?: number;
  seq?: number;
  updatedAt?: string;
  createdAt?: string;
  data?: unknown;
  [key: string]: unknown;
}

export interface DynamoPutInput {
  TableName: string;
  Item: DynamoItem;
  ConditionExpression?: string;
  ExpressionAttributeNames?: Record<string, string>;
  ExpressionAttributeValues?: Record<string, unknown>;
}

export interface DynamoUpdateInput {
  TableName: string;
  Key: { PK: string; SK: string };
  UpdateExpression: string;
  ConditionExpression?: string;
  ExpressionAttributeNames?: Record<string, string>;
  ExpressionAttributeValues?: Record<string, unknown>;
  ReturnValues?: 'NONE' | 'ALL_NEW' | 'UPDATED_NEW';
}

export interface DynamoDeleteInput {
  TableName: string;
  Key: { PK: string; SK: string };
  ConditionExpression?: string;
  ExpressionAttributeNames?: Record<string, string>;
  ExpressionAttributeValues?: Record<string, unknown>;
}

export interface DynamoScanInput {
  TableName: string;
  ConsistentRead?: boolean;
  ExclusiveStartKey?: Record<string, unknown>;
  Limit?: number;
}

export interface DynamoTransactItem {
  Put?: DynamoPutInput;
  Update?: DynamoUpdateInput;
  Delete?: DynamoDeleteInput;
}

export interface DynamoClientAdapter {
  put(input: DynamoPutInput): Promise<void>;
  update(input: DynamoUpdateInput): Promise<{ Attributes?: Record<string, unknown> }>;
  delete(input: DynamoDeleteInput): Promise<void>;
  scan(input: DynamoScanInput): Promise<{
    Items?: DynamoItem[];
    LastEvaluatedKey?: Record<string, unknown>;
  }>;
  transactWrite(items: DynamoTransactItem[]): Promise<void>;
}

export interface AwsDynamoConfig {
  tableName: string;
  region: string;
  endpoint?: string;
}

export const DYNAMO_PK = {
  COUNTER_QUOTE: 'COUNTER#QUOTE',
  COUNTER_PROJECT: 'COUNTER#PROJECT',
  SETTINGS: 'SETTINGS',
  AUDIT_LOG: 'AUDIT#LOG',
  lot: (id: string) => `LOT#${id}`,
  ouvrage: (id: string) => `OUVRAGE#${id}`,
  realization: (id: string) => `REALIZATION#${id}`,
  material: (id: string) => `MATERIAL#${id}`,
  partner: (id: string) => `PARTNER#${id}`,
  quote: (id: string) => `QUOTE#${id}`,
  draft: (token: string) => `DRAFT#${token}`,
  contact: (id: string) => `CONTACT#${id}`,
  newsletter: (id: string) => `NEWSLETTER#${id}`,
  doc: (id: string) => `DOC#${id}`,
  docJob: (batchId: string) => `DOCJOB#${batchId}`,
  project: (id: string) => `PROJECT#${id}`,
} as const;

export const DYNAMO_SK = {
  META: 'META',
  SEQ: 'SEQ',
  PUBLIC: 'PUBLIC',
  audit: (createdAt: string, id: string) => `${createdAt}#${id}`,
} as const;

export function readAwsDynamoConfigFromEnv(env: NodeJS.ProcessEnv = process.env): AwsDynamoConfig {
  const tableName = env.DYNAMODB_TABLE_NAME?.trim() ?? '';
  const region = env.AWS_REGION?.trim() || env.AWS_DEFAULT_REGION?.trim() || '';
  const rawEndpoint = env.DYNAMODB_ENDPOINT?.trim() || undefined;

  if (!tableName) {
    throw new Error('DYNAMODB_TABLE_NAME is required when STORAGE_DRIVER=dynamodb');
  }
  if (!region) {
    throw new Error('AWS_REGION is required when STORAGE_DRIVER=dynamodb');
  }

  let endpoint: string | undefined;
  if (rawEndpoint) {
    let parsed: URL;
    try {
      parsed = new URL(rawEndpoint);
    } catch {
      throw new Error('DYNAMODB_ENDPOINT must be a valid http(s) URL');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('DYNAMODB_ENDPOINT must use http: or https: protocol');
    }
    endpoint = parsed.toString().replace(/\/+$/, '');
  }

  return { tableName, region, endpoint };
}

/**
 * Dynamically loads AWS SDK v3 DynamoDBDocumentClient using the default AWS
 * credential chain (IAM role / IRSA / environment credentials). Never hardcodes keys.
 */
export async function createAwsDynamoClientAdapter(
  config: AwsDynamoConfig
): Promise<DynamoClientAdapter> {
  let ddbModule: Record<string, unknown>;
  let libModule: Record<string, unknown>;
  try {
    const ddbSpecifier = '@aws-sdk/client-dynamodb';
    const libSpecifier = '@aws-sdk/lib-dynamodb';
    ddbModule = (await import(/* @vite-ignore */ ddbSpecifier)) as Record<string, unknown>;
    libModule = (await import(/* @vite-ignore */ libSpecifier)) as Record<string, unknown>;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `AWS SDK packages (@aws-sdk/client-dynamodb, @aws-sdk/lib-dynamodb) are required when STORAGE_DRIVER=dynamodb. Install them before enabling dynamodb mode. Detail: ${detail}`
    );
  }

  const DynamoDBClient = ddbModule.DynamoDBClient as new (opts: Record<string, unknown>) => unknown;
  const DynamoDBDocumentClient = libModule.DynamoDBDocumentClient as {
    from: (client: unknown, opts?: Record<string, unknown>) => {
      send: (command: unknown) => Promise<Record<string, unknown>>;
    };
  };
  const PutCommand = libModule.PutCommand as new (input: DynamoPutInput) => unknown;
  const UpdateCommand = libModule.UpdateCommand as new (input: DynamoUpdateInput) => unknown;
  const DeleteCommand = libModule.DeleteCommand as new (input: DynamoDeleteInput) => unknown;
  const ScanCommand = libModule.ScanCommand as new (input: DynamoScanInput) => unknown;
  const TransactWriteCommand = libModule.TransactWriteCommand as new (input: {
    TransactItems: DynamoTransactItem[];
  }) => unknown;

  const baseClient = new DynamoDBClient({
    region: config.region,
    ...(config.endpoint ? { endpoint: config.endpoint } : {}),
  });
  const docClient = DynamoDBDocumentClient.from(baseClient, {
    marshallOptions: { removeUndefinedValues: true },
  });

  return {
    async put(input) {
      await docClient.send(new PutCommand(input));
    },
    async update(input) {
      const result = await docClient.send(new UpdateCommand(input));
      return { Attributes: result.Attributes as Record<string, unknown> | undefined };
    },
    async delete(input) {
      await docClient.send(new DeleteCommand(input));
    },
    async scan(input) {
      const result = await docClient.send(new ScanCommand(input));
      return {
        Items: result.Items as DynamoItem[] | undefined,
        LastEvaluatedKey: result.LastEvaluatedKey as Record<string, unknown> | undefined,
      };
    },
    async transactWrite(items) {
      await docClient.send(new TransactWriteCommand({ TransactItems: items }));
    },
  };
}
