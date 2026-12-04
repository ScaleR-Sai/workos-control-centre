import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  budgetUsedPct,
  parseAmountToMinor,
  workosLinks,
  type Client,
  type DocumentRecord,
  type FinancialPeriod,
  type Money,
  type Objective,
  type PipelineStage,
  type Project,
  type ServicePackage,
  type Subscription,
  type Task,
} from "@/contracts";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { env } from "@/lib/env";
import { invalidate, mutate, useFn, useView } from "@/lib/cc/api";
import { useMe } from "@/lib/cc/session";
import { Panel } from "../States";
import {
  Action,
  EmptyState,
  Field,
  NativeSelect,
  Pill,
  Q,
  Table,
  fmtAgo,
  fmtDate,
  fmtMoney,
} from "../kit";
import { usePeople } from "./people";

const wos = () => (env.workosystemUrl ? workosLinks(env.workosystemUrl) : null);

function OpenInWorkOS({
  href,
  label = "Open in WorkOSystem",
}: {
  href: string | undefined;
  label?: string;
}) {
  if (!href) return null;
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
    >
      {label} <ExternalLink className="h-3 w-3" aria-hidden />
    </a>
  );
}

// ── Clients ───────────────────────────────────────────────────────────────────────────────
type ClientRow = Client & { possibleDuplicateOf: string | null; version: number };

export function ClientsArea({ focus }: { focus?: string | undefined }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const clients = useView<ClientRow>("clients", "clients", {
    order: { column: "name" },
    search: { columns: ["name", "industry"], term: search },
  });
  const { q: people, name } = usePeople();
  const refresh = () => invalidate(qc, ["clients"]);
  const active = (people.data ?? []).filter((p) => p.accountStatus === "active");

  return (
    <Panel title="Client directory" meta={<OpenInWorkOS href={wos()?.clients()} />}>
      <Input
        aria-label="Search clients"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name or industry"
        className="mb-3 h-8 max-w-sm text-sm"
      />
      <Q
        q={clients}
        empty={{
          title: search ? "No clients match" : "No clients yet",
          detail: search ? undefined : "Clients are created in WorkOSystem (Clients → New client).",
        }}
      >
        {(rows) => (
          <Table
            rows={rows}
            rowKey={(c) => c.id}
            focus={focus}
            cols={[
              {
                header: "Client",
                cell: (c) => (
                  <div>
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-xs text-muted-foreground">{c.industry || "—"}</div>
                    {c.possibleDuplicateOf && <Pill tone="warn">possible duplicate</Pill>}
                  </div>
                ),
              },
              { header: "Status", cell: (c) => <Pill value={c.status} /> },
              { header: "Owner", cell: (c) => name(c.ownerId) },
              {
                header: "Outstanding",
                cell: (c) => (
                  <span className="tabular">
                    {c.outstanding ? (
                      fmtMoney(c.outstanding)
                    ) : (
                      <span className="text-muted-foreground" title="Needs finance.read">
                        hidden
                      </span>
                    )}
                  </span>
                ),
              },
              {
                header: "Last activity",
                cell: (c) => (
                  <span className="text-xs text-muted-foreground">{fmtAgo(c.lastActivity)}</span>
                ),
              },
              {
                header: "",
                className: "text-right",
                cell: (c) => (
                  <ClientActions
                    c={c}
                    all={rows}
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
  );
}

function ClientActions({
  c,
  all,
  people,
  onDone,
}: {
  c: ClientRow;
  all: ClientRow[];
  people: { value: string; label: string }[];
  onDone: () => void;
}) {
  const [owner, setOwner] = useState("");
  const [keep, setKeep] = useState(c.possibleDuplicateOf ?? "");
  const archived = c.status === "archived";
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      <Action
        label="Transfer owner"
        size="xs"
        permission="clients.manage"
        valid={!!owner}
        impact={["The new owner sees the client, its follow-ups and notifications in WorkOSystem."]}
        fields={
          <Field label="New owner" htmlFor={`own-${c.id}`}>
            <NativeSelect
              id={`own-${c.id}`}
              value={owner}
              onChange={setOwner}
              placeholder="Choose"
              options={people.filter((p) => p.value !== c.ownerId)}
            />
          </Field>
        }
        onConfirm={async (reason) => {
          await mutate("transfer_client_owner", { id: c.id, ownerId: owner, reason });
          onDone();
        }}
      />
      <Action
        label={archived ? "Restore" : "Archive"}
        size="xs"
        permission="clients.archive"
        destructive={!archived}
        impact={
          archived
            ? ["The client returns to WorkOSystem lists."]
            : [
                "Leaves WorkOSystem pickers; history is kept.",
                "Portal access for the client's users ends.",
                "Refused while invoices are unpaid.",
              ]
        }
        onConfirm={async (reason) => {
          await mutate("archive_client", { id: c.id, reason, restore: archived });
          onDone();
        }}
      />
      <Action
        label="Merge into…"
        size="xs"
        variant="ghost"
        permission="clients.manage"
        destructive
        valid={!!keep && keep !== c.id}
        impact={[
          "Contacts, notes, deals, projects, invoices and documents move to the kept client.",
          "This record is retired and points to the kept one.",
        ]}
        fields={
          <Field label="Keep this client" htmlFor={`merge-${c.id}`}>
            <NativeSelect
              id={`merge-${c.id}`}
              value={keep}
              onChange={setKeep}
              placeholder="Choose"
              options={all
                .filter((x) => x.id !== c.id)
                .map((x) => ({ value: x.id, label: x.name }))}
            />
          </Field>
        }
        onConfirm={async (reason) => {
          await mutate("merge_clients", { keepId: keep, mergeId: c.id, reason });
          onDone();
        }}
      />
    </div>
  );
}

// ── Projects & work ───────────────────────────────────────────────────────────────────────
type ProjectRow = Project & { version: number };
export function ProjectsArea({ focus }: { focus?: string | undefined }) {
  const qc = useQueryClient();
  const { me } = useMe();
  const projects = useView<ProjectRow>("projects", "projects", { order: { column: "due" } });
  const tasks = useView<Task>("tasks", "tasks", {
    in: { state: ["blocked", "todo", "in_progress", "awaiting_external", "in_review"] },
    order: { column: "due" },
    limit: 1000,
  });
  const { q: people, name } = usePeople();
  const today = new Date().toISOString().slice(0, 10);
  const attention = (tasks.data ?? []).filter(
    (t) => t.state === "blocked" || (t.due && t.due < today),
  );
  const active = (people.data ?? []).filter((p) => p.accountStatus === "active");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [assignee, setAssignee] = useState("");
  void me;

  return (
    <>
      <Panel title="Portfolio">
        <Q q={projects} empty={{ title: "No active projects" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(p) => p.id}
              focus={focus}
              cols={[
                {
                  header: "Project",
                  cell: (p) => (
                    <div>
                      <div className="font-semibold">{p.name}</div>
                      <OpenInWorkOS href={wos()?.project(p.id)} label="Open" />
                    </div>
                  ),
                },
                {
                  header: "Status",
                  cell: (p) => (
                    <div className="flex gap-1">
                      <Pill value={p.status} />
                      <Pill value={p.health} />
                    </div>
                  ),
                },
                { header: "Owner", cell: (p) => name(p.ownerId) },
                {
                  header: "Due",
                  cell: (p) => (
                    <span
                      className={
                        p.due < today && p.status !== "completed" ? "text-destructive" : ""
                      }
                    >
                      {fmtDate(p.due)}
                    </span>
                  ),
                },
                {
                  header: "Budget used",
                  cell: (p) => {
                    if (!p.spent || !p.budget) return <span className="text-xs">—</span>;
                    const pct = budgetUsedPct(norm(p.spent), norm(p.budget));
                    return (
                      <span className="tabular text-xs">
                        {fmtMoney(p.spent)} / {fmtMoney(p.budget)}{" "}
                        <Pill tone={pct >= 100 ? "bad" : pct >= 85 ? "warn" : "muted"}>{pct}%</Pill>
                      </span>
                    );
                  },
                },
                {
                  header: "",
                  className: "text-right",
                  cell: (p) => (
                    <ProjectOwner
                      p={p}
                      people={active.map((x) => ({ value: x.id, label: x.name }))}
                      onDone={() => invalidate(qc, ["projects"])}
                    />
                  ),
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel
        title="Overdue and blocked work"
        meta={
          <Action
            label={`Reassign ${selected.size || ""} selected`}
            size="xs"
            permission="tasks.manage"
            needsReason={false}
            valid={selected.size > 0 && !!assignee}
            impact={["Selected tasks move to the new assignee's WorkOSystem task list."]}
            fields={
              <Field label="Assign to" htmlFor="re-to">
                <NativeSelect
                  id="re-to"
                  value={assignee}
                  onChange={setAssignee}
                  placeholder="Choose"
                  options={active.map((p) => ({ value: p.id, label: p.name }))}
                />
              </Field>
            }
            onConfirm={async () => {
              await mutate("reassign_tasks", { taskIds: [...selected], assigneeId: assignee });
              setSelected(new Set());
              invalidate(qc, ["tasks"]);
            }}
          />
        }
      >
        <Q q={tasks} empty={{ title: "No open tasks" }}>
          {() =>
            attention.length === 0 ? (
              <EmptyState title="Nothing overdue or blocked" />
            ) : (
              <Table
                rows={attention}
                rowKey={(t) => t.id}
                cols={[
                  {
                    header: "",
                    cell: (t) => (
                      <input
                        type="checkbox"
                        aria-label={`Select ${t.title}`}
                        checked={selected.has(t.id)}
                        onChange={(e) =>
                          setSelected((s) => {
                            const n = new Set(s);
                            if (e.target.checked) n.add(t.id);
                            else n.delete(t.id);
                            return n;
                          })
                        }
                      />
                    ),
                  },
                  {
                    header: "Task",
                    cell: (t) => (
                      <div>
                        <div className="font-semibold">{t.title}</div>
                        {t.blockedReason && (
                          <div className="text-xs text-destructive">Blocked: {t.blockedReason}</div>
                        )}
                      </div>
                    ),
                  },
                  { header: "Assignee", cell: (t) => name(t.assigneeId) },
                  { header: "State", cell: (t) => <Pill value={t.state} /> },
                  {
                    header: "Due",
                    cell: (t) => (
                      <span className={t.due && t.due < today ? "text-destructive" : ""}>
                        {fmtDate(t.due)}
                      </span>
                    ),
                  },
                ]}
              />
            )
          }
        </Q>
      </Panel>
    </>
  );
}

const norm = (m: Money): Money => ({ ...m, amountMinor: Number(m.amountMinor) });

function ProjectOwner({
  p,
  people,
  onDone,
}: {
  p: ProjectRow;
  people: { value: string; label: string }[];
  onDone: () => void;
}) {
  const [owner, setOwner] = useState("");
  return (
    <Action
      label="Change owner"
      size="xs"
      permission="projects.manage"
      needsReason={false}
      valid={!!owner}
      impact={["The new owner receives the project's alerts in WorkOSystem."]}
      fields={
        <Field label="New owner" htmlFor={`po-${p.id}`}>
          <NativeSelect
            id={`po-${p.id}`}
            value={owner}
            onChange={setOwner}
            placeholder="Choose"
            options={people.filter((x) => x.value !== p.ownerId)}
          />
        </Field>
      }
      onConfirm={async () => {
        await mutate("upsert_project", { id: p.id, ownerId: owner, version: p.version });
        onDone();
      }}
    />
  );
}

// ── Finance ───────────────────────────────────────────────────────────────────────────────
type ApprovalRow = {
  id: string;
  title: string;
  module: string;
  kind: string;
  requestedBy: string | null;
  at: string;
  amount: Money | null;
  href: string;
  status: string;
  targetId: string | null;
};
type LedgerRow = { code: string; name: string; type: string; balance: Money | null };

export function FinanceArea() {
  const qc = useQueryClient();
  const { me } = useMe();
  const approvals = useView<ApprovalRow>("approvals", "approvals", {
    eq: { status: "pending" },
    order: { column: "at" },
  });
  const periods = useView<FinancialPeriod>("periods", "periods", {
    order: { column: "startsOn", ascending: false },
  });
  const ledger = useView<LedgerRow>("ledgerAccounts", "ledger_accounts", {
    order: { column: "code" },
  });
  const recv = useView<{
    currency: string;
    paidMinor: number;
    outstandingMinor: number;
    overdueMinor: number;
  }>("receivables", "receivables_summary");
  const { name } = usePeople();
  const refresh = () =>
    invalidate(qc, [
      "approvals",
      "expenses",
      "periods",
      "ledgerAccounts",
      "adminRequests",
      "journal",
    ]);
  const ar = ledger.data?.find((a) => a.code === "1100")?.balance;
  const zar = recv.data?.find((r) => r.currency === (ar?.currency ?? "ZAR"));

  return (
    <>
      <Panel title="Approval queue" meta={<OpenInWorkOS href={wos()?.finance("approvals")} />}>
        <Q q={approvals} empty={{ title: "Nothing waiting for approval" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(a) => a.id}
              cols={[
                {
                  header: "Item",
                  cell: (a) => (
                    <div>
                      <div className="font-semibold">{a.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {a.module} · {a.kind.replace(/_/g, " ")}
                      </div>
                    </div>
                  ),
                },
                {
                  header: "Amount",
                  cell: (a) => <span className="tabular">{fmtMoney(a.amount)}</span>,
                },
                {
                  header: "Requested",
                  cell: (a) => (
                    <span className="text-xs">
                      {name(a.requestedBy)} · {fmtAgo(a.at)}
                    </span>
                  ),
                },
                {
                  header: "",
                  className: "text-right",
                  cell: (a) =>
                    a.requestedBy === me?.profile.id ? (
                      <span className="text-xs text-muted-foreground">
                        Your request — someone else decides
                      </span>
                    ) : (
                      <div className="flex justify-end gap-1.5">
                        <Action
                          label="Approve"
                          size="xs"
                          permission={
                            a.kind === "expense" ? "finance.approve" : "automations.approve"
                          }
                          needsReason={false}
                          onConfirm={async () => {
                            await mutate("decide_approval", { id: a.id, approve: true });
                            refresh();
                          }}
                        />
                        <Action
                          label="Reject"
                          size="xs"
                          variant="ghost"
                          permission={
                            a.kind === "expense" ? "finance.approve" : "automations.approve"
                          }
                          onConfirm={async (note) => {
                            await mutate("decide_approval", { id: a.id, approve: false, note });
                            refresh();
                          }}
                        />
                      </div>
                    ),
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Ledger integrity">
          {ledger.isPending || recv.isPending ? null : ar && zar ? (
            <div className="space-y-2 text-[13px]">
              <Row k="Accounts receivable (ledger 1100)" v={fmtMoney(ar)} />
              <Row
                k="Outstanding on issued invoices"
                v={fmtMoney({ amountMinor: Number(zar.outstandingMinor), currency: ar.currency })}
              />
              <Pill tone={Number(ar.amountMinor) === Number(zar.outstandingMinor) ? "good" : "bad"}>
                {Number(ar.amountMinor) === Number(zar.outstandingMinor)
                  ? "reconciled"
                  : "does not reconcile — investigate"}
              </Pill>
              <p className="text-[11px] text-muted-foreground">
                Every journal entry is balanced and immutable by database constraint; corrections
                are reversals.
              </p>
            </div>
          ) : (
            <EmptyState
              title="No finance data visible"
              detail="Needs finance.read, or no invoices have been issued yet."
            />
          )}
        </Panel>
        <Panel title="Financial periods" meta={<CreatePeriod onDone={refresh} />}>
          <Q
            q={periods}
            empty={{
              title: "No periods defined",
              detail:
                "Create periods to be able to close months; postings into closed periods are refused.",
            }}
          >
            {(rows) => (
              <Table
                rows={rows}
                rowKey={(p) => p.id}
                cols={[
                  {
                    header: "Period",
                    cell: (p) => (
                      <div>
                        <div className="font-semibold">{p.label}</div>
                        <div className="text-xs text-muted-foreground">
                          {fmtDate(p.startsOn)} – {fmtDate(p.endsOn)}
                        </div>
                      </div>
                    ),
                  },
                  { header: "Status", cell: (p) => <Pill value={p.status} /> },
                  {
                    header: "",
                    className: "text-right",
                    cell: (p) =>
                      p.status === "open" ? (
                        <Action
                          label="Close"
                          size="xs"
                          permission="finance.period.close"
                          destructive
                          approval
                          impact={[
                            "Once approved by a second person, postings dated in this period are refused in WorkOSystem.",
                          ]}
                          onConfirm={async (reason) => {
                            await mutate("request_admin_action", {
                              action: "close_period",
                              payload: { periodId: p.id },
                              reason,
                            });
                            refresh();
                          }}
                        />
                      ) : null,
                  },
                ]}
              />
            )}
          </Q>
        </Panel>
      </div>
      <Panel title="Chart of accounts" meta={<AccountEditor onDone={refresh} />}>
        <Q q={ledger} empty={{ title: "No accounts" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(a) => a.code}
              cols={[
                {
                  header: "Code",
                  cell: (a) => <span className="font-mono text-xs">{a.code}</span>,
                },
                { header: "Account", cell: (a) => a.name },
                {
                  header: "Type",
                  cell: (a) => <span className="text-xs capitalize">{a.type}</span>,
                },
                {
                  header: "Balance",
                  className: "text-right",
                  cell: (a) => (
                    <span className="tabular">{a.balance ? fmtMoney(a.balance) : "hidden"}</span>
                  ),
                },
              ]}
            />
          )}
        </Q>
      </Panel>
    </>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-4">
    <span className="text-muted-foreground">{k}</span>
    <span className="tabular font-semibold">{v}</span>
  </div>
);

function CreatePeriod({ onDone }: { onDone: () => void }) {
  const [label, setLabel] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  return (
    <Action
      label="New period"
      size="xs"
      permission="finance.manage"
      needsReason={false}
      valid={!!label.trim() && !!start && !!end && end >= start}
      fields={
        <>
          <Field label="Label" htmlFor="np-l">
            <Input
              id="np-l"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. January 2027"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Starts" htmlFor="np-s">
              <Input
                id="np-s"
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </Field>
            <Field label="Ends" htmlFor="np-e">
              <Input id="np-e" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </div>
        </>
      }
      onConfirm={async () => {
        await mutate("create_period", { label, startsOn: start, endsOn: end });
        onDone();
      }}
    />
  );
}

function AccountEditor({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("expense");
  return (
    <Action
      label="Add / rename account"
      size="xs"
      permission="finance.manage"
      valid={/^\d{3,6}$/.test(code) && !!name.trim()}
      impact={["New accounts are available for expenses and manual journals in WorkOSystem."]}
      fields={
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Code" htmlFor="la-c">
            <Input
              id="la-c"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
            />
          </Field>
          <Field label="Name" htmlFor="la-n">
            <Input id="la-n" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Type" htmlFor="la-t">
            <NativeSelect
              id="la-t"
              value={type}
              onChange={setType}
              options={["asset", "liability", "equity", "income", "expense"].map((t) => ({
                value: t,
                label: t,
              }))}
            />
          </Field>
        </div>
      }
      onConfirm={async (reason) => {
        await mutate("upsert_ledger_account", { code, name, type, reason });
        onDone();
      }}
    />
  );
}

// ── Planning ──────────────────────────────────────────────────────────────────────────────
export function PlanningArea() {
  const objectives = useView<Objective>("objectives", "objectives", { order: { column: "title" } });
  const { name } = usePeople();
  return (
    <Panel title="Objectives">
      <Q
        q={objectives}
        empty={{
          title: "No objectives yet",
          detail: "Objectives are created in WorkOSystem → Planning.",
        }}
      >
        {(rows) => (
          <Table
            rows={rows}
            rowKey={(o) => o.id}
            cols={[
              {
                header: "Objective",
                cell: (o) => (
                  <div>
                    <div className="font-semibold">{o.title}</div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {o.level} · {o.period}
                    </div>
                  </div>
                ),
              },
              { header: "Owner", cell: (o) => name(o.ownerId) },
              { header: "Progress", cell: (o) => <span className="tabular">{o.progress}%</span> },
              {
                header: "Measures",
                cell: (o) => (
                  <ul className="text-xs text-muted-foreground">
                    {o.measures.map((m) => (
                      <li key={m.label}>
                        {m.label}: {m.current} / {m.target} {m.unit}
                      </li>
                    ))}
                  </ul>
                ),
              },
              { header: "Next review", cell: (o) => fmtDate(o.nextReview) },
            ]}
          />
        )}
      </Q>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Progress is computed by the database from each objective's measures — the same figure
        WorkOSystem shows.
      </p>
    </Panel>
  );
}

// ── Commercial ────────────────────────────────────────────────────────────────────────────
type PackageRow = ServicePackage & { version: number };
export function CommercialArea() {
  const qc = useQueryClient();
  const packages = useView<PackageRow>("packages", "packages", { order: { column: "name" } });
  const subs = useView<Subscription>("subscriptions", "subscriptions", {
    order: { column: "renews" },
  });
  const clients = useView<{ id: string; name: string }>("clients", "clients", {
    select: "id,name",
  });
  const clientName = (id: string) => clients.data?.find((c) => c.id === id)?.name ?? "—";
  const pkgName = (id: string) => packages.data?.find((p) => p.id === id)?.name ?? "—";
  return (
    <>
      <Panel
        title="Service packages"
        meta={<PackageEditor onDone={() => invalidate(qc, ["packages"])} />}
      >
        <Q
          q={packages}
          empty={{
            title: "No packages defined",
            detail:
              "Add Scale-R's service packages and prices; prices stay marked unverified until confirmed.",
          }}
        >
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(p) => p.id}
              cols={[
                {
                  header: "Package",
                  cell: (p) => (
                    <div>
                      <div className="font-semibold">{p.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.kind} · {p.interval}
                      </div>
                    </div>
                  ),
                },
                {
                  header: "Price",
                  cell: (p) => (
                    <span className="tabular">
                      {fmtMoney(p.price)}{" "}
                      {!p.pricingVerified && <Pill tone="warn">unverified</Pill>}
                    </span>
                  ),
                },
                { header: "Clients", cell: (p) => p.activeClients },
                {
                  header: "Entitlements",
                  cell: (p) => (
                    <span className="text-xs text-muted-foreground">
                      {p.entitlements.join(", ") || "—"}
                    </span>
                  ),
                },
                {
                  header: "",
                  className: "text-right",
                  cell: (p) =>
                    !p.pricingVerified ? (
                      <Action
                        label="Mark price verified"
                        size="xs"
                        permission="commercial.manage"
                        onConfirm={async (reason) => {
                          await mutate("upsert_package", {
                            id: p.id,
                            pricingVerified: true,
                            version: p.version,
                            reason,
                          });
                          invalidate(qc, ["packages"]);
                        }}
                      />
                    ) : null,
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Client subscriptions">
        <Q q={subs} empty={{ title: "No subscriptions" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(s) => s.id}
              cols={[
                { header: "Client", cell: (s) => clientName(s.clientId) },
                { header: "Package", cell: (s) => pkgName(s.packageId) },
                { header: "Status", cell: (s) => <Pill value={s.status} /> },
                { header: "MRR", cell: (s) => <span className="tabular">{fmtMoney(s.mrr)}</span> },
                { header: "Renews", cell: (s) => fmtDate(s.renews) },
              ]}
            />
          )}
        </Q>
        <p className="mt-3 text-[11px] text-muted-foreground">
          Card billing and invoices from a billing provider need the billing integration (not
          connected).
        </p>
      </Panel>
    </>
  );
}

function PackageEditor({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState("retainer");
  const [interval, setInterval] = useState("monthly");
  const [price, setPrice] = useState("");
  const [ent, setEnt] = useState("");
  const minor = parseAmountToMinor(price);
  return (
    <Action
      label="New package"
      size="xs"
      permission="commercial.manage"
      valid={!!name.trim() && minor !== null && minor >= 0}
      fields={
        <>
          <Field label="Name" htmlFor="pk-n">
            <Input id="pk-n" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Kind" htmlFor="pk-k">
              <NativeSelect
                id="pk-k"
                value={kind}
                onChange={setKind}
                options={["retainer", "project", "subscription", "add_on"].map((v) => ({
                  value: v,
                  label: v.replace("_", " "),
                }))}
              />
            </Field>
            <Field label="Billing" htmlFor="pk-i">
              <NativeSelect
                id="pk-i"
                value={interval}
                onChange={setInterval}
                options={["monthly", "quarterly", "annual", "once"].map((v) => ({
                  value: v,
                  label: v,
                }))}
              />
            </Field>
            <Field label="Price (ZAR)" htmlFor="pk-p">
              <Input
                id="pk-p"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                inputMode="decimal"
              />
            </Field>
          </div>
          <Field label="Entitlements (one per line)" htmlFor="pk-e">
            <Textarea id="pk-e" value={ent} onChange={(e) => setEnt(e.target.value)} />
          </Field>
        </>
      }
      onConfirm={async (reason) => {
        await mutate("upsert_package", {
          name,
          kind,
          interval,
          price: { amountMinor: minor, currency: "ZAR" },
          entitlements: ent
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          pricingVerified: false,
          reason,
        });
        onDone();
      }}
    />
  );
}

// ── Pipeline configuration ────────────────────────────────────────────────────────────────
export function PipelineArea() {
  const qc = useQueryClient();
  const stages = useView<PipelineStage>("pipelineStages", "pipeline_stages", {
    order: { column: "order" },
  });
  const sources = useView<{ name: string }>("leads", "lead_sources", { order: { column: "name" } });
  const refresh = () => invalidate(qc, ["pipelineStages", "deals", "leads"]);
  const move = async (rows: PipelineStage[], i: number, d: -1 | 1) => {
    const ids = rows.map((r) => r.id);
    const j = i + d;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    await mutate("reorder_pipeline_stages", { order: ids });
    refresh();
  };
  return (
    <>
      <Panel title="Deal stages" meta={<StageEditor onDone={refresh} />}>
        <Q
          q={stages}
          empty={{
            title: "No stages configured",
            detail:
              "WorkOSystem cannot create deals until stages exist. Add Scale-R's real sales stages, including one Won and one Lost stage.",
          }}
        >
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(s) => s.id}
              cols={[
                { header: "#", cell: (s) => <span className="font-mono text-xs">{s.order}</span> },
                { header: "Stage", cell: (s) => <span className="font-semibold">{s.label}</span> },
                {
                  header: "Probability",
                  cell: (s) => (s.probability ?? "—") + (s.probability !== null ? "%" : ""),
                },
                {
                  header: "Type",
                  cell: (s) =>
                    s.isWon ? (
                      <Pill tone="good">won</Pill>
                    ) : s.isLost ? (
                      <Pill tone="bad">lost</Pill>
                    ) : (
                      <Pill tone="info">open</Pill>
                    ),
                },
                {
                  header: "Verified",
                  cell: (s) => (s.verified ? "Yes" : <Pill tone="warn">unverified</Pill>),
                },
                {
                  header: "",
                  className: "text-right",
                  cell: (s) => {
                    const i = rows.indexOf(s);
                    return (
                      <div className="flex justify-end gap-1">
                        <button
                          aria-label={`Move ${s.label} up`}
                          disabled={i === 0}
                          className="rounded p-1 hover:bg-muted disabled:opacity-30"
                          onClick={() => void move(rows, i, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          aria-label={`Move ${s.label} down`}
                          disabled={i === rows.length - 1}
                          className="rounded p-1 hover:bg-muted disabled:opacity-30"
                          onClick={() => void move(rows, i, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <StageEditor stage={s} onDone={refresh} />
                      </div>
                    );
                  },
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel
        title="Lead sources"
        meta={
          <SourcesEditor
            current={(sources.data ?? []).map((s) => s.name)}
            onDone={() => invalidate(qc, ["leads"])}
          />
        }
      >
        <Q
          q={sources}
          empty={{
            title: "No lead sources",
            detail: "Sources make lead reporting consistent (e.g. Referral, Website, LinkedIn).",
          }}
        >
          {(rows) => (
            <div className="flex flex-wrap gap-1.5">
              {rows.map((s) => (
                <Pill key={s.name} tone="info">
                  {s.name}
                </Pill>
              ))}
            </div>
          )}
        </Q>
      </Panel>
    </>
  );
}

function StageEditor({ stage, onDone }: { stage?: PipelineStage; onDone: () => void }) {
  const [label, setLabel] = useState(stage?.label ?? "");
  const [prob, setProb] = useState(String(stage?.probability ?? ""));
  const [kind, setKind] = useState(stage?.isWon ? "won" : stage?.isLost ? "lost" : "open");
  const [verified, setVerified] = useState(stage?.verified ? "yes" : "no");
  const p = prob === "" ? null : Number(prob);
  return (
    <Action
      label={stage ? "Edit" : "Add stage"}
      size="xs"
      variant={stage ? "ghost" : undefined}
      permission="pipeline.configure"
      needsReason={false}
      valid={!!label.trim() && (p === null || (Number.isInteger(p) && p >= 0 && p <= 100))}
      impact={["The WorkOSystem pipeline board and weighted totals use these stages."]}
      fields={
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Label" htmlFor="st-l">
            <Input id="st-l" value={label} onChange={(e) => setLabel(e.target.value)} />
          </Field>
          <Field label="Win probability %" htmlFor="st-p">
            <Input
              id="st-p"
              value={prob}
              onChange={(e) => setProb(e.target.value)}
              inputMode="numeric"
            />
          </Field>
          <Field label="Type" htmlFor="st-k">
            <NativeSelect
              id="st-k"
              value={kind}
              onChange={setKind}
              options={[
                { value: "open", label: "Open" },
                { value: "won", label: "Won" },
                { value: "lost", label: "Lost" },
              ]}
            />
          </Field>
          <Field label="Confirmed by Scale-R" htmlFor="st-v">
            <NativeSelect
              id="st-v"
              value={verified}
              onChange={setVerified}
              options={[
                { value: "no", label: "Not yet" },
                { value: "yes", label: "Yes" },
              ]}
            />
          </Field>
        </div>
      }
      onConfirm={async () => {
        await mutate("upsert_pipeline_stage", {
          id: stage?.id ?? null,
          label,
          probability: p,
          isWon: kind === "won",
          isLost: kind === "lost",
          verified: verified === "yes",
        });
        onDone();
      }}
    />
  );
}

function SourcesEditor({ current, onDone }: { current: string[]; onDone: () => void }) {
  const [text, setText] = useState(current.join("\n"));
  const names = useMemo(
    () => [
      ...new Set(
        text
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ],
    [text],
  );
  return (
    <Action
      label="Edit sources"
      size="xs"
      permission="pipeline.configure"
      needsReason={false}
      valid={names.length > 0}
      fields={
        <Field label="One source per line" htmlFor="src-t">
          <Textarea id="src-t" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
      }
      onConfirm={async () => {
        await mutate("set_lead_sources", { names });
        onDone();
      }}
    />
  );
}

// ── Documents ─────────────────────────────────────────────────────────────────────────────
export function DocumentsArea() {
  const qc = useQueryClient();
  const docs = useView<DocumentRecord & { legalHold: boolean }>("documents", "documents", {
    order: { column: "updatedAt", ascending: false },
  });
  const retention = useView<{ key: string; value: unknown }>("config", "app_config", {
    eq: { key: "documents.default_retention_days" },
  });
  const { name } = usePeople();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <Panel title="Document register">
        <Q
          q={docs}
          empty={{
            title: "No documents",
            detail: "Documents are added in WorkOSystem → Documents.",
          }}
        >
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(d) => d.id}
              cols={[
                {
                  header: "Document",
                  cell: (d) => (
                    <div>
                      <div className="font-semibold">{d.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {d.category} · {d.version}
                      </div>
                    </div>
                  ),
                },
                { header: "Owner", cell: (d) => name(d.ownerId) },
                { header: "Status", cell: (d) => <Pill value={d.status} /> },
                {
                  header: "Access",
                  cell: (d) => (
                    <Pill tone={d.access === "client_shared" ? "warn" : "muted"}>
                      {d.access.replace("_", " ")}
                    </Pill>
                  ),
                },
                {
                  header: "Expires",
                  cell: (d) => (
                    <span className={d.expires && d.expires < today ? "text-destructive" : ""}>
                      {fmtDate(d.expires)}
                    </span>
                  ),
                },
                {
                  header: "Legal hold",
                  cell: (d) => (
                    <Action
                      label={d.legalHold ? "Release hold" : "Place hold"}
                      size="xs"
                      variant="ghost"
                      permission="documents.manage"
                      destructive={d.legalHold}
                      impact={
                        d.legalHold
                          ? ["The document can be archived again."]
                          : ["The document cannot be archived or removed while held."]
                      }
                      onConfirm={async (reason) => {
                        await mutate("upsert_document", {
                          id: d.id,
                          legalHold: !d.legalHold,
                          reason,
                        });
                        invalidate(qc, ["documents"]);
                      }}
                    />
                  ),
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Retention policy">
        {retention.data?.[0]?.value === null || retention.data?.[0]?.value === undefined ? (
          <EmptyState
            title="No retention period set"
            detail="Scale-R has not decided a document retention policy. Documents are kept indefinitely until one is set under Configuration (documents.default_retention_days)."
          />
        ) : (
          <p className="text-sm">
            Documents are retained for <strong>{String(retention.data[0].value)}</strong> days
            unless on legal hold.
          </p>
        )}
      </Panel>
    </>
  );
}

// re-export for SectionView
export const useOverview = () =>
  useFn<Record<string, number | boolean | null>>("overview", "admin_overview");
