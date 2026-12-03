// Runs rls_test.sql against an in-memory Postgres. Usage: npm run test:rls
// It then breaks the migration on purpose, one rule at a time, and requires the
// test to notice. A security test that cannot fail proves nothing.
import { createDb, migrations, read } from './local-db.mjs';

const test = read('./rls_test.sql');
const migration = migrations;

async function run(sql) {
  const db = await createDb(sql);
  try {
    return (await db.exec(test)).at(-1).rows[0].result;
  } finally {
    await db.close();
  }
}

console.log(await run(migration));

const sabotage = {
  'policy open to every user': ['using (auth.uid() = user_id)', 'using (true)'],
  'no check on written rows': ['with check (auth.uid() = user_id)', 'with check (true)'],
  'anon keeps table grants': ["revoke all on public.%I from public, anon, authenticated", 'grant all on public.%I to anon'],
  'is_admin writable': ['grant update (name,', 'grant update (is_admin, name,'],
  'plain child foreign key': [
    'foreign key (daily_page_id, user_id) references public.daily_pages(id, user_id)',
    'foreign key (daily_page_id) references public.daily_pages(id)',
  ],
  'admin list unchecked': ['if not public.is_admin() then', 'if false then'],
};

for (const [name, [from, to]] of Object.entries(sabotage)) {
  if (!migration.includes(from)) throw new Error(`Sabotage "${name}" no longer matches the migration`);
  const caught = await run(migration.replaceAll(from, to)).then(() => null, (e) => e.message);
  if (!caught) throw new Error(`RLS test missed: ${name}`);
  console.log(`  caught "${name}": ${caught}`);
}
