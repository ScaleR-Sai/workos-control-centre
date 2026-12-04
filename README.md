# Scale-R WorkOSystem — Control Centre

Administrative and operational control environment for Scale-R WorkOSystem.
See [docs/CONTROL_CENTRE.md](docs/CONTROL_CENTRE.md) for architecture, configuration and running instructions.

## Deploying to Vercel

Import this repository in Vercel. `vercel.json` sets the install and build commands; on Vercel
the build emits Vercel's output format automatically (`VERCEL=1` selects Nitro's `vercel` preset).
Leave the framework preset as "Other".

Environment variables (Production and Preview):

| Name | Value | |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL | public |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable (anon) key | public |
| `VITE_WORKOSYSTEM_URL` | WorkOSystem's Vercel URL | public |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key | **Sensitive**: server only, never `VITE_` |

After the first deploy, add `<url>/` to Supabase Auth redirect URLs.
