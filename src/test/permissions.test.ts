import { describe, expect, it } from "vitest";
import { explainAccess } from "@/lib/cc/permissions";

const now = new Date("2026-06-01T00:00:00Z");

describe("explainAccess", () => {
  it("grants a permission included in an active role", () => {
    expect(explainAccess("finance.approve", { grants: [{ role: "finance_ops_director" }], now, actorId: "a" }).allowed).toBe(true);
  });
  it("denies when no role includes it", () => {
    expect(explainAccess("finance.approve", { grants: [{ role: "employee" }], now, actorId: "a" }).allowed).toBe(false);
  });
  it("ignores expired temporary grants", () => {
    const r = explainAccess("users.invite", { grants: [{ role: "admin", expiresAt: "2026-05-01T00:00:00Z" }], now, actorId: "a" });
    expect(r.allowed).toBe(false);
  });
  it("respects resource scope", () => {
    const r = explainAccess("clients.read", { grants: [{ role: "employee", scope: "client-a" }], now, actorId: "a", resourceScope: "client-b" });
    expect(r.allowed).toBe(false);
  });
  it("blocks approving your own request (separation of duties)", () => {
    const r = explainAccess("finance.approve", { grants: [{ role: "finance_ops_director" }], now, actorId: "a", initiatorId: "a" });
    expect(r.allowed).toBe(false);
  });
  it("flags actions that need a second approver", () => {
    expect(explainAccess("users.roles.assign", { grants: [{ role: "admin" }], now, actorId: "a" }).needsApproval).toBe(true);
  });
  it("clients have no Control Centre permissions", () => {
    expect(explainAccess("projects.read", { grants: [{ role: "client" }], now, actorId: "a" }).allowed).toBe(false);
  });
});
