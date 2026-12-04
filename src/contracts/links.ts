// GENERATED — do not edit. Source: workos-platform/contracts (run `npm run contracts:sync` there).
/**
 * Cross-application links. Each app is configured with the other app's base URL
 * (VITE_WORKOSYSTEM_URL / VITE_CONTROL_CENTRE_URL). Links never carry credentials; the target app
 * re-checks the session and permissions on arrival.
 */

export type ControlCentreSection =
  | "users" | "access" | "clients" | "projects" | "finance" | "planning" | "commercial" | "teams"
  | "pipeline" | "documents" | "automation" | "ai" | "integrations" | "database" | "monitoring"
  | "security" | "identities" | "notifications" | "configuration" | "compatibility";

export const CONTROL_CENTRE_SECTIONS: readonly ControlCentreSection[] = [
  "users", "access", "clients", "projects", "finance", "planning", "commercial", "teams", "pipeline", "documents",
  "automation", "ai", "integrations", "database", "monitoring", "security", "identities", "notifications", "configuration", "compatibility",
];

function join(base: string, path: string, query?: Record<string, string | undefined>): string {
  const b = base.replace(/\/+$/, "");
  const q = query ? Object.entries(query).filter(([, v]) => v !== undefined && v !== "") : [];
  const qs = q.length ? "?" + q.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v!)}`).join("&") : "";
  return `${b}${path}${qs}`;
}

const seg = (s: string) => encodeURIComponent(s);

export function controlCentreLinks(base: string) {
  return {
    home: () => join(base, "/"),
    section: (s: ControlCentreSection, opts: { focus?: string } = {}) => join(base, `/${s}`, { focus: opts.focus }),
    user: (id: string) => join(base, "/users", { focus: id }),
    client: (id: string) => join(base, "/clients", { focus: id }),
    automationRun: (id: string) => join(base, "/automation", { focus: id }),
    integration: (id: string) => join(base, "/integrations", { focus: id }),
  };
}

export function workosLinks(base: string) {
  return {
    home: () => join(base, "/"),
    client: (id: string) => join(base, `/clients/${seg(id)}`),
    clients: () => join(base, "/clients"),
    project: (id: string) => join(base, "/projects", { focus: id }),
    task: (id: string) => join(base, "/tasks", { focus: id }),
    finance: (tab?: string) => join(base, "/finance", { tab }),
    pipeline: () => join(base, "/pipeline"),
    automations: (focus?: string) => join(base, "/automations", { focus }),
    integrations: () => join(base, "/integrations"),
    settings: (tab?: string) => join(base, "/settings", { tab }),
    signIn: (returnTo?: string) => join(base, "/sign-in", { returnTo }),
  };
}

/** Only allow same-origin relative return paths after sign-in (prevents open redirects). */
export function safeReturnPath(p: string | null | undefined): string {
  if (!p || !p.startsWith("/") || p.startsWith("//") || p.includes("\\")) return "/";
  return p;
}
