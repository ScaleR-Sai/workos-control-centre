/**
 * Shared data contracts for the Scale-R WorkOSystem Control Centre.
 * These types are intended to be mirrored by the main WorkOSystem app and the
 * future backend. Keep them provider-agnostic (no Supabase/Base44 specifics).
 */

/** Every value read from a backend carries its provenance. */
export type DataSource =
  | { kind: "unconnected"; reason: string } // no backend wired yet
  | { kind: "live"; provider: string; fetchedAt: string }
  | { kind: "manual"; enteredBy: string; enteredAt: string } // human-entered, not monitored
  | { kind: "stale"; provider: string; lastFetchedAt: string };

export type Result<T> =
  | { ok: true; data: T; source: DataSource }
  | { ok: false; error: ServiceError };

export type ServiceError = {
  code: "unconnected" | "forbidden" | "not_found" | "conflict" | "validation" | "provider_unavailable" | "unknown";
  message: string;
  /** Backend-generated correlation id for audit/investigation. */
  correlationId?: string;
};

export type Health = "operational" | "degraded" | "outage" | "unknown";

/** Provisional role keys carried over from the previous system (discovery input only). */
export type RoleKey =
  | "admin"
  | "c_suite"
  | "finance_ops_director"
  | "technical_lead"
  | "employee"
  | "intern"
  | "client";

export type Permission =
  | "users.read" | "users.invite" | "users.suspend" | "users.roles.assign"
  | "clients.read" | "clients.manage" | "clients.sensitive.read"
  | "projects.read" | "projects.manage"
  | "finance.read" | "finance.approve" | "finance.period.close"
  | "planning.read" | "planning.manage"
  | "commercial.read" | "commercial.manage"
  | "database.read" | "database.restore" | "database.export"
  | "integrations.read" | "integrations.manage" | "integrations.revoke"
  | "automations.read" | "automations.manage" | "automations.retry"
  | "ai.read" | "ai.manage"
  | "security.read" | "audit.read"
  | "monitoring.read" | "deployments.approve"
  | "config.read" | "config.manage" | "flags.manage";

export type AccountStatus = "invited" | "active" | "suspended" | "deactivated" | "expiring";

export type EmailIdentity = {
  address: string;
  verified: boolean;
  primary: boolean;
  /** A legacy or recovery address does not imply a login method. */
  usage: "login" | "recovery" | "legacy" | "contact";
};

export type User = {
  id: string;
  name: string;
  emails: EmailIdentity[];
  status: AccountStatus;
  roles: RoleKey[];
  teamIds: string[];
  accessExpiresAt?: string;
  lastActiveAt?: string;
  onboarding: "not_started" | "in_progress" | "complete";
};

export type Grant = {
  role: RoleKey;
  /** Temporary access: grant stops applying after this ISO time. */
  expiresAt?: string;
  /** Resource scope, e.g. a client id; omitted = organisation-wide. */
  scope?: string;
};

export type AuditEvent = {
  id: string;
  at: string;
  actorId: string;
  action: string;
  target: { type: string; id: string };
  before?: unknown;
  after?: unknown;
  reason?: string;
  /** Server-generated; the client never creates audit records. */
  serverSignature: string;
};

export type AutomationExecution = {
  id: string;
  automationId: string;
  version: number;
  trigger: { type: string; eventId: string };
  status: "queued" | "running" | "succeeded" | "partial" | "failed" | "needs_human" | "cancelled";
  idempotencyKey: string;
  affectedRecords: { type: string; id: string }[];
  steps: { action: string; status: "ok" | "failed" | "skipped"; error?: string }[];
  retrySafe: boolean;
  startedAt: string;
  durationMs?: number;
};

export type Integration = {
  id: string;
  provider: string;
  ownerId: string;
  status: "connected" | "expiring" | "failed" | "revoked";
  scopes: string[];
  /** Metadata only — credential values never reach the browser. */
  credentialExpiresAt?: string;
  lastSuccessfulSyncAt?: string;
  dependentModules: string[];
};
