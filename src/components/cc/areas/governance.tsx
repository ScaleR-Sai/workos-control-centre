import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { AppNotification, AuditEvent } from "@/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { callFn, invalidate, mutate, useView } from "@/lib/cc/api";
import { Panel } from "../States";
import { ErrorState, Pill, Q, Table, fmtAgo, fmtDate } from "../kit";
import { usePeople } from "./people";

export function SecurityArea() {
  const [filter, setFilter] = useState("");
  const audit = useView<AuditEvent & { hash: string }>("audit", "audit_events", {
    order: { column: "at", ascending: false },
    limit: 200,
    search: { columns: ["action", "reason"], term: filter },
  });
  const { name } = usePeople();
  const [chain, setChain] = useState<{
    valid: boolean;
    brokenAt: number | null;
    events: number;
    checkedAt: string;
  } | null>(null);
  const [chainErr, setChainErr] = useState<unknown>(null);
  return (
    <>
      <Panel
        title="Audit chain"
        meta={
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              setChainErr(null);
              try {
                setChain(await callFn("audit_chain_status"));
              } catch (e) {
                setChainErr(e);
              }
            }}
          >
            Verify now
          </Button>
        }
      >
        {chainErr ? (
          <ErrorState error={chainErr} />
        ) : chain ? (
          <div aria-live="polite" className="text-[13px]">
            <Pill tone={chain.valid ? "good" : "bad"}>
              {chain.valid ? "intact" : `broken at #${chain.brokenAt}`}
            </Pill>
            <span className="ml-2 text-muted-foreground">
              {chain.events} events checked {fmtAgo(chain.checkedAt)}
            </span>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Each record carries the hash of the previous one. Verification recomputes the chain in
            the database; any edit or deletion breaks it. Records cannot be changed by anyone,
            including administrators.
          </p>
        )}
      </Panel>
      <Panel title="Audit trail">
        <Input
          aria-label="Filter audit events"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by action or reason (e.g. user.suspended)"
          className="mb-3 h-8 max-w-sm text-sm"
        />
        <Q q={audit} empty={{ title: "No audit events" }}>
          {(rows) => (
            <Table
              rows={rows}
              rowKey={(a) => a.id}
              cols={[
                {
                  header: "When",
                  cell: (a) => (
                    <span className="whitespace-nowrap text-xs">{fmtDate(a.at, true)}</span>
                  ),
                },
                {
                  header: "Actor",
                  cell: (a) => (a.actorId ? name(a.actorId) : <Pill tone="muted">system</Pill>),
                },
                {
                  header: "Action",
                  cell: (a) => <code className="font-mono text-xs">{a.action}</code>,
                },
                {
                  header: "Target",
                  cell: (a) => (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {a.target.type}:{a.target.id.slice(0, 12)}
                    </span>
                  ),
                },
                {
                  header: "Reason",
                  cell: (a) => <span className="text-xs">{a.reason ?? "—"}</span>,
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Authentication events">
        <p className="text-xs text-muted-foreground">
          Sign-in history and failed attempts are recorded by Supabase Auth (Dashboard →
          Authentication → Logs). Showing them here needs a log drain or management token, which has
          not been configured.
        </p>
      </Panel>
    </>
  );
}

export function NotificationsArea() {
  const qc = useQueryClient();
  const notes = useView<AppNotification & { resolved: boolean }>("notifications", "notifications", {
    order: { column: "at", ascending: false },
    limit: 100,
  });
  const prefs = useView<{ module: string; channel: string; enabled: boolean }>(
    "notifications",
    "notification_preferences",
  );
  const act = async (p: Record<string, unknown>) => {
    await mutate("notification_action", p);
    invalidate(qc, ["notifications"]);
  };
  const MODULES = [
    "Users",
    "Access",
    "Governance",
    "Finance",
    "Automations",
    "Integrations",
    "Operations",
    "Support",
    "Projects",
  ];
  const enabled = (m: string, ch: string) =>
    prefs.data?.find((p) => p.module === m && p.channel === ch)?.enabled ?? ch === "in_app";
  return (
    <>
      <Panel
        title="Your notifications"
        meta={
          <Button size="sm" variant="ghost" onClick={() => void act({ action: "read_all" })}>
            Mark all read
          </Button>
        }
      >
        <Q q={notes} empty={{ title: "No notifications" }}>
          {(rows) => (
            <Table
              rows={rows.filter((n) => !n.resolved)}
              rowKey={(n) => n.id}
              cols={[
                {
                  header: "",
                  cell: (n) =>
                    n.read ? null : (
                      <span className="block h-2 w-2 rounded-full bg-brand" aria-label="unread" />
                    ),
                },
                {
                  header: "Notification",
                  cell: (n) => (
                    <div>
                      <div className="font-semibold">{n.title}</div>
                      <div className="text-xs text-muted-foreground">{n.body}</div>
                    </div>
                  ),
                },
                { header: "Area", cell: (n) => <span className="text-xs">{n.module}</span> },
                {
                  header: "Priority",
                  cell: (n) => (
                    <Pill tone={n.priority === "high" ? "warn" : "muted"}>{n.priority}</Pill>
                  ),
                },
                { header: "When", cell: (n) => <span className="text-xs">{fmtAgo(n.at)}</span> },
                {
                  header: "",
                  className: "text-right",
                  cell: (n) => (
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={() => void act({ action: n.read ? "unread" : "read", id: n.id })}
                      >
                        {n.read ? "Unread" : "Read"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={() => void act({ action: "archive", id: n.id })}
                      >
                        Archive
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}
        </Q>
      </Panel>
      <Panel title="Delivery preferences">
        <table className="text-[13px]">
          <thead>
            <tr>
              <th
                scope="col"
                className="pr-6 text-left font-mono text-[10px] uppercase text-muted-foreground"
              >
                Area
              </th>
              <th
                scope="col"
                className="px-3 font-mono text-[10px] uppercase text-muted-foreground"
              >
                In app
              </th>
              <th
                scope="col"
                className="px-3 font-mono text-[10px] uppercase text-muted-foreground"
              >
                Email
              </th>
            </tr>
          </thead>
          <tbody>
            {MODULES.map((m) => (
              <tr key={m}>
                <td className="py-1 pr-6">{m}</td>
                {["in_app", "email"].map((ch) => (
                  <td key={ch} className="px-3 text-center">
                    <input
                      type="checkbox"
                      aria-label={`${m} ${ch}`}
                      checked={enabled(m, ch)}
                      onChange={async (e) => {
                        await mutate("set_notification_preference", {
                          module: m,
                          channel: ch,
                          enabled: e.target.checked,
                        });
                        invalidate(qc, ["notifications"]);
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[11px] text-muted-foreground">
          Email delivery starts once an email provider is connected and the
          notifications.email_delivery flag is on.
        </p>
      </Panel>
    </>
  );
}
