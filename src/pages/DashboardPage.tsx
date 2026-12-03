import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { PageFrame } from '../components/layout/PageFrame';
import { DayLine } from '../components/DayLine';
import { StartGuide } from '../components/StartGuide';
import { storageKey } from '../config/brand.config';
import { Check44, Empty, Panel, ProgressBar, StatusChip } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAutosave } from '../context/AutosaveContext';
import { useToast } from '../context/ToastContext';
import {
  blankTodo, countTicks, getDailyPage, getGoals, getManagementItems, getMonthlyReview, getPromotionPlans, getSmartGoals, isFirstDay, plannedHours,
  saveDailyPage, saveDailyTodos, saveMonthlyReview,
} from '../lib/dataService';
import { daysUntil, describeDays } from '../lib/formatters';
import { LoadState, useLoad } from '../lib/useLoad';
import { focusField } from '../lib/focus';
import { useToday } from '../lib/useToday';
import type { DailyPage, DailySchedule, DailyTodo, MonthlyReview } from '../types/database';

type AddKind = 'todo' | 'priority' | 'tick';
interface Deadline { id: string; text: string; days: number; path: string }
interface Summary { goalsDone: number; goalsTotal: number; openChallenges: number; latePlans: number; deadlines: Deadline[] }

export const DashboardPage: React.FC = () => {
  const { user, profile } = useAuth();
  const { triggerSave } = useAutosave();
  const userId = user!.id;
  const date = useToday();
  const now = parseISO(date);

  const [page, setPage] = useState<DailyPage | null>(null);
  const [todos, setTodos] = useState<DailyTodo[]>([]);
  const [schedule, setSchedule] = useState<DailySchedule[]>([]);
  const [review, setReview] = useState<MonthlyReview | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [kind, setKind] = useState<AddKind>('todo');
  const [text, setText] = useState('');
  const flash = useToast();
  const [guide, setGuide] = useState(false);
  const guideKey = storageKey(`${userId}_guide`);

  const { ready, failed, reload } = useLoad(`${userId}:${date}`, async () => {
    const [daily, month, goals, smart, promo, challenges, first] = await Promise.all([
      getDailyPage(userId, date),
      getMonthlyReview(userId, now.getFullYear(), now.getMonth() + 1),
      getGoals(userId),
      getSmartGoals(userId),
      getPromotionPlans(userId),
      getManagementItems(userId),
      localStorage.getItem(guideKey) === 'done' ? false : isFirstDay(userId, date),
    ]);
    const promoDue = Object.values(promo.items).flat()
      .filter((i) => i.plan_of_action.trim() && !i.done)
      .map((i) => ({ id: i.id, text: i.plan_of_action, days: daysUntil(i.deadline), path: `/promotion?id=${i.plan_id}&task=${i.id}` }));
    const smartDue = smart.smartGoals.filter((g) => !g.done).map((g) => ({ id: g.id, text: g.goal || 'Untitled goal', days: daysUntil(g.completion_date), path: `/smart-goals?id=${g.id}` }));
    return () => {
      setGuide(first);
      if (!first) localStorage.setItem(guideKey, 'done'); // no need to ask again on this device
      setPage(daily.page);
      setTodos(daily.todos);
      setSchedule(daily.schedule);
      setReview(month);
      setSummary({
        goalsDone: goals.filter((g) => g.status === 2).length,
        goalsTotal: goals.length,
        openChallenges: challenges.filter((c) => c.status === 'Open' && c.challenge.trim()).length,
        latePlans: promoDue.filter((d) => d.days !== null && d.days < 0).length,
        deadlines: [...promoDue, ...smartDue]
          .filter((d): d is Deadline => d.days !== null && d.days <= 7)
          .sort((a, b) => a.days - b.days),
      });
    };
  });

  // Quick add from the header changes today's list, so read it again.
  React.useEffect(() => {
    const onCaptured = () => void reload();
    window.addEventListener('todo_captured', onCaptured);
    return () => window.removeEventListener('todo_captured', onCaptured);
  }, [reload]);

  if (!ready || !page || !review || !summary) {
    return <PageFrame title="Today"><LoadState failed={failed} reload={reload} label="Opening today" /></PageFrame>;
  }

  const active = todos.filter((t) => t.text.trim());
  const done = active.filter((t) => t.done).length;
  const percent = active.length ? Math.round((done / active.length) * 100) : 0;
  const priorities = page.priorities.filter((p) => p.trim());
  const firstName = (profile?.name || user!.name).split(' ')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const saveTodos = (next: DailyTodo[]) => {
    setTodos(next);
    triggerSave(`todos:${date}`, () => saveDailyTodos(userId, date, next));
  };

  const dayNumber = String(now.getDate());
  const ticks = review.time_audit[dayNumber] ?? [false, false, false, false];
  const toggleSlot = (slot: number) => {
    const next = { ...review, time_audit: { ...review.time_audit, [dayNumber]: [0, 1, 2, 3].map((i) => (i === slot ? !ticks[i] : Boolean(ticks[i]))) } };
    setReview(next);
    triggerSave(`month:${next.id}`, () => saveMonthlyReview(userId, next));
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    if (kind === 'todo') {
      saveTodos([...active, { ...blankTodo(userId, page.id, active.length), text: value }]);
      flash('To-do added.');
    } else {
      const free = page.priorities.findIndex((p) => !p.trim());
      if (free < 0) return flash('All five priorities are filled. Clear one in the planner first.');
      const next = { ...page, priorities: page.priorities.map((p, i) => (i === free ? value : p)) };
      setPage(next);
      triggerSave(`page:${date}`, () => saveDailyPage(userId, next));
      flash('Priority added.');
    }
    setText('');
  };

  const stats = [
    { label: 'Goals done', value: summary.goalsTotal ? `${summary.goalsDone} of ${summary.goalsTotal}` : 'None yet', path: '/goals' },
    { label: 'Time slots ticked this month', value: countTicks(review), path: '/monthly' },
    { label: 'Open challenges', value: summary.openChallenges, path: '/management' },
    { label: 'Late promotion tasks', value: summary.latePlans, path: '/promotion', danger: summary.latePlans > 0 },
  ];

  return (
    <PageFrame title="Today" subtitle={format(now, 'EEEE, d MMMM yyyy')}>
      <div className="space-y-6">
        <section>
          <p className="text-label text-muted">{format(now, 'EEEE, d MMMM')}</p>
          <h2 className="mt-1 max-w-3xl text-display font-extrabold">
            {page.goal_for_day || `${greeting}${firstName ? `, ${firstName}` : ''}. What would make today a good day?`}
          </h2>
          <div className="mt-5"><DayLine schedule={plannedHours(schedule, todos)} /></div>
        </section>

        {guide && (
          <StartGuide
            goal={page.goal_for_day}
            todoCount={active.length}
            hasHour={plannedHours(schedule, todos).some((s) => s.activity.trim())}
            onGoal={(goal_for_day) => {
              const next = { ...page, goal_for_day };
              setPage(next);
              triggerSave(`page:${date}`, () => saveDailyPage(userId, next));
            }}
            onAddTodo={() => {
              setKind('todo');
              focusField('quick-add');
            }}
            onClose={() => {
              localStorage.setItem(guideKey, 'done');
              setGuide(false);
            }}
          />
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Panel
            title={active.length ? `${done} of ${active.length} to-dos done` : 'To-dos'}
            actions={<Link to="/daily" className="btn btn-text">Open planner</Link>}
          >
            {active.length > 0 && <ProgressBar value={percent} label="To-dos done today" />}
            {active.length ? (
              <ul className="mt-3">
                {active.slice(0, 7).map((todo) => (
                  <li key={todo.id} className="flex items-start">
                    <Check44 className="-ml-3" checked={todo.done} label={`Done: ${todo.text}`} onChange={() => saveTodos(todos.map((t) => (t.id === todo.id ? { ...t, done: !t.done } : t)))} />
                    <span className={`min-w-0 py-2.5 ${todo.done ? 'text-muted line-through' : ''}`}>{todo.text}</span>
                  </li>
                ))}
                {active.length > 7 && <li className="pt-1 text-label text-muted">{active.length - 7} more in the planner</li>}
              </ul>
            ) : (
              <Empty>Nothing on today’s list yet. Add your first to-do.</Empty>
            )}
          </Panel>

          <div className="space-y-6">
            <Panel title="Add to today" className="no-print">
              <form onSubmit={add} className="space-y-3">
                <div className="segment">
                  {([['todo', 'To-do'], ['priority', 'Priority'], ['tick', 'Time slot']] as const).map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>
                  ))}
                </div>
                {kind === 'tick' ? (
                  <div>
                    <p className="mb-1 text-label text-muted">Which parts of today did you use well?</p>
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center">
                        <Check44 className="-ml-3" checked={Boolean(ticks[i])} label={profile?.time_audit_labels?.[i] || `Slot ${i + 1}`} onChange={() => toggleSlot(i)} />
                        <span>{profile?.time_audit_labels?.[i] || `Slot ${i + 1}`}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <input data-field="quick-add" value={text} onChange={(e) => setText(e.target.value)} className="field" aria-label={kind === 'todo' ? 'New to-do' : 'New priority'} placeholder={kind === 'todo' ? 'Call the supplier' : 'Send the quote'} />
                )}
                {kind !== 'tick' && (
                  <button type="submit" disabled={!text.trim()} className="btn btn-primary w-full">
                    {kind === 'todo' ? 'Add to-do' : 'Add priority'}
                  </button>
                )}
              </form>
            </Panel>

            <Panel title="Top priorities">
              {priorities.length ? (
                <ol className="space-y-3">
                  {priorities.slice(0, 3).map((p, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="w-4 shrink-0 font-heading font-bold text-primary">{i + 1}</span>
                      <span className="min-w-0">{p}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <Empty>Choose up to five things that matter most today.</Empty>
              )}
            </Panel>
          </div>
        </div>

        {!guide && <>
        <div className="panel grid grid-cols-2 divide-divider overflow-hidden lg:grid-cols-4 lg:divide-x">
          {stats.map((s) => (
            <Link key={s.label} to={s.path} className="flex flex-col-reverse justify-end gap-1 p-4 transition-colors duration-quick hover:bg-primary-tint sm:p-6">
              <span className="text-caption text-muted">{s.label}</span>
              <span className={`font-heading text-metric font-bold ${s.danger ? 'text-danger' : ''}`}>{s.value}</span>
            </Link>
          ))}
        </div>

        <Panel title="Due this week" hint="SMART goals and promotion tasks due within seven days, or late.">
          {summary.deadlines.length ? (
            <ul className="divide-y divide-divider">
              {summary.deadlines.slice(0, 8).map((d) => (
                <li key={d.id}>
                  <Link to={d.path} className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 hover:text-primary-hover">
                    <span className="min-w-0 flex-1 basis-48">{d.text}</span>
                    <StatusChip tone={d.days < 0 ? 'danger' : d.days <= 3 ? 'warning' : 'info'}>{describeDays(d.days)}</StatusChip>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing due this week.</Empty>
          )}
        </Panel>
        </>}
      </div>
    </PageFrame>
  );
};
