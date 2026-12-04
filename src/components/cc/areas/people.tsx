import { useMemo, useState } from "react";
import { Check, Minus, Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  PERMISSIONS,
  REQUIRES_SECOND_APPROVER,
  ROLE_KEYS,
  ROLE_LABELS,
  ServiceError,
  type EmailIdentity,
  type Grant,
  type Permission,
  type Person,
  type RoleKey,
  type Team,
} from "@/contracts";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  inviteUser,
  revokeSessions,
  syncAuthBlock,
  type ServerResult,
} from "@/lib/cc/admin.functions";
import { callFn, invalidate, mutate, useView } from "@/lib/cc/api";
import { useMe } from "@/lib/cc/session";
import { Panel } from "../States";
import {
  Action,
  EmptyState,
  ErrorState,
  Field,
  NativeSelect,
  Pill,
  Q,
  Table,
  fmtAgo,
  fmtDate,
  type Col,
} from "../kit";

type PersonRow = Omit<Person, "grants"> & { grants: (Grant & { id: string })[] };
type Invitation = {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  error: string | null;
  createdAt: string;
  accessExpiresAt: string | null;
};
type AdminRequest = {
  id: string;
  action: string;
  payload: Record<string, unknown>;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  status: string;
  decidedBy: string | null;
  result: string | null;
};

export function usePeople() {
  const q = useView<PersonRow>("people", "people", { order: { column: "name" } });
  const byId = useMemo(() => new Map((q.data ?? []).map((p) => [p.id, p])), [q.data]);
  return {
    q,
    byId,
    name: (id: string | null | undefined) => (id ? (byId.get(id)?.name ?? "Unknown person") : "—"),
  };
}

/** Unwrap a server-function result into a thrown ServiceError, like RPC failures. */
function unwrap<T>(r: ServerResult<T>): T {
  if (!r.ok) throw new ServiceError(r.code, r.message);
  return r.data;
}

function useToken() {
  const { auth } = useMe();
  return auth.access_token;
}

const STATUSES = ["all", "invited", "active", "offboarding", "suspended", "deactivated"] as const;

export function UsersArea({ focus }: { focus?: string | undefined }) {
  const qc = useQueryClient();
  const token = useToken();
  const { me } = useMe();
  const { q: people } = usePeople();
  const invitations = useView<Invitation>("users", "invitations", {
    order: { column: "createdAt", ascending: false },
    limit: 50,
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");

  const refresh = () => invalidate(qc, ["people", "users", "session"]);
  const filtered = (people.data ?? []).filter(
    (p) =>
      (status === "all" || p.accountStatus === status) &&
      (!search.trim() ||
        `${p.name} ${p.email} ${p.title}`.toLowerCase().includes(search.trim().toLowerCase())),
  );

  const cols: Col<PersonRow>[] = [
    {
      header: "Person",
      cell: (p) => (
        <div>
          <div className="font-semibold">{p.name}</div>
          <div className="text-xs text-muted-foreground">{p.title || "—"}</div>
        </div>
      ),
    },
    { header: "Email", cell: (p) => <span className="font-mono text-xs">{p.email}</span> },
    { header: "Status", cell: (p) => <Pill value={p.accountStatus} /> },
    {
      header: "Roles",
      cell: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.grants.length ? (
            p.grants.map((g) => (
              <Pill key={g.id} tone="info">
                {ROLE_LABELS[g.role]}
                {g.expiresAt ? ` · until ${fmtDate(g.expiresAt)}` : ""}
              </Pill>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">No role</span>
          )}
        </div>
      ),
    },
    {
      header: "Last active",
      cell: (p) => <span className="text-xs text-muted-foreground">{fmtAgo(p.lastActiveAt)}</span>,
    },
    {
      header: "Actions",
      className: "text-right",
      cell: (p) =>
        p.id === me?.profile.id ? (
          <span className="text-xs text-muted-foreground">You</span>
        ) : (
          <div className="flex flex-wrap justify-end gap-1.5">
            {p.accountStatus === "active" && (
              <SuspendAction person={p} token={token} onDone={refresh} />
            )}
            {p.accountStatus === "suspended" && (
              <Action
                label="Reactivate"
                size="xs"
                permission="users.suspend"
                impact={["Restores the person's roles and sign-in."]}
                onConfirm={async (reason) => {
                  await mutate("reactivate_user", { userId: p.id, reason });
                  unwrap(await syncAuthBlock({ data: { accessToken: token, userId: p.id } }));
                  refresh();
                  return `${p.name} reactivated`;
                }}
              />
            )}
            {p.accountStatus === "active" && (
              <OffboardAction person={p} people={people.data ?? []} onDone={refresh} />
            )}
            {["active", "suspended", "offboarding"].includes(p.accountStatus) && (
              <Action
                label="Deactivate"
                size="xs"
                permission="users.suspend"
                destructive
                approval
                impact={[
                  "Permanent sign-in block once a second administrator approves; records are kept.",
                ]}
                onConfirm={async (reason) => {
                  await mutate("request_admin_action", {
                    action: "deactivate_user",
                    payload: { userId: p.id },
                    reason,
                  });
                  invalidate(qc, ["adminRequests"]);
                }}
              />
            )}
            <Action
              label="End sessions"
              size="xs"
              variant="ghost"
              permission="users.suspend"
              impact={["Signs the person out everywhere; they can sign in again unless suspended."]}
              onConfirm={async (reason) => {
                const r = unwrap(
                  await revokeSessions({
                    data: {
                      accessToken: token,
                      userId: p.id,
                      reason,
                      idempotencyKey: crypto.randomUUID(),
                    },
                  }),
                );
                return `${r.sessionsEnded} session(s) ended`;
              }}
            />
          </div>
        ),
    },
  ];

  return (
    <>
      <Panel
        title="User directory"
        meta={<InviteAction token={token} onDone={() => invalidate(qc, ["users", "people"])} />}
      >
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground"
              aria-hidden
            />
            <Input
              aria-label="Search people"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, title or email"
              className="h-8 pl-8 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by status">
            {STATUSES.map((s) => (
              <button
                key={s}
                aria-pressed={status === s}
                onClick={() => setStatus(s)}
                className={`rounded-md px-2 py-1 font-mono text-[11px] capitalize ${status === s ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <Q
          q={people}
          empty={{
            title: "No people yet",
            detail: "Invite the first colleague with “Invite user”.",
          }}
        >
          {() =>
            filtered.length ? (
              <Table rows={filtered} cols={cols} rowKey={(p) => p.id} focus={focus} />
            ) : (
              <EmptyState title="No one matches these filters" />
            )
          }
        </Q>
      </Panel>
      <Panel title="Invitations">
        <Q q={invitations} empty={{ title: "No invitations sent yet" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(r) => r.id}
              cols={[
                {
                  header: "Email",
                  cell: (r) => <span className="font-mono text-xs">{r.email}</span>,
                },
                { header: "Name", cell: (r) => r.name },
                { header: "Role", cell: (r) => ROLE_LABELS[r.role as RoleKey] ?? r.role },
                {
                  header: "Status",
                  cell: (r) => (
                    <div>
                      <Pill value={r.status} />
                      {r.error && <div className="mt-1 text-xs text-destructive">{r.error}</div>}
                    </div>
                  ),
                },
                {
                  header: "Sent",
                  cell: (r) => (
                    <span className="text-xs text-muted-foreground">{fmtAgo(r.createdAt)}</span>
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

function InviteAction({ token, onDone }: { token: string; onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [role, setRole] = useState<"employee" | "intern" | "client">("employee");
  const [scope, setScope] = useState("");
  const [expires, setExpires] = useState("");
  const clients = useView<{ id: string; name: string }>(
    "clients",
    "clients",
    { select: "id,name", order: { column: "name" } },
    { enabled: role === "client" },
  );
  const valid =
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) &&
    name.trim().length > 0 &&
    (role !== "client" || !!scope);
  return (
    <Action
      label="Invite user"
      permission="users.invite"
      valid={valid}
      impact={[
        "The person receives a WorkOSystem sign-in invitation by email.",
        "Privileged roles are granted afterwards with a two-person request.",
      ]}
      fields={
        <>
          <Field label="Email" htmlFor="inv-email">
            <Input
              id="inv-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" htmlFor="inv-name">
              <Input id="inv-name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Job title" htmlFor="inv-title">
              <Input id="inv-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Initial role" htmlFor="inv-role">
              <NativeSelect
                id="inv-role"
                value={role}
                onChange={(v) => setRole(v as typeof role)}
                options={(["employee", "intern", "client"] as const).map((r) => ({
                  value: r,
                  label: ROLE_LABELS[r],
                }))}
              />
            </Field>
            <Field label="Access expires (optional)" htmlFor="inv-exp">
              <Input
                id="inv-exp"
                type="date"
                value={expires}
                onChange={(e) => setExpires(e.target.value)}
              />
            </Field>
          </div>
          {role === "client" && (
            <Field label="Client organisation" htmlFor="inv-scope">
              <NativeSelect
                id="inv-scope"
                value={scope}
                onChange={setScope}
                placeholder="Choose a client"
                options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
              />
            </Field>
          )}
        </>
      }
      onConfirm={async (reason) => {
        const r = unwrap(
          await inviteUser({
            data: {
              accessToken: token,
              email: email.trim(),
              name: name.trim(),
              title: title.trim(),
              role,
              scope: role === "client" ? scope : null,
              accessExpiresAt: expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
              reason,
              idempotencyKey: crypto.randomUUID(),
            },
          }),
        );
        onDone();
        setEmail("");
        setName("");
        setTitle("");
        return `Invitation sent (${r.invitationId.slice(0, 8)})`;
      }}
    />
  );
}

function SuspendAction({
  person,
  token,
  onDone,
}: {
  person: PersonRow;
  token: string;
  onDone: () => void;
}) {
  return (
    <Action
      label="Suspend"
      size="xs"
      permission="users.suspend"
      destructive
      impact={[
        "Removes every permission in both apps immediately.",
        "Ends the person's sessions and blocks sign-in until reactivated.",
      ]}
      onConfirm={async (reason) => {
        await mutate("suspend_user", { userId: person.id, reason });
        try {
          unwrap(await syncAuthBlock({ data: { accessToken: token, userId: person.id } }));
        } catch (e) {
          onDone();
          throw new ServiceError(
            "provider_unavailable",
            `Suspended in WorkOSystem (no data access), but sign-in could not be blocked: ${(e as Error).message}`,
          );
        }
        onDone();
        return `${person.name} suspended`;
      }}
    />
  );
}

function OffboardAction({
  person,
  people,
  onDone,
}: {
  person: PersonRow;
  people: PersonRow[];
  onDone: () => void;
}) {
  const [to, setTo] = useState("");
  return (
    <Action
      label="Offboard"
      size="xs"
      permission="users.suspend"
      destructive
      impact={[
        "Keeps the account usable for hand-over.",
        "Raises an approval to move open tasks, clients, projects and deals to the chosen person.",
      ]}
      fields={
        <Field label="Hand work over to (optional now, required to approve)" htmlFor="off-to">
          <NativeSelect
            id="off-to"
            value={to}
            onChange={setTo}
            placeholder="Decide later"
            options={people
              .filter((p) => p.id !== person.id && p.accountStatus === "active")
              .map((p) => ({ value: p.id, label: p.name }))}
          />
        </Field>
      }
      onConfirm={async (reason) => {
        await mutate("start_offboarding", { userId: person.id, reassignTo: to || null, reason });
        onDone();
        return `Offboarding started for ${person.name}; approval requested`;
      }}
    />
  );
}

// ── Access ────────────────────────────────────────────────────────────────────────────────
export function AccessArea() {
  const qc = useQueryClient();
  const { me } = useMe();
  const policy = useView<{ role: RoleKey; permission: Permission }>(
    "rolePermissions",
    "role_permissions",
  );
  const requests = useView<AdminRequest>("adminRequests", "admin_requests", {
    order: { column: "requestedAt", ascending: false },
    limit: 50,
  });
  const { q: people, name } = usePeople();
  const map = useMemo(() => {
    const m = new Map<RoleKey, Set<string>>();
    for (const r of policy.data ?? []) {
      if (!m.has(r.role)) m.set(r.role, new Set());
      m.get(r.role)!.add(r.permission);
    }
    return m;
  }, [policy.data]);
  const refresh = () => invalidate(qc, ["adminRequests", "rolePermissions", "people", "session"]);

  return (
    <>
      <ExplainPanel people={people.data ?? []} />
      <Panel title="Pending two-person requests">
        <Q
          q={requests}
          empty={{
            title: "No requests",
            detail:
              "Role grants, policy changes, period closes and deactivations wait here for a second person.",
          }}
        >
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(r) => r.id}
              cols={[
                {
                  header: "Action",
                  cell: (r) => (
                    <div>
                      <div className="font-semibold capitalize">{r.action.replace(/_/g, " ")}</div>
                      <code className="text-[11px] text-muted-foreground">
                        {describePayload(r, name)}
                      </code>
                    </div>
                  ),
                },
                { header: "Reason", cell: (r) => <span className="text-xs">{r.reason}</span> },
                {
                  header: "Requested",
                  cell: (r) => (
                    <span className="text-xs">
                      {name(r.requestedBy)} · {fmtAgo(r.requestedAt)}
                    </span>
                  ),
                },
                {
                  header: "Status",
                  cell: (r) => (
                    <div>
                      <Pill value={r.status} />
                      {r.result && (
                        <div className="mt-1 text-xs text-muted-foreground">{r.result}</div>
                      )}
                    </div>
                  ),
                },
                {
                  header: "",
                  className: "text-right",
                  cell: (r) =>
                    r.status !== "pending" ? null : r.requestedBy === me?.profile.id ? (
                      <Action
                        label="Cancel"
                        size="xs"
                        variant="ghost"
                        permission="controlcentre.access"
                        needsReason={false}
                        onConfirm={async () => {
                          await mutate("cancel_admin_request", { requestId: r.id });
                          refresh();
                        }}
                      />
                    ) : (
                      <div className="flex justify-end gap-1.5">
                        <Action
                          label="Approve"
                          size="xs"
                          permission={
                            r.action === "close_period"
                              ? "finance.period.close"
                              : r.action === "deactivate_user"
                                ? "users.suspend"
                                : "users.roles.assign"
                          }
                          needsReason={false}
                          onConfirm={async () => {
                            const res = await mutate<{ result?: string }>("decide_admin_request", {
                              requestId: r.id,
                              approve: true,
                            });
                            refresh();
                            return res.result ?? "Approved";
                          }}
                        />
                        <Action
                          label="Reject"
                          size="xs"
                          variant="ghost"
                          permission="controlcentre.access"
                          onConfirm={async (note) => {
                            await mutate("decide_admin_request", {
                              requestId: r.id,
                              approve: false,
                              note,
                            });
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
      <GrantsPanel people={people.data ?? []} onDone={refresh} />
      <Panel title="Live permission policy" meta={<PolicyChange onDone={refresh} />}>
        {policy.isError ? (
          <ErrorState error={policy.error} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th
                    scope="col"
                    className="py-2 pr-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground"
                  >
                    Permission
                  </th>
                  {ROLE_KEYS.map((r) => (
                    <th
                      key={r}
                      scope="col"
                      className="px-1.5 py-2 text-center font-mono text-[10px] font-medium text-muted-foreground"
                    >
                      <span className="whitespace-nowrap">{ROLE_LABELS[r]}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSIONS.map((p) => (
                  <tr key={p} className="border-b border-border/60 hover:bg-muted/40">
                    <td className="py-1.5 pr-3 font-mono text-[11px]">
                      {p}
                      {REQUIRES_SECOND_APPROVER.includes(p) && (
                        <span className="ml-1 text-warning" aria-label="needs second approver">
                          ●
                        </span>
                      )}
                    </td>
                    {ROLE_KEYS.map((r) => (
                      <td key={r} className="text-center">
                        {map.get(r)?.has(p) ? (
                          <Check aria-label="granted" className="mx-auto h-3.5 w-3.5 text-brand" />
                        ) : (
                          <Minus
                            aria-label="not granted"
                            className="mx-auto h-3 w-3 text-muted-foreground/40"
                          />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[11px] text-muted-foreground">
          <span className="text-warning">●</span> needs a second approver. This matrix is read from
          the database, which enforces it in both apps.
        </p>
      </Panel>
    </>
  );
}

function describePayload(r: AdminRequest, name: (id: string) => string) {
  const p = r.payload as Record<string, string>;
  if (r.action === "grant_role")
    return `${name(p["userId"] ?? "")} → ${ROLE_LABELS[p["role"] as RoleKey] ?? p["role"]}${p["expiresAt"] ? ` until ${fmtDate(p["expiresAt"])}` : ""}`;
  if (r.action === "set_role_permission")
    return `${p["role"]} ${String(p["granted"]) === "false" ? "−" : "+"} ${p["permission"]}`;
  if (r.action === "deactivate_user") return name(p["userId"] ?? "");
  return JSON.stringify(r.payload);
}

function ExplainPanel({ people }: { people: PersonRow[] }) {
  const [userId, setUserId] = useState("");
  const [perm, setPerm] = useState<Permission>("finance.approve");
  const [result, setResult] = useState<{
    allowed: boolean;
    reasons: string[];
    needsSecondApprover?: boolean;
  } | null>(null);
  const [error, setError] = useState<unknown>(null);
  return (
    <Panel title="Why can or can't someone do this?">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Person" htmlFor="ex-user">
          <NativeSelect
            id="ex-user"
            value={userId}
            onChange={setUserId}
            placeholder="Choose a person"
            options={people.map((p) => ({ value: p.id, label: p.name }))}
          />
        </Field>
        <Field label="Action" htmlFor="ex-perm">
          <NativeSelect
            id="ex-perm"
            value={perm}
            onChange={(v) => setPerm(v as Permission)}
            options={PERMISSIONS.map((p) => ({ value: p, label: p }))}
          />
        </Field>
        <Button
          disabled={!userId}
          onClick={async () => {
            setError(null);
            try {
              setResult(await callFn("explain_access", { p: { userId, permission: perm } }));
            } catch (e) {
              setResult(null);
              setError(e);
            }
          }}
        >
          Explain
        </Button>
      </div>
      {error ? (
        <div className="mt-3">
          <ErrorState error={error} />
        </div>
      ) : null}
      {result && (
        <div
          className={`mt-4 rounded-md border p-3 ${result.allowed ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/10"}`}
          aria-live="polite"
        >
          <div className="text-sm font-bold">
            {result.allowed
              ? result.needsSecondApprover
                ? "Allowed, with a second approver"
                : "Allowed"
              : "Not allowed"}
          </div>
          <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
            {result.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">
        Answered by the database from the live policy and the person's grants and account status.
      </p>
    </Panel>
  );
}

function GrantsPanel({ people, onDone }: { people: PersonRow[]; onDone: () => void }) {
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<RoleKey>("employee");
  const [expires, setExpires] = useState("");
  const [scope, setScope] = useState("");
  const clients = useView<{ id: string; name: string }>(
    "clients",
    "clients",
    { select: "id,name", order: { column: "name" } },
    { enabled: role === "client" },
  );
  const withGrants = people.filter((p) => p.grants.length);
  return (
    <Panel
      title="Role grants"
      meta={
        <Action
          label="Request role grant"
          permission="users.roles.assign"
          approval
          valid={!!userId && (role !== "client" || !!scope)}
          impact={["The role applies in both apps as soon as a second administrator approves."]}
          fields={
            <>
              <Field label="Person" htmlFor="gr-user">
                <NativeSelect
                  id="gr-user"
                  value={userId}
                  onChange={setUserId}
                  placeholder="Choose a person"
                  options={people.map((p) => ({ value: p.id, label: p.name }))}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Role" htmlFor="gr-role">
                  <NativeSelect
                    id="gr-role"
                    value={role}
                    onChange={(v) => setRole(v as RoleKey)}
                    options={ROLE_KEYS.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
                  />
                </Field>
                <Field label="Expires (optional)" htmlFor="gr-exp">
                  <Input
                    id="gr-exp"
                    type="date"
                    value={expires}
                    onChange={(e) => setExpires(e.target.value)}
                  />
                </Field>
              </div>
              {role === "client" && (
                <Field label="Client organisation" htmlFor="gr-scope">
                  <NativeSelect
                    id="gr-scope"
                    value={scope}
                    onChange={setScope}
                    placeholder="Choose a client"
                    options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
                  />
                </Field>
              )}
            </>
          }
          onConfirm={async (reason) => {
            await mutate("request_admin_action", {
              action: "grant_role",
              reason,
              payload: {
                userId,
                role,
                scope: role === "client" ? scope : null,
                expiresAt: expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
              },
            });
            onDone();
          }}
        />
      }
    >
      {withGrants.length === 0 ? (
        <EmptyState title="No grants yet" />
      ) : (
        <Table
          rows={withGrants.flatMap((p) => p.grants.map((g) => ({ p, g })))}
          rowKey={(r) => r.g.id}
          cols={[
            { header: "Person", cell: (r) => r.p.name },
            { header: "Role", cell: (r) => ROLE_LABELS[r.g.role] },
            {
              header: "Scope",
              cell: (r) =>
                r.g.scope ? (
                  <span className="font-mono text-xs">{r.g.scope.slice(0, 8)}</span>
                ) : (
                  "Organisation"
                ),
            },
            {
              header: "Expires",
              cell: (r) =>
                r.g.expiresAt ? (
                  <Pill
                    value={new Date(r.g.expiresAt) < new Date() ? "expired" : "expiring"}
                    tone={new Date(r.g.expiresAt) < new Date() ? "muted" : "warn"}
                  >
                    {fmtDate(r.g.expiresAt)}
                  </Pill>
                ) : (
                  "—"
                ),
            },
            {
              header: "",
              className: "text-right",
              cell: (r) => (
                <Action
                  label="Revoke"
                  size="xs"
                  variant="ghost"
                  destructive
                  permission="users.roles.assign"
                  impact={["The person loses this role's permissions in both apps immediately."]}
                  onConfirm={async (reason) => {
                    await mutate("revoke_role_grant", { grantId: r.g.id, reason });
                    onDone();
                  }}
                />
              ),
            },
          ]}
        />
      )}
    </Panel>
  );
}

function PolicyChange({ onDone }: { onDone: () => void }) {
  const [role, setRole] = useState<RoleKey>("employee");
  const [perm, setPerm] = useState<Permission>("clients.read");
  const [granted, setGranted] = useState("true");
  return (
    <Action
      label="Change policy"
      permission="users.roles.assign"
      approval
      impact={["Changes what everyone with this role can do in both apps once approved."]}
      fields={
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Role" htmlFor="pc-role">
            <NativeSelect
              id="pc-role"
              value={role}
              onChange={(v) => setRole(v as RoleKey)}
              options={ROLE_KEYS.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
            />
          </Field>
          <Field label="Permission" htmlFor="pc-perm">
            <NativeSelect
              id="pc-perm"
              value={perm}
              onChange={(v) => setPerm(v as Permission)}
              options={PERMISSIONS.map((p) => ({ value: p, label: p }))}
            />
          </Field>
          <Field label="Change" htmlFor="pc-g">
            <NativeSelect
              id="pc-g"
              value={granted}
              onChange={setGranted}
              options={[
                { value: "true", label: "Grant" },
                { value: "false", label: "Remove" },
              ]}
            />
          </Field>
        </div>
      }
      onConfirm={async (reason) => {
        await mutate("request_admin_action", {
          action: "set_role_permission",
          reason,
          payload: { role, permission: perm, granted: granted === "true" },
        });
        onDone();
      }}
    />
  );
}

// ── Teams & identities ────────────────────────────────────────────────────────────────────
export function TeamsArea() {
  const teams = useView<Team>("people", "teams", { order: { column: "name" } });
  const { q: people, name } = usePeople();
  return (
    <>
      <Panel title="Teams">
        <Q
          q={teams}
          empty={{
            title: "No teams defined",
            detail:
              "Teams are created in the database by an administrator; membership drives WorkOSystem workload views.",
          }}
        >
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(t) => t.id}
              cols={[
                { header: "Team", cell: (t) => <span className="font-semibold">{t.name}</span> },
                { header: "Lead", cell: (t) => name(t.leadId) },
                {
                  header: "Members",
                  cell: (t) => (
                    <span className="text-xs">{t.memberIds.map(name).join(", ") || "—"}</span>
                  ),
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Capacity">
        <Q q={people} empty={{ title: "No people" }}>
          {(rows) => (
            <Table
              rows={rows.filter((p) => p.accountStatus === "active" && p.capacityHours > 0)}
              rowKey={(p) => p.id}
              cols={[
                { header: "Person", cell: (p) => p.name },
                {
                  header: "Allocated / capacity (h/week)",
                  cell: (p) => (
                    <span className="tabular">
                      {Math.round(p.allocatedHours)} / {p.capacityHours}
                    </span>
                  ),
                },
                {
                  header: "Load",
                  cell: (p) => {
                    const pct = Math.round((p.allocatedHours / p.capacityHours) * 100);
                    return (
                      <Pill tone={pct > 100 ? "bad" : pct > 85 ? "warn" : "good"}>{pct}%</Pill>
                    );
                  },
                },
              ]}
            />
          )}
        </Q>
      </Panel>
    </>
  );
}

export function IdentitiesArea() {
  const ids = useView<EmailIdentity>("identities", "identities", { order: { column: "address" } });
  const { name } = usePeople();
  return (
    <Panel title="Email identities">
      <Q q={ids} empty={{ title: "No identities" }}>
        {(rows) => (
          <Table
            rows={rows}
            rowKey={(r) => r.id}
            cols={[
              {
                header: "Address",
                cell: (r) => <span className="font-mono text-xs">{r.address}</span>,
              },
              { header: "Person", cell: (r) => name(r.personId) },
              {
                header: "Kind",
                cell: (r) => <span className="text-xs">{r.kind.replace(/_/g, " ")}</span>,
              },
              {
                header: "Verified",
                cell: (r) => (
                  <Pill tone={r.verified ? "good" : "warn"}>
                    {r.verified ? "verified" : "unverified"}
                  </Pill>
                ),
              },
              {
                header: "Sign-in",
                cell: (r) => (
                  <Pill tone={r.canSignIn ? "info" : "muted"}>
                    {r.canSignIn ? "allowed" : "no"}
                  </Pill>
                ),
              },
              { header: "Primary", cell: (r) => (r.primary ? "Yes" : "") },
              { header: "Mailbox", cell: (r) => <Pill value={r.mailbox} /> },
            ]}
          />
        )}
      </Q>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Metadata only. Mailbox content is never readable here; mailbox connections need Google
        Workspace or Microsoft 365 integration (not connected).
      </p>
    </Panel>
  );
}
