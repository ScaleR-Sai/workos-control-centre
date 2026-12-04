/**
 * Public (browser-safe) configuration. Only VITE_* values reach the browser; the Supabase anon key
 * is designed to be public and is constrained by row-level security. Never put the service-role
 * key in a VITE_* variable — server code reads it from SUPABASE_SERVICE_ROLE_KEY instead.
 */
export const env = {
  supabaseUrl: (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ?? "",
  supabaseAnonKey: (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined) ?? "",
  workosystemUrl: (import.meta.env["VITE_WORKOSYSTEM_URL"] as string | undefined) ?? "",
  appVersion: (import.meta.env["VITE_APP_VERSION"] as string | undefined) ?? "dev",
};

export const isBackendConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);

/** Names of missing variables, for the setup screen. */
export function missingEnv(): string[] {
  const out: string[] = [];
  if (!env.supabaseUrl) out.push("VITE_SUPABASE_URL");
  if (!env.supabaseAnonKey) out.push("VITE_SUPABASE_ANON_KEY");
  return out;
}
