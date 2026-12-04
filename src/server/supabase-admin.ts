// SERVER ONLY. Import protection (vite.config.ts) refuses to bundle anything under /server/ into
// the browser. The service-role key bypasses row-level security, so it is used only after the
// database has authorised and audited the caller's request through their own session.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = () => process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"] ?? "";
const anonKey = () =>
  process.env["SUPABASE_ANON_KEY"] ?? process.env["VITE_SUPABASE_ANON_KEY"] ?? "";

export class NotConfigured extends Error {}

/** A client acting as the signed-in caller (RLS + RPC checks apply). */
export function asCaller(accessToken: string): SupabaseClient {
  if (!url() || !anonKey())
    throw new NotConfigured("SUPABASE_URL / SUPABASE_ANON_KEY are not set on the server.");
  return createClient(url(), anonKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

/** The privileged client. Throws when the key is not configured for this deployment. */
export function serviceClient(): SupabaseClient {
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url() || !key)
    throw new NotConfigured("SUPABASE_SERVICE_ROLE_KEY is not set on the Control Centre server.");
  return createClient(url(), key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const workosystemUrl = () =>
  process.env["WORKOSYSTEM_URL"] ?? process.env["VITE_WORKOSYSTEM_URL"] ?? "";
