import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Bell,
  ChevronRight,
  FileSearch,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
} from "lucide-react";
import { ROLE_LABELS, type AppNotification } from "@/contracts";
import { env } from "@/lib/env";
import { callFn, invalidate, mutate, useView } from "@/lib/cc/api";
import { useMe, useSession } from "@/lib/cc/session";
import { fmtAgo } from "./kit";
import { Logo } from "./Logo";
import { GROUP_LABELS, SECTIONS, sectionBySlug, type SectionGroup } from "@/lib/cc/sections";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useNavigate } from "@tanstack/react-router";

const GROUPS: SectionGroup[] = ["governance", "business", "technical"];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { can } = useMe();
  const item = (to: string, active: boolean) =>
    cn(
      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
      active
        ? "bg-sidebar-accent text-sidebar-accent-foreground"
        : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
    );
  return (
    <nav className="flex flex-col gap-5 px-3 py-4">
      <Link to="/" onClick={onNavigate} className={item("/", path === "/")}>
        <LayoutGrid className="h-4 w-4 shrink-0" /> Overview
      </Link>
      {GROUPS.map((g) => (
        <div key={g}>
          <div className="mb-1.5 px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {GROUP_LABELS[g]}
          </div>
          <div className="flex flex-col gap-0.5">
            {SECTIONS.filter((s) => s.group === g && can(s.permission)).map((s) => {
              const active = path === `/${s.slug}`;
              return (
                <Link
                  key={s.slug}
                  to="/$section"
                  params={{ section: s.slug }}
                  onClick={onNavigate}
                  className={item(s.slug, active)}
                >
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
    <Button
      variant="ghost"
      size="icon"
      aria-label="Toggle theme"
      onClick={() => setDark((d) => !d)}
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}

function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [records, setRecords] = useState<
    { type: string; id: string; title: string; subtitle: string }[]
  >([]);
  const navigate = useNavigate();
  const { can } = useMe();
  useEffect(() => {
    if (term.trim().length < 2) {
      setRecords([]);
      return;
    }
    const t = setTimeout(() => {
      callFn<{ type: string; id: string; title: string; subtitle: string }[]>("search_records", {
        q: term.trim(),
      }).then(setRecords, () => setRecords([]));
    }, 250);
    return () => clearTimeout(t);
  }, [term]);
  const RECORD_SECTION: Record<string, string> = {
    person: "users",
    client: "clients",
    project: "projects",
    task: "projects",
    invoice: "finance",
    document: "documents",
    ticket: "monitoring",
    deal: "pipeline",
    lead: "pipeline",
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex h-8 w-full max-w-sm items-center gap-2 rounded-md border border-input bg-background/60 px-2.5 text-xs text-muted-foreground hover:border-ring/50"
      >
        <Search className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">Search areas and records…</span>
        <kbd className="ml-auto hidden rounded border border-border px-1 font-mono text-[10px] sm:inline">
          ⌘K
        </kbd>
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search areas and records…"
          value={term}
          onValueChange={setTerm}
        />
        <CommandList>
          <CommandEmpty>No matching area or record.</CommandEmpty>
          {records.length > 0 && (
            <CommandGroup heading="Records">
              {records.map((r) => (
                <CommandItem
                  key={`${r.type}-${r.id}`}
                  value={`${r.title} ${r.subtitle} ${r.id}`}
                  onSelect={() => {
                    setOpen(false);
                    navigate({
                      to: "/$section",
                      params: { section: RECORD_SECTION[r.type] ?? "clients" },
                      search: { focus: r.id },
                    });
                  }}
                >
                  <FileSearch className="h-4 w-4" /> <span className="truncate">{r.title}</span>{" "}
                  <span className="ml-auto truncate text-xs text-muted-foreground">
                    {r.type} · {r.subtitle}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {GROUPS.map((g) => (
            <CommandGroup key={g} heading={GROUP_LABELS[g]}>
              {SECTIONS.filter((s) => s.group === g && can(s.permission)).map((s) => (
                <CommandItem
                  key={s.slug}
                  value={`${s.title} ${s.summary}`}
                  onSelect={() => {
                    setOpen(false);
                    navigate({ to: "/$section", params: { section: s.slug } });
                  }}
                >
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
      <Link to="/" className="hover:text-foreground">
        Control Centre
      </Link>
      {s && (
        <>
          <ChevronRight className="h-3 w-3 shrink-0" />
          <span className="truncate">{GROUP_LABELS[s.group]}</span>
          <ChevronRight className="h-3 w-3 shrink-0" />
          <span className="truncate font-semibold text-foreground">{s.title}</span>
        </>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobile, setMobile] = useState(false);
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex h-14 items-center border-b border-sidebar-border px-4">
          <Logo />
        </div>
        <div className="flex-1 overflow-y-auto">
          <Nav />
        </div>
        {env.workosystemUrl && (
          <a
            href={env.workosystemUrl}
            className="m-3 flex items-center justify-between rounded-md border border-sidebar-border px-3 py-2 text-xs font-semibold hover:bg-sidebar-accent"
          >
            Back to WorkOSystem <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        )}
      </aside>
      <Sheet open={mobile} onOpenChange={setMobile}>
        <SheetContent side="left" className="w-64 bg-sidebar p-0">
          <SheetTitle className="flex h-14 items-center border-b border-sidebar-border px-4">
            <Logo />
          </SheetTitle>
          <div className="overflow-y-auto">
            <Nav onNavigate={() => setMobile(false)} />
          </div>
        </SheetContent>
      </Sheet>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu className="h-4 w-4" />
          </Button>
          <Crumbs />
          <div className="flex flex-1 justify-end gap-1.5 md:justify-center">
            <GlobalSearch />
          </div>
          <NotificationsPopover />
          <ThemeToggle />
          <ProfileMenu />
        </header>
        <Banners />
        <main className="bg-grid mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

function NotificationsPopover() {
  const qc = useQueryClient();
  const q = useView<AppNotification & { resolved: boolean }>("notifications", "notifications", {
    eq: { resolved: false },
    order: { column: "at", ascending: false },
    limit: 20,
  });
  const unread = (q.data ?? []).filter((n) => !n.read).length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
          className="relative"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 min-w-4 rounded-full bg-brand px-1 font-mono text-[9px] leading-4 text-brand-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2 text-sm font-bold">
          Notifications
          {unread > 0 && (
            <button
              className="text-xs font-normal text-brand"
              onClick={async () => {
                await mutate("notification_action", { action: "read_all" });
                invalidate(qc, ["notifications"]);
              }}
            >
              Mark all read
            </button>
          )}
        </div>
        <ul className="max-h-80 overflow-y-auto">
          {q.isError && (
            <li className="p-3 text-xs text-destructive">Couldn't load notifications.</li>
          )}
          {q.data?.length === 0 && (
            <li className="p-3 text-xs text-muted-foreground">You're all caught up.</li>
          )}
          {q.data?.map((n) => (
            <li key={n.id} className="border-b border-border/60 px-3 py-2 last:border-0">
              <div className="flex items-start gap-2">
                {!n.read && (
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand"
                    aria-label="unread"
                  />
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold">{n.title}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{n.body}</div>
                  <div className="font-mono text-[10px] text-muted-foreground">
                    {n.module} · {fmtAgo(n.at)}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <Link
          to="/$section"
          params={{ section: "notifications" }}
          className="block border-t border-border px-3 py-2 text-xs font-semibold text-brand"
        >
          Open notification centre →
        </Link>
      </PopoverContent>
    </Popover>
  );
}

function ProfileMenu() {
  const { me } = useMe();
  const { signOut } = useSession();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label="Your account"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-muted font-mono text-[11px] font-bold"
        >
          {me?.profile.initials ?? "?"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 text-xs">
        <div className="text-sm font-bold">{me?.profile.name}</div>
        <div className="text-muted-foreground">{me?.profile.email}</div>
        <div className="mt-2 flex flex-wrap gap-1">
          {me?.grants.map((g) => (
            <span
              key={`${g.role}-${g.scope}`}
              className="rounded-sm border border-border px-1.5 py-0.5 font-mono text-[10px]"
            >
              {ROLE_LABELS[g.role]}
            </span>
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3 w-full justify-start"
          onClick={() => void signOut()}
        >
          <LogOut className="mr-2 h-3.5 w-3.5" /> Sign out
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function Banners() {
  const { meta } = useMe();
  if (!meta) return null;
  return (
    <>
      {meta.environment !== "production" && (
        <div className="border-b border-info/30 bg-info/10 px-4 py-1 text-center font-mono text-[11px] sm:px-6">
          {meta.environment} environment
        </div>
      )}
      {meta.maintenance.active && (
        <div
          role="status"
          className="border-b border-warning/30 bg-warning/10 px-4 py-1.5 text-center text-xs sm:px-6"
        >
          {meta.maintenance.message ?? "Maintenance in progress — changes are paused in both apps."}
        </div>
      )}
      {(meta.activeIncidents ?? 0) > 0 && (
        <div
          role="status"
          className="border-b border-destructive/30 bg-destructive/10 px-4 py-1.5 text-center text-xs sm:px-6"
        >
          {meta.activeIncidents} major incident(s) open.{" "}
          <Link
            to="/$section"
            params={{ section: "monitoring" }}
            className="font-semibold underline"
          >
            Monitoring
          </Link>
        </div>
      )}
    </>
  );
}
