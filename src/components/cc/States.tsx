import { PlugZap, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SourceBadge({ label = "Not connected" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm border border-dashed border-unconnected/50 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-unconnected">
      <span className="h-1.5 w-1.5 rounded-full bg-unconnected" />
      {label}
    </span>
  );
}

export function Unconnected({
  title, detail, icon: Icon = PlugZap, className, children,
}: { title: string; detail: string; icon?: LucideIcon; className?: string; children?: ReactNode }) {
  return (
    <div className={cn("hatch flex flex-col items-start gap-2 rounded-md border border-dashed border-border p-4", className)}>
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="h-4 w-4 text-muted-foreground" /> {title}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{detail}</p>
      {children}
    </div>
  );
}

export function Panel({ title, meta, children, className }: { title: string; meta?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-border bg-card", className)}>
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-4 py-2.5">
        <h2 className="truncate text-[13px] font-bold tracking-tight">{title}</h2>
        {meta}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function PageHeader({ eyebrow, title, summary, actions }: { eyebrow: string; title: string; summary: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-brand">{eyebrow}</div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{summary}</p>
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}
