import { useMemo, useState } from "react";
import { Check, Minus, X } from "lucide-react";
import { explainAccess, REQUIRES_APPROVAL, ROLE_LABELS, ROLE_PERMISSIONS } from "@/lib/cc/permissions";
import type { Permission, RoleKey } from "@/lib/cc/types";
import { Panel } from "../States";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const ROLES = Object.keys(ROLE_LABELS) as RoleKey[];
const PERMS = Array.from(new Set(Object.values(ROLE_PERMISSIONS).flat().concat(REQUIRES_APPROVAL))).sort() as Permission[];

export function AccessArea() {
  const [role, setRole] = useState<RoleKey>("technical_lead");
  const [perm, setPerm] = useState<Permission>("finance.approve");
  const [expired, setExpired] = useState(false);
  const [own, setOwn] = useState(false);
  const result = useMemo(
    () => explainAccess(perm, {
      grants: [{ role, ...(expired ? { expiresAt: "2000-01-01T00:00:00Z" } : {}) }],
      now: new Date(), actorId: "me", ...(own ? { initiatorId: "me" } : {}),
    }),
    [role, perm, expired, own],
  );
  return (
    <>
      <Panel title="Why can or can't someone do this?" meta={<span className="font-mono text-[10px] uppercase text-muted-foreground">Provisional policy preview</span>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as RoleKey)}>
              <SelectTrigger><SelectValue>{ROLE_LABELS[role]}</SelectValue></SelectTrigger>
              <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Action</Label>
            <Select value={perm} onValueChange={(v) => setPerm(v as Permission)}>
              <SelectTrigger className="font-mono text-xs"><SelectValue>{perm}</SelectValue></SelectTrigger>
              <SelectContent>{PERMS.map((p) => <SelectItem key={p} value={p} className="font-mono text-xs">{p}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <label className="flex items-center gap-2 text-xs"><Switch checked={expired} onCheckedChange={setExpired} /> Grant is temporary and has expired</label>
          <label className="flex items-center gap-2 text-xs"><Switch checked={own} onCheckedChange={setOwn} /> They initiated the item being acted on</label>
        </div>
        <div className={`mt-4 rounded-md border p-3 ${result.allowed ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/10"}`}>
          <div className="flex items-center gap-2 text-sm font-bold">
            {result.allowed ? <Check className="h-4 w-4 text-success" /> : <X className="h-4 w-4 text-destructive" />}
            {result.allowed ? (result.needsApproval ? "Allowed, with a second approver" : "Allowed") : "Not allowed"}
          </div>
          <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">{result.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">This screen only explains. The backend enforces every permission in both the Control Centre and WorkOSystem — hiding a button is never authorization.</p>
      </Panel>

      <Panel title="Permission matrix (provisional roles)">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Permission</th>
                {ROLES.map((r) => <th key={r} className="px-1.5 py-2 text-center font-mono text-[10px] font-medium text-muted-foreground"><span className="whitespace-nowrap">{ROLE_LABELS[r]}</span></th>)}
              </tr>
            </thead>
            <tbody>
              {PERMS.map((p) => (
                <tr key={p} className="border-b border-border/60 hover:bg-muted/40">
                  <td className="py-1.5 pr-3 font-mono text-[11px]">{p}{REQUIRES_APPROVAL.includes(p) && <span className="ml-1 text-warning">●</span>}</td>
                  {ROLES.map((r) => <td key={r} className="text-center">{ROLE_PERMISSIONS[r].includes(p) ? <Check className="mx-auto h-3.5 w-3.5 text-brand" /> : <Minus className="mx-auto h-3 w-3 text-muted-foreground/40" />}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground"><span className="text-warning">●</span> needs a second approver. Roles are discovery inputs from the previous system; Technical Lead is defined once, explicitly, to avoid the earlier inconsistency.</p>
      </Panel>
    </>
  );
}
