import { useState, type ReactNode } from "react";
import { AlertTriangle, CircleAlert, Inbox, Loader2, Lock, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import type { UseQueryResult } from "@tanstack/react-query";
import {
  ERROR_TITLES,
  ServiceError,
  formatDate,
  formatMoney,
  relativeTime,
  type Money,
  type Permission,
} from "@/contracts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useMe } from "@/lib/cc/session";

// ── Formatting ───────────────────────────────────────────────────────────────────────────
export const fmtMoney = (m: Money | null | undefined) =>
  m ? formatMoney({ ...m, amountMinor: Number(m.amountMinor) }) : "—";
export const fmtDate = (d: string | null | undefined, withTime = false) =>
  d ? formatDate(d, { withTime, withYear: true }) : "—";
export const fmtAgo = (d: string | null | undefined) =>
  d ? relativeTime(d, new Date().toISOString()) : "—";

// ── Status pill ──────────────────────────────────────────────────────────────────────────
const TONES = {
  good: "border-success/40 bg-success/10 text-success",
  warn: "border-warning/40 bg-warning/10 text-warning",
  bad: "border-destructive/40 bg-destructive/10 text-destructive",
  info: "border-info/40 bg-info/10 text-info",
  muted: "border-border bg-muted text-muted-foreground",
} as const;
export type Tone = keyof typeof TONES;

const DEFAULT_TONES: Record<string, Tone> = {
  active: "good",
  connected: "good",
  succeeded: "good",
  approved: "good",
  operational: "good",
  resolved: "good",
  open_period: "good",
  paid: "good",
  sent: "good",
  invited: "info",
  pending: "info",
  running: "info",
  queued: "info",
  awaiting_approval: "info",
  trial: "info",
  planning: "info",
  investigating: "warn",
  expiring: "warn",
  partial: "warn",
  needs_human: "warn",
  degraded: "warn",
  offboarding: "warn",
  at_risk: "warn",
  mitigated: "warn",
  past_due: "warn",
  cancelling: "warn",
  suspended: "bad",
  failed: "bad",
  outage: "bad",
  revoked: "bad",
  rejected: "bad",
  deactivated: "bad",
  off_track: "bad",
  open: "bad",
  rolled_back: "bad",
  sev1: "bad",
  sev2: "warn",
  not_configured: "muted",
  not_connected: "muted",
  unknown: "muted",
  cancelled: "muted",
  skipped_duplicate: "muted",
  closed: "muted",
  draft: "muted",
};

export function Pill({
  value,
  tone,
  children,
}: {
  value?: string;
  tone?: Tone;
  children?: ReactNode;
}) {
  const t = tone ?? (value ? DEFAULT_TONES[value] : undefined) ?? "muted";
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-sm border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider",
        TONES[t],
      )}
    >
      {children ?? value?.replace(/_/g, " ")}
    </span>
  );
}

export function LiveBadge({ at }: { at?: number }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-sm border border-success/40 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-success"
      title={at ? `Fetched ${new Date(at).toLocaleTimeString()}` : undefined}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-success" /> Live
    </span>
  );
}

// ── Query states ─────────────────────────────────────────────────────────────────────────
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e =
    error instanceof ServiceError
      ? error
      : new ServiceError("unknown", String((error as Error)?.message ?? error));
  const Icon = e.code === "forbidden" ? Lock : CircleAlert;
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-1.5 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs"
    >
      <div className="flex items-center gap-1.5 font-semibold">
        <Icon className="h-3.5 w-3.5 text-destructive" /> {ERROR_TITLES[e.code]}
      </div>
      <p className="text-muted-foreground">{e.message}</p>
      {onRetry && e.code !== "forbidden" && (
        <Button size="sm" variant="ghost" className="h-6 px-1.5 text-xs" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-1.5 rounded-md border border-dashed border-border p-4 text-xs">
      <div className="flex items-center gap-1.5 font-semibold">
        <Inbox className="h-3.5 w-3.5 text-muted-foreground" /> {title}
      </div>
      {detail && <p className="text-muted-foreground">{detail}</p>}
      {children}
    </div>
  );
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-8 w-full" />
      ))}
    </div>
  );
}

/** Renders loading / error / empty / data for a query. */
export function Q<T>({
  q,
  empty,
  children,
  rows,
}: {
  q: UseQueryResult<T[], ServiceError>;
  empty: { title: string; detail?: string | undefined };
  children: (data: T[]) => ReactNode;
  rows?: number;
}) {
  if (q.isPending) return <Loading rows={rows ?? 3} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <EmptyState {...empty} />;
  return <>{children(q.data)}</>;
}

// ── Table ────────────────────────────────────────────────────────────────────────────────
export type Col<T> = { header: string; cell: (r: T) => ReactNode; className?: string };
export function Table<T>({
  rows,
  cols,
  rowKey,
  focus,
}: {
  rows: T[];
  cols: Col<T>[];
  rowKey: (r: T) => string;
  focus?: string | undefined;
}) {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-border bg-muted/40">
            {cols.map((c) => (
              <th
                key={c.header}
                scope="col"
                className={cn(
                  "whitespace-nowrap px-3 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground",
                  c.className,
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const k = rowKey(r);
            return (
              <tr
                key={k}
                id={`row-${k}`}
                className={cn(
                  "border-b border-border/60 last:border-0 hover:bg-muted/30",
                  focus === k && "bg-brand/10",
                )}
              >
                {cols.map((c) => (
                  <td key={c.header} className={cn("px-3 py-2 align-top", c.className)}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Guarded action ───────────────────────────────────────────────────────────────────────
type ActionProps = {
  label: string;
  /** Permission the backend will check. Used here only to explain, never to authorise. */
  permission: Permission;
  destructive?: boolean;
  /** The backend records a request that a second person must approve. */
  approval?: boolean;
  impact?: string[];
  /** Ask for a reason (kept in the audit trail). Default true. */
  needsReason?: boolean;
  /** Extra inputs. Return false from `valid` to keep the submit disabled. */
  fields?: ReactNode | undefined;
  valid?: boolean;
  size?: "sm" | "xs";
  variant?: "default" | "secondary" | "outline" | "ghost" | undefined;
  onConfirm: (reason: string) => Promise<string | void>;
};

export function Action({
  label,
  permission,
  destructive,
  approval,
  impact = [],
  needsReason = true,
  fields,
  valid = true,
  size = "sm",
  variant,
  onConfirm,
}: ActionProps) {
  const { can } = useMe();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const allowed = can(permission);
  const ready =
    valid && (!needsReason || reason.trim().length >= 8) && (!destructive || confirm === "CONFIRM");

  async function submit() {
    setBusy(true);
    try {
      const msg = await onConfirm(reason.trim());
      toast.success(msg || (approval ? `${label}: request sent for approval` : `${label}: done`));
      setOpen(false);
      setReason("");
      setConfirm("");
    } catch (e) {
      const err =
        e instanceof ServiceError
          ? e
          : new ServiceError("unknown", String((e as Error)?.message ?? e));
      toast.error(ERROR_TITLES[err.code], { description: err.message });
    } finally {
      setBusy(false);
    }
  }

  const trigger = (
    <Button
      size="sm"
      variant={variant ?? (destructive ? "outline" : "secondary")}
      disabled={!allowed}
      className={cn(
        size === "xs" && "h-7 px-2 text-xs",
        destructive && "border-destructive/40 text-destructive hover:bg-destructive/10",
      )}
    >
      {label}
    </Button>
  );

  if (!allowed) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0}>{trigger}</span>
          </TooltipTrigger>
          <TooltipContent>
            Needs <code className="font-mono">{permission}</code>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {destructive ? (
              <AlertTriangle className="h-4 w-4 text-destructive" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-brand" />
            )}
            {label}
          </DialogTitle>
          <DialogDescription>
            Requires <code className="font-mono text-xs">{permission}</code>, checked by the server.
            {approval && " A second, different person must approve before it takes effect."}
          </DialogDescription>
        </DialogHeader>
        {impact.length > 0 && (
          <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs">
            <div className="mb-1 font-semibold">Effect on WorkOSystem</div>
            <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
              {impact.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="space-y-3">
          {fields}
          {needsReason && (
            <div className="space-y-1.5">
              <Label htmlFor="action-reason">
                Reason (kept in the audit trail, at least 8 characters)
              </Label>
              <Textarea
                id="action-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why is this needed?"
              />
            </div>
          )}
          {destructive && (
            <div className="space-y-1.5">
              <Label htmlFor="action-confirm">Type CONFIRM to continue</Label>
              <Input
                id="action-confirm"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="off"
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={!ready || busy}
            onClick={submit}
          >
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {approval ? "Request approval" : label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Small labelled field for action dialogs. */
export function Field({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
  hint?: string | undefined;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Native select styled like the inputs (accessible, works without JS portals). */
export function NativeSelect({
  id,
  value,
  onChange,
  options,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
