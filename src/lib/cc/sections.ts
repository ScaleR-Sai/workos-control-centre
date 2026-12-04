import {
  Activity,
  Bell,
  Bot,
  Building2,
  CreditCard,
  Database,
  FileText,
  Flag,
  FolderKanban,
  GitCompareArrows,
  KeyRound,
  Kanban,
  Landmark,
  Mail,
  Plug,
  ShieldCheck,
  Target,
  Users,
  UsersRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { ControlCentreSection, Permission } from "@/contracts";

export type SectionGroup = "business" | "technical" | "governance";

export type Section = {
  slug: ControlCentreSection;
  title: string;
  group: SectionGroup;
  icon: LucideIcon;
  summary: string;
  /** Permission needed to open the area (the backend still filters every row). */
  permission: Permission;
  /** How changes here show up in the everyday WorkOSystem app. */
  mainAppEffects: string[];
  edgeCases: string[];
  /** Backend views (read) and RPCs (write) this area uses — the real contract, not a plan. */
  contract: string[];
};

export const GROUP_LABELS: Record<SectionGroup, string> = {
  business: "Business administration",
  technical: "Technical administration",
  governance: "Governance & safety",
};

export const SECTIONS: Section[] = [
  {
    slug: "users",
    title: "Users & identity",
    group: "governance",
    icon: Users,
    permission: "users.read",
    summary: "Directory, invitations, account lifecycle, sessions and offboarding hand-over.",
    mainAppEffects: [
      "Suspension removes every permission at once and ends WorkOSystem sessions.",
      "Offboarding raises an approval to move the person's open work to someone else.",
    ],
    edgeCases: [
      "Existing account invited again (refused, not duplicated)",
      "Suspending yourself or the last administrator (refused)",
      "Temporary staff with expiring access",
    ],
    contract: [
      "people",
      "invitations",
      "identities",
      "inviteUser (server)",
      "suspend_user",
      "reactivate_user",
      "start_offboarding",
      "request_admin_action: deactivate_user",
      "syncAuthBlock / revokeSessions (server)",
    ],
  },
  {
    slug: "access",
    title: "Roles & permissions",
    group: "governance",
    icon: KeyRound,
    permission: "users.read",
    summary:
      "The live permission policy both apps enforce, grants per person, and two-person changes.",
    mainAppEffects: [
      "A policy or grant change applies in WorkOSystem on the next request — the database enforces it.",
    ],
    edgeCases: [
      "Expired temporary grants",
      "Client grants scoped to one organisation",
      "Approving your own request (refused)",
      "Removing administrators' ability to administer (refused)",
    ],
    contract: [
      "role_permissions",
      "people.grants",
      "admin_requests",
      "explain_access",
      "request_admin_action",
      "decide_admin_request",
      "cancel_admin_request",
      "revoke_role_grant",
    ],
  },
  {
    slug: "clients",
    title: "Clients",
    group: "business",
    icon: Building2,
    permission: "clients.read",
    summary: "Client directory, ownership, archive/restore and duplicate merging.",
    mainAppEffects: [
      "Archived clients leave WorkOSystem pickers but keep history; their portal access ends.",
      "Ownership changes move the client to the new owner's lists.",
    ],
    edgeCases: [
      "Archiving a client with unpaid invoices (refused)",
      "Duplicate clients from imports (merge)",
      "Finance figures redacted without finance.read",
    ],
    contract: ["clients", "archive_client", "transfer_client_owner", "merge_clients"],
  },
  {
    slug: "projects",
    title: "Projects & work",
    group: "business",
    icon: FolderKanban,
    permission: "projects.read",
    summary: "Portfolio status, overdue and blocked work, and ownership changes.",
    mainAppEffects: [
      "Reassigned tasks move to the new assignee's WorkOSystem task list immediately.",
    ],
    edgeCases: [
      "Owner deactivated mid-project",
      "Blocked tasks without a reason (refused by the backend)",
    ],
    contract: ["projects", "tasks", "upsert_project", "reassign_tasks"],
  },
  {
    slug: "finance",
    title: "Finance administration",
    group: "business",
    icon: Landmark,
    permission: "finance.read",
    summary: "Approval queue, financial periods, chart of accounts and ledger integrity.",
    mainAppEffects: [
      "Closed periods refuse postings in WorkOSystem finance.",
      "Approved expenses post to the ledger and count against project budgets.",
    ],
    edgeCases: [
      "Approving your own expense (refused)",
      "Posting into a closed period (refused)",
      "Administrators without finance.read see totals redacted",
    ],
    contract: [
      "approvals",
      "periods",
      "ledger_accounts",
      "receivables_summary",
      "decide_approval",
      "create_period",
      "request_admin_action: close_period",
      "upsert_ledger_account",
    ],
  },
  {
    slug: "planning",
    title: "Company planning",
    group: "business",
    icon: Target,
    permission: "planning.read",
    summary: "Company and team objectives with measured progress and review dates.",
    mainAppEffects: [
      "Objectives appear on WorkOSystem planning views with the same progress figure.",
    ],
    edgeCases: ["Objective owner leaves", "Progress is computed from measures, never typed in"],
    contract: ["objectives", "upsert_objective"],
  },
  {
    slug: "commercial",
    title: "Plans & subscriptions",
    group: "business",
    icon: CreditCard,
    permission: "commercial.read",
    summary: "Service packages, pricing verification, client subscriptions and renewals.",
    mainAppEffects: [
      "Packages and subscriptions appear in WorkOSystem services and client records.",
      "Renewals within 14 days notify the account owner automatically.",
    ],
    edgeCases: [
      "Unverified prices are labelled until Scale-R confirms them",
      "Billing provider not connected",
    ],
    contract: ["packages", "subscriptions", "upsert_package", "upsert_subscription"],
  },
  {
    slug: "pipeline",
    title: "Pipeline configuration",
    group: "business",
    icon: Kanban,
    permission: "pipeline.read",
    summary: "Deal stages, win probabilities and lead sources used by WorkOSystem's pipeline.",
    mainAppEffects: [
      "Stage changes reshape the WorkOSystem pipeline board and its weighted totals.",
    ],
    edgeCases: [
      "No stages configured (deal creation is refused until there are)",
      "A stage cannot be both won and lost",
    ],
    contract: [
      "pipeline_stages",
      "lead_sources",
      "upsert_pipeline_stage",
      "reorder_pipeline_stages",
      "set_lead_sources",
    ],
  },
  {
    slug: "teams",
    title: "Team administration",
    group: "business",
    icon: UsersRound,
    permission: "team.read",
    summary: "Teams, membership, capacity and allocation.",
    mainAppEffects: ["Team membership drives WorkOSystem workload and visibility."],
    edgeCases: ["People over capacity", "Offboarding with unfinished hand-over"],
    contract: ["teams", "people"],
  },
  {
    slug: "documents",
    title: "Documents & retention",
    group: "business",
    icon: FileText,
    permission: "documents.read",
    summary: "Document register, client sharing, expiry and legal hold.",
    mainAppEffects: [
      "Client-shared, approved documents appear in the client portal.",
      "Expired documents are flagged automatically.",
    ],
    edgeCases: [
      "Legal hold blocks archiving",
      "Sharing with a client needs documents.share_client",
    ],
    contract: ["documents", "upsert_document", "storage: documents bucket (private)"],
  },
  {
    slug: "automation",
    title: "Automation control",
    group: "technical",
    icon: Workflow,
    permission: "automations.read",
    summary: "Built-in workflows, executions, failures, safe retries and approval-gated runs.",
    mainAppEffects: [
      "Disabling a workflow stops it for every WorkOSystem module that relies on it.",
    ],
    edgeCases: [
      "A trigger fired twice (recorded as skipped duplicate)",
      "Partial success (e.g. email not connected)",
      "Retry of a non-retry-safe run (refused)",
    ],
    contract: [
      "workflows",
      "workflow_runs",
      "approvals",
      "set_workflow_enabled",
      "retry_workflow_run",
      "decide_approval",
      "run_automation_checks",
    ],
  },
  {
    slug: "ai",
    title: "AI operations",
    group: "technical",
    icon: Bot,
    permission: "ai.read",
    summary: "AI provider connection, AI features and their safeguards.",
    mainAppEffects: [
      "AI features stay off in WorkOSystem until a provider is connected and the flag is enabled.",
    ],
    edgeCases: [
      "Agents can never exceed the invoking user's permissions",
      "Provider deprecates a model",
    ],
    contract: [
      "integrations: ai_provider",
      "feature_flags: ai.workflow_drafting",
      "set_feature_flag",
    ],
  },
  {
    slug: "integrations",
    title: "APIs & integrations",
    group: "technical",
    icon: Plug,
    permission: "integrations.read",
    summary: "Provider connections, scopes, credential expiry (metadata only) and dependencies.",
    mainAppEffects: [
      "Revoking an integration pauses dependent WorkOSystem features and tells users why.",
    ],
    edgeCases: [
      "Credential expires overnight",
      "Provider returns errors (shown as failed, never as connected)",
    ],
    contract: ["integrations", "revoke_integration"],
  },
  {
    slug: "database",
    title: "Database & data",
    group: "technical",
    icon: Database,
    permission: "database.read",
    summary: "Schema version, data retention settings and backup ownership.",
    mainAppEffects: [
      "A restore affects both apps; WorkOSystem shows the maintenance banner while it runs.",
    ],
    edgeCases: [
      "Restores are two-person and performed in the database provider",
      "Retention policy not yet decided",
    ],
    contract: ["platform_meta", "app_config: documents.default_retention_days", "admin_overview"],
  },
  {
    slug: "monitoring",
    title: "Monitoring & releases",
    group: "technical",
    icon: Activity,
    permission: "monitoring.read",
    summary: "Registered systems, incidents, deployments and QA sessions.",
    mainAppEffects: ["Open sev1/sev2 incidents show a status banner in WorkOSystem."],
    edgeCases: [
      "No monitoring provider: status is manual and labelled so",
      "Unknown is never shown as healthy",
    ],
    contract: [
      "systems",
      "incidents",
      "deployments",
      "qa_sessions",
      "upsert_system",
      "declare_incident",
      "update_incident",
      "record_deployment",
    ],
  },
  {
    slug: "security",
    title: "Security & audit",
    group: "governance",
    icon: ShieldCheck,
    permission: "audit.read",
    summary: "Tamper-evident audit trail with chain verification.",
    mainAppEffects: ["Every sensitive change in either app is recorded here by the server."],
    edgeCases: [
      "Administrators cannot edit or delete audit records (database-enforced)",
      "Chain break is reported with the first broken record",
    ],
    contract: ["audit_events", "audit_chain_status"],
  },
  {
    slug: "identities",
    title: "Connected identities",
    group: "governance",
    icon: Mail,
    permission: "users.read",
    summary:
      "Email identities per person: verification, sign-in use and mailbox connection metadata.",
    mainAppEffects: [
      "Only verified, sign-in-enabled identities can be used to log in to WorkOSystem.",
    ],
    edgeCases: [
      "Holding an address never grants mailbox access",
      "Legacy addresses kept for matching only",
    ],
    contract: ["identities"],
  },
  {
    slug: "notifications",
    title: "Notifications & activity",
    group: "governance",
    icon: Bell,
    permission: "controlcentre.access",
    summary: "Your administrative alerts, grouped and deduplicated, and your delivery preferences.",
    mainAppEffects: ["The same notifications appear in WorkOSystem's notification centre."],
    edgeCases: [
      "Repeated events are grouped, not duplicated",
      "Email delivery waits for an email provider",
    ],
    contract: [
      "notifications",
      "notification_preferences",
      "notification_action",
      "set_notification_preference",
    ],
  },
  {
    slug: "configuration",
    title: "Configuration & flags",
    group: "technical",
    icon: Flag,
    permission: "config.read",
    summary: "Company settings and feature flags shared by both apps, with history.",
    mainAppEffects: ["Settings and flags apply to WorkOSystem on its next request."],
    edgeCases: [
      "Two administrators editing at once (version conflict, nothing overwritten)",
      "Invalid values are refused",
    ],
    contract: ["app_config", "config_history", "feature_flags", "set_config", "set_feature_flag"],
  },
  {
    slug: "compatibility",
    title: "Compatibility",
    group: "technical",
    icon: GitCompareArrows,
    permission: "controlcentre.access",
    summary: "Contract versions of this app, the backend and the minimum client version.",
    mainAppEffects: [
      "WorkOSystem refuses to write when its contract is incompatible and asks users to reload.",
    ],
    edgeCases: ["Backend migrated ahead of an app deployment", "Stale browser tab after a release"],
    contract: ["platform_meta", "contracts.lock.json"],
  },
];

export const sectionBySlug = (slug: string) => SECTIONS.find((s) => s.slug === slug);
