import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PageHeader, Panel, SourceBadge, Unconnected } from "@/components/cc/States";
import { GROUP_LABELS, SECTIONS } from "@/lib/cc/sections";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview — Scale-R Control Centre" },
      { name: "description", content: "Operational overview of Scale-R WorkOSystem: health, incidents, approvals and changes." },
      { property: "og:title", content: "Overview — Scale-R Control Centre" },
      { property: "og:description", content: "Operational overview of Scale-R WorkOSystem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Overview,
});

const SIGNALS = [
  { name: "Application health", source: "Observability provider" },
  { name: "Service availability", source: "Uptime monitoring" },
  { name: "Database", source: "Database provider" },
  { name: "Backups", source: "Backup provider records" },
  { name: "Integrations", source: "Integration registry" },
  { name: "Background jobs", source: "Job queue" },
  { name: "Automations", source: "Execution store" },
  { name: "Security events", source: "Auth & audit service" },
];

const QUEUES = [
  { title: "Active incidents", to: "monitoring" },
  { title: "Failed automation executions", to: "automation" },
  { title: "Pending approvals", to: "finance" },
  { title: "Recent deployments", to: "monitoring" },
  { title: "Recent configuration changes", to: "configuration" },
  { title: "Business operational warnings", to: "projects" },
];

function Overview() {
  return (
    <div>
      <PageHeader
        eyebrow="Control Centre · Overview"
        title="Operational overview"
        summary="One place to see whether WorkOSystem and the business running on it are healthy. Each signal names its source; until a source is connected it shows as unknown — never as healthy."
      />

      <Panel title="System signals" meta={<SourceBadge label="0 of 8 sources connected" />} className="mb-6">
        <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
          {SIGNALS.map((s) => (
            <div key={s.name} className="bg-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[13px] font-semibold">{s.name}</span>
                <span className="font-mono text-[10px] uppercase text-unconnected">Unknown</span>
              </div>
              <div className="mt-3 h-1 rounded-full bg-muted"><div className="hatch h-1 w-full rounded-full" /></div>
              <div className="mt-2 truncate font-mono text-[10px] text-muted-foreground">source: {s.source} — not connected</div>
            </div>
          ))}
        </div>
      </Panel>

      <div className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {QUEUES.map((q) => (
          <Panel key={q.title} title={q.title} meta={<Link to="/$section" params={{ section: q.to }} className="text-xs font-semibold text-brand">Open</Link>}>
            <Unconnected title="No records available" detail="This queue fills from real backend records. An empty list here means unconnected, not clear." />
          </Panel>
        ))}
      </div>

      {(["governance", "business", "technical"] as const).map((g) => (
        <div key={g} className="mb-6">
          <h2 className="mb-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{GROUP_LABELS[g]}</h2>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {SECTIONS.filter((s) => s.group === g).map((s) => (
              <Link key={s.slug} to="/$section" params={{ section: s.slug }} className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-lg border border-border bg-card p-3.5 transition-colors hover:border-brand/50">
                <s.icon className="mt-0.5 h-4 w-4 text-brand" />
                <div className="min-w-0">
                  <div className="text-[13px] font-bold">{s.title}</div>
                  <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{s.summary}</div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
