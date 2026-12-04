import { parseISO } from 'date-fns';
import { format } from '../i18n/date';
import type {
  DailyPage, DailySchedule, DailyTodo, Goal, ManagementItem, MonthlyReview, PromotionPlan, PromotionPlanItem, SmartGoal,
  SmartGoalMilestone, SmartGoalStep,
} from '../types/database';
import { slotLabel } from './formatters';
import { list } from './store';
import { tr } from '../i18n/tr';

export interface SearchItem {
  id: string;
  text: string;
  /** Where it lives, in words. */
  place: string;
  path: string;
  /** Newest first. Items without a date come after dated ones. */
  date: string;
  haystack: string;
}

const TYPE_NAMES = { system: 'system', service: 'service', sales: 'sales' } as const;

const norm = (text: string) => text.normalize('NFC').toLocaleLowerCase();
const day = (date: string) => format(parseISO(date), 'd MMM yyyy');

/** Everything the person has written, ready to search. */
export async function buildIndex(userId: string): Promise<SearchItem[]> {
  const [pages, todos, slots, months, goals, smart, steps, miles, plans, tasks, challenges] = await Promise.all([
    list<DailyPage>('daily_pages', userId),
    list<DailyTodo>('daily_todos', userId),
    list<DailySchedule>('daily_schedule', userId),
    list<MonthlyReview>('monthly_reviews', userId),
    list<Goal>('goals', userId),
    list<SmartGoal>('smart_goals', userId),
    list<SmartGoalStep>('smart_goal_steps', userId),
    list<SmartGoalMilestone>('smart_goal_milestones', userId),
    list<PromotionPlan>('promotion_plans', userId),
    list<PromotionPlanItem>('promotion_plan_items', userId),
    list<ManagementItem>('management_items', userId),
  ]);

  const out: SearchItem[] = [];
  const add = (id: string, parts: (string | null | undefined)[], place: string, path: string, date = '') => {
    const filled = parts.map((p) => p?.trim()).filter(Boolean) as string[];
    if (filled.length) out.push({ id, text: filled.join(', '), place, path, date, haystack: norm(filled.join(' ')) });
  };

  const dates = new Map(pages.map((p) => [p.id, p.date]));
  for (const p of pages) {
    const at = `/daily?date=${p.date}&at=focus`;
    add(`${p.id}-goal`, [p.goal_for_day], tr('Goal for the day, {0}', day(p.date)), at, p.date);
    (p.priorities ?? []).forEach((text, i) => add(`${p.id}-${i}`, [text], tr('Priority, {0}', day(p.date)), at, p.date));
  }
  for (const t of todos) {
    const date = dates.get(t.daily_page_id);
    if (date) add(t.id, [t.text], `${t.done ? tr('Done to-do') : tr('To-do')}, ${day(date)}`, `/daily?date=${date}&at=todos&show=${t.id}`, date);
  }
  for (const s of slots) {
    const date = dates.get(s.daily_page_id);
    if (date) add(s.id, [s.activity], tr('Schedule, {0} at {1}', day(date), slotLabel(s.time_slot)), `/daily?date=${date}&at=schedule&show=${s.id}`, date);
  }
  for (const m of months) {
    const month = `${m.year}-${String(m.month).padStart(2, '0')}`;
    const fields = [m.results, m.progress_last_month, m.progress_this_month, m.next_month_goal, ...Object.values(m.notes ?? {})];
    fields.forEach((text, i) => add(`${m.id}-${i}`, [text], tr('Monthly review, {0}', format(parseISO(`${month}-01`), 'MMMM yyyy')), `/monthly?month=${month}`, `${month}-28`));
  }
  for (const g of goals) add(g.id, [g.goal, g.result_indicator, g.action_plan, g.todo], tr('Goal tracker'), `/goals?show=${g.id}`);
  for (const g of smart) add(g.id, [g.goal, g.purpose, g.challenges], 'SMART goal', `/smart-goals?id=${g.id}`);
  for (const s of steps) add(s.id, [s.description], tr('SMART goal step'), `/smart-goals?id=${s.smart_goal_id}`);
  for (const m of miles) add(m.id, [m.note], tr('SMART goal milestone'), `/smart-goals?id=${m.smart_goal_id}`);
  for (const p of plans) add(p.id, [p.title, p.objective], tr('Promotion plan'), `/promotion?id=${p.id}`);
  for (const t of tasks) add(t.id, [t.plan_of_action, t.responsibility], tr('Promotion task'), `/promotion?id=${t.plan_id}&task=${t.id}`, t.deadline ?? '');
  for (const c of challenges) {
    add(c.id, [c.challenge, c.reason, c.solution], tr('Management, {0} ({1})', tr(TYPE_NAMES[c.type]), tr(c.status === 'Open' ? 'open' : 'solved')), `/management?tab=${c.type}&show=${c.id}`);
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/** Items that contain every word typed. */
export function searchIndex(index: SearchItem[], query: string): SearchItem[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  return words.length ? index.filter((item) => words.every((w) => item.haystack.includes(w))) : [];
}
