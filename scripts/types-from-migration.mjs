// Writes src/types/supabase.ts in the Supabase CLI's format from 001_init.sql, without a
// linked project. Once a project exists, use the real CLI instead: npm run db:types
import { writeFileSync } from 'node:fs';
import { createDb } from '../supabase/tests/local-db.mjs';

const db = await createDb();
const ts = (t) =>
  ({ uuid: 'string', text: 'string', date: 'string', timestamptz: 'string', bool: 'boolean', jsonb: 'Json' })[t] ??
  (/^(int|numeric|float)/.test(t) ? 'number' : 'unknown');
const { rows } = await db.query(`select table_name t, column_name c, udt_name u, is_nullable = 'YES' n, column_default is not null d
  from information_schema.columns where table_schema = 'public' order by 1, 2`);
const { rows: fks } = await db.query(`
  select con.conname, rel.relname t, ref.relname r,
    (select array_agg(a.attname::text order by k.ord) from unnest(con.conkey) with ordinality k(n, ord) join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.n) cols,
    (select array_agg(a.attname::text order by k.ord) from unnest(con.confkey) with ordinality k(n, ord) join pg_attribute a on a.attrelid = con.confrelid and a.attnum = k.n) refs
  from pg_constraint con join pg_class rel on rel.oid = con.conrelid join pg_class ref on ref.oid = con.confrelid
  where con.contype = 'f' and ref.relnamespace = 'public'::regnamespace order by 1`);

let out = `export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
`;
for (const t of new Set(rows.map((r) => r.t))) {
  const cols = rows.filter((r) => r.t === t);
  const block = (name, opt) =>
    `        ${name}: {\n${cols.map((r) => `          ${r.c}${opt(r) ? '?' : ''}: ${ts(r.u)}${r.n ? ' | null' : ''}`).join('\n')}\n        }\n`;
  out += `      ${t}: {\n${block('Row', () => false)}${block('Insert', (r) => r.n || r.d)}${block('Update', () => true)}`;
  const rel = fks
    .filter((f) => f.t === t)
    .map((f) => `          {\n            foreignKeyName: "${f.conname}"\n            columns: ${JSON.stringify(f.cols)}\n            isOneToOne: false\n            referencedRelation: "${f.r}"\n            referencedColumns: ${JSON.stringify(f.refs)}\n          },\n`);
  out += rel.length ? `        Relationships: [\n${rel.join('')}        ]\n      }\n` : `        Relationships: []\n      }\n`;
}
out += `    }
    Views: { [_ in never]: never }
    Functions: {
      admin_list_users: {
        Args: never
        Returns: {
          business_name: string
          created_at: string
          id: string
          is_admin: boolean
          last_sign_in_at: string
          name: string
          timezone: string
        }[]
      }
      is_admin: { Args: never; Returns: boolean }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
`;
writeFileSync(new URL('../src/types/supabase.ts', import.meta.url), out);
console.log('src/types/supabase.ts written');
process.exit(0);
