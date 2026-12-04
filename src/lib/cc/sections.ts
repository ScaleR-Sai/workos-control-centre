import {
  Activity, Bot, Building2, CreditCard, Database, Flag, FolderKanban, KeyRound,
  Landmark, Mail, Plug, ShieldCheck, Target, Users, UsersRound, Workflow, Bell, type LucideIcon,
} from "lucide-react";

export type SectionGroup = "business" | "technical" | "governance";

export type Module = {
  title: string;
  description: string;
  /** What the admin can inspect or do here. */
  capabilities: string[];
  /** Sensitive actions this module exposes (rendered with safeguards). */
  actions?: { label: string; permission: string; destructive?: boolean; approval?: boolean }[];
};

export type Section = {
  slug: string;
  title: string;
  group: SectionGroup;
  icon: LucideIcon;
  summary: string;
  modules: Module[];
  /** Effects on the everyday WorkOSystem app. */
  mainAppEffects: string[];
  edgeCases: string[];
  backend: string[];
};

export const GROUP_LABELS: Record<SectionGroup, string> = {
  business: "Business administration",
  technical: "Technical administration",
  governance: "Governance & safety",
};

export const SECTIONS: Section[] = [
  {
    slug: "users", title: "Users & identity", group: "governance", icon: Users,
    summary: "Directory, invitations, account lifecycle, sessions, ownership handover and identity linking.",
    modules: [],
    mainAppEffects: ["Suspension ends active WorkOSystem sessions and blocks future sign-in.", "Role changes update permissions in every WorkOSystem module.", "Deactivation triggers ownership handover for records the person owns."],
    edgeCases: ["Duplicate or mis-addressed invitations", "Existing user invited again", "Changed primary email", "Leaver who still owns records", "Temporary staff with expiring access"],
    backend: ["GET /users", "POST /users/:id/suspend", "POST /invitations", "POST /users/:id/handover", "GET /users/:id/sessions"],
  },
  {
    slug: "access", title: "Roles & permissions", group: "governance", icon: KeyRound,
    summary: "Provisional role model, permission matrix and an explainer for why someone can or cannot act.",
    modules: [],
    mainAppEffects: ["The same permission keys gate actions in WorkOSystem; the backend enforces both."],
    edgeCases: ["Expired temporary grants", "Scoped grants on another client", "Approving your own request"],
    backend: ["GET /roles", "GET /permissions/explain?user=&permission=", "POST /grants (requires second approver)"],
  },
  {
    slug: "clients", title: "Clients", group: "business", icon: Building2,
    summary: "Client directory, status, ownership, relationship health and sensitive-record access history.",
    modules: [
      { title: "Client directory", description: "Every client account with status and owner.", capabilities: ["Search and filter by status, owner and plan", "Relationship health indicators from real activity", "Account history timeline"] },
      { title: "Record administration", description: "Correct, archive or restore client records.", capabilities: ["Archive with restore window", "Merge duplicate client records", "Reassign ownership"], actions: [{ label: "Archive client", permission: "clients.manage", destructive: true }, { label: "Reassign owner", permission: "clients.manage" }] },
      { title: "Sensitive access history", description: "Who viewed or exported protected client data.", capabilities: ["Per-record access log", "Export events", "Access by AI agents"] },
    ],
    mainAppEffects: ["Archived clients disappear from WorkOSystem pickers but keep history.", "Ownership changes reassign notifications and tasks."],
    edgeCases: ["Client portal users still signed in after archive", "Owner leaves the company", "Duplicate clients from imports"],
    backend: ["GET /clients", "POST /clients/:id/archive", "POST /clients/:id/restore", "GET /clients/:id/access-log"],
  },
  {
    slug: "projects", title: "Projects & work", group: "business", icon: FolderKanban,
    summary: "Company-wide project status, workload, overdue and blocked work, escalations and recovery.",
    modules: [
      { title: "Portfolio overview", description: "All projects across clients and teams.", capabilities: ["Status, owner and due date", "Overdue and blocked work queues", "Workload by person and team"] },
      { title: "Escalations", description: "Work that needs leadership attention.", capabilities: ["Escalation queue with owner and age", "Linked blockers and dependencies"] },
      { title: "Ownership & recovery", description: "Reassign, archive or recover projects.", capabilities: ["Bulk ownership reassignment", "Archive with recovery window"], actions: [{ label: "Reassign project owner", permission: "projects.manage" }, { label: "Archive project", permission: "projects.manage", destructive: true }] },
    ],
    mainAppEffects: ["Reassignment moves tasks, reminders and approvals to the new owner in WorkOSystem."],
    edgeCases: ["Owner deactivated mid-project", "Archived project with running automations"],
    backend: ["GET /projects?status=", "GET /workload", "POST /projects/:id/reassign"],
  },
  {
    slug: "finance", title: "Finance administration", group: "business", icon: Landmark,
    summary: "Approval queues, transaction history, reconciliation warnings, journal integrity and period controls.",
    modules: [
      { title: "Approval queues", description: "Spend, invoice and journal approvals.", capabilities: ["Queue by approver and amount", "Separation of duties: initiators cannot approve"], actions: [{ label: "Approve item", permission: "finance.approve", approval: true }] },
      { title: "Integrity monitoring", description: "Journal and reconciliation checks.", capabilities: ["Unbalanced journal detection", "Unreconciled transaction warnings", "Audit records per entry"] },
      { title: "Period controls", description: "Open and close financial periods.", capabilities: ["Close period with second approver", "Reopen with recorded reason"], actions: [{ label: "Close financial period", permission: "finance.period.close", destructive: true, approval: true }] },
    ],
    mainAppEffects: ["Closed periods lock posting in WorkOSystem finance views."],
    edgeCases: ["Admin without finance permission must see totals redacted", "Posting into a closed period"],
    backend: ["GET /finance/approvals", "GET /finance/integrity", "POST /finance/periods/:id/close"],
  },
  {
    slug: "planning", title: "Company planning", group: "business", icon: Target,
    summary: "Strategic objectives, initiatives, department plans, ownership and review cadence.",
    modules: [
      { title: "Objectives", description: "Company-level objectives and key results.", capabilities: ["Owner and accountability", "Progress from linked work, not manual sliders"] },
      { title: "Initiatives & department plans", description: "Plans that roll up into objectives.", capabilities: ["Department plan tree", "Review history and decisions"] },
    ],
    mainAppEffects: ["Objectives appear on WorkOSystem team dashboards."],
    edgeCases: ["Objective owner leaves", "Plan linked to archived projects"],
    backend: ["GET /objectives", "GET /plans"],
  },
  {
    slug: "commercial", title: "Plans & subscriptions", group: "business", icon: CreditCard,
    summary: "Service packages, subscription plans, entitlements, client subscriptions and renewals.",
    modules: [
      { title: "Catalogue", description: "Service packages and subscription plans.", capabilities: ["Versioned plans", "Entitlements per plan"], actions: [{ label: "Publish plan version", permission: "commercial.manage", approval: true }] },
      { title: "Client subscriptions", description: "Renewals, cancellations and billing state.", capabilities: ["Renewal calendar", "Cancellation and grace states", "Billing administration via provider"] },
    ],
    mainAppEffects: ["Entitlements switch WorkOSystem features on or off per client."],
    edgeCases: ["Plan change mid-billing cycle", "Payment provider unavailable"],
    backend: ["GET /plans", "GET /subscriptions", "POST /subscriptions/:id/change"],
  },
  {
    slug: "teams", title: "Team administration", group: "business", icon: UsersRound,
    summary: "Team structure, responsibilities, onboarding, offboarding and handover oversight.",
    modules: [
      { title: "Structure", description: "Teams, leads and responsibilities.", capabilities: ["Team tree", "Responsibility matrix"] },
      { title: "On/offboarding", description: "Checklists with access changes.", capabilities: ["Onboarding progress", "Offboarding: revoke access, transfer ownership"], actions: [{ label: "Start offboarding", permission: "users.suspend", destructive: true }] },
    ],
    mainAppEffects: ["Team membership drives WorkOSystem assignment and visibility."],
    edgeCases: ["Offboarding with unfinished handover", "Temporary staff expiry"],
    backend: ["GET /teams", "POST /offboarding"],
  },
  {
    slug: "automation", title: "Automation control", group: "technical", icon: Workflow,
    summary: "Catalogue, versions, triggers, executions, failures, safe retries and approval queues.",
    modules: [],
    mainAppEffects: ["Disabling an automation pauses every WorkOSystem module that relies on it."],
    edgeCases: ["Automation ran twice", "Retry loops", "Partial success"],
    backend: ["GET /automations", "GET /executions", "POST /executions/:id/retry (idempotent)"],
  },
  {
    slug: "ai", title: "AI operations", group: "technical", icon: Bot,
    summary: "Models, agents, tool permissions, execution history, approvals, usage, cost and evaluations.",
    modules: [
      { title: "Agents", description: "What each agent is allowed to do.", capabilities: ["Owner and version history", "Tool permissions — never beyond the invoking user's", "High-impact actions require approval"], actions: [{ label: "Disable agent", permission: "ai.manage", destructive: true }] },
      { title: "Models", description: "Configured models and changes.", capabilities: ["Model configuration metadata", "Model change history", "Evaluation results"] },
      { title: "Usage & cost", description: "Spend by agent, model and module.", capabilities: ["Usage tracking", "Cost alerts"] },
      { title: "Execution history", description: "Agent runs with redacted logs.", capabilities: ["Failed executions", "Personal data redaction in logs"] },
    ],
    mainAppEffects: ["Disabling an agent removes its actions from WorkOSystem."],
    edgeCases: ["Agent attempts an action its user cannot perform", "Model deprecated by provider"],
    backend: ["GET /ai/agents", "GET /ai/executions", "GET /ai/usage"],
  },
  {
    slug: "integrations", title: "APIs & integrations", group: "technical", icon: Plug,
    summary: "API catalogue, usage, rate limits, connection health, sync history, scopes and dependencies.",
    modules: [
      { title: "Integration catalogue", description: "Every connected provider.", capabilities: ["Health and last successful sync", "Permission scopes", "Credential expiry metadata (never values)", "Dependent modules"], actions: [{ label: "Revoke integration", permission: "integrations.revoke", destructive: true }, { label: "Rotate credential", permission: "integrations.manage" }] },
      { title: "API catalogue", description: "Internal API endpoints and contracts.", capabilities: ["Endpoint documentation", "Usage and rate limits", "Request failures"] },
    ],
    mainAppEffects: ["Revoking an integration disables dependent WorkOSystem workflows and shows users why."],
    edgeCases: ["Provider changes its API", "Provider returns inconsistent data", "Credential expires overnight"],
    backend: ["GET /integrations", "POST /integrations/:id/revoke", "POST /integrations/:id/rotate"],
  },
  {
    slug: "database", title: "Database & data", group: "technical", icon: Database,
    summary: "Data model catalogue, migrations, backups, restore history, retention, archival and exports.",
    modules: [
      { title: "Data model", description: "Entities, relationships and record counts.", capabilities: ["Schema inspection (read-only)", "Relationship map", "Migration history"] },
      { title: "Backups & restore", description: "Backup status and restore history.", capabilities: ["Only real provider backup records", "Restore requires a second approver and impact review"], actions: [{ label: "Restore from backup", permission: "database.restore", destructive: true, approval: true }] },
      { title: "Retention & export", description: "Retention policy, archival and exports.", capabilities: ["Retention rules per entity", "Audited exports"], actions: [{ label: "Export dataset", permission: "database.export" }] },
    ],
    mainAppEffects: ["A restore affects both apps; WorkOSystem shows a maintenance notice during it."],
    edgeCases: ["Failed migration", "Incomplete restoration", "Failed backup"],
    backend: ["GET /db/schema", "GET /db/backups", "POST /db/restore (two-person)"],
  },
  {
    slug: "monitoring", title: "Monitoring & releases", group: "technical", icon: Activity,
    summary: "Registered systems, service health, incidents, deployments, QA sessions and rollbacks.",
    modules: [
      { title: "Service health", description: "Monitored vs manually entered status, clearly separated.", capabilities: ["Registered systems", "Monitoring alerts", "Stale data detection"] },
      { title: "Incidents", description: "Severity, timeline, owner and resolution.", capabilities: ["Incident timeline", "Investigation notes", "Escalation"], actions: [{ label: "Declare incident", permission: "monitoring.read" }] },
      { title: "Deployments", description: "Release history and approvals.", capabilities: ["Environment information", "QA sessions and test results", "Rollback information"], actions: [{ label: "Approve release", permission: "deployments.approve", approval: true }] },
    ],
    mainAppEffects: ["Active incidents can show a status banner in WorkOSystem."],
    edgeCases: ["Partial deployment", "Missing monitoring data shown as unknown, not healthy"],
    backend: ["GET /systems", "GET /incidents", "GET /deployments"],
  },
  {
    slug: "security", title: "Security & audit", group: "governance", icon: ShieldCheck,
    summary: "Access history, authentication events, sessions, suspicious activity and the audit trail.",
    modules: [
      { title: "Audit trail", description: "Server-generated, tamper-resistant records.", capabilities: ["Filter by actor, action and target", "Admins cannot erase their own history", "Before/after values"] },
      { title: "Authentication & sessions", description: "Sign-ins and active sessions.", capabilities: ["Authentication events", "Session revocation"], actions: [{ label: "Revoke all sessions", permission: "users.suspend", destructive: true }] },
      { title: "Investigations", description: "Suspicious activity and incidents.", capabilities: ["Alert triage", "Export and deletion events", "Role and permission changes"] },
    ],
    mainAppEffects: ["Session revocation signs the person out of WorkOSystem immediately."],
    edgeCases: ["Administrator misuse", "Incomplete audit records", "Unauthorized access attempts"],
    backend: ["GET /audit", "GET /auth/events", "DELETE /sessions/:id"],
  },
  {
    slug: "identities", title: "Connected identities", group: "governance", icon: Mail,
    summary: "Connected mailboxes and identities: metadata, scopes, failures, expiry and revocation.",
    modules: [
      { title: "Connections", description: "Metadata only — mailbox content stays private.", capabilities: ["Provider, verified address, status", "Scopes and token expiry metadata", "Connection failures"], actions: [{ label: "Revoke connection", permission: "integrations.revoke", destructive: true }] },
      { title: "Recovery", description: "Controlled, verified recovery.", capabilities: ["Recovery status", "Verified ownership before linking"] },
    ],
    mainAppEffects: ["Revoking a mailbox stops WorkOSystem syncing it and notifies its owner."],
    edgeCases: ["Managing metadata never grants reading the mailbox", "Legacy addresses"],
    backend: ["GET /identities", "POST /identities/:id/revoke"],
  },
  {
    slug: "notifications", title: "Notifications & activity", group: "governance", icon: Bell,
    summary: "Administrative alerts, grouping, priority, deduplication, escalation and delivery history.",
    modules: [
      { title: "Notification centre", description: "Alerts across security, automation, integrations and business events.", capabilities: ["Read/unread, grouping and priority", "Deduplication", "Escalation"] },
      { title: "Policies", description: "Who gets what, how.", capabilities: ["Notification preferences", "Delivery history"], actions: [{ label: "Change notification policy", permission: "config.manage" }] },
      { title: "Activity feed", description: "Administrative activity with links to records.", capabilities: ["Filter by area and actor"] },
    ],
    mainAppEffects: ["Policy changes alter what WorkOSystem users receive."],
    edgeCases: ["Repeated events", "Alert storms"],
    backend: ["GET /notifications", "PATCH /notification-policies"],
  },
  {
    slug: "configuration", title: "Configuration & flags", group: "technical", icon: Flag,
    summary: "Company and app settings, feature flags, environments, retention and branding.",
    modules: [
      { title: "Company & application settings", description: "Validated, audited, reversible.", capabilities: ["Impact description before saving", "Version history with rollback"], actions: [{ label: "Change company setting", permission: "config.manage" }] },
      { title: "Feature flags", description: "Consistent across both apps.", capabilities: ["Per-environment and per-client targeting", "Change history"], actions: [{ label: "Toggle feature flag", permission: "flags.manage", approval: true }] },
      { title: "Environments", description: "Environment metadata.", capabilities: ["Versions and configuration drift"] },
    ],
    mainAppEffects: ["Flags and settings apply to WorkOSystem on next load."],
    edgeCases: ["Concurrent changes by two admins", "Invalid configuration"],
    backend: ["GET /config", "PATCH /config (with version for conflict detection)", "GET /flags"],
  },
];

export const sectionBySlug = (slug: string) => SECTIONS.find((s) => s.slug === slug);
