// GENERATED — do not edit. Source: workos-platform/contracts (run `npm run contracts:sync` there).
/**
 * Domain models shared by WorkOSystem, the Control Centre and the backend API views.
 * Field names match the camelCase columns of the `public.*` API views exactly.
 * Money is integer minor units + ISO currency. Dates are ISO-8601 strings.
 */
import type { Grant, RoleKey } from "./access";

export type ID = string;
export type ISODate = string;
export const CURRENCIES = ["ZAR", "USD", "EUR", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];
export interface Money { amountMinor: number; currency: Currency }

// ── People & identity ─────────────────────────────────────────────────────────
export type AccountStatus = "invited" | "active" | "offboarding" | "suspended" | "deactivated";
export interface Person {
  id: ID; name: string; initials: string; title: string; email: string;
  accountStatus: AccountStatus; availability: "available" | "away";
  primaryRole: RoleKey | null; grants: Grant[]; teamIds: ID[];
  capacityHours: number; allocatedHours: number; timezone: string;
  accessExpiresAt: ISODate | null; lastActiveAt: ISODate | null;
  onboarding: "not_started" | "in_progress" | "complete";
}
export interface Team { id: ID; name: string; leadId: ID | null; memberIds: ID[] }

export type IdentityKind = "personal" | "scale_r" | "legacy_scale_r" | "domain" | "recovery";
/** One person may hold several addresses. Holding an address never grants sign-in or mailbox access by itself. */
export interface EmailIdentity {
  id: ID; personId: ID; address: string; kind: IdentityKind; verified: boolean; canSignIn: boolean;
  primary: boolean; sendAs: boolean; mailbox: "none" | "not_connected" | "connected" | "revoked";
}

// ── Revenue ───────────────────────────────────────────────────────────────────
export interface PipelineStage { id: ID; order: number; label: string; probability: number | null; isWon: boolean; isLost: boolean; verified: boolean }
export interface Deal { id: ID; title: string; clientId: ID | null; leadId: ID | null; stageId: ID; ownerId: ID; value: Money; probability: number | null; nextFollowUp: ISODate | null; updatedAt: ISODate; source: string; version: number }
export interface DealTransition { id: ID; dealId: ID; fromStageId: ID | null; toStageId: ID; at: ISODate; actorId: ID }
export interface Lead { id: ID; name: string; company: string; email: string; source: string; status: "new" | "qualifying" | "converted" | "disqualified"; ownerId: ID; createdAt: ISODate; convertedClientId: ID | null; possibleDuplicateOf: ID | null }
export interface Contact { id: ID; name: string; role: string; emails: string[]; phone: string | null; primary: boolean }
export interface Client {
  id: ID; name: string; industry: string; status: "active" | "onboarding" | "at_risk" | "paused" | "archived";
  /** Null (redacted) for callers without finance.read. */
  ownerId: ID; contacts: Contact[]; lifetimeValue: Money | null; outstanding: Money | null; lastActivity: ISODate | null;
  nextFollowUp: ISODate | null; health: number | null; tags: string[]; possibleDuplicateOf: ID | null; version: number;
}
export interface ClientNote { id: ID; clientId: ID; body: string; authorId: ID; at: ISODate }

// ── Delivery ──────────────────────────────────────────────────────────────────
export type Health = "on_track" | "at_risk" | "off_track" | "done";
export interface Milestone { id: ID; title: string; due: ISODate; done: boolean }
export interface Project {
  id: ID; name: string; clientId: ID; ownerId: ID; status: "planning" | "active" | "on_hold" | "completed" | "handover";
  health: Health; progress: number; start: ISODate; due: ISODate; budget: Money | null; spent: Money | null; teamIds: ID[];
  milestones: Milestone[]; risks: string[]; version: number;
}
export type TaskState = "todo" | "in_progress" | "blocked" | "awaiting_external" | "in_review" | "done";
export interface Task {
  id: ID; title: string; projectId: ID | null; assigneeId: ID; state: TaskState; priority: "urgent" | "high" | "medium" | "low";
  due: ISODate | null; estimateH: number | null; actualH: number; blockedReason: string | null; awaitingFrom: string | null;
  recurring: string | null; requiresApproval: boolean; subtasks: { done: number; total: number }; version: number;
}

// ── Finance ───────────────────────────────────────────────────────────────────
export type TxnStatus = "draft" | "pending" | "partially_paid" | "paid" | "overdue" | "void" | "refunded";
export interface Invoice { id: ID; number: string; clientId: ID; issued: ISODate | null; due: ISODate; total: Money; paid: Money; status: TxnStatus; version: number }
export interface Payment { id: ID; invoiceId: ID; amount: Money; receivedOn: ISODate; reference: string; recordedBy: ID }
export interface Expense { id: ID; description: string; category: string; amount: Money; date: ISODate; status: "pending_approval" | "approved" | "paid" | "rejected"; submittedBy: ID; decidedBy: ID | null }
export type AccountType = "asset" | "liability" | "equity" | "income" | "expense";
/** `balance` is null (redacted) for callers without finance.read. */
export interface LedgerAccount { code: string; name: string; type: AccountType; balance: Money | null }
export interface JournalLine { account: string; debitMinor: number; creditMinor: number }
export interface JournalEntry { id: ID; date: ISODate; memo: string; lines: JournalLine[]; postedBy: ID; source: "manual" | "invoice" | "payment" | "expense" | "reversal"; currency: Currency; reversesId: ID | null }
export interface FinancialPeriod { id: ID; label: string; startsOn: ISODate; endsOn: ISODate; status: "open" | "closed"; closedBy: ID | null; closedAt: ISODate | null }
export interface CashFlowMonth { month: string; inflowMinor: number; outflowMinor: number; currency: Currency }

// ── Planning & commercial ─────────────────────────────────────────────────────
export interface Objective { id: ID; title: string; level: "company" | "department" | "initiative"; ownerId: ID; progress: number; period: string; measures: { label: string; current: number; target: number; unit: string }[]; nextReview: ISODate | null; parentId: ID | null }
export interface ServicePackage { id: ID; name: string; kind: "service" | "package" | "subscription"; price: Money | null; interval: "once" | "month" | "year" | null; entitlements: string[]; activeClients: number; pricingVerified: boolean; version: number }
export interface Subscription { id: ID; clientId: ID; packageId: ID; status: "active" | "trial" | "past_due" | "cancelling" | "cancelled"; renews: ISODate | null; mrr: Money }
export interface Proposal { id: ID; title: string; clientId: ID; version: number; status: "draft" | "internal_review" | "sent" | "approved" | "declined" | "converted"; value: Money; updatedAt: ISODate; ownerId: ID; expires: ISODate | null }
export interface Campaign { id: ID; name: string; channel: string; status: "planning" | "in_approval" | "scheduled" | "live" | "completed"; budget: Money; spent: Money; ownerId: ID; start: ISODate; end: ISODate; performanceSource: "manual" | "none" }
export interface ContentItem { id: ID; title: string; type: string; status: "idea" | "drafting" | "in_review" | "approved" | "scheduled" | "published"; ownerId: ID; publishOn: ISODate | null; campaignId: ID | null }

// ── Collaboration & knowledge ─────────────────────────────────────────────────
export interface Meeting { id: ID; title: string; start: ISODate; end: ISODate; participantIds: ID[]; externalParticipants: string[]; clientId: ID | null; projectId: ID | null; agendaReady: boolean; actionItems: number; location: string }
export interface MessageThread { id: ID; subject: string; participants: ID[]; lastMessage: string | null; lastAt: ISODate | null; unread: number; relatedTo: string | null }
export interface Message { id: ID; threadId: ID; authorId: ID; body: string; at: ISODate }
export interface DocumentRecord {
  id: ID; title: string; category: string; tags: string[]; version: string; ownerId: ID; updatedAt: ISODate;
  status: "draft" | "in_approval" | "approved" | "expired" | "archived"; expires: ISODate | null;
  access: "company" | "restricted" | "client_shared"; clientId: ID | null; projectId: ID | null; storagePath: string | null; legalHold: boolean;
}

// ── Operations & support ──────────────────────────────────────────────────────
export type SystemHealth = "operational" | "degraded" | "outage" | "unknown";
export interface SystemRecord { id: ID; name: string; clientId: ID | null; environment: "production" | "staging" | "internal"; statusSource: "manual" | "monitoring"; status: SystemHealth; lastChecked: ISODate | null; scope: "client" | "platform" }
export interface Incident { id: ID; title: string; systemId: ID; severity: "sev1" | "sev2" | "sev3" | "sev4"; status: "open" | "investigating" | "mitigated" | "resolved"; openedAt: ISODate; assigneeId: ID | null; resolvedAt: ISODate | null }
export interface Deployment { id: ID; systemId: ID; version: string; at: ISODate; by: ID; result: "succeeded" | "failed" | "rolled_back"; notes: string }
export interface QASession { id: ID; title: string; projectId: ID; passed: number; failed: number; blocked: number; at: ISODate }
export interface Ticket { id: ID; subject: string; clientId: ID; priority: "urgent" | "high" | "normal" | "low"; status: "new" | "open" | "waiting_client" | "escalated" | "resolved"; assigneeId: ID | null; respondBy: ISODate; openedAt: ISODate }
export interface Feedback { id: ID; clientId: ID; score: number; comment: string; at: ISODate }

// ── Automation & integrations ─────────────────────────────────────────────────
export type ExecutionStatus = "queued" | "running" | "succeeded" | "partial" | "failed" | "needs_human" | "awaiting_approval" | "skipped_duplicate" | "cancelled";
export interface Workflow { id: ID; key: string; name: string; trigger: string; module: string; ownerId: ID | null; version: number; enabled: boolean; requiresApproval: boolean; lastRun: ISODate | null; runs7d: number; failures7d: number; engine: "builtin" | "not_connected" }
export interface WorkflowRun { id: ID; workflowId: ID; at: ISODate; status: ExecutionStatus; idempotencyKey: string; detail: string; affectedRecords: { type: string; id: ID }[]; retrySafe: boolean }
export type IntegrationStatus = "not_configured" | "not_connected" | "connected" | "expiring" | "failed" | "revoked";
export interface Integration {
  id: ID; provider: string; name: string; category: string; status: IntegrationStatus; description: string;
  scopesRequired: string[]; scopesGranted: string[]; adminOnly: boolean; ownerId: ID | null;
  credentialExpiresAt: ISODate | null; lastSuccessfulSyncAt: ISODate | null; dependentModules: string[]; lastError: string | null;
}

// ── Notifications, approvals, activity, audit ────────────────────────────────
export type NotificationPriority = "critical" | "high" | "normal" | "low";
export interface AppNotification { id: ID; title: string; body: string; module: string; priority: NotificationPriority; at: ISODate; read: boolean; href: string; groupKey: string; resolved: boolean; audience: "operations" | "admin"; snoozedUntil: ISODate | null }
export interface Approval { id: ID; title: string; module: string; kind: string; requestedBy: ID; at: ISODate; amount: Money | null; href: string; status: "pending" | "approved" | "rejected" | "cancelled"; targetId: ID | null }
export interface ActivityEvent { id: ID; at: ISODate; actorId: ID | null; actorKind: "person" | "automation" | "system"; verb: string; target: string; targetType: string; targetId: ID | null; module: string }
export interface AuditEvent { id: ID; at: string; actorId: ID | null; action: string; target: { type: string; id: string }; before: unknown; after: unknown; reason: string | null; hash: string; prevHash: string | null }
export interface FeatureFlag { key: string; description: string; enabled: boolean; updatedAt: ISODate; updatedBy: ID | null }
export interface ConfigEntry { key: string; value: unknown; description: string; version: number; updatedAt: ISODate; updatedBy: ID | null }
export interface AdminRequest { id: ID; action: string; payload: Record<string, unknown>; reason: string; requestedBy: ID; requestedAt: ISODate; status: "pending" | "approved" | "rejected" | "executed" | "failed"; decidedBy: ID | null; decidedAt: ID | null; result: string | null }

export interface PlatformMeta { contractVersion: string; minClientVersion: string; environment: string; maintenance: { active: boolean; message: string | null }; activeIncidents: number; serverTime: ISODate }
