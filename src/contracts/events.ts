// GENERATED — do not edit. Source: workos-platform/contracts (run `npm run contracts:sync` there).
/**
 * Real-time and domain events. The backend emits row changes on the tables below through
 * Supabase Realtime (Postgres logical replication). Both apps subscribe and invalidate the
 * matching cached resources, so a change made in one app is reflected in the other.
 */

/** Realtime-published tables (schema `app`) → resources the apps must refresh. */
export const REALTIME_TABLES: Record<string, readonly string[]> = {
  profiles: ["people", "users", "session"],
  role_grants: ["people", "users", "session"],
  role_permissions: ["session", "rolePermissions"],
  clients: ["clients"],
  contacts: ["clients"],
  leads: ["leads"],
  deals: ["deals"],
  pipeline_stages: ["pipelineStages"],
  projects: ["projects"],
  tasks: ["tasks"],
  invoices: ["invoices", "receivables"],
  payments: ["invoices", "receivables"],
  expenses: ["expenses"],
  journal_entries: ["journal", "ledgerAccounts", "cashFlow"],
  financial_periods: ["periods"],
  proposals: ["proposals"],
  service_packages: ["packages"],
  subscriptions: ["subscriptions"],
  campaigns: ["campaigns"],
  content_items: ["content"],
  meetings: ["meetings"],
  messages: ["threads", "messages"],
  documents: ["documents"],
  systems: ["systems"],
  incidents: ["incidents", "platformMeta"],
  deployments: ["deployments"],
  tickets: ["tickets"],
  workflows: ["workflows"],
  workflow_runs: ["workflowRuns", "workflows"],
  integrations: ["integrations"],
  notifications: ["notifications"],
  approvals: ["approvals"],
  feature_flags: ["flags"],
  app_config: ["config", "platformMeta"],
  admin_requests: ["adminRequests"],
  email_identities: ["identities"],
};

/** Domain event names written to app.activity_events / app.audit_events `action`. */
export const DOMAIN_EVENTS = [
  "user.invited", "user.suspended", "user.reactivated", "user.deactivated", "user.offboarding_started",
  "grant.requested", "grant.applied", "grant.revoked",
  "client.created", "client.updated", "client.archived", "client.restored", "client.merged", "client.owner_transferred",
  "lead.created", "lead.converted", "lead.merged", "deal.created", "deal.stage_moved",
  "project.created", "project.updated", "task.created", "task.updated", "task.completed",
  "invoice.created", "invoice.issued", "invoice.voided", "payment.recorded", "expense.submitted", "expense.approved", "expense.rejected",
  "journal.posted", "journal.reversed", "period.closed",
  "incident.declared", "incident.resolved", "deployment.recorded",
  "workflow.enabled", "workflow.disabled", "workflow_run.retried", "approval.decided",
  "integration.revoked", "flag.changed", "config.changed", "document.uploaded", "document.shared",
] as const;
export type DomainEvent = (typeof DOMAIN_EVENTS)[number];
