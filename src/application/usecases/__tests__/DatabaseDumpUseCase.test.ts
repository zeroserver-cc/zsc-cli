import {
  DUMP_PREPARE_TIMEOUT_MS,
  defaultDumpFileName,
  downloadDatabaseDumpUseCase,
  restoreHint
} from '../DatabaseDumpUseCase';
import { gqlRequest } from '../../../infrastructure/graphql/client';
import { getConfigValue, getBackendUrl } from '../../../infrastructure/config/store';
import { resolveDatabaseUseCase } from '../ManagedDatabaseUseCase';
import { ManagedDatabase, ManagedDatabaseDumpExport } from '../../../domain/entities/types';

jest.mock('../../../infrastructure/graphql/client', () => ({
  ...jest.requireActual('../../../infrastructure/graphql/client'),
  gqlRequest: jest.fn()
}));
jest.mock('../../../infrastructure/config/store');
jest.mock('../ManagedDatabaseUseCase');

const mockGql = gqlRequest as jest.MockedFunction<typeof gqlRequest>;
const database = {
  id: 'db-1',
  name: 'escritoriio-production',
  engine: 'POSTGRES',
  lastDumpAt: '2026-11-29T18:10:00.000Z'
} as ManagedDatabase;

const exportRow = (overrides: Partial<ManagedDatabaseDumpExport>): ManagedDatabaseDumpExport => ({
  id: 'x1',
  status: 'PENDING',
  engine: 'POSTGRES',
  expiresAt: '2026-11-29T19:00:00.000Z',
  ...overrides
});

function deps(overrides: Record<string, unknown> = {}) {
  return {
    download: jest.fn().mockResolvedValue({ sizeBytes: 123 }),
    fileExists: jest.fn().mockResolvedValue(false),
    sleep: jest.fn().mockResolvedValue(undefined),
    now: jest.fn().mockReturnValue(0),
    ...overrides
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (getConfigValue as jest.Mock).mockReturnValue('a-token');
  (getBackendUrl as jest.Mock).mockReturnValue('https://api.zeroserver.cc');
  (resolveDatabaseUseCase as jest.Mock).mockResolvedValue(database);
});

describe('downloadDatabaseDumpUseCase', () => {
  it('requests the dump, polls until READY and downloads it with the announced checksum', async () => {
    mockGql
      .mockResolvedValueOnce({ requestManagedDatabaseDump: exportRow({ status: 'PENDING' }) })
      .mockResolvedValueOnce({ managedDatabaseDumpExport: exportRow({ status: 'UPLOADING' }) })
      .mockResolvedValueOnce({
        managedDatabaseDumpExport: exportRow({
          status: 'READY',
          sizeBytes: 123,
          sha256: 'abc',
          dumpedAt: '2026-11-29T18:10:00.000Z'
        })
      });
    const d = deps();

    const result = await downloadDatabaseDumpUseCase('escritoriio-production', undefined, false, d);

    expect(d.sleep).toHaveBeenCalledTimes(2);
    expect(d.download).toHaveBeenCalledWith({
      url: 'https://api.zeroserver.cc/api/v1/db-dump-exports/x1/file',
      token: 'a-token',
      destination: 'escritoriio-production-20261129-181000Z.dump',
      expectedSha256: 'abc',
      expectedSizeBytes: 123
    });
    expect(result).toMatchObject({
      path: 'escritoriio-production-20261129-181000Z.dump',
      sizeBytes: 123
    });
  });

  it('does not ask for anything when the file exists and --force is absent', async () => {
    const d = deps({ fileExists: jest.fn().mockResolvedValue(true) });
    await expect(downloadDatabaseDumpUseCase('db', 'out.dump', false, d)).rejects.toThrow(
      /already exists/
    );
    expect(mockGql).not.toHaveBeenCalled();
  });

  it('overwrites with --force', async () => {
    mockGql.mockResolvedValueOnce({
      requestManagedDatabaseDump: exportRow({ status: 'READY', sizeBytes: 1, sha256: 'a' })
    });
    const d = deps({ fileExists: jest.fn().mockResolvedValue(true) });
    await downloadDatabaseDumpUseCase('db', 'out.dump', true, d);
    expect(d.download).toHaveBeenCalledWith(expect.objectContaining({ destination: 'out.dump' }));
  });

  it('surfaces the failure reason reported by the platform', async () => {
    mockGql
      .mockResolvedValueOnce({ requestManagedDatabaseDump: exportRow({}) })
      .mockResolvedValueOnce({
        managedDatabaseDumpExport: exportRow({ status: 'FAILED', error: 'swarm unreachable' })
      });
    await expect(downloadDatabaseDumpUseCase('db', undefined, false, deps())).rejects.toThrow(
      'swarm unreachable'
    );
  });

  it('gives up after the preparation timeout', async () => {
    let clock = 0;
    const d = deps({
      now: jest.fn().mockImplementation(() => clock),
      sleep: jest.fn().mockImplementation(async () => {
        clock += DUMP_PREPARE_TIMEOUT_MS;
      })
    });
    mockGql.mockResolvedValue({
      requestManagedDatabaseDump: exportRow({}),
      managedDatabaseDumpExport: exportRow({})
    });
    await expect(downloadDatabaseDumpUseCase('db', undefined, false, d)).rejects.toThrow(
      /Timed out/
    );
    expect(d.download).not.toHaveBeenCalled();
  });

  it('reports an expired export', async () => {
    mockGql
      .mockResolvedValueOnce({ requestManagedDatabaseDump: exportRow({}) })
      .mockResolvedValueOnce({ managedDatabaseDumpExport: null });
    await expect(downloadDatabaseDumpUseCase('db', undefined, false, deps())).rejects.toThrow(
      /expired/
    );
  });

  it('explains an older backend', async () => {
    const { GraphQLError } = jest.requireActual('../../../infrastructure/graphql/client');
    mockGql.mockRejectedValueOnce(
      new GraphQLError('Cannot query field "requestManagedDatabaseDump" on type "Mutation"')
    );
    await expect(downloadDatabaseDumpUseCase('db', undefined, false, deps())).rejects.toThrow(
      /does not support/
    );
  });
});

describe('dump file helpers', () => {
  it('names the file after the engine format and the dump time', () => {
    expect(defaultDumpFileName('app', 'MYSQL', '2026-01-02T03:04:05.678Z')).toBe(
      'app-20260102-030405Z.sql'
    );
  });

  it('prints the load command matching the stored format', () => {
    expect(restoreHint('POSTGRES', 'a.dump')).toBe('pg_restore --no-owner -d <database> a.dump');
    expect(restoreHint('MYSQL', 'a.sql')).toBe('mysql <database> < a.sql');
  });
});
