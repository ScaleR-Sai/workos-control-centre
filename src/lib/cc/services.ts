import type { AuditEvent, AutomationExecution, Health, Integration, Result, User } from "./types";

/**
 * Service interfaces the Control Centre depends on. The backend (built later,
 * Supabase as the preferred candidate) implements these. Until then the
 * `unconnectedAdapter` is used, which returns explicit "unconnected" errors —
 * never fabricated data.
 */
export interface ControlCentreServices {
  health: { getServices(): Promise<Result<{ name: string; health: Health }[]>> };
  users: {
    list(q: { search?: string; status?: string }): Promise<Result<User[]>>;
    suspend(id: string, reason: string): Promise<Result<{ auditId: string }>>;
  };
  audit: { list(q: { actorId?: string; limit: number }): Promise<Result<AuditEvent[]>> };
  automations: {
    executions(q: { status?: string }): Promise<Result<AutomationExecution[]>>;
    /** Backend must honour idempotencyKey and refuse unsafe retries. */
    retry(executionId: string, idempotencyKey: string): Promise<Result<{ executionId: string }>>;
  };
  integrations: { list(): Promise<Result<Integration[]>> };
  /** Generic sensitive operation: backend checks permission, records audit, returns its id. */
  perform(op: { action: string; target: string; reason: string }): Promise<Result<{ auditId: string }>>;
}

const unconnected = async <T,>(what: string): Promise<Result<T>> => ({
  ok: false,
  error: {
    code: "unconnected",
    message: `${what} needs the WorkOSystem backend, which is not connected yet.`,
  },
});

export const unconnectedAdapter: ControlCentreServices = {
  health: { getServices: () => unconnected("Service health") },
  users: {
    list: () => unconnected("The user directory"),
    suspend: () => unconnected("Suspending an account"),
  },
  audit: { list: () => unconnected("The audit trail") },
  automations: {
    executions: () => unconnected("Automation execution history"),
    retry: () => unconnected("Retrying an execution"),
  },
  integrations: { list: () => unconnected("The integration catalogue") },
  perform: (op) => unconnected(`"${op.action}"`),
};

export const services: ControlCentreServices = unconnectedAdapter;
