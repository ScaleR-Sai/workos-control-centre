# Scale-R WorkOSystem Control Centre

The administrative and operational app for WorkOSystem. It is a **separate application**
with its own build and deployment; it shares nothing with WorkOSystem except:

- the backend (Supabase project built from `workos-platform/supabase/migrations`), and
- the platform contracts, vendored into `src/contracts/` (do not edit — see below).

## Architecture

| Concern | Where |
| --- | --- |
| Reads | `src/lib/cc/api.ts` → Supabase public views (row-level security applies) |
| Writes | `mutate(rpc, payload)` → checked database functions (permission, validation, audit, idempotency) |
| Auth-admin operations | `src/lib/cc/admin.functions.ts` (TanStack Start server functions). Each calls the database *as the caller* first; only then uses the service role (`src/server/`, never bundled for the browser) |
| Session & permissions | `src/lib/cc/session.tsx` → `my_session()`; UI hides what you can't do, the database refuses it regardless |
| Version handshake | `platform_meta()` vs `CONTRACT_VERSION`; incompatible builds stop at an "Update required" screen |
| Realtime | `useRealtimeInvalidation` — row changes from either app refresh the matching screens |
| Areas | `src/components/cc/areas/*` (one component per section in `src/lib/cc/sections.ts`) |
| Guarded actions | `Action` in `src/components/cc/kit.tsx`: permission named, reason recorded, typed CONFIRM for destructive, two-person where required |

## Contracts

`src/contracts/` is generated from `workos-platform/contracts` by
`npm run contracts:sync` in `workos-platform`. `src/contracts/integrity.test.ts` fails if a
vendored file is edited here; `npm run contracts:check` (platform) fails if the two apps differ.

## Running

```sh
cp .env.example .env        # fill in the Supabase values
npm install                 # or: bun install
npm run dev                 # http://localhost:5174
npm run build && node .output/server/index.mjs
```

Without `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` the app shows a "Backend not configured"
screen rather than any data.

## Status

See the [readiness report](https://github.com/ScaleR-Sai/workos-platform/blob/main/docs/READINESS_REPORT.md) in workos-platform for verified/incomplete/blocked items.
