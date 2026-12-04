# Scale-R WorkOSystem Control Centre — implementation status

Frontend only. No backend is connected; every data read goes through
`src/lib/cc/services.ts`, which currently uses `unconnectedAdapter` and returns
explicit `unconnected` errors. Nothing is fabricated.

## Completed (frontend)
- Shared visual foundation: tokens in `src/styles.css` (brand blue from the Scale-R logo, Manrope + JetBrains Mono, light/dark).
- Shell: sidebar grouped Governance / Business / Technical, header, ⌘K search, notifications, profile, theme, breadcrumbs, back-to-WorkOSystem, mobile drawer, dev-build banner.
- Overview with source-labelled signals (unknown until connected) and queues.
- All sections in `src/lib/cc/sections.ts` with capabilities, safeguarded actions, WorkOSystem effects, edge cases and backend contracts.
- Users & identity (directory, lifecycle, identity-linking model), Roles & permissions (explainer + matrix), Automation control.
- Safeguarded actions (`SafeAction`): permission named, reason required, typed confirmation for destructive, second-approver flag, impact on WorkOSystem.
- Typed contracts: `src/lib/cc/types.ts`. Provisional policy: `src/lib/cc/permissions.ts` (tested).

## Remaining frontend
- Record detail views (user profile, client, execution detail) once data shapes are confirmed.
- URL-backed filters for directories.
- Sign-in flow against the shared identity service.

## Backend dependencies / API contracts
Listed per section in `sections.ts` (`backend`). All sensitive operations must:
check permission server-side, write a server-signed audit record, return its id,
honour idempotency keys, and enforce two-person approval where flagged.

## Main WorkOSystem dependencies
Shared: design tokens, permission keys (`Permission`), role keys, audit and notification conventions, feature flags. Per-section effects are in `mainAppEffects`.

## Decisions requiring verification
- Final role model (provisional roles from previous system).
- Supabase as backend.
- WorkOSystem URL for the "Back to WorkOSystem" link (placeholder anchor).
