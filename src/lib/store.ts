/**
 * Storage engine. Every write goes to a per-user local mirror first. For a signed-in
 * Supabase user it also joins a durable queue that is pushed to the cloud right away,
 * or when the connection returns. Demo users only ever touch the mirror.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/supabase';
import { storageKey } from '../config/brand.config';
import { isDemoMode, supabase } from './supabase';
import { isDemoId } from './demoUsers';
import { publishSaveState, setQueuedCounter } from './autosave';

type Tables = Database['public']['Tables'];
export type TableName = keyof Tables;
type Columns = { [T in TableName]: readonly (keyof Tables[T]['Row'] & string)[] };

/** Columns the app may write. Server-managed ones and is_admin are left out on purpose. */
const COLUMNS: Columns = {
  profiles: ['name', 'business_name', 'logo_url', 'phone', 'timezone', 'daily_checks_labels', 'time_audit_labels'],
  goals: ['id', 'user_id', 'goal', 'result_indicator', 'action_plan', 'todo', 'status', 'sort_order'],
  daily_pages: ['id', 'user_id', 'date', 'check1', 'check2', 'check3', 'check4', 'priorities', 'goal_for_day', 'linked_goal_id'],
  daily_todos: ['id', 'daily_page_id', 'user_id', 'text', 'done', 'sort_order', 'estimated_minutes', 'scheduled_slot', 'category'],
  daily_schedule: ['id', 'daily_page_id', 'user_id', 'time_slot', 'activity'],
  monthly_reviews: [
    'id', 'user_id', 'year', 'month', 'time_audit', 'hours_goal_planning', 'hours_implementation', 'hours_review',
    'hours_innovation', 'hours_solution', 'notes', 'results', 'salary_for_results', 'progress_this_month',
    'progress_last_month', 'next_month_goal',
  ],
  smart_goals: [
    'id', 'user_id', 'goal', 'purpose', 'challenges', 'is_specific', 'is_measurable', 'is_achievable', 'is_reason',
    'is_timebound', 'completion_date', 'done',
  ],
  smart_goal_steps: ['id', 'smart_goal_id', 'user_id', 'description', 'start_date', 'finish_date', 'done', 'sort_order'],
  smart_goal_milestones: ['id', 'smart_goal_id', 'user_id', 'date', 'measure', 'note'],
  promotion_plans: ['id', 'user_id', 'title', 'objective', 'linked_goal_id'],
  promotion_plan_items: ['id', 'plan_id', 'user_id', 'sl_no', 'plan_of_action', 'responsibility', 'budget', 'deadline', 'done'],
  management_items: ['id', 'user_id', 'type', 'challenge', 'reason', 'solution', 'status', 'sort_order'],
};

/** Parents first, so a queued batch never breaks a foreign key. */
export const TABLE_ORDER = Object.keys(COLUMNS) as TableName[];

/** Children removed with their parent (the database does this by cascade). */
const CHILDREN: Partial<Record<TableName, [TableName, string][]>> = {
  daily_pages: [['daily_todos', 'daily_page_id'], ['daily_schedule', 'daily_page_id']],
  smart_goals: [['smart_goal_steps', 'smart_goal_id'], ['smart_goal_milestones', 'smart_goal_id']],
  promotion_plans: [['promotion_plan_items', 'plan_id']],
};

const DATE_COLUMNS = new Set(['date', 'completion_date', 'start_date', 'finish_date', 'deadline']);

export type Row = Record<string, any> & { id: string };
export type Match = Record<string, string | number>;
type Op = 'upsert' | 'ensure' | 'update' | 'delete';
interface Queued {
  table: TableName;
  op: Op;
  id: string;
  row?: Row;
  seq: string;
}

/* ---------- local storage ---------- */

function getLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(storageKey(key));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function setLocal(key: string, value: unknown): void {
  localStorage.setItem(storageKey(key), JSON.stringify(value));
}

const mirrorKey = (userId: string, table: TableName) => `${userId}_${table}`;
const queueKey = (userId: string) => `${userId}_queue`;
const failedKey = (userId: string) => `${userId}_failed`;

const mirror = (userId: string, table: TableName) => getLocal<Row[]>(mirrorKey(userId, table), []);
const setMirror = (userId: string, table: TableName, rows: Row[]) => setLocal(mirrorKey(userId, table), rows);
const queue = (userId: string) => getLocal<Queued[]>(queueKey(userId), []);

const matches = (row: Row, match: Match) => Object.entries(match).every(([k, v]) => row[k] === v);

/* ---------- who may use what ---------- */

let cloudUserId: string | null = null;

export function setCloudUser(userId: string | null): void {
  cloudUserId = userId;
  publishSaveState();
  if (userId) void syncNow(userId);
}

function usesCloud(userId: string): boolean {
  if (isDemoId(userId)) {
    if (!isDemoMode) throw new Error('Demo accounts are turned off.');
    return false;
  }
  if (!supabase || cloudUserId !== userId) throw new Error('Not signed in.');
  return true;
}

// Table names are chosen at run time here, which the typed client cannot express.
// COLUMNS above is what keeps these calls in line with the generated types.
const db = () => supabase as unknown as SupabaseClient;

/** A column the app knows but the database lacks: a migration has not been run yet. */
const SCHEMA_BEHIND = new Set(['PGRST204', '42703']);

/** No connection, expired session, rate limit, server trouble or a pending migration: try again later. */
const isRetryable = (status: number, code?: string) =>
  status === 0 || status === 401 || status === 408 || status === 429 || status >= 500 || SCHEMA_BEHIND.has(code ?? '');

/* ---------- queue ---------- */

function enqueue(userId: string, items: Omit<Queued, 'seq'>[]): void {
  const list = queue(userId);
  for (const item of items) {
    const at = list.findIndex((q) => q.table === item.table && q.id === item.id);
    const prev = at >= 0 ? list[at] : undefined;
    if (prev && item.op === 'ensure' && prev.op !== 'delete') continue;
    const row = item.op === 'update' ? ({ ...prev?.row, ...item.row } as Row) : item.row;
    const next: Queued = { ...item, row, seq: crypto.randomUUID() };
    if (at >= 0) list[at] = next;
    else list.push(next);
  }
  setLocal(queueKey(userId), list);
}

let syncing: Promise<boolean> = Promise.resolve(true);

/** Pushes queued changes. Resolves true when nothing is left waiting. */
export function syncNow(userId: string): Promise<boolean> {
  syncing = syncing.then(() => push(userId)).catch((err) => {
    console.error('Sync failed:', err);
    return false;
  });
  return syncing;
}

async function push(userId: string): Promise<boolean> {
  if (cloudUserId !== userId || !supabase) return queue(userId).length === 0;
  if (!queue(userId).length) return true;
  if (!navigator.onLine) {
    publishSaveState();
    return false;
  }
  let rejected: string | null = null;

  const finish = (done: Queued[], error: { message: string; code?: string } | null, status: number): boolean => {
    if (error && isRetryable(status, error.code)) return false;
    const seqs = new Set(done.map((q) => q.seq));
    setLocal(queueKey(userId), queue(userId).filter((q) => !seqs.has(q.seq)));
    if (error) {
      // Refused for good. Keep a copy so nothing the person typed is lost silently.
      rejected = error.message;
      setLocal(failedKey(userId), [...getLocal<Queued[]>(failedKey(userId), []), ...done].slice(-200));
    }
    return true;
  };

  const snapshot = queue(userId);
  for (const table of TABLE_ORDER) {
    const own = snapshot.filter((q) => q.table === table);
    for (const op of ['ensure', 'upsert'] as const) {
      const batch = own.filter((q) => q.op === op);
      if (!batch.length) continue;
      const { error, status } = await db()
        .from(table)
        .upsert(batch.map((q) => q.row!), { onConflict: 'id', ignoreDuplicates: op === 'ensure' });
      if (!finish(batch, error, status)) return false;
    }
    for (const q of own.filter((x) => x.op === 'update')) {
      const { error, status } = await db().from(table).update(q.row!).eq('id', q.id);
      if (!finish([q], error, status)) return false;
    }
  }
  for (const table of [...TABLE_ORDER].reverse()) {
    const batch = snapshot.filter((q) => q.table === table && q.op === 'delete');
    if (!batch.length) continue;
    const { error, status } = await db().from(table).delete().in('id', batch.map((q) => q.id));
    if (!finish(batch, error, status)) return false;
  }
  if (rejected) throw new Error(rejected);
  publishSaveState();
  return queue(userId).length === 0;
}

setQueuedCounter(() => (cloudUserId ? queue(cloudUserId).length : 0));
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => cloudUserId && void syncNow(cloudUserId));
}

/* ---------- reading ---------- */

async function fetchAll(table: TableName, match: Match): Promise<{ rows: Row[] | null; error: Error | null }> {
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db().from(table).select('*');
    for (const [k, v] of Object.entries(match)) q = q.eq(k, v);
    const { data, error, status } = await q.order('id').range(from, from + 999);
    if (error) return { rows: null, error: isRetryable(status) ? null : new Error(error.message) };
    rows.push(...(data as Row[]));
    if (data.length < 1000) return { rows, error: null };
  }
}

export async function list<T>(table: TableName, userId: string, match: Match = {}): Promise<T[]> {
  const local = () => mirror(userId, table).filter((r) => matches(r, match)) as T[];
  if (!usesCloud(userId) || !navigator.onLine) return local();
  await syncNow(userId);
  const { rows, error } = await fetchAll(table, { ...match, [table === 'profiles' ? 'id' : 'user_id']: userId });
  if (error) throw error;
  if (!rows) return local();
  // Unsent local edits win over what the server returned.
  const waiting = new Map(queue(userId).filter((q) => q.table === table).map((q) => [q.id, q]));
  const before = mirror(userId, table);
  const pendingLocal = before.filter((r) => matches(r, match) && waiting.has(r.id) && waiting.get(r.id)!.op !== 'delete');
  const pendingIds = new Set(waiting.keys());
  setMirror(userId, table, [
    ...before.filter((r) => !matches(r, match)),
    ...rows.filter((r) => !pendingIds.has(r.id)),
    ...pendingLocal,
  ]);
  return local();
}

/* ---------- writing ---------- */

function clean(table: TableName, row: Row, userId: string): Row {
  const out: Row = { id: row.id };
  for (const col of COLUMNS[table]) {
    const value = col === 'user_id' ? userId : row[col];
    if (col === 'done') out[col] = Boolean(value);
    else out[col] = value === undefined || (value === '' && DATE_COLUMNS.has(col)) ? null : value;
  }
  return out;
}

async function commit(userId: string, items: Omit<Queued, 'seq'>[]): Promise<void> {
  if (!items.length) return;
  enqueue(userId, items);
  const before = getLocal<Queued[]>(failedKey(userId), []).length;
  await syncNow(userId);
  if (getLocal<Queued[]>(failedKey(userId), []).length > before) {
    throw new Error('The server refused a change. It is kept on this device.');
  }
}

export async function upsert(table: TableName, userId: string, input: object[], op: 'upsert' | 'ensure' = 'upsert'): Promise<void> {
  const cloud = usesCloud(userId);
  const rows = mirror(userId, table);
  const changed: Row[] = [];
  for (const raw of input) {
    const row = clean(table, raw as Row, userId);
    const at = rows.findIndex((r) => r.id === row.id);
    if (at >= 0) {
      if (op === 'ensure') continue;
      if (COLUMNS[table].every((c) => JSON.stringify(rows[at][c]) === JSON.stringify(row[c]))) continue;
      rows[at] = { ...rows[at], ...row };
    } else {
      rows.push({ ...row, created_at: new Date().toISOString() });
    }
    changed.push(row);
  }
  if (!changed.length) return;
  setMirror(userId, table, rows);
  if (cloud) await commit(userId, changed.map((row) => ({ table, op, id: row.id, row })));
}

export async function remove(table: TableName, userId: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  const cloud = usesCloud(userId);
  const gone = new Set(ids);
  setMirror(userId, table, mirror(userId, table).filter((r) => !gone.has(r.id)));
  for (const [child, key] of CHILDREN[table] ?? []) {
    setMirror(userId, child, mirror(userId, child).filter((r) => !gone.has(r[key])));
    // Drop unsent edits of those children, they would fail once the parent is gone.
    setLocal(queueKey(userId), queue(userId).filter((q) => !(q.table === child && q.row && gone.has(q.row[key]))));
  }
  if (table === 'goals') {
    for (const linked of ['daily_pages', 'promotion_plans'] as const) {
      setMirror(userId, linked, mirror(userId, linked).map((r) => (gone.has(r.linked_goal_id) ? { ...r, linked_goal_id: null } : r)));
    }
  }
  if (cloud) await commit(userId, ids.map((id) => ({ table, op: 'delete' as const, id })));
}

/** Saves a parent's full set of child rows: updates, inserts, and deletes the missing ones. */
export async function replaceRows(table: TableName, userId: string, match: Match, rows: Row[]): Promise<void> {
  const keep = new Set(rows.map((r) => r.id));
  const missing = mirror(userId, table).filter((r) => matches(r, match) && !keep.has(r.id)).map((r) => r.id);
  await upsert(table, userId, rows);
  await remove(table, userId, missing);
}

/** Puts a deleted row back where it was, then asks open pages to read again. */
export async function restoreRow(table: TableName, userId: string, row: Row, match: Match, orderBy?: 'sort_order' | 'sl_no'): Promise<void> {
  const later = orderBy ? (await list<Row>(table, userId, match)).filter((r) => r.id !== row.id && r[orderBy] >= row[orderBy]) : [];
  await upsert(table, userId, [row, ...later.map((r) => ({ ...r, [orderBy!]: r[orderBy!] + 1 }))]);
  window.dispatchEvent(new Event('data_restored'));
}

export async function updateProfileRow(userId: string, updates: Record<string, unknown>): Promise<void> {
  const cloud = usesCloud(userId);
  const allowed = COLUMNS.profiles as readonly string[];
  const row = Object.fromEntries(Object.entries(updates).filter(([k]) => allowed.includes(k))) as Row;
  const current = mirror(userId, 'profiles').find((r) => r.id === userId) ?? { id: userId };
  setMirror(userId, 'profiles', [{ ...current, ...row, id: userId }]);
  if (cloud) await commit(userId, [{ table: 'profiles', op: 'update', id: userId, row }]);
}

/* ---------- device data ---------- */

export const unsyncedCount = (userId: string) => queue(userId).length;

export function clearDevice(userId: string): void {
  const prefix = storageKey(`${userId}_`);
  Object.keys(localStorage).filter((k) => k.startsWith(prefix)).forEach((k) => localStorage.removeItem(k));
}

export const hasLocalRows = (userId: string) => mirror(userId, 'profiles').length > 0;

/** Same input, same id on every device, so one day or month can never be created twice. */
export async function stableId(...parts: (string | number)[]): Promise<string> {
  const bytes = new TextEncoder().encode(parts.join('|'));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).slice(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x80;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
