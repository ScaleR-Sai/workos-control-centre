import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CONTRACT_VERSION,
  isCompatible,
  type ConfigEntry,
  type FeatureFlag,
  type Incident,
  type Integration,
  type Workflow,
  type WorkflowRun,
} from "@/contracts";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { env } from "@/lib/env";
import { invalidate, mutate, useView } from "@/lib/cc/api";
import { useMe } from "@/lib/cc/session";
import lock from "@/contracts/contracts.lock.json";
import { Panel } from "../States";
import { Action, EmptyState, Field, NativeSelect, Pill, Q, Table, fmtAgo, fmtDate } from "../kit";
import { usePeople } from "./people";

// ── Automation ────────────────────────────────────────────────────────────────────────────
type RunRow = WorkflowRun & { workflowId: string; affectedRecords: unknown };

export function AutomationArea({ focus }: { focus?: string | undefined }) {
  const qc = useQueryClient();
  const workflows = useView<Workflow & { key: string; requiresApproval: boolean; engine: string }>(
    "workflows",
    "workflows",
    { order: { column: "name" } },
  );
  const runs = useView<RunRow>("workflowRuns", "workflow_runs", {
    order: { column: "at", ascending: false },
    limit: 100,
  });
  const pending = useView<{
    id: string;
    title: string;
    targetId: string;
    requestedBy: string | null;
    at: string;
  }>("approvals", "approvals", { eq: { kind: "workflow_run", status: "pending" } });
  const { q: people } = usePeople();
  const wfName = (id: string) => workflows.data?.find((w) => w.id === id)?.name ?? "—";
  const refresh = () =>
    invalidate(qc, ["workflows", "workflowRuns", "approvals", "tasks", "notifications"]);
  const active = (people.data ?? []).filter((p) => p.accountStatus === "active");

  return (
    <>
      <Panel
        title="Built-in workflows"
        meta={
          <Action
            label="Run scheduled checks now"
            size="xs"
            permission="automations.manage"
            needsReason={false}
            impact={[
              "Checks overdue invoices, renewals, document expiry and ticket response times. Already-handled items are skipped.",
            ]}
            onConfirm={async () => {
              const r = await mutate<Record<string, number>>("run_automation_checks", {});
              refresh();
              return `Checked: ${r["overdueInvoices"]} overdue invoices, ${r["renewals"]} renewals, ${r["documentsExpiring"]} documents, ${r["ticketsBreached"]} tickets`;
            }}
          />
        }
      >
        <Q q={workflows} empty={{ title: "No workflows" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(w) => w.id}
              cols={[
                {
                  header: "Workflow",
                  cell: (w) => (
                    <div>
                      <div className="font-semibold">{w.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {w.trigger} · v{w.version}
                      </div>
                    </div>
                  ),
                },
                { header: "Module", cell: (w) => w.module },
                {
                  header: "State",
                  cell: (w) => (
                    <div className="flex flex-wrap gap-1">
                      <Pill tone={w.enabled ? "good" : "muted"}>
                        {w.enabled ? "enabled" : "disabled"}
                      </Pill>
                      {w.requiresApproval && <Pill tone="info">approval</Pill>}
                    </div>
                  ),
                },
                {
                  header: "Last 7 days",
                  cell: (w) => (
                    <span className="text-xs">
                      {w.runs7d} runs ·{" "}
                      <span className={w.failures7d ? "text-destructive" : ""}>
                        {w.failures7d} failed
                      </span>
                    </span>
                  ),
                },
                {
                  header: "Last run",
                  cell: (w) => (
                    <span className="text-xs text-muted-foreground">{fmtAgo(w.lastRun)}</span>
                  ),
                },
                {
                  header: "",
                  className: "text-right",
                  cell: (w) => (
                    <Action
                      label={w.enabled ? "Disable" : "Enable"}
                      size="xs"
                      variant="ghost"
                      permission="automations.manage"
                      destructive={w.enabled}
                      impact={
                        w.enabled
                          ? ["WorkOSystem stops this automation; the work it did becomes manual."]
                          : ["The automation resumes for new events."]
                      }
                      onConfirm={async (reason) => {
                        await mutate("set_workflow_enabled", {
                          id: w.id,
                          enabled: !w.enabled,
                          version: w.version,
                          reason,
                        });
                        refresh();
                      }}
                    />
                  ),
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Waiting for approval">
        <Q
          q={pending}
          empty={{
            title: "No runs waiting",
            detail:
              "Approval-gated workflows (overdue reminders, offboarding hand-over) wait here.",
          }}
        >
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(a) => a.id}
              cols={[
                { header: "Run", cell: (a) => <span className="font-semibold">{a.title}</span> },
                { header: "Raised", cell: (a) => <span className="text-xs">{fmtAgo(a.at)}</span> },
                {
                  header: "",
                  className: "text-right",
                  cell: (a) => (
                    <DecideRun
                      a={a}
                      people={active.map((p) => ({ value: p.id, label: p.name }))}
                      onDone={refresh}
                    />
                  ),
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Executions">
        <Q q={runs} empty={{ title: "No executions yet" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(r) => r.id}
              focus={focus}
              cols={[
                {
                  header: "When",
                  cell: (r) => <span className="text-xs">{fmtDate(r.at, true)}</span>,
                },
                { header: "Workflow", cell: (r) => wfName(r.workflowId) },
                { header: "Status", cell: (r) => <Pill value={r.status} /> },
                {
                  header: "Detail",
                  cell: (r) => (
                    <div className="max-w-md text-xs">
                      {r.detail}
                      <div className="font-mono text-[10px] text-muted-foreground">
                        key {r.idempotencyKey}
                      </div>
                    </div>
                  ),
                },
                {
                  header: "",
                  className: "text-right",
                  cell: (r) =>
                    r.status === "failed" ? (
                      r.retrySafe ? (
                        <RetryRun
                          run={r}
                          people={active.map((p) => ({ value: p.id, label: p.name }))}
                          needsTarget={
                            workflows.data?.find((w) => w.id === r.workflowId)?.key ===
                            "offboarding_reassignment"
                          }
                          onDone={refresh}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">Not retry-safe</span>
                      )
                    ) : null,
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <p className="text-[11px] text-muted-foreground">
        Runs are keyed: a trigger seen twice is recorded as a skipped duplicate instead of acting
        twice.
      </p>
    </>
  );
}

function DecideRun({
  a,
  people,
  onDone,
}: {
  a: { id: string; title: string; requestedBy: string | null };
  people: { value: string; label: string }[];
  onDone: () => void;
}) {
  const [to, setTo] = useState("");
  const offboarding = a.title.startsWith("Reassign work of");
  return (
    <div className="flex justify-end gap-1.5">
      <Action
        label="Approve"
        size="xs"
        permission={offboarding ? "users.suspend" : "automations.approve"}
        needsReason={false}
        valid={!offboarding || !!to}
        fields={
          offboarding ? (
            <Field label="Hand work to" htmlFor={`dr-${a.id}`}>
              <NativeSelect
                id={`dr-${a.id}`}
                value={to}
                onChange={setTo}
                placeholder="Choose"
                options={people}
              />
            </Field>
          ) : undefined
        }
        onConfirm={async () => {
          const r = await mutate<{ result: string }>("decide_approval", {
            id: a.id,
            approve: true,
            ...(offboarding ? { input: { to } } : {}),
          });
          onDone();
          return `Run ${r.result.replace(/_/g, " ")}`;
        }}
      />
      <Action
        label="Reject"
        size="xs"
        variant="ghost"
        permission={offboarding ? "users.suspend" : "automations.approve"}
        onConfirm={async (note) => {
          await mutate("decide_approval", { id: a.id, approve: false, note });
          onDone();
        }}
      />
    </div>
  );
}

function RetryRun({
  run,
  people,
  needsTarget,
  onDone,
}: {
  run: RunRow;
  people: { value: string; label: string }[];
  needsTarget: boolean;
  onDone: () => void;
}) {
  const [to, setTo] = useState("");
  return (
    <Action
      label="Retry"
      size="xs"
      permission="automations.retry"
      needsReason={false}
      valid={!needsTarget || !!to}
      impact={[
        "Runs again with the same idempotency key; refused if another run with that key already took effect.",
      ]}
      fields={
        needsTarget ? (
          <Field label="Hand work to" htmlFor={`rr-${run.id}`}>
            <NativeSelect
              id={`rr-${run.id}`}
              value={to}
              onChange={setTo}
              placeholder="Choose"
              options={people}
            />
          </Field>
        ) : undefined
      }
      onConfirm={async () => {
        const r = await mutate<{ status: string }>("retry_workflow_run", {
          id: run.id,
          ...(needsTarget ? { input: { to } } : {}),
        });
        onDone();
        return `Retry ${r.status}`;
      }}
    />
  );
}

// ── Integrations & AI ─────────────────────────────────────────────────────────────────────
export function IntegrationsArea({ focus, only }: { focus?: string | undefined; only?: string[] }) {
  const qc = useQueryClient();
  const q = useView<
    Integration & {
      name: string;
      category: string;
      description: string;
      scopesRequired: string[];
      scopesGranted: string[];
      lastError: string | null;
    }
  >("integrations", "integrations", { order: { column: "name" } });
  return (
    <Panel title={only ? "Provider" : "Integration catalogue"}>
      <Q q={q} empty={{ title: "No integrations" }}>
        {(rows) => (
          <Table
            rows={rows.filter((i) => !only || only.includes(i.id))}
            rowKey={(i) => i.id}
            focus={focus}
            cols={[
              {
                header: "Integration",
                cell: (i) => (
                  <div>
                    <div className="font-semibold">{i.name}</div>
                    <div className="max-w-xs text-xs text-muted-foreground">{i.description}</div>
                  </div>
                ),
              },
              {
                header: "Status",
                cell: (i) => (
                  <div>
                    <Pill value={i.status} />
                    {i.lastError && (
                      <div className="mt-1 text-xs text-destructive">{i.lastError}</div>
                    )}
                  </div>
                ),
              },
              {
                header: "Scopes",
                cell: (i) => (
                  <span className="text-xs">
                    {(i.scopesGranted.length ? i.scopesGranted : i.scopesRequired).join(", ")}
                    {!i.scopesGranted.length && (
                      <span className="text-muted-foreground"> (required)</span>
                    )}
                  </span>
                ),
              },
              {
                header: "Credential expiry",
                cell: (i) => <span className="text-xs">{fmtDate(i.credentialExpiresAt)}</span>,
              },
              {
                header: "Used by",
                cell: (i) => <span className="text-xs">{i.dependentModules.join(", ")}</span>,
              },
              {
                header: "",
                className: "text-right",
                cell: (i) =>
                  ["connected", "expiring", "failed"].includes(i.status) ? (
                    <Action
                      label="Revoke"
                      size="xs"
                      permission="integrations.revoke"
                      destructive
                      impact={[
                        `Dependent modules (${i.dependentModules.join(", ")}) lose this connection in WorkOSystem.`,
                      ]}
                      onConfirm={async (reason) => {
                        await mutate("revoke_integration", { id: i.id, reason });
                        invalidate(qc, ["integrations"]);
                      }}
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Connect: needs provider credentials
                    </span>
                  ),
              },
            ]}
          />
        )}
      </Q>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Credential values never reach the browser. Connecting a provider requires its OAuth app or
        API key to be configured on the server; until then the status stays “not configured”.
      </p>
    </Panel>
  );
}

export function AiArea() {
  return (
    <>
      <IntegrationsArea only={["ai_provider"]} />
      <FlagsPanel only={["ai.workflow_drafting"]} />
      <Panel title="Safeguards">
        <ul className="space-y-1.5 text-[13px] text-muted-foreground">
          <li>
            AI actions run with the invoking person's permissions and never more (the database
            checks every write).
          </li>
          <li>High-impact actions use the same approval queue as people.</li>
          <li>No AI provider is connected, so no prompts or data leave Scale-R's systems.</li>
        </ul>
      </Panel>
    </>
  );
}

// ── Monitoring ────────────────────────────────────────────────────────────────────────────
type SystemRow = {
  id: string;
  name: string;
  clientId: string | null;
  environment: string;
  statusSource: string;
  status: string;
  lastChecked: string | null;
  scope: string;
};
export function MonitoringArea() {
  const qc = useQueryClient();
  const systems = useView<SystemRow>("systems", "systems", { order: { column: "name" } });
  const incidents = useView<Incident>("incidents", "incidents", {
    order: { column: "openedAt", ascending: false },
    limit: 50,
  });
  const deployments = useView<{
    id: string;
    systemId: string;
    version: string;
    at: string;
    by: string;
    result: string;
    notes: string;
  }>("deployments", "deployments", { order: { column: "at", ascending: false }, limit: 30 });
  const { name } = usePeople();
  const sysName = (id: string) => systems.data?.find((s) => s.id === id)?.name ?? "—";
  const refresh = () => invalidate(qc, ["systems", "incidents", "deployments", "platformMeta"]);
  const sysOptions = (systems.data ?? []).map((s) => ({ value: s.id, label: s.name }));

  return (
    <>
      <Panel title="Registered systems" meta={<SystemEditor onDone={refresh} />}>
        <Q
          q={systems}
          empty={{
            title: "No systems registered",
            detail:
              "Register WorkOSystem, the Control Centre and client systems to track their status.",
          }}
        >
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(s) => s.id}
              cols={[
                {
                  header: "System",
                  cell: (s) => (
                    <div>
                      <div className="font-semibold">{s.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {s.environment} · {s.scope}
                      </div>
                    </div>
                  ),
                },
                { header: "Status", cell: (s) => <Pill value={s.status} /> },
                {
                  header: "Source",
                  cell: (s) => (
                    <span className="text-xs">
                      {s.statusSource === "manual"
                        ? "Entered by hand (not monitored)"
                        : s.statusSource}
                    </span>
                  ),
                },
                {
                  header: "Last checked",
                  cell: (s) => (
                    <span className="text-xs text-muted-foreground">{fmtAgo(s.lastChecked)}</span>
                  ),
                },
                {
                  header: "",
                  className: "text-right",
                  cell: (s) => <SystemEditor system={s} onDone={refresh} />,
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Incidents" meta={<DeclareIncident systems={sysOptions} onDone={refresh} />}>
        <Q q={incidents} empty={{ title: "No incidents recorded" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(i) => i.id}
              cols={[
                {
                  header: "Incident",
                  cell: (i) => (
                    <div>
                      <div className="font-semibold">{i.title}</div>
                      <div className="text-xs text-muted-foreground">{sysName(i.systemId)}</div>
                    </div>
                  ),
                },
                { header: "Severity", cell: (i) => <Pill value={i.severity} /> },
                { header: "Status", cell: (i) => <Pill value={i.status} /> },
                {
                  header: "Opened",
                  cell: (i) => <span className="text-xs">{fmtAgo(i.openedAt)}</span>,
                },
                { header: "Assignee", cell: (i) => name(i.assigneeId) },
                {
                  header: "",
                  className: "text-right",
                  cell: (i) =>
                    i.status === "resolved" ? null : <IncidentStatus i={i} onDone={refresh} />,
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Deployments" meta={<RecordDeployment systems={sysOptions} onDone={refresh} />}>
        <Q
          q={deployments}
          empty={{
            title: "No deployments recorded",
            detail: "Record releases here (or connect GitHub to record them automatically).",
          }}
        >
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(d) => d.id}
              cols={[
                {
                  header: "When",
                  cell: (d) => <span className="text-xs">{fmtDate(d.at, true)}</span>,
                },
                { header: "System", cell: (d) => sysName(d.systemId) },
                {
                  header: "Version",
                  cell: (d) => <span className="font-mono text-xs">{d.version}</span>,
                },
                { header: "Result", cell: (d) => <Pill value={d.result} /> },
                { header: "By", cell: (d) => name(d.by) },
                {
                  header: "Notes",
                  cell: (d) => <span className="text-xs text-muted-foreground">{d.notes}</span>,
                },
              ]}
            />
          )}
        </Q>
      </Panel>
    </>
  );
}

function SystemEditor({ system, onDone }: { system?: SystemRow; onDone: () => void }) {
  const [name, setName] = useState(system?.name ?? "");
  const [env_, setEnv] = useState(system?.environment ?? "production");
  const [status, setStatus] = useState(system?.status ?? "unknown");
  const [scope, setScope] = useState(system?.scope ?? "platform");
  return (
    <Action
      label={system ? "Update status" : "Register system"}
      size="xs"
      variant={system ? "ghost" : undefined}
      permission="operations.manage"
      needsReason={false}
      valid={!!name.trim()}
      impact={["Manual status is labelled as such in both apps; it is never shown as monitored."]}
      fields={
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" htmlFor="sy-n">
            <Input
              id="sy-n"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!!system}
            />
          </Field>
          <Field label="Environment" htmlFor="sy-e">
            <NativeSelect
              id="sy-e"
              value={env_}
              onChange={setEnv}
              options={["production", "staging", "development"].map((v) => ({
                value: v,
                label: v,
              }))}
            />
          </Field>
          <Field label="Status (manual)" htmlFor="sy-s">
            <NativeSelect
              id="sy-s"
              value={status}
              onChange={setStatus}
              options={["operational", "degraded", "outage", "unknown"].map((v) => ({
                value: v,
                label: v,
              }))}
            />
          </Field>
          <Field label="Scope" htmlFor="sy-sc">
            <NativeSelect
              id="sy-sc"
              value={scope}
              onChange={setScope}
              options={[
                { value: "platform", label: "Scale-R platform" },
                { value: "client", label: "Client system" },
              ]}
            />
          </Field>
        </div>
      }
      onConfirm={async () => {
        await mutate("upsert_system", {
          id: system?.id ?? null,
          name,
          environment: env_,
          status,
          scope,
        });
        onDone();
      }}
    />
  );
}

function DeclareIncident({
  systems,
  onDone,
}: {
  systems: { value: string; label: string }[];
  onDone: () => void;
}) {
  const [title, setTitle] = useState("");
  const [sys, setSys] = useState("");
  const [sev, setSev] = useState("sev3");
  return (
    <Action
      label="Declare incident"
      size="xs"
      permission="operations.manage"
      needsReason={false}
      valid={!!title.trim() && !!sys}
      impact={["sev1/sev2 incidents show a banner to everyone in WorkOSystem until resolved."]}
      fields={
        <>
          <Field label="What is happening" htmlFor="in-t">
            <Input id="in-t" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="System" htmlFor="in-s">
              <NativeSelect
                id="in-s"
                value={sys}
                onChange={setSys}
                placeholder="Choose"
                options={systems}
              />
            </Field>
            <Field label="Severity" htmlFor="in-v">
              <NativeSelect
                id="in-v"
                value={sev}
                onChange={setSev}
                options={["sev1", "sev2", "sev3", "sev4"].map((v) => ({ value: v, label: v }))}
              />
            </Field>
          </div>
        </>
      }
      onConfirm={async () => {
        await mutate("declare_incident", { title, systemId: sys, severity: sev });
        onDone();
      }}
    />
  );
}

function IncidentStatus({ i, onDone }: { i: Incident; onDone: () => void }) {
  const next =
    i.status === "open" ? "investigating" : i.status === "investigating" ? "mitigated" : "resolved";
  return (
    <Action
      label={`Mark ${next}`}
      size="xs"
      variant="ghost"
      permission="operations.manage"
      needsReason={false}
      onConfirm={async () => {
        await mutate("update_incident", { id: i.id, status: next });
        onDone();
      }}
    />
  );
}

function RecordDeployment({
  systems,
  onDone,
}: {
  systems: { value: string; label: string }[];
  onDone: () => void;
}) {
  const [sys, setSys] = useState("");
  const [version, setVersion] = useState("");
  const [result, setResult] = useState("succeeded");
  const [notes, setNotes] = useState("");
  return (
    <Action
      label="Record deployment"
      size="xs"
      permission="operations.manage"
      needsReason={false}
      valid={!!sys && !!version.trim()}
      fields={
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="System" htmlFor="dp-s">
              <NativeSelect
                id="dp-s"
                value={sys}
                onChange={setSys}
                placeholder="Choose"
                options={systems}
              />
            </Field>
            <Field label="Version" htmlFor="dp-v">
              <Input id="dp-v" value={version} onChange={(e) => setVersion(e.target.value)} />
            </Field>
            <Field label="Result" htmlFor="dp-r">
              <NativeSelect
                id="dp-r"
                value={result}
                onChange={setResult}
                options={["succeeded", "failed", "rolled_back"].map((v) => ({
                  value: v,
                  label: v.replace("_", " "),
                }))}
              />
            </Field>
          </div>
          <Field label="Notes" htmlFor="dp-n">
            <Textarea id="dp-n" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </>
      }
      onConfirm={async () => {
        await mutate("record_deployment", { systemId: sys, version, result, notes });
        onDone();
      }}
    />
  );
}

// ── Configuration ─────────────────────────────────────────────────────────────────────────
export function ConfigurationArea() {
  const qc = useQueryClient();
  const config = useView<ConfigEntry & { description: string; version: number }>(
    "config",
    "app_config",
    { order: { column: "key" } },
  );
  const history = useView<{
    id: number;
    key: string;
    value: unknown;
    version: number;
    changedAt: string;
    changedBy: string | null;
  }>("config", "config_history", { order: { column: "changedAt", ascending: false }, limit: 30 });
  const { name } = usePeople();
  return (
    <>
      <FlagsPanel />
      <Panel title="Company & application settings">
        <Q q={config} empty={{ title: "No settings" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(c) => c.key}
              cols={[
                {
                  header: "Setting",
                  cell: (c) => (
                    <div>
                      <code className="font-mono text-xs">{c.key}</code>
                      <div className="text-xs text-muted-foreground">{c.description}</div>
                    </div>
                  ),
                },
                {
                  header: "Value",
                  cell: (c) => (
                    <code className="break-all font-mono text-xs">{JSON.stringify(c.value)}</code>
                  ),
                },
                {
                  header: "Version",
                  cell: (c) => <span className="font-mono text-xs">v{c.version}</span>,
                },
                {
                  header: "",
                  className: "text-right",
                  cell: (c) => (
                    <ConfigEditor
                      entry={c}
                      onDone={() => invalidate(qc, ["config", "platformMeta"])}
                    />
                  ),
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Change history">
        <Q q={history} empty={{ title: "No changes yet" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(h) => String(h.id)}
              cols={[
                {
                  header: "When",
                  cell: (h) => <span className="text-xs">{fmtDate(h.changedAt, true)}</span>,
                },
                {
                  header: "Setting",
                  cell: (h) => <code className="font-mono text-xs">{h.key}</code>,
                },
                {
                  header: "Previous value",
                  cell: (h) => (
                    <code className="break-all font-mono text-xs">{JSON.stringify(h.value)}</code>
                  ),
                },
                { header: "By", cell: (h) => name(h.changedBy) },
              ]}
            />
          )}
        </Q>
      </Panel>
    </>
  );
}

function ConfigEditor({
  entry,
  onDone,
}: {
  entry: ConfigEntry & { version: number };
  onDone: () => void;
}) {
  const [text, setText] = useState(JSON.stringify(entry.value, null, 2));
  let parsed: unknown;
  let ok = true;
  try {
    parsed = JSON.parse(text);
  } catch {
    ok = false;
  }
  return (
    <Action
      label="Edit"
      size="xs"
      variant="ghost"
      permission="config.manage"
      valid={ok}
      impact={[
        "Applies to both apps on their next request. If someone else saved first, nothing is overwritten.",
      ]}
      fields={
        <Field
          label={`${entry.key} (JSON)`}
          htmlFor={`cfg-${entry.key}`}
          hint={ok ? undefined : "Not valid JSON"}
        >
          <Textarea
            id={`cfg-${entry.key}`}
            className="font-mono text-xs"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
      }
      onConfirm={async (reason) => {
        await mutate("set_config", {
          key: entry.key,
          value: parsed,
          version: entry.version,
          reason,
        });
        onDone();
      }}
    />
  );
}

export function FlagsPanel({ only }: { only?: string[] }) {
  const qc = useQueryClient();
  const flags = useView<FeatureFlag>("flags", "feature_flags", { order: { column: "key" } });
  return (
    <Panel title="Feature flags">
      <Q q={flags} empty={{ title: "No flags" }}>
        {(rows) => (
          <Table
            rows={rows.filter((f) => !only || only.includes(f.key))}
            rowKey={(f) => f.key}
            cols={[
              {
                header: "Flag",
                cell: (f) => (
                  <div>
                    <code className="font-mono text-xs">{f.key}</code>
                    <div className="text-xs text-muted-foreground">{f.description}</div>
                  </div>
                ),
              },
              {
                header: "State",
                cell: (f) => (
                  <Pill tone={f.enabled ? "good" : "muted"}>{f.enabled ? "on" : "off"}</Pill>
                ),
              },
              {
                header: "Changed",
                cell: (f) => (
                  <span className="text-xs text-muted-foreground">{fmtAgo(f.updatedAt)}</span>
                ),
              },
              {
                header: "",
                className: "text-right",
                cell: (f) => (
                  <Action
                    label={f.enabled ? "Turn off" : "Turn on"}
                    size="xs"
                    variant="ghost"
                    permission="flags.manage"
                    destructive={f.enabled}
                    impact={["Applies in both apps on their next request."]}
                    onConfirm={async (reason) => {
                      await mutate("set_feature_flag", { key: f.key, enabled: !f.enabled, reason });
                      invalidate(qc, ["flags"]);
                    }}
                  />
                ),
              },
            ]}
          />
        )}
      </Q>
    </Panel>
  );
}

// ── Database & compatibility ──────────────────────────────────────────────────────────────
export function DatabaseArea() {
  const { meta } = useMe();
  return (
    <>
      <Panel title="Schema & environment">
        <div className="grid gap-2 text-[13px] sm:grid-cols-2">
          <div>
            <span className="text-muted-foreground">Environment: </span>
            <strong>{meta?.environment ?? "unknown"}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">Backend contract: </span>
            <strong className="font-mono">{meta?.contractVersion ?? "unknown"}</strong>
          </div>
        </div>
      </Panel>
      <Panel title="Backups & restore">
        <EmptyState
          title="Managed by the database provider"
          detail="Backups and point-in-time restore are performed in the Supabase dashboard (Database → Backups). Restores are two-person by policy: one administrator requests, a second performs it, and both apps show the maintenance banner while it runs (Configuration → platform.maintenance). Reading backup status here needs a Supabase management access token, which has not been provided."
        />
      </Panel>
      <Panel title="Retention">
        <EmptyState
          title="Retention is a Scale-R decision"
          detail="Set documents.default_retention_days under Configuration once the retention policy is agreed. Financial records are never deleted (corrections are reversals)."
        />
      </Panel>
    </>
  );
}

export function CompatibilityArea() {
  const { meta } = useMe();
  const ok = meta ? isCompatible(CONTRACT_VERSION, meta) : false;
  return (
    <Panel title="Contract versions">
      <div className="space-y-2 text-[13px]">
        <div className="flex justify-between">
          <span className="text-muted-foreground">This Control Centre build</span>
          <code className="font-mono">
            {CONTRACT_VERSION} · app {env.appVersion}
          </code>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Backend contract</span>
          <code className="font-mono">{meta?.contractVersion ?? "unreachable"}</code>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Minimum client version</span>
          <code className="font-mono">{meta?.minClientVersion ?? "—"}</code>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Vendored contract files</span>
          <code className="font-mono">
            {Object.keys(lock.files).length} (lock {lock.contractVersion})
          </code>
        </div>
        <Pill tone={ok ? "good" : "bad"}>
          {ok ? "compatible" : "incompatible — update this app"}
        </Pill>
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">
        WorkOSystem performs the same check on start-up. The platform's drift check (npm run
        contracts:check) verifies both apps carry identical contracts.
      </p>
    </Panel>
  );
}
