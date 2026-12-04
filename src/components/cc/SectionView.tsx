import { ArrowLeftRight, FileCode2, TriangleAlert } from "lucide-react";
import { sectionBySlug, GROUP_LABELS } from "@/lib/cc/sections";
import { PageHeader, Panel, SourceBadge, Unconnected } from "./States";
import { SafeAction } from "./SafeAction";
import { UsersArea } from "./areas/UsersArea";
import { AccessArea } from "./areas/AccessArea";
import { AutomationArea } from "./areas/AutomationArea";

const CUSTOM: Record<string, () => React.JSX.Element> = {
  users: UsersArea,
  access: AccessArea,
  automation: AutomationArea,
};

export function SectionView({ slug }: { slug: string }) {
  const s = sectionBySlug(slug);
  if (!s) return null;
  const Custom = CUSTOM[slug];
  return (
    <div>
      <PageHeader eyebrow={GROUP_LABELS[s.group]} title={s.title} summary={s.summary} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {Custom && <Custom />}
          {s.modules.map((m) => (
            <Panel key={m.title} title={m.title} meta={<SourceBadge />}>
              <p className="mb-3 text-sm text-muted-foreground">{m.description}</p>
              <ul className="mb-4 grid gap-1.5 sm:grid-cols-2">
                {m.capabilities.map((c) => (
                  <li key={c} className="flex gap-2 text-[13px]"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand" />{c}</li>
                ))}
              </ul>
              <Unconnected title="No records yet" detail="Records load here from the backend once connected. Nothing is simulated." />
              {m.actions && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                  {m.actions.map((a) => (
                    <SafeAction key={a.label} {...a} impact={s.mainAppEffects} />
                  ))}
                </div>
              )}
            </Panel>
          ))}
        </div>
        <aside className="space-y-4">
          <Panel title="Effect on WorkOSystem" meta={<ArrowLeftRight className="h-3.5 w-3.5 text-brand" />}>
            <ul className="space-y-2 text-xs text-muted-foreground">{s.mainAppEffects.map((e) => <li key={e}>{e}</li>)}</ul>
          </Panel>
          <Panel title="Edge cases handled" meta={<TriangleAlert className="h-3.5 w-3.5 text-warning" />}>
            <ul className="space-y-1.5 text-xs text-muted-foreground">{s.edgeCases.map((e) => <li key={e}>· {e}</li>)}</ul>
          </Panel>
          <Panel title="Backend contract" meta={<FileCode2 className="h-3.5 w-3.5 text-muted-foreground" />}>
            <ul className="space-y-1 font-mono text-[11px] text-muted-foreground">{s.backend.map((e) => <li key={e} className="break-all">{e}</li>)}</ul>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
