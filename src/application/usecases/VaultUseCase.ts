import { VaultAuditEvent, VaultSecret } from '../../domain/entities/types';
import { gqlRequest } from '../../infrastructure/graphql/client';
import {
  DELETE_VAULT_SECRET_MUTATION,
  GRANT_VAULT_SECRET_MUTATION,
  REVOKE_VAULT_GRANT_MUTATION,
  SET_VAULT_SECRET_MUTATION,
  VAULT_AUDIT_EVENTS_QUERY,
  VAULT_SECRETS_QUERY
} from '../../infrastructure/graphql/queries';
import { getConfigValue } from '../../infrastructure/config/store';
import { resolveApplicationByName } from './DomainUseCase';

function requireToken(): string {
  const token = getConfigValue('accessToken');
  if (!token) throw new Error('Not logged in. Run "zs login" first.');
  return token;
}

// Creates the secret or adds a new version. The value travels only in the
// mutation variables over HTTPS; the API never returns it.
export async function setVaultSecretUseCase(
  name: string,
  value: string
): Promise<{ name: string; currentVersion: number }> {
  const data = await gqlRequest<{ setVaultSecret: { name: string; currentVersion: number } }>(
    SET_VAULT_SECRET_MUTATION,
    { name, value },
    requireToken()
  );
  return data.setVaultSecret;
}

export async function listVaultSecretsUseCase(): Promise<VaultSecret[]> {
  const data = await gqlRequest<{ vaultSecrets: VaultSecret[] }>(
    VAULT_SECRETS_QUERY,
    {},
    requireToken()
  );
  return data.vaultSecrets;
}

export async function deleteVaultSecretUseCase(name: string): Promise<boolean> {
  const data = await gqlRequest<{ deleteVaultSecret: boolean }>(
    DELETE_VAULT_SECRET_MUTATION,
    { name },
    requireToken()
  );
  return data.deleteVaultSecret;
}

export async function grantVaultSecretUseCase(input: {
  name: string;
  app: string;
  envName: string;
  previous: boolean;
}): Promise<{ envName: string; versionLabel: string }> {
  const token = requireToken();
  const app = await resolveApplicationByName(input.app, token);
  const data = await gqlRequest<{ grantVaultSecret: { envName: string; versionLabel: string } }>(
    GRANT_VAULT_SECRET_MUTATION,
    {
      name: input.name,
      applicationId: app.id,
      envName: input.envName,
      versionLabel: input.previous ? 'previous' : 'current'
    },
    token
  );
  return data.grantVaultSecret;
}

export async function revokeVaultGrantUseCase(app: string, envName: string): Promise<boolean> {
  const token = requireToken();
  const application = await resolveApplicationByName(app, token);
  const data = await gqlRequest<{ revokeVaultGrant: boolean }>(
    REVOKE_VAULT_GRANT_MUTATION,
    { applicationId: application.id, envName },
    token
  );
  return data.revokeVaultGrant;
}

export async function vaultAuditUseCase(
  secretName?: string,
  limit?: number
): Promise<VaultAuditEvent[]> {
  const data = await gqlRequest<{ vaultAuditEvents: VaultAuditEvent[] }>(
    VAULT_AUDIT_EVENTS_QUERY,
    { secretName, limit },
    requireToken()
  );
  return data.vaultAuditEvents;
}
