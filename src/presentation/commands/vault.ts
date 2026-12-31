import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { requireRole } from '../../application/usecases/requireRole';
import {
  deleteVaultSecretUseCase,
  grantVaultSecretUseCase,
  listVaultSecretsUseCase,
  revokeVaultGrantUseCase,
  setVaultSecretUseCase,
  vaultAuditUseCase
} from '../../application/usecases/VaultUseCase';
import { KEY_PATTERN } from '../../application/manifest/envFile';
import { handleError } from '../formatting/errors';
import { prompt } from '../io/prompt';
import { readSecretValue } from './secrets';

const VAULT_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/;

// Same fail-fast stance as `zs secrets`: a typo should not reach a prompt.
function requireValidVaultName(name: string): void {
  if (!VAULT_NAME_PATTERN.test(name)) {
    throw new Error(
      `Invalid secret name "${name}": use letters, digits, ".", "_", "-" and "/" (max 128), starting with a letter or digit.`
    );
  }
}

export function registerVaultCommands(program: Command): void {
  const vault = program
    .command('vault')
    .description(
      'Account secret vault: versioned secrets you grant to several apps (values are write-only)'
    );

  vault
    .command('set <name>')
    .description(
      'Create a secret or add a new version. The value is prompted with echo off, or read from stdin when piped.'
    )
    .action(async (name: string) => {
      requireRole(['developer', 'admin']);
      let spinner: ReturnType<typeof ora> | undefined;
      try {
        requireValidVaultName(name);
        const value = await readSecretValue(name);
        spinner = ora(`Saving ${chalk.cyan(name)}…`).start();
        const saved = await setVaultSecretUseCase(name, value);
        spinner.succeed(
          chalk.green(`${chalk.bold(saved.name)} saved as version ${saved.currentVersion}.`)
        );
        console.log(
          chalk.gray('Running apps keep their old value until their next deploy ("zs deploy").')
        );
      } catch (err) {
        spinner?.stop();
        handleError(err);
      }
    });

  vault
    .command('list')
    .alias('ls')
    .description('List vault secrets with their versions and the apps they are granted to')
    .action(async () => {
      requireRole(['developer', 'admin']);
      const spinner = ora('Fetching vault secrets…').start();
      try {
        const items = await listVaultSecretsUseCase();
        spinner.stop();
        if (!items.length) {
          console.log(chalk.yellow('The vault is empty. Add one with "zs vault set <name>".'));
          return;
        }
        for (const secret of items) {
          const updated = new Date(secret.updatedAt).toLocaleString();
          console.log(
            `${chalk.bold(secret.name)}  ${chalk.gray('version=')}${secret.currentVersion}  ${chalk.gray('updated=')}${updated}`
          );
          for (const grant of secret.grants) {
            console.log(
              `  ${chalk.gray('->')} ${grant.envName} ${chalk.gray(`(app ${grant.applicationId}, ${grant.versionLabel})`)}`
            );
          }
        }
      } catch (err) {
        spinner.fail('Failed to fetch vault secrets.');
        handleError(err);
      }
    });

  vault
    .command('delete <name>')
    .alias('rm')
    .description('Delete a secret (refused while it is still granted to an app)')
    .option('-y, --yes', 'Skip the confirmation prompt')
    .action(async (name: string, opts: { yes?: boolean }) => {
      requireRole(['developer', 'admin']);
      let spinner: ReturnType<typeof ora> | undefined;
      try {
        requireValidVaultName(name);
        if (!opts.yes) {
          const answer = await prompt(`Delete secret ${name} and all its versions? [y/N] `);
          if (answer.trim().toLowerCase() !== 'y') {
            console.log('Aborted.');
            return;
          }
        }
        spinner = ora(`Deleting ${chalk.cyan(name)}…`).start();
        const removed = await deleteVaultSecretUseCase(name);
        if (removed) spinner.succeed(chalk.green(`${chalk.bold(name)} deleted.`));
        else spinner.warn(`No secret ${name} found.`);
      } catch (err) {
        spinner?.stop();
        handleError(err);
      }
    });

  vault
    .command('grant <name> <app>')
    .description(
      'Expose a secret to an app as an environment variable (applies on its next deploy)'
    )
    .option(
      '--as <ENV_NAME>',
      'Variable name inside the container (default: derived from the secret name)'
    )
    .option('--previous', 'Pin the app to the previous version (rollback)')
    .action(async (name: string, app: string, opts: { as?: string; previous?: boolean }) => {
      requireRole(['developer', 'admin']);
      let spinner: ReturnType<typeof ora> | undefined;
      try {
        requireValidVaultName(name);
        const envName = opts.as ?? defaultEnvName(name);
        if (!KEY_PATTERN.test(envName)) {
          throw new Error(
            `"${envName}" is not a valid variable name; pass one with --as (letters, digits and underscores).`
          );
        }
        spinner = ora(`Granting ${chalk.cyan(name)} to ${chalk.cyan(app)}…`).start();
        const grant = await grantVaultSecretUseCase({
          name,
          app,
          envName,
          previous: !!opts.previous
        });
        spinner.succeed(
          chalk.green(
            `${chalk.bold(name)} -> ${grant.envName} in ${chalk.bold(app)} (${grant.versionLabel}).`
          )
        );
        console.log(chalk.gray('Run "zs deploy" for the app to receive it.'));
      } catch (err) {
        spinner?.stop();
        handleError(err);
      }
    });

  vault
    .command('revoke <app> <ENV_NAME>')
    .description('Remove a grant from an app (applies on its next deploy)')
    .action(async (app: string, envName: string) => {
      requireRole(['developer', 'admin']);
      try {
        const removed = await revokeVaultGrantUseCase(app, envName);
        console.log(
          removed
            ? chalk.green(`${envName} revoked from ${app}.`)
            : chalk.yellow(`No grant ${envName} found for ${app}.`)
        );
      } catch (err) {
        handleError(err);
      }
    });

  vault
    .command('audit [name]')
    .description('Show recent vault activity (writes, grants and deliveries to nodes)')
    .option('-n, --limit <count>', 'Number of events', '50')
    .action(async (name: string | undefined, opts: { limit: string }) => {
      requireRole(['developer', 'admin']);
      try {
        const events = await vaultAuditUseCase(name, Number.parseInt(opts.limit, 10) || 50);
        for (const event of events) {
          const actor = event.actorMachineId
            ? `machine ${event.actorMachineId}`
            : `user ${event.actorUserId ?? '-'}`;
          const version = event.version ? ` v${event.version}` : '';
          console.log(
            `${new Date(event.createdAt).toLocaleString()}  ${chalk.bold(event.action)}  ${event.secretName}${version}  ${chalk.gray(actor)}`
          );
        }
        if (!events.length) console.log(chalk.yellow('No activity yet.'));
      } catch (err) {
        handleError(err);
      }
    });
}

// "prod/stripe-key" -> PROD_STRIPE_KEY. Predictable and always a valid env name
// unless the name starts with a digit, which the pattern check then reports.
export function defaultEnvName(secretName: string): string {
  return secretName.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase();
}
