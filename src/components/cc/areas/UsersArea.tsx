import { useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Panel, SourceBadge } from "../States";
import { SafeAction } from "../SafeAction";

const STATUSES = ["all", "invited", "active", "expiring", "suspended", "deactivated"] as const;

export function UsersArea() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  return (
    <>
      <Panel title="User directory" meta={<SourceBadge />}>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or any linked email" className="h-8 pl-8 text-sm" />
          </div>
          <div className="flex flex-wrap gap-1">
            {STATUSES.map((s) => (
              <button key={s} onClick={() => setStatus(s)} className={`rounded-md px-2 py-1 font-mono text-[11px] capitalize ${status === s ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"}`}>{s}</button>
            ))}
          </div>
          <SafeAction label="Invite user" permission="users.invite" impact={["Invitee receives a WorkOSystem sign-in invitation.", "Existing accounts with a matching verified email are flagged instead of duplicated."]} />
        </div>
        <div className="overflow-x-auto rounded-md border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                {["Person", "Primary email", "Status", "Roles", "Teams", "Last active", "Access expires"].map((h) => <TableHead key={h} className="whitespace-nowrap font-mono text-[10px] uppercase tracking-wider">{h}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell colSpan={7} className="hatch py-10 text-center text-xs text-muted-foreground">
                  <UserPlus className="mx-auto mb-2 h-5 w-5" />
                  No users loaded — the identity service isn't connected.{q || status !== "all" ? " Filters will apply once it is." : ""}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Account lifecycle" meta={<SourceBadge />}>
          <ol className="space-y-2 text-[13px]">
            {[["Invited", "Duplicate & wrong-address checks before sending"], ["Active", "Roles, teams, sessions"], ["Expiring", "Temporary staff; warning 7 days before"], ["Suspended", "Sessions revoked, reversible"], ["Deactivated", "Requires ownership handover first"]].map(([a, b]) => (
              <li key={a} className="grid grid-cols-[96px_minmax(0,1fr)] gap-2"><span className="font-mono text-xs text-brand">{a}</span><span className="text-muted-foreground">{b}</span></li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
            <SafeAction label="Suspend account" permission="users.suspend" destructive impact={["Ends all active WorkOSystem sessions now.", "Blocks future sign-in until restored."]} />
            <SafeAction label="Ownership handover" permission="users.suspend" impact={["Moves owned clients, projects, tasks and approvals to a new owner."]} />
            <SafeAction label="Deactivate account" permission="users.suspend" destructive approval impact={["Permanent sign-in block; records retained.", "Blocked until handover completes."]} />
          </div>
        </Panel>
        <Panel title="Identity linking model">
          <p className="mb-3 text-xs text-muted-foreground">One person can hold several email identities. Holding an address never grants a login method by itself.</p>
          <div className="space-y-1.5 text-[13px]">
            {[["login", "Verified, explicitly enabled for sign-in"], ["recovery", "Verified; used only for controlled recovery"], ["legacy", "Old company address; kept for matching, never sign-in"], ["contact", "Unverified or informational"]].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[80px_minmax(0,1fr)] gap-2"><code className="font-mono text-xs text-brand">{k}</code><span className="text-muted-foreground">{v}</span></div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Changing a primary address requires verification of the new one and notifies the old one. Emergency recovery needs two administrators.</p>
          <Button size="sm" variant="ghost" className="mt-2 px-0 text-brand" disabled>Linking requests appear here when connected</Button>
        </Panel>
      </div>
    </>
  );
}
