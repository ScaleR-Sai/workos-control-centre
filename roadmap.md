# WorkOSystem checklist

## Done (frontend)
- Design tokens, shell, global search, notifications, theme, role preview, offline banner
- Today, Pipeline (board/list, lead conversion), Clients (+ detail), Projects, Tasks, Finance, Planning, Services, Proposals, Marketing, Team, Meetings & messages, Documents, Systems & QA, Support, Client portal preview, Reports, Automations, Integrations, Settings & identities, Notifications
- Docs: docs/ARCHITECTURE.md, API_CONTRACTS.md, CONTROL_CENTRE.md, DESIGN_SYSTEM.md

## Waiting on Scale-R
- The verified names of the 13 historical pipeline stages
- Service and subscription prices
- Final permission model (roles are provisional)
- Choice of accounting, billing and monitoring providers
- Control Centre URL

## Backend work (Claude Code)
- Implement adapter for docs/API_CONTRACTS.md; replace `backendAction` with real mutations
- Auth, server-side permissions, audit log, idempotent automation engine
- Real search, file storage, notification delivery

## Known limitations
- All data is fictional development data and nothing is saved
- Deal/record detail drawers beyond clients are not built yet
