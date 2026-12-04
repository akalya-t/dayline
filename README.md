# Dayline

Plan calmly. Finish your day.

Dayline is an installable daily planner: priorities, to-dos, an hourly schedule, monthly review, goals, promotion plans and management systems. It works offline and syncs to Supabase when the connection returns.

Built with React 19, Vite 8, TypeScript, Tailwind CSS 3 and Supabase. The look and its reasons are in [DESIGN.md](DESIGN.md).

## Run it locally

Needs Node 24 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

To try it without Supabase, set `VITE_DEMO_MODE=true` in `.env`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Type check and production build into `dist/` |
| `npm run lint` | oxlint |
| `npm run typecheck` | Type check only |
| `npm run test:rls` | Proves the database security rules, using an in-memory Postgres |
| `npm run icons` | Redraws the logo and every icon from the brand colours |
| `npm run db:types` | Regenerates database types with the Supabase CLI |

## Environment variables

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Your project URL |
| `VITE_SUPABASE_ANON_KEY` | Your anon (publishable) key. Never use the service role key here. |
| `VITE_DEMO_MODE` | `true` shows sample accounts that live only in the browser. Leave `false` in production. |

`.env` is ignored by git. In demo mode the app does not create a Supabase client, so demo data cannot reach the database.

## Set up Supabase

1. Create a new, empty project.
2. Open **SQL Editor**, paste [supabase/migrations/001_init.sql](supabase/migrations/001_init.sql) and run it once. Then run [supabase/migrations/002_done.sql](supabase/migrations/002_done.sql).
3. Paste [supabase/tests/rls_test.sql](supabase/tests/rls_test.sql) and run it. The result must be `RLS TEST PASSED`. It removes its own test users.
4. Copy the project URL and anon key into `.env`.
5. In **Authentication > URL Configuration**, set **Site URL** to your live address. Add these redirect URLs:
   - `https://YOUR-DOMAIN` and `https://YOUR-DOMAIN/auth`
   - `http://localhost:5173` and `http://localhost:5173/auth`
6. Regenerate types from the real project and commit the file:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase gen types typescript --linked --schema public > src/types/supabase.ts
   ```

   Until then, `src/types/supabase.ts` comes from `node scripts/types-from-migration.mjs`, which reads the same migration.

### Make someone an administrator

Only the database owner can do this. Run it in the SQL editor:

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'person@example.com');
```

### How access is protected

- Every table has row level security. A signed-in user reaches only their own rows. `anon` has no access at all.
- A row cannot be attached to another user's parent row.
- Users cannot change `is_admin`: the API role has no permission on that column.
- Administrators get account details through `admin_list_users()`. The database checks their right on every call. They cannot read planner content.

## Google sign-in

1. In Google Cloud Console, open **APIs & Services > OAuth consent screen** and fill it in.
2. Under **Credentials**, create an **OAuth client ID** of type **Web application**.
3. Authorised JavaScript origins: `https://YOUR-DOMAIN` and `http://localhost:5173`.
4. Authorised redirect URI: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`.
5. In Supabase, open **Authentication > Providers > Google**, turn it on, and paste the client ID and secret.

## Deploy

Build command `npm run build`, output folder `dist`. Set the environment variables on the host before building, because Vite reads them at build time.

- **Vercel:** `vercel.json` already sends every path to `index.html`.
- **Apache or shared hosting:** upload the contents of `dist/`. The `.htaccess` file is included.

Serve over HTTPS. Installing the app and working offline both need it.

## Brand settings

All names, colours and contact details are in [src/config/brand.config.ts](src/config/brand.config.ts). `{{COMPANY_NAME}}` and `{{SUPPORT_EMAIL}}` are placeholders and stay hidden in the app until you replace them.

## Language

The whole app works in English and Tamil. Switch in **Settings > Language**, or on the sign-in page. Dates and hours follow the language. What people type stays as they typed it.

To change a Tamil line, edit [src/i18n/tamil.ts](src/i18n/tamil.ts). Each line pairs the English text with its Tamil. Keep `{0}` and `{1}`: they are filled with names, numbers and dates. A missing line shows in English.
