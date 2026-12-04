import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, isBackendConfigured } from "./env";

let client: SupabaseClient | null = null;

/** The browser Supabase client (anon key + the signed-in user's session). Null when not configured. */
export function supabase(): SupabaseClient | null {
  if (!isBackendConfigured()) return null;
  if (!client) {
    client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: typeof window !== "undefined",
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "workos-cc-auth",
      },
    });
  }
  return client;
}
