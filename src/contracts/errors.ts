// GENERATED — do not edit. Source: workos-platform/contracts (run `npm run contracts:sync` there).
/**
 * Error and provenance conventions shared by both apps. Every adapter maps provider failures
 * (Postgres SQLSTATE, network, auth) into these codes so the UI handles them the same way.
 */

export const SERVICE_ERROR_CODES = [
  "unauthenticated", // no valid session — sign in again
  "forbidden", // signed in, but the backend refused the permission
  "not_found",
  "conflict", // someone else changed the record (optimistic concurrency) or a duplicate
  "validation", // input rejected by the backend's rules
  "offline", // the browser has no connection
  "unconnected", // the backend or a required service is not configured in this environment
  "provider_unavailable", // an external provider (email, accounting…) failed or is not configured
  "incompatible", // app and backend contract versions do not match
  "rate_limited",
  "unknown",
] as const;
export type ServiceErrorCode = (typeof SERVICE_ERROR_CODES)[number];

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;
  readonly correlationId: string | undefined;
  readonly details: unknown;
  constructor(code: ServiceErrorCode, message: string, opts: { correlationId?: string; details?: unknown } = {}) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
    this.correlationId = opts.correlationId;
    this.details = opts.details;
  }
}

/** Where a displayed value came from. Nothing may be shown as healthy without a live or manual source. */
export type DataSource =
  | { kind: "unconnected"; reason: string }
  | { kind: "live"; provider: string; fetchedAt: string }
  | { kind: "manual"; enteredBy: string; enteredAt: string }
  | { kind: "stale"; provider: string; lastFetchedAt: string };

export type Result<T> = { ok: true; data: T; source: DataSource } | { ok: false; error: ServiceError };

/** User-facing titles, identical in both apps. */
export const ERROR_TITLES: Record<ServiceErrorCode, string> = {
  unauthenticated: "Your session has ended",
  forbidden: "You don't have access to this",
  not_found: "Not found",
  conflict: "Someone else changed this",
  validation: "Check the details",
  offline: "You're offline",
  unconnected: "Not connected",
  provider_unavailable: "A connected service isn't available",
  incompatible: "This app needs updating",
  rate_limited: "Too many requests",
  unknown: "Something went wrong",
};

/**
 * Map a Postgres/PostgREST error to a contract code. The backend raises:
 *   42501 insufficient_privilege → forbidden      P0002 no_data_found   → not_found
 *   23505 unique_violation       → conflict       40001 serialization   → conflict
 *   23514/22023/23502/22P02      → validation      28000/PGRST301        → unauthenticated
 *   WO409 (custom)               → conflict        WO503 (custom)        → provider_unavailable
 */
export function codeFromPgError(err: { code?: string | null; message?: string | null; status?: number | null }): ServiceErrorCode {
  const c = err.code ?? "";
  if (c === "42501") return "forbidden";
  if (c === "P0002" || c === "PGRST116") return "not_found";
  if (c === "23505" || c === "40001" || c === "WO409") return "conflict";
  if (["23514", "22023", "23502", "22P02", "23503", "22001", "WO422"].includes(c)) return "validation";
  if (c === "28000" || c === "PGRST301" || c === "PGRST302" || err.status === 401) return "unauthenticated";
  if (c === "WO503") return "provider_unavailable";
  if (err.status === 429) return "rate_limited";
  if (err.status === 403) return "forbidden";
  return "unknown";
}
