/** Sample content for demo accounts. Loaded only in demo mode and kept in this browser. */
import { addDays } from 'date-fns';
import { format } from '../i18n/date';
import { brandConfig } from '../config/brand.config';
import { DEMO_USERS } from './demoUsers';
import { hasLocalRows, stableId, updateProfileRow, upsert } from './store';

export async function seedDemo(userId: string): Promise<void> {
  const demo = Object.values(DEMO_USERS).find((u) => u.id === userId);
  if (!demo || hasLocalRows(userId)) return;

  const today = new Date();
  const day = (offset: number) => format(addDays(today, offset), 'yyyy-MM-dd');
  const id = () => crypto.randomUUID();
  const pageId = await stableId('day', userId, day(0));
  const smartId = id();
  const planId = id();
  const goals = [
    ['Sign ten new retail clients', 'Ten signed agreements', 'Visit two shops every week', 'Call the Anna Nagar store', 1],
    ['Reply to every customer within a day', 'Average reply under 24 hours', 'Share one inbox across the team', 'Write the reply templates', 2],
    ['Read two business books a month', 'Notes from each book', 'Read from 6 to 7 AM', 'Pick the next book', 0],
  ].map(([goal, result_indicator, action_plan, todo, status], sort_order) => ({
    id: id(), goal, result_indicator, action_plan, todo, status, sort_order,
  }));

  await updateProfileRow(userId, {
    name: demo.name,
    business_name: demo.business_name,
    logo_url: '',
    phone: '',
    timezone: brandConfig.defaults.timezone,
    daily_checks_labels: [...brandConfig.defaults.dailyCheckLabels],
    time_audit_labels: [...brandConfig.defaults.timeAuditSlotLabels],
  });
  await upsert('goals', userId, goals);
  await upsert('daily_pages', userId, [{
    id: pageId, date: day(0), check1: true, check2: false, check3: false, check4: false,
    priorities: ['Send the festival order quote', 'Plan next week with the team', 'Fix the late delivery report', '', ''],
    goal_for_day: 'Close the festival order before 5 PM', linked_goal_id: goals[0].id,
  }]);
  await upsert('daily_todos', userId, [
    ['Check yesterday’s sales', true, 15, null, 'sales'],
    ['Call the packaging supplier', true, 30, '10 AM', 'operations'],
    ['Finish the quote', false, 60, '11 AM', 'sales'],
    ['Review two job applications', false, 45, null, 'strategy'],
  ].map(([text, done, estimated_minutes, scheduled_slot, category], sort_order) => ({
    id: id(), daily_page_id: pageId, text, done, sort_order, estimated_minutes, scheduled_slot, category,
  })));
  await upsert('daily_schedule', userId, await Promise.all(
    [['6 AM', 'Reading'], ['9 AM', 'Team check-in'], ['3 PM', 'Client visit']].map(
      async ([time_slot, activity]) => ({ id: await stableId('slot', pageId, time_slot), daily_page_id: pageId, time_slot, activity })
    )
  ));
  const [year, month] = [today.getFullYear(), today.getMonth() + 1];
  await upsert('monthly_reviews', userId, [{
    id: await stableId('month', userId, year, month), year, month,
    time_audit: { '1': [true, true, true, false], '2': [true, false, true, true] },
    hours_goal_planning: 12, hours_implementation: 64, hours_review: 9, hours_innovation: 7, hours_solution: 14,
    notes: { implementation: 'Festival orders and shop visits' },
    results: 'Two new clients. Deliveries on time for three weeks.', salary_for_results: 150000,
    progress_this_month: 'Four of ten clients signed.', progress_last_month: 'Two of ten clients signed.',
    next_month_goal: 'Sign three more clients.',
  }]);
  await upsert('smart_goals', userId, [{
    id: smartId, goal: 'Open a second pickup point', purpose: 'Customers across the river wait two days for delivery.',
    challenges: 'Finding a shop with parking.', is_specific: true, is_measurable: true, is_achievable: true, is_reason: true,
    is_timebound: false, done: false, completion_date: day(6),
  }]);
  await upsert('smart_goal_steps', userId, ['Shortlist three shops', 'Visit each one', 'Agree the rent'].map((description, sort_order) => ({
    id: id(), smart_goal_id: smartId, description, start_date: day(sort_order * 2 - 3), finish_date: day(sort_order * 2 - 1),
    done: sort_order === 0, sort_order,
  })));
  await upsert('smart_goal_milestones', userId, [[-14, 10], [-7, 30], [-1, 55]].map(([offset, measure]) => ({
    id: id(), smart_goal_id: smartId, date: day(offset), measure, note: '',
  })));
  await upsert('promotion_plans', userId, [{
    id: planId, title: 'Festival season', objective: 'Reach 300 new shop owners before the holidays.', linked_goal_id: goals[0].id,
  }]);
  await upsert('promotion_plan_items', userId, [
    ['Print the new catalogue', 'Operations', 25000, -2],
    ['Visit 50 shops in person', 'Sales', 35000, 2],
    ['Send a thank-you card to regulars', 'Owner', 8000, 14],
  ].map(([plan_of_action, responsibility, budget, offset], i) => ({
    id: id(), plan_id: planId, sl_no: i + 1, plan_of_action, responsibility, budget, deadline: day(offset as number), done: false,
  })));
  await upsert('management_items', userId, [
    ['system', 'Stock counts do not match the shelf', 'Counts are written on paper', 'Scan items when they arrive', 'Open'],
    ['service', 'Customers ask where their order is', 'No message after dispatch', 'Send a text when it leaves', 'Solved'],
    ['sales', 'Quotes take two days', 'Every quote starts from scratch', 'Use three ready-made templates', 'Open'],
  ].map(([type, challenge, reason, solution, status]) => ({ id: id(), type, challenge, reason, solution, status, sort_order: 0 })));
}
