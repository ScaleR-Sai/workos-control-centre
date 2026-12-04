import logo from "@/assets/scale-r-logo.png.asset.json";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return <img src={logo.url} alt="Scale-R" className={cn("h-8 w-8 object-contain", className)} />;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark className="h-8 w-8 shrink-0" />
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-extrabold tracking-tight">Scale-R</div>
          <div className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Control Centre</div>
        </div>
      )}
    </div>
  );
}
