import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ControlCentreSection } from "@/contracts";
import { PageHeader, Panel } from "@/components/cc/States";
import { ErrorState, LiveBadge, Loading, Pill, type Tone } from "@/components/cc/kit";
import { useOverview } from "@/components/cc/areas/business";
import { GROUP_LABELS, SECTIONS } from "@/lib/cc/sections";
import { useMe } from "@/lib/cc/session";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview — Scale-R Control Centre" },
      {
        name: "description",
        content:
          "Operational overview of Scale-R WorkOSystem: health, incidents, approvals and changes.",
      },
    ],
  }),
  component: Overview,
});

type Signal = {
  label: string;
  key: string;
  section: ControlCentreSection;
  tone: (n: number) => Tone;
  hint: string;
};
const SIGNALS: Signal[] = [
  {
    label: "Active incidents",
    key: "activeIncidents",
    section: "monitoring",
    tone: (n) => (n ? "bad" : "good"),
    hint: "Open incidents on registered systems",
  },
  {
    label: "Failed automations (7d)",
    key: "failedRuns7d",
    section: "automation",
    tone: (n) => (n ? "bad" : "good"),
    hint: "Workflow runs that failed",
  },
  {
    label: "Pending approvals",
    key: "pendingApprovals",
    section: "finance",
    tone: (n) => (n ? "warn" : "good"),
    hint: "Expenses and gated automations",
  },
  {
    label: "Two-person requests",
    key: "pendingAdminRequests",
    section: "access",
    tone: (n) => (n ? "warn" : "good"),
    hint: "Grants, policy, period closes, deactivations",
  },
  {
    label: "Overdue tasks",
    key: "overdueTasks",
    section: "projects",
    tone: (n) => (n ? "warn" : "good"),
    hint: "Open tasks past their due date",
  },
  {
    label: "Blocked tasks",
    key: "blockedTasks",
    section: "projects",
    tone: (n) => (n ? "warn" : "good"),
    hint: "Tasks waiting on a blocker",
  },
  {
    label: "Overdue invoices",
    key: "overdueInvoices",
    section: "finance",
    tone: (n) => (n ? "warn" : "good"),
    hint: "Issued, unpaid, past due",
  },
  {
    label: "Deployments (7d)",
    key: "deployments7d",
    section: "monitoring",
    tone: () => "info",
    hint: "Recorded releases",
  },
  {
    label: "Config changes (7d)",
    key: "configChanges7d",
    section: "configuration",
    tone: () => "info",
    hint: "Settings changed",
  },
];

function Overview() {
  const { can } = useMe();
  const o = useOverview();
  const n = (k: string) => (o.data?.[k] ?? null) as number | null;
  return (
    <div>
      <PageHeader
        eyebrow="Control Centre · Overview"
        title="Operational overview"
        summary="Live counts from the WorkOSystem backend. A dash means you don't have access to that figure — it never means zero."
      />
      <Panel
        title="Signals"
        meta={o.isSuccess ? <LiveBadge at={o.dataUpdatedAt} /> : null}
        className="mb-6"
      >
        {o.isPending ? (
          <Loading rows={2} />
        ) : o.isError ? (
          <ErrorState error={o.error} onRetry={() => void o.refetch()} />
        ) : (
          <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 xl:grid-cols-3">
            {SIGNALS.map((s) => {
              const v = n(s.key);
              return (
                <Link
                  key={s.key}
                  to="/$section"
                  params={{ section: s.section }}
                  className="bg-card p-3.5 hover:bg-muted/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-semibold">{s.label}</span>
                    {v === null ? (
                      <Pill tone="muted">no access</Pill>
                    ) : (
                      <Pill tone={s.tone(v)}>{String(v)}</Pill>
                    )}
                  </div>
                  <div className="mt-1.5 truncate text-[11px] text-muted-foreground">{s.hint}</div>
                </Link>
              );
            })}
            <Link
              to="/$section"
              params={{ section: "integrations" }}
              className="bg-card p-3.5 hover:bg-muted/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[13px] font-semibold">Integrations</span>
                <Pill
                  tone={
                    n("integrationsNeedingAttention")
                      ? "bad"
                      : n("integrationsConnected")
                        ? "good"
                        : "muted"
                  }
                >
                  {n("integrationsConnected") ?? 0} / {n("integrationsTotal") ?? 0} connected
                </Pill>
              </div>
              <div className="mt-1.5 truncate text-[11px] text-muted-foreground">
                {n("integrationsNeedingAttention")
                  ? `${n("integrationsNeedingAttention")} need attention`
                  : "Providers not connected are listed with what they need"}
              </div>
            </Link>
            <Link
              to="/$section"
              params={{ section: "monitoring" }}
              className="bg-card p-3.5 hover:bg-muted/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[13px] font-semibold">System status</span>
                <Pill tone={n("systemsUnknown") ? "muted" : "good"}>
                  {n("systemsTotal") ?? 0} registered
                </Pill>
              </div>
              <div className="mt-1.5 truncate text-[11px] text-muted-foreground">
                {n("systemsUnknown")
                  ? `${n("systemsUnknown")} with unknown status (not monitored)`
                  : "Status entered by hand until a monitoring provider is connected"}
              </div>
            </Link>
          </div>
        )}
      </Panel>

      {(["governance", "business", "technical"] as const).map((g) => (
        <div key={g} className="mb-6">
          <h2 className="mb-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            {GROUP_LABELS[g]}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {SECTIONS.filter((s) => s.group === g && can(s.permission)).map((s) => (
              <Link
                key={s.slug}
                to="/$section"
                params={{ section: s.slug }}
                className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-lg border border-border bg-card p-3.5 transition-colors hover:border-brand/50"
              >
                <s.icon className="mt-0.5 h-4 w-4 text-brand" aria-hidden />
                <div className="min-w-0">
                  <div className="text-[13px] font-bold">{s.title}</div>
                  <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                    {s.summary}
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
