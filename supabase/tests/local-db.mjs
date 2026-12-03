// In-memory Postgres (PGlite) with a minimal stand-in for Supabase's auth schema,
// API roles and permissive default grants, then Dayline's migration on top.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

export const migrations = ['001_init.sql', '002_done.sql'].map((f) => read(`../migrations/${f}`)).join('\n');

export async function createDb(migration = migrations) {
  const db = await PGlite.create();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub', '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    -- Supabase's own defaults, reproduced so the test proves the migration undoes them.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `);
  await db.exec(migration);
  return db;
}
