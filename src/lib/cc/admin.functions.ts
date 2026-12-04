import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { codeFromPgError, type ServiceErrorCode } from "@/contracts";
import { NotConfigured, asCaller, serviceClient, workosystemUrl } from "@/server/supabase-admin";

/**
 * Server functions for operations that need Supabase Auth admin rights. Each one first calls the
 * database *as the caller* — which checks the permission, validates and writes the audit record —
 * and only then uses the service role. A refused database call means nothing privileged happens.
 */

export type ServerResult<T> =
  { ok: true; data: T } | { ok: false; code: ServiceErrorCode; message: string };

const fail = (e: unknown): { ok: false; code: ServiceErrorCode; message: string } => {
  if (e instanceof NotConfigured) return { ok: false, code: "unconnected", message: e.message };
  const err = (e ?? {}) as { code?: string; message?: string; status?: number };
  return {
    ok: false,
    code: codeFromPgError(err),
    message: err.message ?? "Unexpected server error",
  };
};

const token = z.string().min(20);
const uuid = z.string().uuid();
const reason = z.string().trim().min(8).max(500);

export const inviteUser = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      accessToken: token,
      email: z.string().trim().email().max(320),
      name: z.string().trim().min(1).max(120),
      title: z.string().trim().max(120).default(""),
      role: z.enum(["employee", "intern", "client"]),
      scope: uuid.nullable().default(null),
      accessExpiresAt: z.string().datetime({ offset: true }).nullable().default(null),
      reason,
      idempotencyKey: z.string().min(8),
    }),
  )
  .handler(async ({ data }): Promise<ServerResult<{ invitationId: string; userId: string }>> => {
    try {
      const caller = asCaller(data.accessToken);
      const { data: inv, error } = await caller.rpc("prepare_invitation", {
        p: {
          email: data.email,
          name: data.name,
          title: data.title,
          role: data.role,
          scope: data.scope,
          accessExpiresAt: data.accessExpiresAt,
          reason: data.reason,
        },
        idempotency_key: data.idempotencyKey,
      });
      if (error) return fail(error);
      const invitationId = (inv as { id: string }).id;
      const admin = serviceClient();
      const base = workosystemUrl();
      const { data: created, error: authError } = await admin.auth.admin.inviteUserByEmail(
        data.email,
        {
          data: { name: data.name, invitation_id: invitationId },
          ...(base ? { redirectTo: `${base.replace(/\/+$/, "")}/sign-in` } : {}),
        },
      );
      if (authError || !created.user) {
        await admin.rpc("service_complete_invitation", {
          p_invitation: invitationId,
          p_user: null,
          p_error: authError?.message ?? "Invitation failed",
        });
        return {
          ok: false,
          code: "provider_unavailable",
          message: `The invitation was recorded but the email could not be sent: ${authError?.message ?? "unknown error"}`,
        };
      }
      const { error: linkError } = await admin.rpc("service_complete_invitation", {
        p_invitation: invitationId,
        p_user: created.user.id,
      });
      if (linkError) return fail(linkError);
      return { ok: true, data: { invitationId, userId: created.user.id } };
    } catch (e) {
      return fail(e);
    }
  });

/**
 * Make Supabase Auth reflect the account status stored in the database: suspended/deactivated →
 * banned and signed out; active → unbanned. The status itself is changed (and audited) by the
 * suspend/reactivate RPCs or an approved deactivation; this only enforces it at sign-in.
 */
export const syncAuthBlock = createServerFn({ method: "POST" })
  .inputValidator(z.object({ accessToken: token, userId: uuid }))
  .handler(async ({ data }): Promise<ServerResult<{ status: string; banned: boolean }>> => {
    try {
      const caller = asCaller(data.accessToken);
      const { data: allowed, error } = await caller.rpc("can_manage_accounts");
      if (error) return fail(error);
      if (!allowed) return { ok: false, code: "forbidden", message: "You cannot manage accounts." };
      const admin = serviceClient();
      const { data: rows, error: readError } = await admin
        .from("people")
        .select("accountStatus")
        .eq("id", data.userId)
        .limit(1);
      if (readError) return fail(readError);
      const status = (rows?.[0] as { accountStatus?: string } | undefined)?.accountStatus;
      if (!status) return { ok: false, code: "not_found", message: "User not found." };
      const block = status === "suspended" || status === "deactivated";
      const { error: banError } = await admin.auth.admin.updateUserById(data.userId, {
        ban_duration: block ? "876000h" : "none",
      });
      if (banError) return { ok: false, code: "provider_unavailable", message: banError.message };
      if (block) await admin.rpc("service_revoke_sessions", { p_user: data.userId });
      return { ok: true, data: { status, banned: block } };
    } catch (e) {
      return fail(e);
    }
  });

export const revokeSessions = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ accessToken: token, userId: uuid, reason, idempotencyKey: z.string().min(8) }),
  )
  .handler(async ({ data }): Promise<ServerResult<{ sessionsEnded: number }>> => {
    try {
      const caller = asCaller(data.accessToken);
      const { error } = await caller.rpc("record_session_revocation", {
        p: { userId: data.userId, reason: data.reason },
        idempotency_key: data.idempotencyKey,
      });
      if (error) return fail(error);
      const { data: n, error: revokeError } = await serviceClient().rpc("service_revoke_sessions", {
        p_user: data.userId,
      });
      if (revokeError) return fail(revokeError);
      return { ok: true, data: { sessionsEnded: Number(n ?? 0) } };
    } catch (e) {
      return fail(e);
    }
  });
