import type { Grant, Permission, RoleKey } from "./types";

/**
 * PROVISIONAL client-side policy model, used only to *explain* access in the UI.
 * The backend is the authority; hiding a button is never authorization.
 * technical_lead is defined once, here, with explicit permissions (the previous
 * system defined it inconsistently).
 */
export const ROLE_LABELS: Record<RoleKey, string> = {
  admin: "Administrator",
  c_suite: "C-suite",
  finance_ops_director: "Finance & Ops Director",
  technical_lead: "Technical Lead",
  employee: "Employee",
  intern: "Intern",
  client: "Client",
};

const READ_ALL: Permission[] = [
  "users.read", "clients.read", "projects.read", "planning.read", "commercial.read",
  "integrations.read", "automations.read", "ai.read", "monitoring.read", "config.read",
];

export const ROLE_PERMISSIONS: Record<RoleKey, Permission[]> = {
  admin: [
    ...READ_ALL, "users.invite", "users.suspend", "users.roles.assign", "clients.manage",
    "projects.manage", "planning.manage", "commercial.manage", "integrations.manage",
    "integrations.revoke", "automations.manage", "automations.retry", "ai.manage",
    "security.read", "audit.read", "config.manage", "flags.manage", "database.read",
  ],
  c_suite: [...READ_ALL, "finance.read", "planning.manage", "audit.read", "security.read", "deployments.approve"],
  finance_ops_director: [
    "users.read", "clients.read", "clients.sensitive.read", "projects.read", "planning.read",
    "commercial.read", "commercial.manage", "finance.read", "finance.approve", "finance.period.close", "audit.read",
  ],
  technical_lead: [
    ...READ_ALL, "integrations.manage", "automations.manage", "automations.retry", "ai.manage",
    "database.read", "database.export", "security.read", "deployments.approve", "flags.manage",
  ],
  employee: ["projects.read", "clients.read", "planning.read"],
  intern: ["projects.read"],
  client: [],
};

/** Permissions that may only be exercised with a second administrator's approval. */
export const REQUIRES_APPROVAL: Permission[] = ["database.restore", "finance.period.close", "users.roles.assign"];

export type AccessContext = {
  grants: Grant[];
  now: Date;
  /** For separation of duties: who initiated the thing being acted on. */
  initiatorId?: string;
  actorId: string;
  resourceScope?: string;
};

export type Explanation = {
  allowed: boolean;
  needsApproval: boolean;
  reasons: string[];
};

export function explainAccess(permission: Permission, ctx: AccessContext): Explanation {
  const reasons: string[] = [];
  let allowed = false;

  for (const g of ctx.grants) {
    const label = ROLE_LABELS[g.role];
    if (g.expiresAt && new Date(g.expiresAt) <= ctx.now) {
      reasons.push(`${label} grant expired on ${g.expiresAt.slice(0, 10)}.`);
      continue;
    }
    if (g.scope && ctx.resourceScope && g.scope !== ctx.resourceScope) {
      reasons.push(`${label} grant is limited to ${g.scope}, not ${ctx.resourceScope}.`);
      continue;
    }
    if (ROLE_PERMISSIONS[g.role].includes(permission)) {
      allowed = true;
      reasons.push(`${label} includes ${permission}.`);
    }
  }

  if (!allowed && reasons.length === 0) {
    reasons.push(ctx.grants.length ? `No assigned role includes ${permission}.` : "No roles assigned.");
  }

  const approvalAction = permission === "finance.approve" || REQUIRES_APPROVAL.includes(permission);
  if (allowed && approvalAction && ctx.initiatorId && ctx.initiatorId === ctx.actorId) {
    allowed = false;
    reasons.push("Separation of duties: you cannot approve or finalise something you initiated.");
  }

  return { allowed, needsApproval: allowed && REQUIRES_APPROVAL.includes(permission), reasons };
}
