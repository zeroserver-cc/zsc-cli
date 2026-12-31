export type UserRole = 'admin' | 'provider' | 'developer';

export type TeamRole = 'admin' | 'member' | 'viewer';

/** An account the user can act as: their own (teamRole null) or a team they belong to. */
export interface Account {
  id: string;
  username: string;
  teamRole: TeamRole | null;
}

export interface User {
  id: string;
  username: string;
  email: string;
  /** Active role, returned by the backend at login/refresh time. */
  role: UserRole;
  /** Full role membership set. Optional: may be absent or null in some responses. */
  roles?: UserRole[];
  /** Account the session is acting as. Null/absent means the user's own account. */
  activeAccountId?: string | null;
}

export interface AuthPayload {
  token: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  user: User;
}

export type ApplicationInstanceStatus =
  | 'PENDING'
  | 'STARTING'
  | 'RUNNING'
  | 'STOPPING'
  | 'RESCHEDULING'
  | 'RESTORING'
  | 'STOPPED'
  | 'ERROR'
  | 'FAILED';

/**
 * Replica state of an application (ADR 0011). Only selected by flows where the
 * developer asked for replicas, so older backends never see these fields.
 */
export interface ReplicaStatus {
  /** What the developer asked for; persisted across deploys. */
  desiredReplicas: number;
  /** What the platform runs: capped, and held at 1 for apps with volumes or a managed database. */
  effectiveReplicas: number;
  /** Instances RUNNING right now. */
  runningReplicas: number;
  /** Why effectiveReplicas is lower than desiredReplicas, when it is. */
  replicaWarnings: string[];
}

export interface Application {
  id: string;
  name: string;
  dockerImage: string;
  publicUrl?: string;
  address?: string;
  createdAt: string;
}

// QUEUED: a replica waiting its turn in a rolling redeploy (one replica at a time).
export type DeploymentStatus = 'PENDING' | 'QUEUED' | 'SUCCESS' | 'FAILED' | 'ROLLED_BACK';

/** One entry of an application's deployment history (stable-instance model). */
export interface Deployment {
  id: string;
  /** Instance (replica) this deploy attempt belongs to; null on legacy rows. */
  instanceId?: string | null;
  image: string;
  status: string;
  error?: string | null;
  rollbackOf?: string | null;
  triggeredBy?: string | null;
  correlationId?: string | null;
  createdAt: string;
  finishedAt?: string | null;
}

export interface ApplicationInstance {
  id: string;
  applicationId: string;
  status: ApplicationInstanceStatus;
  externalPort?: number;
  externalIp?: string;
  address?: string;
  logs?: string;
  createdAt: string;
  application?: Application;
}

export interface DeployInput {
  image: string;
  name?: string;
  appId?: string;
  port?: number;
  env?: string[];
  country?: string;
  region?: string;
  /** Replicas to run behind the app's URL; omitted keeps the stored value. */
  replicas?: number;
}

/** AI/ML resources declared by the application. */
export interface ManifestAIRequirements {
  gpu?: boolean;
  llm?: boolean;
  video?: boolean;
  audio?: boolean;
  image?: boolean;
}

/**
 * Soft geographic preference for the node that runs the deploy (ZSC-194).
 * The backend falls back to any eligible node when nothing matches.
 */
export interface ManifestPlacement {
  /** ISO 3166-1 alpha-2 country code (e.g. "BR"). */
  country?: string;
  /** Region/state code within the country (e.g. "RS"). */
  region?: string;
}

// A single service (container) in a zs.yaml manifest. Maps 1:1 to the backend's
// ServiceDefinitionInput consumed by createApplication.
export interface ManifestService {
  name: string;
  image: string;
  env?: string[];
  /**
   * .env file(s) loaded at deploy time, docker-compose style. Relative paths
   * resolve from the zs.yaml directory. envFile entries are merged first, then
   * `env` overrides them; with a list, later files override earlier ones.
   * A missing file warns and is skipped; it never fails the deploy.
   */
  envFile?: string | string[];
  ports?: string[];
  volumes?: string[];
  dependsOn?: string[];
  exposed?: boolean;
  /** Overrides the image CMD (e.g. a worker process of the same image). */
  command?: string[];
}

// Parsed and validated zs.yaml manifest (multi-service application).
export interface AppManifest {
  app: string;
  ai?: ManifestAIRequirements;
  placement?: ManifestPlacement;
  /** Name of a managed database owned by the account; the deploy attaches to it. */
  database?: string;
  /** Replicas to run behind the app's URL (whole number >= 1); `zs deploy --replicas` wins over it. */
  replicas?: number;
  services: ManifestService[];
}

export type ManagedDatabaseEngine = 'POSTGRES' | 'MYSQL';

export type ManagedDatabaseStatus = 'PENDING' | 'RUNNING' | 'ERROR' | 'DELETING' | 'DELETED';

export type ManagedDatabaseReplicaRole = 'PRIMARY' | 'REPLICA';

export type ManagedDatabaseReplicaStatus =
  | 'PROVISIONING'
  | 'SYNCING'
  | 'STREAMING'
  | 'STALE'
  | 'PROMOTED'
  | 'FAILED'
  | 'DELETED';

/** One physical copy of a managed database (primary or read replica). */
export interface ManagedDatabaseReplica {
  id: string;
  role: ManagedDatabaseReplicaRole;
  status: ManagedDatabaseReplicaStatus;
  machineId?: string | null;
  lagBytes?: number | null;
  lagSeconds?: number | null;
}

/** Owner-safe category of why replicas are pending. Never names the nodes involved. */
export type ReplicaPlacementReason =
  | 'NO_ELIGIBLE_NODE'
  | 'ONLY_OWNER_NODES'
  | 'NO_ADMITTED_PROVIDER'
  | 'PRIMARY_UNREACHABLE'
  | 'COOLDOWN_AFTER_FAILURE'
  | 'MISSING_REPLICATION_MATERIAL';

/** Replica target versus live copies (provisioning, syncing or streaming). */
export interface ReplicaPlacement {
  desired: number;
  live: number;
  pending: number;
  /** Null when nothing is pending or the platform has not checked yet. */
  reason: ReplicaPlacementReason | null;
  checkedAt: string | null;
}

/** Platform-provisioned database (Fase 2). Credentials never appear on this type. */
export type ManagedDatabaseDumpExportStatus =
  | 'PENDING'
  | 'UPLOADING'
  | 'READY'
  | 'DOWNLOADING'
  | 'DOWNLOADED'
  | 'FAILED';

export interface ManagedDatabaseDumpExport {
  id: string;
  status: ManagedDatabaseDumpExportStatus;
  engine: ManagedDatabaseEngine;
  sizeBytes?: number | null;
  sha256?: string | null;
  dumpedAt?: string | null;
  expiresAt: string;
  error?: string | null;
}

export interface ManagedDatabase {
  id: string;
  name: string;
  engine: ManagedDatabaseEngine;
  version: string;
  status: ManagedDatabaseStatus;
  machineId?: string | null;
  lastDumpAt?: string | null;
  replicas: ManagedDatabaseReplica[];
  /** Absent when the backend predates it (the CLI falls back to the base fields). */
  replicaPlacement?: ReplicaPlacement;
  createdAt: string;
  updatedAt: string;
}

export type MachineStatus = 'OFFLINE' | 'REGISTERING' | 'IDLE' | 'BUSY' | 'OVERLOADED' | 'ONLINE';

export interface MachineSpecs {
  cpu: { cores: number; model: string; frequency?: string };
  memory: { total: number; available: number };
  storage: { total: number; available: number };
  os: { name: string; version: string; architecture: string };
}

export interface Machine {
  id: string;
  name: string;
  status: MachineStatus;
  specs?: MachineSpecs;
  lastHeartbeat?: string;
  agentVersion?: string;
  createdAt: string;
  // Resource limits the provider shares with applications. Null means no limit.
  sharedVCpu?: number | null;
  sharedMemoryMb?: number | null;
  sharedStorageMb?: number | null;
}

export interface ApplicationVolume {
  id: string;
  applicationId: string;
  name: string;
  mountPath: string;
  serviceName: string;
  nodeId?: string;
  lastSnapshotAt?: string;
  lastSnapshotKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RegistryCredential {
  registryHost: string;
  username: string;
  // Last 4 chars of the token, for display only. Null for credentials saved
  // before this field existed, or for tokens shorter than 8 chars.
  tokenHint?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface VaultVersion {
  version: number;
  createdAt: string;
}

export interface VaultGrant {
  applicationId: string;
  envName: string;
  versionLabel: 'current' | 'previous';
  createdAt: string;
}

// Metadata only: the vault API never returns a value or a hint of one.
export interface VaultSecret {
  name: string;
  currentVersion: number;
  versions: VaultVersion[];
  grants: VaultGrant[];
  updatedAt: string;
}

export interface VaultAuditEvent {
  id: string;
  secretName: string;
  action: string;
  version?: number | null;
  actorUserId?: string | null;
  actorMachineId?: string | null;
  applicationId?: string | null;
  createdAt: string;
}

export interface AppSecret {
  key: string;
  // Last 4 chars of the value, for display only. The API is write-only: the
  // value itself is never returned. Null for very short values.
  hint?: string | null;
  updatedAt?: string;
}

export interface DnsInstruction {
  recordType: 'TXT' | 'CNAME' | 'A';
  name: string;
  value: string;
}

export type CustomDomainStatus = 'PENDING' | 'VERIFIED' | 'ACTIVE' | 'FAILED';

export interface CustomDomain {
  id: string;
  domain: string;
  applicationId: string;
  status: CustomDomainStatus;
  dnsInstructions: DnsInstruction[];
  verifiedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type ManagedInferenceServiceStatus =
  | 'PROVISIONING'
  | 'DOWNLOADING'
  | 'DOWNLOADED'
  | 'RUNNING'
  | 'ERROR'
  | 'DELETING'
  | 'DELETED';

/** One entry of the curated AI model catalog (AIaaS, Sprint 20). */
export interface AiModel {
  id: string;
  name: string;
  hfRepo: string;
  hfFile: string;
  sizeBytes: number;
  minVramMb: number;
  contextTokens: number;
  license: string;
  /** Subset of cuda|rocm|cpu the model can be served on. */
  supportedBackends: string[];
  /** Admin-vetted models are the public showcase; false for HF specs auto-registered on demand (ZSC-210). */
  curated: boolean;
}

/** Hugging Face GGUF repo summary (discovery, ZSC-210). */
export interface HfModelSummary {
  repoId: string;
  downloads: number;
  likes: number;
  license?: string | null;
}

/** Root-level GGUF file of a Hugging Face repo; `recommended` marks the platform default pick (ZSC-210). */
export interface HfModelFile {
  file: string;
  sizeBytes: number;
  recommended: boolean;
}

/** Write-only API token metadata: the token value never appears on this type. */
export interface InferenceServiceToken {
  id: string;
  label: string;
  hint: string;
  createdAt: string;
}

/** Platform-managed LLM inference service (llama-server on a community node). */
export interface ManagedInferenceService {
  id: string;
  name: string;
  modelId: string;
  model?: AiModel | null;
  status: ManagedInferenceServiceStatus;
  machineId?: string | null;
  machine?: Machine | null;
  /** Stable public endpoint (https). Null until the service is RUNNING. */
  endpoint?: string | null;
  errorMessage?: string | null;
  /** VRAM the service may reserve (MB). Null means full GPU offload. */
  vramBudgetMb?: number | null;
  /** GPU layers derived from the budget by the backend (--n-gpu-layers). */
  gpuLayers?: number | null;
  tokens: InferenceServiceToken[];
  createdAt: string;
  updatedAt: string;
}

/** createInferenceService payload: the ONLY response that ever carries a token value. */
export interface CreateInferenceServicePayload {
  service: ManagedInferenceService;
  initialToken: string;
}

/** addInferenceServiceToken payload: carries the new token value, shown once. */
export interface AddInferenceServiceTokenPayload extends InferenceServiceToken {
  token: string;
}

export type ManagedStorageStatus = 'PENDING' | 'RUNNING' | 'ERROR' | 'DELETING' | 'DELETED';
export type ManagedStorageAccessKeyStatus = 'ACTIVE' | 'REVOKED';
export type ManagedStorageQuotaReason = 'STORAGE' | 'EGRESS';
export type ManagedStorageReplicationState =
  | 'DISABLED'
  | 'SEEDING'
  | 'PROTECTED'
  | 'DEGRADED'
  | 'FAILING_OVER';

/** Listing view of an access key: the secret is never part of it. */
export interface ManagedStorageAccessKey {
  id: string;
  accessKeyId: string;
  label: string;
  status: ManagedStorageAccessKeyStatus;
  createdAt: string;
  revokedAt?: string | null;
}

/** The only shape that carries a secret; the backend returns it once. */
export interface ManagedStorageCreatedAccessKey {
  id: string;
  accessKeyId: string;
  secretAccessKey: string;
  label: string;
  createdAt: string;
}

export interface ManagedStorageReplication {
  state: ManagedStorageReplicationState;
  rpoSeconds: number;
  lastSyncedAt?: string | null;
  lagSeconds?: number | null;
}

/** Every figure is null until the hosting node reports: null means unknown, never zero. */
export interface ManagedStorageUsage {
  storedGb?: number | null;
  storedPercent?: number | null;
  egressGb?: number | null;
  egressPercent?: number | null;
  egressPeriodStart?: string | null;
  reportedAt?: string | null;
  monitored: boolean;
  writesBlockEnforced: boolean;
}

/** Platform-provisioned S3-compatible object storage (EPIC-20). */
export interface ManagedStorage {
  id: string;
  name: string;
  status: ManagedStorageStatus;
  quotaGb: number;
  egressQuotaGb: number;
  quotaExceeded: boolean;
  quotaExceededReason?: ManagedStorageQuotaReason | null;
  usage: ManagedStorageUsage;
  endpoint: string;
  region: string;
  accessKeys: ManagedStorageAccessKey[];
  replication: ManagedStorageReplication;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedManagedStorage {
  storage: ManagedStorage;
  accessKey: ManagedStorageCreatedAccessKey;
}

export interface ManagedStorageUsageDay {
  day: string;
  storageGbHours: number;
  measuredHours: number;
  avgStoredGb?: number | null;
  egressGb: number;
}

export interface ManagedStorageUsageSeries {
  storageId: string;
  periodStart: string;
  periodEnd: string;
  storageGbHours: number;
  measuredHours: number;
  egressGb: number;
  billed: boolean;
  days: ManagedStorageUsageDay[];
}
