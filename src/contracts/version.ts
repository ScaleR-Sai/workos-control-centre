// GENERATED — do not edit. Source: workos-platform/contracts (run `npm run contracts:sync` there).
/**
 * WorkOSystem platform contract version (semver).
 *
 * - MAJOR: a breaking change to a type, permission key, error code, event or calculation.
 *          Both apps and the backend must be updated together.
 * - MINOR: additive change (new optional field, new permission, new event).
 * - PATCH: documentation or non-behavioural fixes.
 *
 * The backend reports the range it accepts through `platform_meta()`; each app compares it with
 * the version it was built against (see `isCompatible`) and blocks with a clear message if not.
 */
export const CONTRACT_VERSION = "1.0.0";

export function parseSemver(v: string): [number, number, number] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v.trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Compatible when majors match and the client is not older than the minimum the backend requires. */
export function isCompatible(clientVersion: string, backend: { contractVersion: string; minClientVersion: string }): boolean {
  const c = parseSemver(clientVersion), b = parseSemver(backend.contractVersion), min = parseSemver(backend.minClientVersion);
  if (!c || !b || !min) return false;
  if (c[0] !== b[0]) return false;
  for (let i = 0; i < 3; i++) {
    if (c[i]! > min[i]!) return true;
    if (c[i]! < min[i]!) return false;
  }
  return true;
}
