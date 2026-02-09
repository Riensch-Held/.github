# Supabase integration in Lovable

This project ships with a full Supabase backend so you can design the UI and database together in Lovable.

## What you get
- **Managed Postgres** with RLS-enabled tables defined in `supabase/migrations/`
- **Edge Functions** for Business Central, Shopify, Sendcloud, and automation flows (`supabase/functions/`)
- **Typed client** generated into `src/integrations/supabase/` for safe queries from React
- **Auth** ready for email/password sign-in and role checks in the `DepartmentAuth` flow

## Environment variables
Lovable automatically injects the Supabase connection details. If you run the app outside Lovable, set these values:

```env
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-key>
```

These are required at startup; missing values will now surface a clear error so you know configuration is incomplete.

## Local development
1. Install dependencies: `npm install`
2. Start the Vite dev server: `npm run dev`
3. Sign in or sign up via `/auth/:department` — authentication uses Supabase Auth and the generated client.

## Working with the backend
- Use **Supabase Studio** or the CLI (`supabase db push`, `supabase functions serve`) to evolve the database and Edge Functions.
- Keep migrations under `supabase/migrations/`; Lovable will apply them in cloud environments.
- Use the generated **TypeScript types** from `src/integrations/supabase/types.ts` when building new queries to stay strongly typed.

## Deploying
In Lovable Cloud the Supabase project is provisioned automatically. For other environments, connect your Supabase project and supply the environment variables above so both the frontend and Edge Functions use the correct backend.
