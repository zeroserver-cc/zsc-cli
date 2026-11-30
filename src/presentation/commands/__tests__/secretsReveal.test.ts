import fs from 'fs';
import os from 'os';
import path from 'path';
import { Command } from 'commander';
import { registerSecretsCommands } from '../secrets';
import { revealAppSecretUseCase } from '../../../application/usecases/SecretsUseCase';
import { requireRole } from '../../../application/usecases/requireRole';
import { handleError } from '../../formatting/errors';
import { prompt } from '../../io/prompt';

jest.mock('../../../application/usecases/SecretsUseCase');
jest.mock('../../../application/usecases/requireRole');
jest.mock('../../formatting/errors', () => ({ handleError: jest.fn() }));
jest.mock('../../io/prompt', () => ({
  prompt: jest.fn(),
  promptPassword: jest.fn(),
  readStdin: jest.fn()
}));

const mockedReveal = revealAppSecretUseCase as jest.MockedFunction<typeof revealAppSecretUseCase>;
const mockedPrompt = prompt as jest.MockedFunction<typeof prompt>;
const mockedHandleError = handleError as jest.MockedFunction<typeof handleError>;
const mockedRequireRole = requireRole as jest.MockedFunction<typeof requireRole>;

async function run(...args: string[]): Promise<void> {
  const program = new Command();
  program.exitOverride();
  registerSecretsCommands(program);
  await program.parseAsync(['node', 'zs', ...args]);
}

describe('zs secrets reveal', () => {
  let stdout: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockedReveal.mockResolvedValue('the-value');
    stdout = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    stdout.mockRestore();
    (console.log as jest.Mock).mockRestore();
  });

  it('uses --otp without prompting and prints only the value', async () => {
    await run('secrets', 'reveal', 'my-app', 'API_TOKEN', '--otp', '123456');

    expect(mockedPrompt).not.toHaveBeenCalled();
    expect(mockedReveal).toHaveBeenCalledWith('my-app', 'API_TOKEN', '123456');
    expect(stdout).toHaveBeenCalledWith('the-value\n');
  });

  it('prompts for the 2FA code when --otp is missing', async () => {
    mockedPrompt.mockResolvedValueOnce(' 654321 ');

    await run('secrets', 'reveal', 'my-app', 'API_TOKEN');

    expect(mockedReveal).toHaveBeenCalledWith('my-app', 'API_TOKEN', '654321');
  });

  it('refuses an empty code without calling the API', async () => {
    mockedPrompt.mockResolvedValueOnce('  ');

    await run('secrets', 'reveal', 'my-app', 'API_TOKEN');

    expect(mockedReveal).not.toHaveBeenCalled();
    expect(mockedHandleError).toHaveBeenCalled();
  });

  it('writes to a new 600 file with --output and refuses to overwrite', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zs-reveal-'));
    const file = path.join(dir, 'value.txt');

    await run('secrets', 'reveal', 'my-app', 'API_TOKEN', '--otp', '1', '-o', file);

    expect(fs.readFileSync(file, 'utf8')).toBe('the-value\n');
    expect(fs.statSync(file).mode & 0o777).toBe(0o600);
    expect(stdout).not.toHaveBeenCalled();

    await run('secrets', 'reveal', 'my-app', 'API_TOKEN', '--otp', '1', '-o', file);
    expect(mockedHandleError).toHaveBeenCalledTimes(1);
    fs.rmSync(dir, { recursive: true });
  });

  it('requires the developer or admin role', async () => {
    await run('secrets', 'reveal', 'my-app', 'API_TOKEN', '--otp', '1');

    expect(mockedRequireRole).toHaveBeenCalledWith(['developer', 'admin']);
  });
});
