import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import {
  CONTRACT_VERSION,
  isCompatible,
  type Permission,
  type PlatformMeta,
  type RoleKey,
} from "@/contracts";
import { supabase } from "@/lib/supabase";
import { callFn } from "./api";

export type MySession = {
  profile: {
    id: string;
    name: string;
    initials: string;
    title: string;
    email: string;
    accountStatus: string;
    timezone: string;
    primaryRole: RoleKey | null;
  };
  active: boolean;
  internal: boolean;
  permissions: Permission[];
  grants: { role: RoleKey; scope: string | null; expiresAt: string | null }[];
};

type State =
  | { status: "loading" }
  | { status: "signed_out" }
  | {
      status: "ready";
      auth: Session;
      me: MySession | null;
      meError: unknown;
      retry: () => void;
      meta: PlatformMeta | null;
      compatible: boolean;
      can: (p: Permission) => boolean;
    };

const Ctx = createContext<{
  state: State;
  signOut: () => Promise<void>;
  recovering: boolean;
  endRecovery: () => void;
}>({
  state: { status: "loading" },
  signOut: async () => {},
  recovering: false,
  endRecovery: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Session | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    const c = supabase();
    if (!c) return;
    void c.auth.getSession().then(({ data }) => setAuth(data.session));
    const { data } = c.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setAuth(s);
      void qc.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);

  const me = useQuery({
    queryKey: ["fn", "session", "my_session"],
    queryFn: () => callFn<MySession | null>("my_session"),
    enabled: !!auth,
    staleTime: 30_000,
  });
  const meta = useQuery({
    queryKey: ["fn", "platformMeta", "platform_meta"],
    queryFn: () => callFn<PlatformMeta>("platform_meta"),
    staleTime: 60_000,
  });

  const state: State = useMemo(() => {
    if (auth === undefined || (auth && me.isPending)) return { status: "loading" };
    if (!auth) return { status: "signed_out" };
    const perms = new Set(me.data?.active ? me.data.permissions : []);
    const compatible = meta.data ? isCompatible(CONTRACT_VERSION, meta.data) : true;
    return {
      status: "ready",
      auth,
      me: me.data ?? null,
      meError: me.error,
      retry: () => void me.refetch(),
      meta: meta.data ?? null,
      compatible,
      can: (p) => perms.has(p),
    };
  }, [auth, me.isPending, me.data, me.error, me.refetch, meta.data]);

  const signOut = async () => {
    await supabase()?.auth.signOut();
    qc.clear();
  };

  return (
    <Ctx.Provider value={{ state, signOut, recovering, endRecovery: () => setRecovering(false) }}>
      {children}
    </Ctx.Provider>
  );
}

export const useSession = () => useContext(Ctx);

/** Convenience for components rendered inside the authenticated shell. */
export function useMe() {
  const { state } = useSession();
  if (state.status !== "ready") throw new Error("useMe outside an authenticated session");
  return state;
}
