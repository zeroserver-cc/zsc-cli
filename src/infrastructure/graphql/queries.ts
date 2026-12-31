export const LOGIN_MUTATION = `
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      token accessToken refreshToken expiresAt
      user { id username email role roles }
    }
  }
`;

export const REFRESH_TOKEN_MUTATION = `
  mutation RefreshToken($refreshToken: String!) {
    refreshToken(refreshToken: $refreshToken) {
      token accessToken refreshToken expiresAt
      user { id username email role roles }
    }
  }
`;

export const ME_QUERY = `
  query Me {
    me { id username email role roles }
  }
`;

export const MY_ACCOUNTS_QUERY = `
  query MyAccounts {
    myAccounts { id username teamRole }
  }
`;

export const SWITCH_ACCOUNT_MUTATION = `
  mutation SwitchAccount($accountId: ID!) {
    switchAccount(accountId: $accountId) {
      token accessToken refreshToken expiresAt
      user { id username email role roles activeAccountId }
    }
  }
`;

export const CREATE_APPLICATION_MUTATION = `
  mutation CreateApplication($input: CreateApplicationInput!) {
    createApplication(input: $input) {
      id name dockerImage
    }
  }
`;

export const UPDATE_APPLICATION_MUTATION = `
  mutation UpdateApplication($id: ID!, $input: UpdateApplicationInput!) {
    updateApplication(id: $id, input: $input) {
      id name dockerImage
    }
  }
`;

export const DEPLOY_APPLICATION_MUTATION = `
  mutation DeployApplication($input: DeployApplicationInput!) {
    deployApplication(input: $input) {
      id status externalPort externalIp address applicationId machineId
      application { id name publicUrl address }
    }
  }
`;

// Selected only by flows where the developer asked for replicas (deploy with
// replicas, zs scale), so a backend that predates ADR 0011 is never asked for them.
const REPLICA_STATUS_FIELDS = `
  id name desiredReplicas effectiveReplicas runningReplicas replicaWarnings
`;

export const APPLICATION_REPLICA_STATUS_QUERY = `
  query ApplicationReplicaStatus($id: ID!) {
    application(id: $id) {
      ${REPLICA_STATUS_FIELDS}
    }
  }
`;

export const SCALE_APPLICATION_MUTATION = `
  mutation ScaleApplication($applicationId: ID!, $replicas: Int!) {
    scaleApplication(applicationId: $applicationId, replicas: $replicas) {
      ${REPLICA_STATUS_FIELDS}
    }
  }
`;

export const APPLICATION_INSTANCE_QUERY = `
  query ApplicationInstance($id: ID!) {
    applicationInstance(id: $id) {
      id status externalPort externalIp address logs
      application { id name publicUrl address }
    }
  }
`;

export const DEPLOYMENTS_QUERY = `
  query Deployments($applicationId: ID!, $offset: Int, $limit: Int) {
    deployments(applicationId: $applicationId, offset: $offset, limit: $limit) {
      id instanceId image status error rollbackOf createdAt finishedAt
    }
  }
`;

export const MY_APPLICATIONS_QUERY = `
  query MyApplications {
    myApplications {
      id name dockerImage publicUrl address createdAt
    }
  }
`;

export const APPLICATION_INSTANCES_BY_APP_QUERY = `
  query ApplicationInstancesByApplication($applicationId: ID!) {
    applicationInstancesByApplication(applicationId: $applicationId) {
      id status externalPort externalIp address createdAt
    }
  }
`;

export const STOP_APPLICATION_MUTATION = `
  mutation StopApplication($instanceId: ID!) {
    stopApplication(instanceId: $instanceId) {
      id status
    }
  }
`;

export const RESTART_APPLICATION_MUTATION = `
  mutation RestartApplication($instanceId: ID!) {
    restartApplication(instanceId: $instanceId) {
      id status
    }
  }
`;

export const REMOVE_APPLICATION_MUTATION = `
  mutation RemoveApplication($instanceId: ID!) {
    removeApplication(instanceId: $instanceId) {
      id status
    }
  }
`;

export const MY_MACHINES_QUERY = `
  query MyMachines {
    myMachines {
      id name status lastHeartbeat createdAt agentVersion
      sharedVCpu sharedMemoryMb sharedStorageMb
      specs {
        cpu { cores model }
        memory { total available }
        storage { total available }
        os { name version architecture }
      }
    }
  }
`;

export const MACHINE_QUERY = `
  query Machine($id: ID!) {
    machine(id: $id) {
      id name status lastHeartbeat createdAt agentVersion
      sharedVCpu sharedMemoryMb sharedStorageMb
      specs {
        cpu { cores model frequency }
        memory { total available }
        storage { total available }
        os { name version architecture }
      }
    }
  }
`;

export const UPDATE_MACHINE_RESOURCE_LIMITS_MUTATION = `
  mutation UpdateMachineResourceLimits($id: ID!, $sharedVCpu: Float, $sharedMemoryMb: Int, $sharedStorageMb: Int) {
    updateMachineResourceLimits(id: $id, sharedVCpu: $sharedVCpu, sharedMemoryMb: $sharedMemoryMb, sharedStorageMb: $sharedStorageMb) {
      id name status sharedVCpu sharedMemoryMb sharedStorageMb
    }
  }
`;

export const INSTANCES_BY_MACHINE_QUERY = `
  query ApplicationInstancesByMachine($machineId: ID!) {
    applicationInstancesByMachine(machineId: $machineId) {
      id status externalPort address createdAt
      application { name dockerImage }
    }
  }
`;

export const CLAIM_MACHINE_MUTATION = `
  mutation ClaimMachine($token: String!) {
    claimMachine(token: $token) {
      id name status createdAt
    }
  }
`;

export const MY_REGISTRY_CREDENTIALS_QUERY = `
  query MyRegistryCredentials {
    myRegistryCredentials {
      registryHost username tokenHint createdAt updatedAt
    }
  }
`;

export const UPSERT_REGISTRY_CREDENTIAL_MUTATION = `
  mutation UpsertRegistryCredential($input: RegistryCredentialInput!) {
    upsertRegistryCredential(input: $input) {
      registryHost username updatedAt
    }
  }
`;

export const DELETE_REGISTRY_CREDENTIAL_MUTATION = `
  mutation DeleteRegistryCredential($registryHost: String!) {
    deleteRegistryCredential(registryHost: $registryHost)
  }
`;

export const APP_SECRETS_QUERY = `
  query AppSecrets($applicationId: ID!) {
    appSecrets(applicationId: $applicationId) {
      key hint updatedAt
    }
  }
`;

export const UPSERT_APP_SECRET_MUTATION = `
  mutation UpsertAppSecret($applicationId: ID!, $key: String!, $value: String!) {
    upsertAppSecret(applicationId: $applicationId, key: $key, value: $value)
  }
`;

export const REVEAL_APP_SECRET_MUTATION = `
  mutation RevealAppSecret($applicationId: ID!, $key: String!, $totpCode: String!) {
    revealAppSecret(applicationId: $applicationId, key: $key, totpCode: $totpCode)
  }
`;

export const DELETE_APP_SECRET_MUTATION = `
  mutation DeleteAppSecret($applicationId: ID!, $key: String!) {
    deleteAppSecret(applicationId: $applicationId, key: $key)
  }
`;

export const VAULT_SECRETS_QUERY = `
  query VaultSecrets {
    vaultSecrets {
      name currentVersion updatedAt
      versions { version createdAt }
      grants { applicationId envName versionLabel createdAt }
    }
  }
`;

export const SET_VAULT_SECRET_MUTATION = `
  mutation SetVaultSecret($name: String!, $value: String!) {
    setVaultSecret(name: $name, value: $value) { name currentVersion }
  }
`;

export const DELETE_VAULT_SECRET_MUTATION = `
  mutation DeleteVaultSecret($name: String!) {
    deleteVaultSecret(name: $name)
  }
`;

export const GRANT_VAULT_SECRET_MUTATION = `
  mutation GrantVaultSecret($name: String!, $applicationId: ID!, $envName: String!, $versionLabel: String) {
    grantVaultSecret(name: $name, applicationId: $applicationId, envName: $envName, versionLabel: $versionLabel) {
      envName versionLabel
    }
  }
`;

export const REVOKE_VAULT_GRANT_MUTATION = `
  mutation RevokeVaultGrant($applicationId: ID!, $envName: String!) {
    revokeVaultGrant(applicationId: $applicationId, envName: $envName)
  }
`;

export const VAULT_AUDIT_EVENTS_QUERY = `
  query VaultAuditEvents($secretName: String, $limit: Int) {
    vaultAuditEvents(secretName: $secretName, limit: $limit) {
      id secretName action version actorUserId actorMachineId applicationId createdAt
    }
  }
`;

const CUSTOM_DOMAIN_FIELDS = `
  id domain applicationId status verifiedAt createdAt updatedAt
  dnsInstructions { recordType name value }
`;

export const MY_CUSTOM_DOMAINS_QUERY = `
  query MyCustomDomains($applicationId: ID) {
    myCustomDomains(applicationId: $applicationId) {
      ${CUSTOM_DOMAIN_FIELDS}
    }
  }
`;

export const ADD_CUSTOM_DOMAIN_MUTATION = `
  mutation AddCustomDomain($applicationId: ID!, $domain: String!) {
    addCustomDomain(applicationId: $applicationId, domain: $domain) {
      ${CUSTOM_DOMAIN_FIELDS}
    }
  }
`;

export const VERIFY_CUSTOM_DOMAIN_MUTATION = `
  mutation VerifyCustomDomain($id: ID!) {
    verifyCustomDomain(id: $id) {
      ${CUSTOM_DOMAIN_FIELDS}
    }
  }
`;

export const REMOVE_CUSTOM_DOMAIN_MUTATION = `
  mutation RemoveCustomDomain($id: ID!) {
    removeCustomDomain(id: $id)
  }
`;

export const APPLICATION_VOLUMES_QUERY = `
  query ApplicationVolumes($applicationId: ID!) {
    applicationVolumes(applicationId: $applicationId) {
      id name mountPath serviceName nodeId lastSnapshotAt lastSnapshotKey createdAt updatedAt
    }
  }
`;

export const RESTORE_APPLICATION_VOLUMES_MUTATION = `
  mutation RestoreApplicationVolumes($applicationId: ID!) {
    restoreApplicationVolumes(applicationId: $applicationId) {
      commandIds targetMachineId
    }
  }
`;

const MANAGED_DATABASE_BASE_FIELDS = `
  id name engine version status machineId lastDumpAt createdAt updatedAt
  replicas { id role status machineId lagBytes lagSeconds }
`;

// Backends before zsc-backend#199 reject the whole operation when it selects
// replicaPlacement: the use cases retry with the base fields only.
const MANAGED_DATABASE_FIELDS = `
  ${MANAGED_DATABASE_BASE_FIELDS}
  replicaPlacement { desired live pending reason checkedAt }
`;

const myDatabasesQuery = (fields: string) => `
  query MyDatabases {
    myDatabases {
      ${fields}
    }
  }
`;

export const MY_DATABASES_QUERY = myDatabasesQuery(MANAGED_DATABASE_FIELDS);
export const MY_DATABASES_QUERY_WITHOUT_PLACEMENT = myDatabasesQuery(MANAGED_DATABASE_BASE_FIELDS);

export const MANAGED_DATABASE_CONNECTION_STRING_QUERY = `
  query ManagedDatabaseConnectionString($id: ID!) {
    managedDatabaseConnectionString(id: $id)
  }
`;

const createManagedDatabaseMutation = (fields: string) => `
  mutation CreateManagedDatabase($input: CreateManagedDatabaseInput!) {
    createManagedDatabase(input: $input) {
      ${fields}
    }
  }
`;

export const CREATE_MANAGED_DATABASE_MUTATION =
  createManagedDatabaseMutation(MANAGED_DATABASE_FIELDS);
export const CREATE_MANAGED_DATABASE_MUTATION_WITHOUT_PLACEMENT = createManagedDatabaseMutation(
  MANAGED_DATABASE_BASE_FIELDS
);

export const DELETE_MANAGED_DATABASE_MUTATION = `
  mutation DeleteManagedDatabase($id: ID!) {
    deleteManagedDatabase(id: $id)
  }
`;

export const RESTORE_MANAGED_DATABASE_MUTATION = `
  mutation RestoreManagedDatabase($id: ID!) {
    restoreManagedDatabase(id: $id)
  }
`;

const MANAGED_DATABASE_DUMP_EXPORT_FIELDS =
  'id status engine sizeBytes sha256 dumpedAt expiresAt error';

export const REQUEST_MANAGED_DATABASE_DUMP_MUTATION = `
  mutation RequestManagedDatabaseDump($id: ID!) {
    requestManagedDatabaseDump(id: $id) {
      ${MANAGED_DATABASE_DUMP_EXPORT_FIELDS}
    }
  }
`;

export const MANAGED_DATABASE_DUMP_EXPORT_QUERY = `
  query ManagedDatabaseDumpExport($id: ID!) {
    managedDatabaseDumpExport(id: $id) {
      ${MANAGED_DATABASE_DUMP_EXPORT_FIELDS}
    }
  }
`;

export const OPEN_MANAGED_DATABASE_TUNNEL_MUTATION = `
  mutation OpenManagedDatabaseTunnel($id: ID!) {
    openManagedDatabaseTunnel(id: $id) {
      url ticket expiresAt engine username database
    }
  }
`;

const setManagedDatabaseReplicasMutation = (fields: string) => `
  mutation SetManagedDatabaseReplicas($id: ID!, $replicas: Int!) {
    setManagedDatabaseReplicas(id: $id, replicas: $replicas) {
      ${fields}
    }
  }
`;

export const SET_MANAGED_DATABASE_REPLICAS_MUTATION =
  setManagedDatabaseReplicasMutation(MANAGED_DATABASE_FIELDS);
export const SET_MANAGED_DATABASE_REPLICAS_MUTATION_WITHOUT_PLACEMENT =
  setManagedDatabaseReplicasMutation(MANAGED_DATABASE_BASE_FIELDS);

const INFERENCE_SERVICE_FIELDS = `
  id name modelId status machineId endpoint errorMessage
  vramBudgetMb gpuLayers
  createdAt updatedAt
  model { id name }
  machine { id name }
  tokens { id label hint createdAt }
`;

export const AI_MODELS_QUERY = `
  query AiModels {
    aiModels {
      id name hfRepo hfFile sizeBytes minVramMb contextTokens license supportedBackends curated
    }
  }
`;

export const SEARCH_HF_MODELS_QUERY = `
  query SearchHfModels($search: String!) {
    searchHfModels(search: $search) {
      repoId downloads likes license
    }
  }
`;

export const HF_MODEL_FILES_QUERY = `
  query HfModelFiles($repoId: String!) {
    hfModelFiles(repoId: $repoId) {
      file sizeBytes recommended
    }
  }
`;

export const MY_INFERENCE_SERVICES_QUERY = `
  query MyInferenceServices {
    myInferenceServices {
      ${INFERENCE_SERVICE_FIELDS}
    }
  }
`;

export const CREATE_INFERENCE_SERVICE_MUTATION = `
  mutation CreateInferenceService($input: CreateInferenceServiceInput!) {
    createInferenceService(input: $input) {
      service {
        ${INFERENCE_SERVICE_FIELDS}
      }
      initialToken
    }
  }
`;

export const DELETE_INFERENCE_SERVICE_MUTATION = `
  mutation DeleteInferenceService($id: ID!) {
    deleteInferenceService(id: $id)
  }
`;

export const ADD_INFERENCE_SERVICE_TOKEN_MUTATION = `
  mutation AddInferenceServiceToken($serviceId: ID!, $label: String!) {
    addInferenceServiceToken(serviceId: $serviceId, label: $label) {
      token id label hint createdAt
    }
  }
`;

export const REVOKE_INFERENCE_SERVICE_TOKEN_MUTATION = `
  mutation RevokeInferenceServiceToken($serviceId: ID!, $tokenId: ID!) {
    revokeInferenceServiceToken(serviceId: $serviceId, tokenId: $tokenId)
  }
`;

export const WALLET_OVERVIEW_QUERY = `
  query WalletOverview {
    wallet {
      balanceCents
      paymentMode
      topUpLimits { minCents maxCents }
      paymentsDue { invoiceId }
      paymentsUpcoming { periodStart periodEnd partialBrl projectedBrl }
    }
  }
`;

export const WALLET_TRANSACTIONS_QUERY = `
  query WalletTransactions($limit: Int!) {
    wallet {
      transactions(limit: $limit) {
        id type amountCents note externalReference createdAt
      }
    }
  }
`;

export const WALLET_TOPUP_PROGRESS_QUERY = `
  query WalletTopUpProgress {
    wallet {
      balanceCents
      topUps { id amountCents status mode createdAt completedAt }
    }
  }
`;

export const START_WALLET_TOPUP_MUTATION = `
  mutation StartWalletTopUp($amountCents: Int!) {
    startWalletTopUp(amountCents: $amountCents) {
      topUpId checkoutUrl mode
    }
  }
`;

const MANAGED_STORAGE_FIELDS = `
  id name status quotaGb egressQuotaGb quotaExceeded quotaExceededReason
  endpoint region createdAt updatedAt
  usage { storedGb storedPercent egressGb egressPercent egressPeriodStart reportedAt monitored writesBlockEnforced }
  accessKeys { id accessKeyId label status createdAt revokedAt }
  replication { state rpoSeconds lastSyncedAt lagSeconds }
`;

export const MANAGED_STORAGES_QUERY = `
  query ManagedStorages {
    managedStorages {
      ${MANAGED_STORAGE_FIELDS}
    }
  }
`;

export const MANAGED_STORAGE_USAGE_QUERY = `
  query ManagedStorageUsage($id: ID!) {
    managedStorageUsage(id: $id) {
      storageId periodStart periodEnd storageGbHours measuredHours egressGb billed
      days { day storageGbHours measuredHours avgStoredGb egressGb }
    }
  }
`;

export const CREATE_MANAGED_STORAGE_MUTATION = `
  mutation CreateManagedStorage($input: CreateManagedStorageInput!) {
    createManagedStorage(input: $input) {
      storage {
        ${MANAGED_STORAGE_FIELDS}
      }
      accessKey { id accessKeyId secretAccessKey label createdAt }
    }
  }
`;

export const DELETE_MANAGED_STORAGE_MUTATION = `
  mutation DeleteManagedStorage($id: ID!) {
    deleteManagedStorage(id: $id)
  }
`;

export const CREATE_MANAGED_STORAGE_ACCESS_KEY_MUTATION = `
  mutation CreateManagedStorageAccessKey($storageId: ID!, $label: String) {
    createManagedStorageAccessKey(storageId: $storageId, label: $label) {
      id accessKeyId secretAccessKey label createdAt
    }
  }
`;

export const REVOKE_MANAGED_STORAGE_ACCESS_KEY_MUTATION = `
  mutation RevokeManagedStorageAccessKey($storageId: ID!, $keyId: ID!) {
    revokeManagedStorageAccessKey(storageId: $storageId, keyId: $keyId)
  }
`;
