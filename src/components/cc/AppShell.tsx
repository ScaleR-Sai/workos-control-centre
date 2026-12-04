import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight, Bell, ChevronRight, LayoutGrid, Menu, Moon, Search, Sun } from "lucide-react";
import { Logo } from "./Logo";
import { SourceBadge } from "./States";
import { GROUP_LABELS, SECTIONS, sectionBySlug, type SectionGroup } from "@/lib/cc/sections";
import { Button } from "@/components/ui/button";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useNavigate } from "@tanstack/react-router";

const GROUPS: SectionGroup[] = ["governance", "business", "technical"];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const item = (to: string, active: boolean) =>
    cn(
      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
      active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
    );
  return (
    <nav className="flex flex-col gap-5 px-3 py-4">
      <Link to="/" onClick={onNavigate} className={item("/", path === "/")}>
        <LayoutGrid className="h-4 w-4 shrink-0" /> Overview
      </Link>
      {GROUPS.map((g) => (
        <div key={g}>
          <div className="mb-1.5 px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{GROUP_LABELS[g]}</div>
          <div className="flex flex-col gap-0.5">
            {SECTIONS.filter((s) => s.group === g).map((s) => {
              const active = path === `/${s.slug}`;
              return (
                <Link key={s.slug} to="/$section" params={{ section: s.slug }} onClick={onNavigate} className={item(s.slug, active)}>
                  <s.icon className={cn("h-4 w-4 shrink-0", active && "text-brand")} />
                  <span className="truncate">{s.title}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(true);
  useEffect(() => {
    const stored = localStorage.getItem("cc-theme");
    setDark(stored ? stored === "dark" : true);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("cc-theme", dark ? "dark" : "light");
  }, [dark]);
  return (
    <Button variant="ghost" size="icon" aria-label="Toggle theme" onClick={() => setDark((d) => !d)}>
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}

function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex h-8 w-full max-w-sm items-center gap-2 rounded-md border border-input bg-background/60 px-2.5 text-xs text-muted-foreground hover:border-ring/50">
        <Search className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">Search users, clients, automations…</span>
        <kbd className="ml-auto hidden rounded border border-border px-1 font-mono text-[10px] sm:inline">⌘K</kbd>
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Jump to an area. Record search needs the backend." />
        <CommandList>
          <CommandEmpty>No matching area. Record search is not connected yet.</CommandEmpty>
          {GROUPS.map((g) => (
            <CommandGroup key={g} heading={GROUP_LABELS[g]}>
              {SECTIONS.filter((s) => s.group === g).map((s) => (
                <CommandItem key={s.slug} value={`${s.title} ${s.summary}`} onSelect={() => { setOpen(false); navigate({ to: "/$section", params: { section: s.slug } }); }}>
                  <s.icon className="h-4 w-4" /> {s.title}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}

function Crumbs() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const slug = path.split("/")[1] ?? "";
  const s = sectionBySlug(slug);
  return (
    <div className="hidden min-w-0 items-center gap-1.5 text-xs text-muted-foreground md:flex">
      <Link to="/" className="hover:text-foreground">Control Centre</Link>
      {s && (<><ChevronRight className="h-3 w-3 shrink-0" /><span className="truncate">{GROUP_LABELS[s.group]}</span><ChevronRight className="h-3 w-3 shrink-0" /><span className="truncate font-semibold text-foreground">{s.title}</span></>)}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobile, setMobile] = useState(false);
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex h-14 items-center border-b border-sidebar-border px-4"><Logo /></div>
        <div className="flex-1 overflow-y-auto"><Nav /></div>
        <a href="#workosystem" className="m-3 flex items-center justify-between rounded-md border border-sidebar-border px-3 py-2 text-xs font-semibold hover:bg-sidebar-accent">
          Back to WorkOSystem <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </aside>
      <Sheet open={mobile} onOpenChange={setMobile}>
        <SheetContent side="left" className="w-64 bg-sidebar p-0">
          <SheetTitle className="flex h-14 items-center border-b border-sidebar-border px-4"><Logo /></SheetTitle>
          <div className="overflow-y-auto"><Nav onNavigate={() => setMobile(false)} /></div>
        </SheetContent>
      </Sheet>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setMobile(true)}><Menu className="h-4 w-4" /></Button>
          <Crumbs />
          <div className="flex flex-1 justify-end gap-1.5 md:justify-center"><GlobalSearch /></div>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Notifications"><Bell className="h-4 w-4" /></Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <div className="mb-2 flex items-center justify-between text-sm font-bold">Notifications <SourceBadge /></div>
              <p className="text-xs text-muted-foreground">Security, automation, integration and approval alerts appear here once the notification service is connected. None are shown so nothing looks resolved when it isn't.</p>
              <Link to="/$section" params={{ section: "notifications" }} className="mt-3 inline-block text-xs font-semibold text-brand">Open notification centre →</Link>
            </PopoverContent>
          </Popover>
          <ThemeToggle />
          <Popover>
            <PopoverTrigger asChild>
              <button aria-label="Profile" className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-muted font-mono text-[11px] font-bold">?</button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 text-xs">
              <div className="text-sm font-bold">Not signed in</div>
              <p className="mt-1 text-muted-foreground">Sign-in, roles and session management come from the shared WorkOSystem identity service, which is not connected yet.</p>
            </PopoverContent>
          </Popover>
        </header>
        <div className="border-b border-warning/30 bg-warning/10 px-4 py-1.5 text-center font-mono text-[11px] text-foreground/80 sm:px-6">
          Development build · no backend connected · nothing on these screens is live data
        </div>
        <main className="bg-grid mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
