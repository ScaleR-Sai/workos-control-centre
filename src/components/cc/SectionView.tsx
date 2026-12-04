import { ArrowLeftRight, FileCode2, Lock, TriangleAlert } from "lucide-react";
import type { ComponentType } from "react";
import { sectionBySlug, GROUP_LABELS } from "@/lib/cc/sections";
import { useMe } from "@/lib/cc/session";
import { PageHeader, Panel } from "./States";
import { EmptyState } from "./kit";
import { AccessArea, IdentitiesArea, TeamsArea, UsersArea } from "./areas/people";
import {
  ClientsArea,
  CommercialArea,
  DocumentsArea,
  FinanceArea,
  PipelineArea,
  PlanningArea,
  ProjectsArea,
} from "./areas/business";
import {
  AiArea,
  AutomationArea,
  CompatibilityArea,
  ConfigurationArea,
  DatabaseArea,
  IntegrationsArea,
  MonitoringArea,
} from "./areas/technical";
import { NotificationsArea, SecurityArea } from "./areas/governance";

const AREAS: Record<string, ComponentType<{ focus?: string | undefined }>> = {
  users: UsersArea,
  access: AccessArea,
  teams: TeamsArea,
  identities: IdentitiesArea,
  clients: ClientsArea,
  projects: ProjectsArea,
  finance: FinanceArea,
  planning: PlanningArea,
  commercial: CommercialArea,
  pipeline: PipelineArea,
  documents: DocumentsArea,
  automation: AutomationArea,
  ai: AiArea,
  integrations: IntegrationsArea,
  database: DatabaseArea,
  monitoring: MonitoringArea,
  configuration: ConfigurationArea,
  compatibility: CompatibilityArea,
  security: SecurityArea,
  notifications: NotificationsArea,
};

export function SectionView({ slug, focus }: { slug: string; focus?: string | undefined }) {
  const { can } = useMe();
  const s = sectionBySlug(slug);
  if (!s) return null;
  const Area = AREAS[slug];
  return (
    <div>
      <PageHeader eyebrow={GROUP_LABELS[s.group]} title={s.title} summary={s.summary} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          {!can(s.permission) ? (
            <EmptyState
              title="You don't have access to this area"
              detail={`It needs the ${s.permission} permission. Ask an administrator (Roles & permissions) if you need it.`}
            >
              <Lock className="h-4 w-4 text-muted-foreground" />
            </EmptyState>
          ) : Area ? (
            <Area focus={focus} />
          ) : null}
        </div>
        <aside className="space-y-4">
          <Panel
            title="Effect on WorkOSystem"
            meta={<ArrowLeftRight className="h-3.5 w-3.5 text-brand" aria-hidden />}
          >
            <ul className="space-y-2 text-xs text-muted-foreground">
              {s.mainAppEffects.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Panel>
          <Panel
            title="Edge cases handled"
            meta={<TriangleAlert className="h-3.5 w-3.5 text-warning" aria-hidden />}
          >
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              {s.edgeCases.map((e) => (
                <li key={e}>· {e}</li>
              ))}
            </ul>
          </Panel>
          <Panel
            title="Backend contract"
            meta={<FileCode2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />}
          >
            <ul className="space-y-1 font-mono text-[11px] text-muted-foreground">
              {s.contract.map((e) => (
                <li key={e} className="break-all">
                  {e}
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
