import { useState } from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { services } from "@/lib/cc/services";

type Props = {
  label: string;
  permission: string;
  destructive?: boolean;
  approval?: boolean;
  target?: string;
  impact?: string[];
};

/** Standard safeguard for sensitive actions: impact review, reason, typed confirmation, audit. */
export function SafeAction({ label, permission, destructive, approval, target = "selected record", impact = [] }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const phrase = destructive ? "CONFIRM" : "";
  const ready = reason.trim().length >= 8 && (!destructive || confirm === phrase);

  async function submit() {
    setBusy(true);
    const res = await services.perform({ action: label, target, reason });
    setBusy(false);
    if (res.ok) {
      toast.success(`${label} recorded`, { description: `Audit ${res.data.auditId}` });
      setOpen(false);
    } else {
      toast.error("Nothing was changed", { description: res.error.message });
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={destructive ? "outline" : "secondary"} className={destructive ? "border-destructive/40 text-destructive hover:bg-destructive/10" : ""}>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {destructive ? <AlertTriangle className="h-4 w-4 text-destructive" /> : <ShieldAlert className="h-4 w-4 text-brand" />}
            {label}
          </DialogTitle>
          <DialogDescription>
            Requires <code className="font-mono text-xs">{permission}</code>. Checked by the server, not this screen.
            {approval && " A second administrator must approve before it takes effect."}
          </DialogDescription>
        </DialogHeader>
        {impact.length > 0 && (
          <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs">
            <div className="mb-1 font-semibold">Effect on WorkOSystem</div>
            <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">{impact.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        )}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason (kept in the audit trail)</Label>
            <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this needed?" />
          </div>
          {destructive && (
            <div className="space-y-1.5">
              <Label htmlFor="confirm">Type {phrase} to continue</Label>
              <Input id="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant={destructive ? "destructive" : "default"} disabled={!ready || busy} onClick={submit}>
            {approval ? "Request approval" : label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
