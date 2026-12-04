import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import { ERROR_TITLES, REALTIME_TABLES, ServiceError, codeFromPgError } from "@/contracts";
import { supabase } from "@/lib/supabase";

/**
 * Data access for the Control Centre. Reads go through the backend's public views (RLS applies);
 * writes go through checked RPCs that authorise, validate, audit and are idempotent. Nothing here
 * decides permissions — the database does.
 */

export function toServiceError(e: unknown): ServiceError {
  if (e instanceof ServiceError) return e;
  if (typeof navigator !== "undefined" && !navigator.onLine)
    return new ServiceError("offline", ERROR_TITLES.offline);
  const err = (e ?? {}) as { code?: string; message?: string; status?: number; details?: unknown };
  return new ServiceError(codeFromPgError(err), err.message || ERROR_TITLES.unknown, {
    details: err.details,
  });
}

function client() {
  const c = supabase();
  if (!c)
    throw new ServiceError(
      "unconnected",
      "The WorkOSystem backend is not configured for this deployment.",
    );
  return c;
}

export type ViewQuery = {
  select?: string;
  eq?: Record<string, string | number | boolean | null>;
  in?: Record<string, readonly string[]>;
  order?: { column: string; ascending?: boolean };
  limit?: number;
  search?: { columns: string[]; term: string };
};

export async function readView<T>(view: string, q: ViewQuery = {}): Promise<T[]> {
  let req = client()
    .from(view)
    .select(q.select ?? "*");
  for (const [k, v] of Object.entries(q.eq ?? {}))
    req = v === null ? req.is(k, null) : req.eq(k, v);
  for (const [k, v] of Object.entries(q.in ?? {})) req = req.in(k, v as string[]);
  if (q.search?.term.trim()) {
    const t = q.search.term.trim().replace(/[%,()]/g, " ");
    req = req.or(q.search.columns.map((c) => `${c}.ilike.%${t}%`).join(","));
  }
  if (q.order) req = req.order(q.order.column, { ascending: q.order.ascending ?? true });
  req = req.limit(q.limit ?? 500);
  const { data, error } = await req;
  if (error) throw toServiceError(error);
  return (data ?? []) as T[];
}

export async function callFn<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await client().rpc(fn, args);
  if (error) throw toServiceError(error);
  return data as T;
}

/** Write through a checked RPC with a fresh idempotency key (retries of the same click reuse it). */
export async function mutate<T = Record<string, unknown>>(
  fn: string,
  p: Record<string, unknown>,
  idempotencyKey = crypto.randomUUID(),
): Promise<T> {
  return callFn<T>(fn, { p, idempotency_key: idempotencyKey });
}

/** Resource keys are shared with WorkOSystem via REALTIME_TABLES, so invalidation is consistent. */
export const viewKey = (resource: string, q?: unknown) => ["view", resource, q ?? null] as const;

export function useView<T>(
  resource: string,
  view: string,
  q: ViewQuery = {},
  opts: Partial<UseQueryOptions<T[], ServiceError>> = {},
) {
  return useQuery<T[], ServiceError>({
    queryKey: viewKey(resource, q),
    queryFn: () => readView<T>(view, q),
    ...opts,
  });
}

export function useFn<T>(
  resource: string,
  fn: string,
  args: Record<string, unknown> = {},
  opts: Partial<UseQueryOptions<T, ServiceError>> = {},
) {
  return useQuery<T, ServiceError>({
    queryKey: ["fn", resource, fn, args],
    queryFn: () => callFn<T>(fn, args),
    ...opts,
  });
}

/** A mutation that refreshes the listed resources afterwards. */
export function useAction<P extends Record<string, unknown>, R = Record<string, unknown>>(
  fn: string,
  invalidates: string[],
) {
  const qc = useQueryClient();
  return useMutation<R, ServiceError, P>({
    mutationFn: (p) => mutate<R>(fn, p),
    onSettled: () => invalidate(qc, invalidates),
  });
}

export function invalidate(qc: ReturnType<typeof useQueryClient>, resources: string[]) {
  for (const r of resources) {
    void qc.invalidateQueries({ queryKey: ["view", r] });
    void qc.invalidateQueries({ queryKey: ["fn", r] });
  }
  void qc.invalidateQueries({ queryKey: ["fn", "overview"] });
}

/**
 * Subscribe to backend row changes (Supabase Realtime) and refresh affected resources. Changes made
 * in WorkOSystem appear here without a reload, and vice versa. Events are only refetch signals.
 */
export function useRealtimeInvalidation(enabled: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    const c = supabase();
    if (!enabled || !c) return;
    const channel = c.channel("cc-changes");
    for (const table of Object.keys(REALTIME_TABLES)) {
      channel.on("postgres_changes", { event: "*", schema: "app", table }, () =>
        invalidate(qc, [...(REALTIME_TABLES[table] ?? [])]),
      );
    }
    channel.subscribe();
    return () => {
      void c.removeChannel(channel);
    };
  }, [enabled, qc]);
}
