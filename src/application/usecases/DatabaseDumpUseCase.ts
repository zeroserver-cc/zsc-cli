import { constants } from 'fs';
import { access } from 'fs/promises';
import {
  ManagedDatabase,
  ManagedDatabaseDumpExport,
  ManagedDatabaseEngine
} from '../../domain/entities/types';
import { getBackendUrl, getConfigValue } from '../../infrastructure/config/store';
import { GraphQLError, gqlRequest } from '../../infrastructure/graphql/client';
import {
  MANAGED_DATABASE_DUMP_EXPORT_QUERY,
  REQUEST_MANAGED_DATABASE_DUMP_MUTATION
} from '../../infrastructure/graphql/queries';
import { resolveDatabaseUseCase } from './ManagedDatabaseUseCase';

export const DUMP_POLL_INTERVAL_MS = 3_000;
export const DUMP_PREPARE_TIMEOUT_MS = 10 * 60 * 1000;

export type DumpProgress = 'requested' | 'preparing' | 'downloading';

export interface DatabaseDumpDeps {
  download(request: {
    url: string;
    token: string;
    destination: string;
    expectedSha256?: string | null;
    expectedSizeBytes?: number | null;
  }): Promise<{ sizeBytes: number }>;
  fileExists?: (path: string) => Promise<boolean>;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  onProgress?: (state: DumpProgress) => void;
}

export interface DatabaseDumpResult {
  database: ManagedDatabase;
  path: string;
  sizeBytes: number;
  dumpedAt?: string | null;
}

function requireToken(): string {
  const token = getConfigValue('accessToken');
  if (!token) throw new Error('Not logged in. Run "zs login" first.');
  return token;
}

const exists = async (path: string): Promise<boolean> =>
  access(path, constants.F_OK).then(
    () => true,
    () => false
  );

/** `<name>-<dump time>.dump` (pg_dump custom format) or `.sql` (mysqldump). */
export function defaultDumpFileName(
  name: string,
  engine: ManagedDatabaseEngine,
  dumpedAt?: string | null
): string {
  const stamp = (dumpedAt ? new Date(dumpedAt) : new Date())
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z')
    .replace('T', '-');
  return `${name}-${stamp}.${engine === 'POSTGRES' ? 'dump' : 'sql'}`;
}

/** The command that loads the file on another server, matching how it was dumped. */
export function restoreHint(engine: ManagedDatabaseEngine, path: string): string {
  return engine === 'POSTGRES'
    ? `pg_restore --no-owner -d <database> ${path}`
    : `mysql <database> < ${path}`;
}

async function request(id: string, token: string): Promise<ManagedDatabaseDumpExport> {
  try {
    const data = await gqlRequest<{ requestManagedDatabaseDump: ManagedDatabaseDumpExport }>(
      REQUEST_MANAGED_DATABASE_DUMP_MUTATION,
      { id },
      token
    );
    return data.requestManagedDatabaseDump;
  } catch (err) {
    if (err instanceof GraphQLError && /Cannot query field|Unknown type/i.test(err.message)) {
      throw new Error('This backend does not support downloading database dumps yet.');
    }
    throw err;
  }
}

async function fetchExport(id: string, token: string): Promise<ManagedDatabaseDumpExport | null> {
  const data = await gqlRequest<{ managedDatabaseDumpExport: ManagedDatabaseDumpExport | null }>(
    MANAGED_DATABASE_DUMP_EXPORT_QUERY,
    { id },
    token
  );
  return data.managedDatabaseDumpExport;
}

/**
 * Asks the platform to prepare the latest stored dump, waits until it is ready
 * and saves it as a plain file. A file that already exists is never overwritten
 * unless `overwrite` is set, and that is checked before anything is requested.
 */
export async function downloadDatabaseDumpUseCase(
  nameOrId: string,
  destination: string | undefined,
  overwrite: boolean,
  deps: DatabaseDumpDeps
): Promise<DatabaseDumpResult> {
  const token = requireToken();
  const sleep =
    deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = deps.now ?? Date.now;
  const database = await resolveDatabaseUseCase(nameOrId);

  const path =
    destination ?? defaultDumpFileName(database.name, database.engine, database.lastDumpAt);
  if (!overwrite && (await (deps.fileExists ?? exists)(path))) {
    throw new Error(
      `${path} already exists. Choose another file with -o, or pass --force to overwrite it.`
    );
  }

  deps.onProgress?.('requested');
  let current = await request(database.id, token);
  const startedAt = now();
  deps.onProgress?.('preparing');
  while (current.status !== 'READY') {
    if (current.status === 'FAILED') {
      throw new Error(current.error || 'The platform could not prepare the dump.');
    }
    if (now() - startedAt > DUMP_PREPARE_TIMEOUT_MS) {
      throw new Error('Timed out waiting for the dump to be prepared. Try again in a few minutes.');
    }
    await sleep(DUMP_POLL_INTERVAL_MS);
    const next = await fetchExport(current.id, token);
    if (!next) throw new Error('The dump export expired before it was ready. Try again.');
    current = next;
  }

  // The poll keeps the session fresh; read the token again in case it was renewed.
  const downloadToken = getConfigValue('accessToken') ?? token;
  deps.onProgress?.('downloading');
  const { sizeBytes } = await deps.download({
    url: `${getBackendUrl()}/api/v1/db-dump-exports/${encodeURIComponent(current.id)}/file`,
    token: downloadToken,
    destination: path,
    expectedSha256: current.sha256,
    expectedSizeBytes: current.sizeBytes
  });
  return { database, path, sizeBytes, dumpedAt: current.dumpedAt };
}
