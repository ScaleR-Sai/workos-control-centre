// GENERATED — do not edit. Fails when a vendored contract file was edited locally.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import lock from "./contracts.lock.json";
import { CONTRACT_VERSION } from "./version";

const dir = path.dirname(fileURLToPath(import.meta.url));

describe("vendored platform contracts", () => {
  it("match contracts.lock.json", () => {
    for (const [file, hash] of Object.entries(lock.files)) {
      const content = readFileSync(path.join(dir, file), "utf8").replace(/\r\n/g, "\n");
      expect(createHash("sha256").update(content).digest("hex"), file).toBe(hash);
    }
  });
  it("declare the locked contract version", () => {
    expect(CONTRACT_VERSION).toBe(lock.contractVersion);
  });
});
