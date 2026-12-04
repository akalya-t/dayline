import { parseISO, subDays } from 'date-fns';
import { format } from '../i18n/date';
import type {
  AdminUser, DailyPage, DailySchedule, DailyTodo, Goal, ManagementItem, ManagementType, MonthlyReview, Profile,
  PromotionPlan, PromotionPlanItem, SmartGoal, SmartGoalMilestone, SmartGoalStep,
} from '../types/database';
import { brandConfig } from '../config/brand.config';
import { supabase } from './supabase';
import { DEMO_ADMIN_ID, DEMO_USERS, isDemoId } from './demoUsers';
import { list, remove, replaceRows, stableId, TABLE_ORDER, updateProfileRow, upsert } from './store';
import { tr } from '../i18n/tr';

export const DEFAULT_TIME_SLOTS = [
  '6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM', 'Noon', '1 PM',
  '2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM', '8 PM', '9 PM',
];

const MIN_TODO_ROWS = 6;
const byOrder = (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order;
const newestFirst = (a: { created_at?: string }, b: { created_at?: string }) =>
  (b.created_at ?? '').localeCompare(a.created_at ?? '');

function groupBy<T>(rows: T[], key: keyof T): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const row of rows) (out[String(row[key])] ??= []).push(row);
  return out;
}

/* ---------- Profile ---------- */

export async function getProfile(userId: string): Promise<Profile> {
  const [row] = await list<Profile>('profiles', userId, { id: userId });
  return {
    name: '',
    business_name: '',
    timezone: brandConfig.defaults.timezone,
    daily_checks_labels: [...brandConfig.defaults.dailyCheckLabels],
    time_audit_labels: [...brandConfig.defaults.timeAuditSlotLabels],
    ...(row as Partial<Profile> | undefined),
    id: userId,
  };
}

export const updateProfile = (userId: string, updates: Partial<Profile>) => updateProfileRow(userId, updates);

/* ---------- Daily planner ---------- */

async function dayDefaults(userId: string, date: string): Promise<DailyPage> {
  return {
    id: await stableId('day', userId, date),
    user_id: userId,
    date,
    check1: false, check2: false, check3: false, check4: false,
    priorities: ['', '', '', '', ''],
    goal_for_day: '',
    linked_goal_id: null,
  };
}

export function blankTodo(userId: string, pageId: string, sortOrder: number): DailyTodo {
  return { id: crypto.randomUUID(), daily_page_id: pageId, user_id: userId, text: '', done: false, sort_order: sortOrder };
}

/** Reads a day. Nothing is written until the person types something. */
export async function getDailyPage(userId: string, date: string): Promise<{ page: DailyPage; todos: DailyTodo[]; schedule: DailySchedule[]; tidied: boolean }> {
  const defaults = await dayDefaults(userId, date);
  const [[saved], todos, slots] = await Promise.all([
    list<DailyPage>('daily_pages', userId, { date }),
    list<DailyTodo>('daily_todos', userId, { daily_page_id: defaults.id }),
    list<DailySchedule>('daily_schedule', userId, { daily_page_id: defaults.id }),
  ]);
  const rows = todos.sort(byOrder);
  while (rows.length < MIN_TODO_ROWS) rows.push(blankTodo(userId, defaults.id, rows.length));

  let tidied = false;
  const schedule = await Promise.all(
    DEFAULT_TIME_SLOTS.map(async (slot) => {
      const saved = slots.find((s) => s.time_slot === slot);
      if (saved) {
        const activity = withoutCopies(saved.activity, rows.filter((t) => t.scheduled_slot === slot && t.text).map((t) => t.text));
        if (activity !== saved.activity) tidied = true;
        return { ...saved, activity };
      }
      return {
        id: await stableId('slot', defaults.id, slot),
        daily_page_id: defaults.id, user_id: userId, time_slot: slot, activity: '',
      };
    })
  );
  return { page: saved ?? defaults, todos: rows, schedule, tidied };
}

/** To-dos and slots need their day row to exist. Never overwrites a saved day. */
const ensureDay = async (userId: string, date: string) =>
  upsert('daily_pages', userId, [await dayDefaults(userId, date)], 'ensure');

export const saveDailyPage = (userId: string, page: DailyPage) => upsert('daily_pages', userId, [page]);

export async function saveDailyTodos(userId: string, date: string, todos: DailyTodo[]): Promise<void> {
  const pageId = await stableId('day', userId, date);
  const filled = todos.filter((t) => t.text.trim()).map((t, i) => ({ ...t, daily_page_id: pageId, sort_order: i }));
  if (filled.length) await ensureDay(userId, date);
  await replaceRows('daily_todos', userId, { daily_page_id: pageId }, filled);
}

export async function saveDailySchedule(userId: string, date: string, schedule: DailySchedule[]): Promise<void> {
  const filled = schedule.filter((s) => s.activity.trim());
  if (filled.length) await ensureDay(userId, date);
  await replaceRows('daily_schedule', userId, { daily_page_id: await stableId('day', userId, date) }, filled);
}

/** Copies unfinished to-dos into a day, skipping ones already there. Returns how many were added. */
export async function rollTodosIntoDate(userId: string, date: string, todos: DailyTodo[]): Promise<number> {
  const target = await getDailyPage(userId, date);
  const existing = target.todos.filter((t) => t.text.trim());
  const known = new Set(existing.map((t) => t.text.trim().toLowerCase()));
  const added = todos
    .filter((t) => !known.has(t.text.trim().toLowerCase()))
    .map((t) => ({ ...t, id: crypto.randomUUID(), done: false }));
  await saveDailyTodos(userId, date, [...existing, ...added]);
  return added.length;
}

const sameText = (t: DailyTodo) => t.text.trim().toLowerCase();

/**
 * Unfinished to-dos from the last seven days. One that also appears on a later day,
 * up to and including this one, has already moved on and is left out.
 */
export async function getPastUnfinishedTodos(userId: string, date: string): Promise<DailyTodo[]> {
  const days = Array.from({ length: 8 }, (_, i) => format(subDays(parseISO(date), i), 'yyyy-MM-dd'));
  const [all, ids] = await Promise.all([
    list<DailyTodo>('daily_todos', userId),
    Promise.all(days.map((d) => stableId('day', userId, d))),
  ]);
  const seen = new Set<string>();
  const left: DailyTodo[] = [];
  for (const [i, pageId] of ids.entries()) {
    const todos = all.filter((t) => t.daily_page_id === pageId && t.text.trim()).sort(byOrder);
    if (i > 0) left.push(...todos.filter((t) => !t.done && !seen.has(sameText(t))));
    todos.forEach((t) => seen.add(sameText(t)));
  }
  return left;
}

/** What each hour holds: its own note plus the to-dos planned for it. */
export function plannedHours(schedule: DailySchedule[], todos: DailyTodo[]): DailySchedule[] {
  return schedule.map((s) => ({
    ...s,
    activity: [...todos.filter((t) => t.scheduled_slot === s.time_slot && t.text.trim()).map((t) => t.text), s.activity].filter((x) => x.trim()).join(', '),
  }));
}

/** Earlier versions copied a to-do's text into its hour. Removes that copy. */
function withoutCopies(activity: string, texts: string[]): string {
  return texts.reduce((rest, text) => {
    if (rest === text) return '';
    if (rest.endsWith(`, ${text}`)) return rest.slice(0, -text.length - 2);
    return rest.startsWith(`${text}, `) ? rest.slice(text.length + 2) : rest;
  }, activity);
}

export async function quickAddTodoToDay(
  userId: string, date: string, text: string, options: Partial<DailyTodo> = {}
): Promise<void> {
  const { page, todos } = await getDailyPage(userId, date);
  const filled = todos.filter((t) => t.text.trim());
  await saveDailyTodos(userId, date, [...filled, { ...blankTodo(userId, page.id, filled.length), ...options, text }]);
}

/** True until someone has used Dayline on another day, or has goals or plans. */
export async function isFirstDay(userId: string, date: string): Promise<boolean> {
  const [pages, goals, plans] = await Promise.all([
    list<DailyPage>('daily_pages', userId),
    list<Goal>('goals', userId),
    list<PromotionPlan>('promotion_plans', userId),
  ]);
  return !goals.length && !plans.length && pages.every((p) => p.date === date);
}

/* ---------- Monthly review ---------- */

export async function getMonthlyReview(userId: string, year: number, month: number): Promise<MonthlyReview> {
  const [saved] = await list<MonthlyReview>('monthly_reviews', userId, { year, month });
  return saved ?? {
    id: await stableId('month', userId, year, month),
    user_id: userId, year, month,
    time_audit: {}, notes: {},
    hours_goal_planning: 0, hours_implementation: 0, hours_review: 0, hours_innovation: 0, hours_solution: 0,
    results: '', salary_for_results: 0, progress_this_month: '', progress_last_month: '', next_month_goal: '',
  };
}

export const saveMonthlyReview = (userId: string, review: MonthlyReview) => upsert('monthly_reviews', userId, [review]);

export const countTicks = (review: MonthlyReview | null) =>
  Object.values(review?.time_audit ?? {}).reduce((n, day) => n + (Array.isArray(day) ? day.filter(Boolean).length : 0), 0);

/* ---------- Goals ---------- */

export const getGoals = async (userId: string) => (await list<Goal>('goals', userId)).sort(byOrder);
export const saveGoal = (userId: string, goal: Goal) => upsert('goals', userId, [goal]);
export const deleteGoal = (userId: string, id: string) => remove('goals', userId, [id]);

/**
 * A SMART goal's entry in the goal tracker. The id comes from the SMART goal, so the two
 * stay linked on every device and adding twice can never make a copy.
 */
export const trackedGoalId = (smartGoalId: string) => stableId('tracked', smartGoalId);

/** Adds a SMART goal to the tracker. Returns the tracker goal's id and whether it was already there. */
export async function trackSmartGoal(
  userId: string, goal: SmartGoal, firstStep: string
): Promise<{ id: string; existed: boolean }> {
  const id = await trackedGoalId(goal.id);
  const tracker = await getGoals(userId);
  const same = tracker.find((g) => g.id === id) ?? tracker.find((g) => g.goal.trim().toLowerCase() === goal.goal.trim().toLowerCase());
  if (same) return { id: same.id, existed: true };
  await saveGoal(userId, {
    id, user_id: userId, goal: goal.goal,
    result_indicator: goal.completion_date ? tr('Due {0}', format(parseISO(goal.completion_date), 'd MMM yyyy')) : '',
    action_plan: goal.purpose, todo: firstStep, status: goal.done ? 2 : 1,
    sort_order: Math.max(-1, ...tracker.map((g) => g.sort_order)) + 1,
  });
  return { id, existed: false };
}

/* ---------- SMART goals ---------- */

export async function getSmartGoals(userId: string) {
  const [smartGoals, steps, milestones] = await Promise.all([
    list<SmartGoal>('smart_goals', userId),
    list<SmartGoalStep>('smart_goal_steps', userId),
    list<SmartGoalMilestone>('smart_goal_milestones', userId),
  ]);
  return {
    smartGoals: smartGoals.sort(newestFirst),
    steps: groupBy(steps.sort(byOrder), 'smart_goal_id'),
    milestones: groupBy(milestones.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')), 'smart_goal_id'),
  };
}

export const saveSmartGoal = (userId: string, goal: SmartGoal) => upsert('smart_goals', userId, [goal]);
export const deleteSmartGoal = (userId: string, id: string) => remove('smart_goals', userId, [id]);
export const saveSmartGoalSteps = (userId: string, id: string, rows: SmartGoalStep[]) =>
  replaceRows('smart_goal_steps', userId, { smart_goal_id: id }, rows);
export const saveSmartGoalMilestones = (userId: string, id: string, rows: SmartGoalMilestone[]) =>
  replaceRows('smart_goal_milestones', userId, { smart_goal_id: id }, rows);

/* ---------- Promotion plans ---------- */

export async function getPromotionPlans(userId: string) {
  const [plans, items] = await Promise.all([
    list<PromotionPlan>('promotion_plans', userId),
    list<PromotionPlanItem>('promotion_plan_items', userId),
  ]);
  return { plans: plans.sort(newestFirst), items: groupBy(items.sort((a, b) => a.sl_no - b.sl_no), 'plan_id') };
}

export const savePromotionPlan = (userId: string, plan: PromotionPlan) => upsert('promotion_plans', userId, [plan]);
/** Starts a promotion plan for a goal, or returns the one it already has. */
export async function planForGoal(userId: string, goal: Goal): Promise<string> {
  const existing = (await list<PromotionPlan>('promotion_plans', userId)).find((p) => p.linked_goal_id === goal.id);
  if (existing) return existing.id;
  const id = crypto.randomUUID();
  await savePromotionPlan(userId, { id, user_id: userId, title: goal.goal, objective: goal.result_indicator, linked_goal_id: goal.id });
  await savePromotionPlanItems(userId, id, [1, 2, 3, 4].map((sl_no) => ({
    id: crypto.randomUUID(), plan_id: id, user_id: userId, sl_no, plan_of_action: '', responsibility: '', budget: 0, deadline: null, done: false,
  })));
  return id;
}

export const deletePromotionPlan = (userId: string, id: string) => remove('promotion_plans', userId, [id]);
export const savePromotionPlanItems = (userId: string, id: string, rows: PromotionPlanItem[]) =>
  replaceRows('promotion_plan_items', userId, { plan_id: id }, rows);

/* ---------- Management systems ---------- */

export const getManagementItems = async (userId: string, type?: ManagementType) =>
  (await list<ManagementItem>('management_items', userId, type ? { type } : {})).sort(byOrder);
export const saveManagementItems = (userId: string, type: ManagementType, rows: ManagementItem[]) =>
  replaceRows('management_items', userId, { type }, rows);

/* ---------- Export ---------- */

export async function exportAllData(userId: string): Promise<Record<string, unknown[]>> {
  const out: Record<string, unknown[]> = {};
  for (const table of TABLE_ORDER) out[table] = await list(table, userId);
  return out;
}

/* ---------- Admin: account metadata only, decided by the database ---------- */

export async function checkIsAdmin(userId: string): Promise<boolean> {
  if (isDemoId(userId)) return userId === DEMO_ADMIN_ID;
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('is_admin');
  return !error && data === true;
}

export async function getAdminUsersList(userId: string): Promise<AdminUser[]> {
  if (isDemoId(userId)) {
    return Object.values(DEMO_USERS).map((u) => ({
      id: u.id, name: u.name, business_name: u.business_name, timezone: brandConfig.defaults.timezone,
      is_admin: u.id === DEMO_ADMIN_ID, created_at: new Date().toISOString(), last_sign_in_at: null,
    }));
  }
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_users');
  if (error) throw new Error(error.message);
  return data;
}
