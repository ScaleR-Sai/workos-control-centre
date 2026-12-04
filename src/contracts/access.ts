// GENERATED — do not edit. Source: workos-platform/contracts (run `npm run contracts:sync` there).
/**
 * Access-control contract shared by WorkOSystem, the Control Centre and the backend.
 *
 * The backend is the authority: it stores the live role→permission map (seeded from
 * DEFAULT_ROLE_PERMISSIONS by a generated migration) and enforces every permission with
 * row-level security and checked RPCs. The apps use this module only to *explain* access and
 * to decide what to show; hiding a control is never authorization.
 *
 * Roles are provisional (carried over from the previous system) until Scale-R approves the
 * final model. Changing a default here requires regenerating the SQL seed (db:gen-access).
 */

export const ROLE_KEYS = ["admin", "c_suite", "finance_ops_director", "technical_lead", "employee", "intern", "client"] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

export const ROLE_LABELS: Record<RoleKey, string> = {
  admin: "Administrator",
  c_suite: "C-suite",
  finance_ops_director: "Finance & Ops Director",
  technical_lead: "Technical Lead",
  employee: "Employee",
  intern: "Intern",
  client: "Client",
};

export const PERMISSIONS = [
  // Identity & access
  "users.read", "users.invite", "users.suspend", "users.roles.assign",
  // Revenue
  "clients.read", "clients.manage", "clients.archive", "clients.sensitive.read",
  "pipeline.read", "pipeline.manage", "pipeline.configure",
  "proposals.read", "proposals.manage",
  "commercial.read", "commercial.manage",
  "marketing.read", "marketing.manage",
  // Delivery
  "projects.read", "projects.manage",
  "tasks.read", "tasks.manage",
  "operations.read", "operations.manage",
  "support.read", "support.manage",
  // Company
  "finance.read", "finance.manage", "finance.approve", "finance.period.close",
  "planning.read", "planning.manage",
  "team.read",
  "documents.read", "documents.manage", "documents.share_client",
  "meetings.use",
  "reports.read",
  // Platform
  "automations.read", "automations.manage", "automations.retry", "automations.approve",
  "ai.read", "ai.manage",
  "integrations.read", "integrations.manage", "integrations.revoke",
  "security.read", "audit.read",
  "monitoring.read", "deployments.approve",
  "database.read", "database.restore", "database.export",
  "config.read", "config.manage", "flags.manage",
  // Surfaces
  "controlcentre.access", "portal.access",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const isPermission = (v: string): v is Permission => (PERMISSIONS as readonly string[]).includes(v);

const INTERNAL_BASE: Permission[] = ["tasks.read", "meetings.use", "documents.read", "projects.read", "clients.read", "team.read", "config.read"];

const READ_ALL: Permission[] = [
  "users.read", "clients.read", "pipeline.read", "proposals.read", "commercial.read", "marketing.read",
  "projects.read", "tasks.read", "operations.read", "support.read", "planning.read", "team.read",
  "documents.read", "meetings.use", "reports.read", "automations.read", "ai.read", "integrations.read",
  "monitoring.read", "config.read",
];

/**
 * Default role → permission map. Conflicts found between the two original apps were resolved as:
 * - admin can read finance (WorkOSystem showed Finance to admins; the Control Centre did not).
 * - finance_ops_director can open the Control Centre (it holds finance admin permissions there).
 * - intern is read-only on revenue modules (WorkOSystem showed them; the Control Centre hid them).
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<RoleKey, Permission[]> = {
  admin: uniq([
    ...READ_ALL, "finance.read",
    "users.invite", "users.suspend", "users.roles.assign",
    "clients.manage", "clients.archive", "pipeline.manage", "pipeline.configure", "proposals.manage",
    "commercial.manage", "marketing.manage", "projects.manage", "tasks.manage", "operations.manage",
    "support.manage", "planning.manage", "documents.manage", "documents.share_client",
    "automations.manage", "automations.retry", "automations.approve", "ai.manage",
    "integrations.manage", "integrations.revoke", "security.read", "audit.read",
    "database.read", "database.export", "config.manage", "flags.manage", "controlcentre.access",
  ]),
  c_suite: uniq([
    ...READ_ALL, "finance.read", "finance.approve", "clients.manage", "clients.sensitive.read",
    "pipeline.manage", "proposals.manage", "planning.manage", "tasks.manage", "projects.manage",
    "documents.manage", "documents.share_client", "automations.approve", "audit.read", "security.read",
    "deployments.approve", "controlcentre.access",
  ]),
  finance_ops_director: uniq([
    ...INTERNAL_BASE, "users.read", "clients.manage", "clients.sensitive.read", "pipeline.read",
    "proposals.read", "proposals.manage", "commercial.read", "commercial.manage", "planning.read",
    "finance.read", "finance.manage", "finance.approve", "finance.period.close", "reports.read",
    "tasks.manage", "documents.manage", "automations.read", "automations.approve", "audit.read",
    "support.read", "controlcentre.access",
  ]),
  technical_lead: uniq([
    ...READ_ALL, "projects.manage", "tasks.manage", "operations.manage", "support.manage",
    "integrations.manage", "automations.manage", "automations.retry", "ai.manage", "documents.manage",
    "database.read", "database.export", "security.read", "deployments.approve", "flags.manage",
    "controlcentre.access",
  ]),
  employee: uniq([
    ...INTERNAL_BASE, "clients.manage", "pipeline.read", "pipeline.manage", "proposals.read",
    "proposals.manage", "commercial.read", "marketing.read", "marketing.manage", "tasks.manage",
    "operations.read", "support.read", "support.manage", "automations.read", "integrations.read",
    "planning.read",
  ]),
  intern: uniq([...INTERNAL_BASE, "pipeline.read", "proposals.read", "commercial.read", "marketing.read", "operations.read", "support.read", "automations.read"]),
  client: ["portal.access"],
};

/** Permissions that never take effect without a second, different approver. */
export const REQUIRES_SECOND_APPROVER: Permission[] = ["users.roles.assign", "finance.period.close", "database.restore"];

/** Permissions where the actor may not act on something they initiated (separation of duties). */
export const SEPARATION_OF_DUTIES: Permission[] = ["finance.approve", "automations.approve", ...REQUIRES_SECOND_APPROVER];

export type Grant = {
  /** Present when read from the backend; used to revoke a specific grant. */
  id?: string;
  role: RoleKey;
  /** Temporary access: the grant stops applying at this ISO time. */
  expiresAt?: string | null;
  /** Resource scope, e.g. a client id. Null/undefined means organisation-wide. */
  scope?: string | null;
};

export type AccessContext = {
  grants: Grant[];
  now: Date;
  actorId: string;
  /** Who initiated the item being acted on, for separation of duties. */
  initiatorId?: string;
  resourceScope?: string;
  /** Live map from the backend; defaults to DEFAULT_ROLE_PERMISSIONS. */
  rolePermissions?: Record<RoleKey, readonly Permission[]>;
  /** Suspended/deactivated accounts hold no permissions regardless of grants. */
  accountActive?: boolean;
};

export type Explanation = { allowed: boolean; needsSecondApprover: boolean; reasons: string[] };

export function activeGrants(grants: Grant[], now: Date): Grant[] {
  return grants.filter((g) => !g.expiresAt || new Date(g.expiresAt) > now);
}

/** Effective permissions for a set of grants (organisation-wide grants only unless a scope is given). */
export function effectivePermissions(grants: Grant[], now: Date, map: Record<RoleKey, readonly Permission[]> = DEFAULT_ROLE_PERMISSIONS, scope?: string): Set<Permission> {
  const out = new Set<Permission>();
  for (const g of activeGrants(grants, now)) {
    if (g.scope && g.scope !== scope) continue;
    for (const p of map[g.role] ?? []) out.add(p);
  }
  return out;
}

export function explainAccess(permission: Permission, ctx: AccessContext): Explanation {
  const map = ctx.rolePermissions ?? DEFAULT_ROLE_PERMISSIONS;
  const reasons: string[] = [];
  if (ctx.accountActive === false) {
    return { allowed: false, needsSecondApprover: false, reasons: ["The account is suspended or deactivated, so no permissions apply."] };
  }
  let allowed = false;
  for (const g of ctx.grants) {
    const label = ROLE_LABELS[g.role];
    if (g.expiresAt && new Date(g.expiresAt) <= ctx.now) {
      reasons.push(`${label} grant expired on ${g.expiresAt.slice(0, 10)}.`);
      continue;
    }
    if (g.scope && g.scope !== ctx.resourceScope) {
      reasons.push(`${label} grant is limited to ${g.scope}${ctx.resourceScope ? `, not ${ctx.resourceScope}` : ""}.`);
      continue;
    }
    if ((map[g.role] ?? []).includes(permission)) {
      allowed = true;
      reasons.push(`${label} includes ${permission}.`);
    }
  }
  if (!allowed && reasons.length === 0) reasons.push(ctx.grants.length ? `No assigned role includes ${permission}.` : "No roles assigned.");
  if (allowed && SEPARATION_OF_DUTIES.includes(permission) && ctx.initiatorId && ctx.initiatorId === ctx.actorId) {
    allowed = false;
    reasons.push("Separation of duties: you cannot approve or finalise something you initiated.");
  }
  return { allowed, needsSecondApprover: allowed && REQUIRES_SECOND_APPROVER.includes(permission), reasons };
}

/** Display role: the highest-ranked active organisation-wide grant. */
export function primaryRole(grants: Grant[], now: Date): RoleKey | null {
  const active = activeGrants(grants, now).filter((g) => !g.scope).map((g) => g.role);
  return ROLE_KEYS.find((r) => active.includes(r)) ?? (activeGrants(grants, now)[0]?.role ?? null);
}

function uniq<T>(xs: T[]): T[] {
  return Array.from(new Set(xs));
}
