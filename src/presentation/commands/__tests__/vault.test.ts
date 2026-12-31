import { Command } from 'commander';
import { defaultEnvName, registerVaultCommands } from '../vault';
import * as useCases from '../../../application/usecases/VaultUseCase';
import { requireRole } from '../../../application/usecases/requireRole';
import { handleError } from '../../formatting/errors';
import { prompt, promptPassword, readStdin } from '../../io/prompt';

jest.mock('../../../application/usecases/VaultUseCase');
jest.mock('../../../application/usecases/requireRole');
jest.mock('../../formatting/errors', () => ({ handleError: jest.fn() }));
jest.mock('../../io/prompt', () => ({
  prompt: jest.fn(),
  promptPassword: jest.fn(),
  readStdin: jest.fn()
}));

const uc = useCases as jest.Mocked<typeof useCases>;

async function run(...args: string[]): Promise<void> {
  const program = new Command();
  program.exitOverride();
  registerVaultCommands(program);
  await program.parseAsync(['node', 'zs', ...args]);
}

describe('zs vault', () => {
  let logs: string[];

  beforeEach(() => {
    jest.clearAllMocks();
    logs = [];
    jest.spyOn(console, 'log').mockImplementation((...a) => void logs.push(a.join(' ')));
    uc.setVaultSecretUseCase.mockResolvedValue({ name: 'prod/stripe', currentVersion: 2 });
    uc.deleteVaultSecretUseCase.mockResolvedValue(true);
    uc.grantVaultSecretUseCase.mockResolvedValue({
      envName: 'PROD_STRIPE',
      versionLabel: 'current'
    });
  });

  afterEach(() => jest.restoreAllMocks());

  describe('set', () => {
    const originalTty = process.stdin.isTTY;
    afterEach(() => {
      process.stdin.isTTY = originalTty;
    });

    it('reads the value from stdin when piped and never echoes it', async () => {
      process.stdin.isTTY = false as never;
      (readStdin as jest.Mock).mockResolvedValue('sk_live_piped\n');

      await run('vault', 'set', 'prod/stripe');

      expect(uc.setVaultSecretUseCase).toHaveBeenCalledWith('prod/stripe', 'sk_live_piped');
      expect(JSON.stringify(logs)).not.toContain('sk_live_piped');
    });

    it('prompts with echo off on a TTY', async () => {
      process.stdin.isTTY = true as never;
      (promptPassword as jest.Mock).mockResolvedValue('typed-value');

      await run('vault', 'set', 'prod/stripe');

      expect(promptPassword).toHaveBeenCalled();
      expect(uc.setVaultSecretUseCase).toHaveBeenCalledWith('prod/stripe', 'typed-value');
    });

    it('declares only the name: no argument or option can carry the value in argv', () => {
      const program = new Command();
      registerVaultCommands(program);
      const set = program.commands
        .find((c) => c.name() === 'vault')!
        .commands.find((c) => c.name() === 'set')!;

      expect(set.registeredArguments.map((arg) => arg.name())).toEqual(['name']);
      expect(set.options).toHaveLength(0);
    });

    it('rejects an invalid name before prompting or calling the API', async () => {
      await run('vault', 'set', 'bad name');

      expect(promptPassword).not.toHaveBeenCalled();
      expect(uc.setVaultSecretUseCase).not.toHaveBeenCalled();
      expect(handleError).toHaveBeenCalled();
    });
  });

  it('lists secrets with their grants and no values', async () => {
    uc.listVaultSecretsUseCase.mockResolvedValue([
      {
        name: 'prod/stripe',
        currentVersion: 2,
        updatedAt: '2026-12-31T00:00:00Z',
        versions: [{ version: 2, createdAt: '2026-12-31T00:00:00Z' }],
        grants: [
          {
            applicationId: 'app-1',
            envName: 'STRIPE_KEY',
            versionLabel: 'current',
            createdAt: '2026-12-31T00:00:00Z'
          }
        ]
      }
    ]);

    await run('vault', 'list');

    expect(logs.join('\n')).toContain('prod/stripe');
    expect(logs.join('\n')).toContain('STRIPE_KEY');
  });

  describe('delete', () => {
    it('asks for confirmation and deletes on "y"', async () => {
      (prompt as jest.Mock).mockResolvedValueOnce('y');
      await run('vault', 'rm', 'prod/stripe');
      expect(uc.deleteVaultSecretUseCase).toHaveBeenCalledWith('prod/stripe');
    });

    it('aborts when the answer is not "y", and --yes skips the prompt', async () => {
      (prompt as jest.Mock).mockResolvedValueOnce('n');
      await run('vault', 'rm', 'prod/stripe');
      expect(uc.deleteVaultSecretUseCase).not.toHaveBeenCalled();

      await run('vault', 'rm', 'prod/stripe', '--yes');
      expect(uc.deleteVaultSecretUseCase).toHaveBeenCalledTimes(1);
    });
  });

  describe('grant', () => {
    it('derives the env name from the secret name by default', async () => {
      await run('vault', 'grant', 'prod/stripe', 'my-app');

      expect(uc.grantVaultSecretUseCase).toHaveBeenCalledWith({
        name: 'prod/stripe',
        app: 'my-app',
        envName: 'PROD_STRIPE',
        previous: false
      });
    });

    it('honors --as and --previous', async () => {
      await run('vault', 'grant', 'prod/stripe', 'my-app', '--as', 'STRIPE_KEY', '--previous');

      expect(uc.grantVaultSecretUseCase).toHaveBeenCalledWith({
        name: 'prod/stripe',
        app: 'my-app',
        envName: 'STRIPE_KEY',
        previous: true
      });
    });

    it('rejects a name that cannot become a variable unless --as is given', async () => {
      await run('vault', 'grant', '9lives', 'my-app');

      expect(uc.grantVaultSecretUseCase).not.toHaveBeenCalled();
      expect(handleError).toHaveBeenCalled();
    });
  });

  it('revokes a grant', async () => {
    uc.revokeVaultGrantUseCase.mockResolvedValue(true);

    await run('vault', 'revoke', 'my-app', 'STRIPE_KEY');

    expect(uc.revokeVaultGrantUseCase).toHaveBeenCalledWith('my-app', 'STRIPE_KEY');
  });

  it('requires a developer or admin role', async () => {
    uc.listVaultSecretsUseCase.mockResolvedValue([]);
    await run('vault', 'list');
    expect(requireRole).toHaveBeenCalledWith(['developer', 'admin']);
  });

  it('maps secret names to env names', () => {
    expect(defaultEnvName('prod/stripe-key')).toBe('PROD_STRIPE_KEY');
    expect(defaultEnvName('db.password')).toBe('DB_PASSWORD');
  });
});
