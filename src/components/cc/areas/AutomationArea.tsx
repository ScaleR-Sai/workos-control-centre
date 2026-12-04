import { Panel, SourceBadge, Unconnected } from "../States";
import { SafeAction } from "../SafeAction";

const STATES = [
  ["queued", "Waiting to run"], ["running", "In progress"], ["succeeded", "All steps completed"],
  ["partial", "Some steps applied — review affected records"], ["failed", "No changes, or rolled back"],
  ["needs_human", "Paused for a decision"], ["cancelled", "Stopped safely"],
];

const QUESTIONS = [
  "What triggered it (event id, source)",
  "Which records it affected",
  "Each action it attempted and its result",
  "Whether it partially succeeded",
  "Whether it needs human intervention",
  "Whether retrying is safe (idempotency key seen before?)",
];

export function AutomationArea() {
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Automation catalogue" meta={<SourceBadge />}>
          <Unconnected title="No automations loaded" detail="Each automation will show owner, version, trigger, conditions, actions, permissions, dependent modules and health." />
        </Panel>
        <Panel title="Active & failed executions" meta={<SourceBadge />}>
          <Unconnected title="No execution records" detail="Shown only from real execution records — never a green badge without one." />
        </Panel>
      </div>
      <Panel title="Every execution answers">
        <div className="grid gap-4 md:grid-cols-2">
          <ul className="space-y-1.5 text-[13px]">{QUESTIONS.map((q, i) => <li key={q} className="flex gap-2"><span className="font-mono text-xs text-brand">{String(i + 1).padStart(2, "0")}</span>{q}</li>)}</ul>
          <div className="space-y-1">{STATES.map(([k, v]) => <div key={k} className="grid grid-cols-[100px_minmax(0,1fr)] gap-2 text-xs"><code className="font-mono text-brand">{k}</code><span className="text-muted-foreground">{v}</span></div>)}</div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
          <SafeAction label="Retry execution" permission="automations.retry" impact={["Backend refuses the retry if the idempotency key already completed or a step is not retry-safe."]} />
          <SafeAction label="Cancel execution" permission="automations.manage" destructive impact={["Only offered where cancellation is safe; completed steps are not undone."]} />
          <SafeAction label="Disable automation" permission="automations.manage" destructive impact={["Every WorkOSystem module relying on it pauses and shows users why."]} />
        </div>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-3">
        {["Approval queue", "Version & change history", "Usage & cost"].map((t) => (
          <Panel key={t} title={t} meta={<SourceBadge />}><Unconnected title="Not connected" detail="Loads from the automation service." /></Panel>
        ))}
      </div>
    </>
  );
}
