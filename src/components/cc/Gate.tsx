import { useState, type FormEvent, type ReactNode } from "react";
import { Loader2, Lock, PlugZap, RefreshCw } from "lucide-react";
import { CONTRACT_VERSION } from "@/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isBackendConfigured, missingEnv } from "@/lib/env";
import { supabase } from "@/lib/supabase";
import { useRealtimeInvalidation } from "@/lib/cc/api";
import { useSession } from "@/lib/cc/session";
import { Logo } from "./Logo";

function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="bg-grid flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-lg border border-border bg-card p-6 shadow-sm">
        <div className="mb-5">
          <Logo />
        </div>
        {children}
      </div>
    </main>
  );
}

/** Decides what the visitor may see: setup notice, sign-in, no-access, or the Control Centre. */
export function Gate({ children }: { children: ReactNode }) {
  const { state, signOut, recovering } = useSession();
  useRealtimeInvalidation(state.status === "ready" && !!state.me?.active);

  if (!isBackendConfigured()) {
    return (
      <Screen>
        <h1 className="flex items-center gap-2 text-lg font-bold">
          <PlugZap className="h-4 w-4" /> Backend not configured
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This deployment has no WorkOSystem backend configured, so nothing can be shown. Set these
          environment variables and rebuild:
        </p>
        <ul className="mt-3 space-y-1 font-mono text-xs">
          {missingEnv().map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
      </Screen>
    );
  }
  if (state.status === "loading") {
    return (
      <Screen>
        <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking your session…
        </div>
      </Screen>
    );
  }
  if (state.status === "signed_out") return <SignIn />;
  if (recovering) return <SetPassword />;
  if (!state.compatible) {
    return (
      <Screen>
        <h1 className="flex items-center gap-2 text-lg font-bold">
          <RefreshCw className="h-4 w-4" /> Update required
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This Control Centre (contract {CONTRACT_VERSION}) is not compatible with the backend
          (contract {state.meta?.contractVersion}, minimum {state.meta?.minClientVersion}). Reload
          to get the latest version; if it persists, the deployment needs updating.
        </p>
        <Button className="mt-4" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </Screen>
    );
  }
  if (state.meError) {
    return (
      <Screen>
        <h1 className="text-lg font-bold">Couldn't load your account</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(state.meError as Error).message}</p>
        <div className="mt-4 flex gap-2">
          <Button onClick={state.retry}>Try again</Button>
          <Button variant="ghost" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </Screen>
    );
  }
  if (!state.me || !state.me.active) {
    return (
      <Screen>
        <h1 className="flex items-center gap-2 text-lg font-bold">
          <Lock className="h-4 w-4" /> Account not active
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your account is {state.me?.profile.accountStatus ?? "not set up"}. An administrator can
          reactivate it.
        </p>
        <Button variant="secondary" className="mt-4" onClick={() => void signOut()}>
          Sign out
        </Button>
      </Screen>
    );
  }
  if (!state.can("controlcentre.access")) {
    return (
      <Screen>
        <h1 className="flex items-center gap-2 text-lg font-bold">
          <Lock className="h-4 w-4" /> No Control Centre access
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You're signed in as {state.me.profile.email}, but your role doesn't include Control Centre
          access. Use WorkOSystem for everyday work.
        </p>
        <Button variant="secondary" className="mt-4" onClick={() => void signOut()}>
          Sign out
        </Button>
      </Screen>
    );
  }
  return <>{children}</>;
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase()!.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error)
      setError(
        error.message === "Invalid login credentials"
          ? "That email and password don't match an account."
          : error.message,
      );
  }

  async function reset() {
    if (!email.trim()) {
      setError("Enter your email first.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase()!.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/`,
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <Screen>
      <h1 className="text-lg font-bold">Sign in to the Control Centre</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        Use your WorkOSystem account. Access is by invitation only.
      </p>
      <form className="mt-4 space-y-3" onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="si-email">Email</Label>
          <Input
            id="si-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="si-pw">Password</Label>
          <Input
            id="si-pw"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        {sent && (
          <p role="status" className="text-xs text-success">
            If that address has an account, a reset link is on its way.
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Sign in
        </Button>
        <button
          type="button"
          className="text-xs text-muted-foreground underline-offset-2 hover:underline"
          onClick={() => void reset()}
        >
          Forgot password?
        </button>
      </form>
    </Screen>
  );
}

/** Shown after following a password-reset link (Supabase signs the user in with a recovery session). */
function SetPassword() {
  const { endRecovery } = useSession();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = pw.length >= 12 && pw === pw2;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase()!.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setError(error.message);
    else endRecovery();
  }
  return (
    <Screen>
      <h1 className="text-lg font-bold">Choose a new password</h1>
      <form className="mt-4 space-y-3" onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="np-1">New password (at least 12 characters)</Label>
          <Input
            id="np-1"
            type="password"
            autoComplete="new-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="np-2">Repeat password</Label>
          <Input
            id="np-2"
            type="password"
            autoComplete="new-password"
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
          />
        </div>
        {pw2 && pw !== pw2 && (
          <p className="text-xs text-destructive">The passwords don't match.</p>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={!valid || busy}>
          Save password
        </Button>
      </form>
    </Screen>
  );
}
