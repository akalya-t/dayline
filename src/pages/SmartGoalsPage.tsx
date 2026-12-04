import React, { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { format } from '../i18n/date';
import { Check, Megaphone, Plus, RotateCcw, Target, Trash2 } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageFrame } from '../components/layout/PageFrame';
import { Check44, Empty, Panel, StatusChip } from '../components/ui';
import { DateInput } from '../components/fields';
import { GrowText } from '../components/GrowText';
import { token } from '../config/brand.config';
import { useAuth } from '../context/AuthContext';
import { useAutosave } from '../context/AutosaveContext';
import { useToast } from '../context/ToastContext';
import {
  deleteSmartGoal, getGoals, getPromotionPlans, getSmartGoals, planForGoal, saveGoal, saveSmartGoal, saveSmartGoalMilestones,
  saveSmartGoalSteps, trackedGoalId, trackSmartGoal,
} from '../lib/dataService';
import { settleSaves } from '../lib/autosave';
import { daysUntil, describeDays } from '../lib/formatters';
import { restoreRow } from '../lib/store';
import { focusField } from '../lib/focus';
import { LoadState, useLoad } from '../lib/useLoad';
import type { Goal, PromotionPlan, SmartGoal, SmartGoalMilestone, SmartGoalStep } from '../types/database';
import { tr } from '../i18n/tr';

const SMART = [
  { key: 'is_specific', letter: 'S', label: 'Specific' },
  { key: 'is_measurable', letter: 'M', label: 'Measurable' },
  { key: 'is_achievable', letter: 'A', label: 'Achievable' },
  { key: 'is_reason', letter: 'R', label: 'Reason' },
  { key: 'is_timebound', letter: 'T', label: 'Time-bound' },
] as const;

const today = () => format(new Date(), 'yyyy-MM-dd');

export const SmartGoalsPage: React.FC = () => {
  const { user } = useAuth();
  const { triggerSave } = useAutosave();
  const userId = user!.id;
  const [goals, setGoals] = useState<SmartGoal[]>([]);
  const [steps, setSteps] = useState<Record<string, SmartGoalStep[]>>({});
  const [miles, setMiles] = useState<Record<string, SmartGoalMilestone[]>>({});
  const [params, setParams] = useSearchParams();
  const activeId = params.get('id');
  const setActiveId = (id: string | null) => setParams(id ? { id } : {}, { replace: true });
  const flash = useToast();
  const navigate = useNavigate();
  const [tracked, setTracked] = useState<Record<string, Goal>>({});
  const [plans, setPlans] = useState<PromotionPlan[]>([]);
  const [busy, setBusy] = useState(false);
  const running = useRef(false); // set at once, so a fast second click is ignored
  /** What the tracker was last told, per SMART goal. */
  const synced = useRef<Record<string, { goal: string; done: boolean }>>({});

  const { ready, failed, reload } = useLoad(userId, async () => {
    const [data, tracker, promo] = await Promise.all([getSmartGoals(userId), getGoals(userId), getPromotionPlans(userId)]);
    const pairs = await Promise.all(
      data.smartGoals.map(async (g) => {
        const id = await trackedGoalId(g.id);
        return [g.id, tracker.find((t) => t.id === id)] as const;
      })
    );
    return () => {
      setTracked(Object.fromEntries(pairs.filter((p): p is [string, Goal] => Boolean(p[1]))));
      setPlans(promo.plans);
      synced.current = Object.fromEntries(data.smartGoals.map((g) => [g.id, { goal: g.goal, done: g.done }]));
      setGoals(data.smartGoals);
      setSteps(data.steps);
      setMiles(data.milestones);
    };
  });

  if (!ready) return <PageFrame title={tr('SMART goals')}><LoadState failed={failed} reload={reload} label={tr('Opening your SMART goals')} /></PageFrame>;

  const goal = goals.find((g) => g.id === activeId) ?? goals[0];
  const goalSteps = goal ? steps[goal.id] ?? [] : [];
  const goalMiles = goal ? miles[goal.id] ?? [] : [];
  const score = goal ? SMART.filter((s) => goal[s.key]).length : 0;
  const days = daysUntil(goal?.completion_date);

  const update = (updates: Partial<SmartGoal>) => {
    const next = { ...goal, ...updates };
    setGoals(goals.map((g) => (g.id === next.id ? next : g)));
    triggerSave(`smart:${next.id}`, () => saveSmartGoal(userId, next));
    const link = tracked[next.id];
    if (!link || (updates.goal === undefined && updates.done === undefined)) return;
    triggerSave(`link:${next.id}`, async () => {
      const last = synced.current[next.id];
      const current = (await getGoals(userId)).find((g) => g.id === link.id);
      synced.current[next.id] = { goal: next.goal, done: next.done };
      if (!current || !last) return;
      await saveGoal(userId, {
        ...current,
        // A name the person changed in the tracker stays as they wrote it.
        goal: current.goal === last.goal ? next.goal : current.goal,
        status: next.done === last.done ? current.status : next.done ? 2 : 1,
      });
    });
  };
  const setGoalSteps = (id: string, rows: SmartGoalStep[]) => {
    setSteps((all) => ({ ...all, [id]: rows }));
    triggerSave(`steps:${id}`, () => saveSmartGoalSteps(userId, id, rows));
  };
  const setGoalMiles = (id: string, rows: SmartGoalMilestone[]) => {
    setMiles((all) => ({ ...all, [id]: rows }));
    triggerSave(`miles:${id}`, () => saveSmartGoalMilestones(userId, id, rows));
  };
  const newStep = (id: string, order: number): SmartGoalStep => ({
    id: crypto.randomUUID(), smart_goal_id: id, user_id: userId, description: '', start_date: null, finish_date: null, done: false, sort_order: order,
  });
  const patchStep = (id: string, updates: Partial<SmartGoalStep>) => setGoalSteps(goal.id, goalSteps.map((s) => (s.id === id ? { ...s, ...updates } : s)));
  const patchMile = (id: string, updates: Partial<SmartGoalMilestone>) => setGoalMiles(goal.id, goalMiles.map((m) => (m.id === id ? { ...m, ...updates } : m)));

  const create = async () => {
    const id = crypto.randomUUID();
    const next: SmartGoal = {
      id, user_id: userId, goal: '', purpose: '', challenges: '', is_specific: false, is_measurable: false, is_achievable: false,
      is_reason: false, is_timebound: false, done: false, completion_date: null,
    };
    const firstSteps = [0, 1, 2].map((i) => newStep(id, i));
    setGoals([next, ...goals]);
    setSteps((all) => ({ ...all, [id]: firstSteps }));
    setActiveId(id);
    triggerSave(`smart:${id}`, () => saveSmartGoal(userId, next), 0);
    await settleSaves(); // the goal row must exist before its steps
    triggerSave(`steps:${id}`, () => saveSmartGoalSteps(userId, id, firstSteps), 0);
  };

  const del = () => {
    if (!window.confirm(tr('Delete “{0}” with its steps and milestones?', goal.goal || tr('this goal')))) return;
    const { id } = goal;
    setGoals(goals.filter((g) => g.id !== id));
    setActiveId(null);
    // Cancel edits still waiting for the deleted goal.
    triggerSave(`steps:${id}`, async () => undefined, 0);
    triggerSave(`miles:${id}`, async () => undefined, 0);
    triggerSave(`link:${id}`, async () => undefined, 0);
    triggerSave(`smart:${id}`, () => deleteSmartGoal(userId, id), 0);
  };

  const runOnce = async (action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await settleSaves();
      await action();
    } catch (err) {
      console.error(err);
      flash(tr('That did not save. Try again.'), { tone: 'danger' });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const addToTracker = () =>
    runOnce(async () => {
      const { id, existed } = await trackSmartGoal(userId, goal, goalSteps.find((s) => !s.done && s.description)?.description ?? '');
      const row = (await getGoals(userId)).find((g) => g.id === id);
      synced.current[goal.id] = { goal: goal.goal, done: goal.done };
      if (row) setTracked((all) => ({ ...all, [goal.id]: row }));
      flash(existed ? tr('This goal is already in your tracker.') : tr('Added to your goal tracker.'), {
        action: { label: tr('View'), run: () => navigate(`/goals?show=${id}`) },
      });
    });

  const link = goal ? tracked[goal.id] : undefined;
  const plan = link && plans.find((p) => p.linked_goal_id === link.id);
  const startPlan = () =>
    runOnce(async () => {
      const row = link && (await getGoals(userId)).find((g) => g.id === link.id);
      if (!row) {
        setTracked(({ [goal.id]: _gone, ...rest }) => rest);
        flash(tr('This goal is no longer in your tracker. Add it again first.'), { tone: 'danger' });
        return;
      }
      navigate(`/promotion?id=${await planForGoal(userId, row)}`);
    });

  const chart = goalMiles
    .filter((m) => m.date)
    .sort((a, b) => a.date!.localeCompare(b.date!))
    .map((m) => ({ date: format(new Date(`${m.date}T00:00`), 'd MMM'), value: Number(m.measure) || 0, note: m.note }));

  const dateField = (value: string | null, label: string, onChange: (v: string | null) => void, bare = true) => <DateInput label={label} value={value} onDate={onChange} bare={bare} />;
  const deleteButton = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="btn btn-icon btn-danger no-print" aria-label={label}><Trash2 className="h-4 w-4" /></button>
  );
  const dropStep = (step: SmartGoalStep) => {
    setGoalSteps(goal.id, goalSteps.filter((s) => s.id !== step.id).map((s, i) => ({ ...s, sort_order: i })));
    flash(tr('Step deleted.'), {
      undo: async () => {
        await settleSaves();
        await restoreRow('smart_goal_steps', userId, step, { smart_goal_id: step.smart_goal_id }, 'sort_order');
      },
    });
  };
  const dropMile = (mile: SmartGoalMilestone) => {
    setGoalMiles(goal.id, goalMiles.filter((m) => m.id !== mile.id));
    flash(tr('Milestone deleted.'), {
      undo: async () => {
        await settleSaves();
        await restoreRow('smart_goal_milestones', userId, mile, { smart_goal_id: mile.smart_goal_id });
      },
    });
  };

  return (
    <PageFrame title={tr('SMART goals')} subtitle={goal?.goal}>
      <div className="space-y-6">
        <p className="max-w-2xl text-label text-muted">{tr('Think one big goal through: why it matters, by when, and in which steps.')}</p>
        <div className="no-print flex flex-wrap items-center gap-2">
          {goals.length > 0 && (
            <select value={goal?.id} aria-label={tr('Choose a goal')} onChange={(e) => setActiveId(e.target.value)} className="field min-w-0 flex-1 basis-60 sm:max-w-md">
              {goals.map((g) => <option key={g.id} value={g.id}>{g.goal || tr('Untitled goal')}{g.done ? ` ${tr('(done)')}` : ''}</option>)}
            </select>
          )}
          <button type="button" onClick={() => void create()} className="btn btn-primary max-sm:w-full"><Plus className="h-4 w-4" />{' '}{tr('New SMART goal')}</button>
        </div>

        {!goal ? (
          <Panel><Empty action={<button type="button" onClick={() => void create()} className="btn btn-quiet">{tr('Write your first SMART goal')}</button>}>{tr('A SMART goal is specific, measurable, achievable, has a reason and a date.')}</Empty></Panel>
        ) : (
          <>
            <Panel
              title={tr('The goal')}
              actions={
                <>
                  {!link ? (
                    <button type="button" disabled={!goal.goal.trim() || busy} onClick={() => void addToTracker()} className="btn btn-text"><Target className="h-4 w-4" />{' '}{tr('Add to goal tracker')}</button>
                  ) : (
                    <>
                      <Link to={`/goals?show=${link.id}`} className="btn btn-text"><Target className="h-4 w-4" />{' '}{tr('View in tracker')}</Link>
                      {plan ? (
                        <Link to={`/promotion?id=${plan.id}`} className="btn btn-text"><Megaphone className="h-4 w-4" />{' '}{tr('View promotion plan')}</Link>
                      ) : (
                        <button type="button" disabled={busy} onClick={() => void startPlan()} className="btn btn-text"><Megaphone className="h-4 w-4" />{' '}{tr('Plan a promotion')}</button>
                      )}
                    </>
                  )}
                  {deleteButton(tr('Delete this SMART goal'), del)}
                </>
              }
            >
              <div className="space-y-4">
                <textarea rows={1} value={goal.goal} aria-label={tr('Goal')} placeholder={tr('Open a second shop by March')} onChange={(e) => update({ goal: e.target.value })} className="field font-heading text-heading font-bold" />
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="purpose" className="label">{tr('Purpose')}</label>
                    <textarea id="purpose" rows={3} value={goal.purpose} placeholder={tr('Why does it matter?')} onChange={(e) => update({ purpose: e.target.value })} className="field" />
                  </div>
                  <div>
                    <label htmlFor="challenges" className="label">{tr('Challenges')}</label>
                    <textarea id="challenges" rows={3} value={goal.challenges} placeholder={tr('What could get in the way?')} onChange={(e) => update({ challenges: e.target.value })} className="field" />
                  </div>
                </div>
              </div>
            </Panel>

            <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
              <Panel title={tr('SMART score: {0} of 5', score)}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {SMART.map((s) => {
                    const on = goal[s.key];
                    return (
                      <button key={s.key} type="button" role="checkbox" aria-checked={on} onClick={() => update({ [s.key]: !on })} className={`min-h-[84px] rounded-control border p-3 text-left transition-colors duration-quick ${on ? 'border-primary bg-primary text-surface' : 'border-divider bg-surface hover:border-primary'}`}>
                        <span className="block font-heading text-heading font-extrabold">{s.letter}</span>
                        <span className="text-caption font-semibold">{tr(s.label)}</span>
                      </button>
                    );
                  })}
                </div>
              </Panel>
              <Panel title={tr('Finish by')}>
                {dateField(goal.completion_date, tr('Finish by'), (v) => update({ completion_date: v }), false)}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  {goal.done ? (
                    <StatusChip tone="success">{tr('Done')}</StatusChip>
                  ) : (
                    days !== null && <StatusChip tone={days < 0 ? 'danger' : days <= 7 ? 'warning' : 'info'}>{describeDays(days)}</StatusChip>
                  )}
                  <button type="button" onClick={() => update({ done: !goal.done })} className={`btn no-print ${goal.done ? 'btn-text' : 'btn-quiet'}`}>
                    {goal.done ? <><RotateCcw className="h-4 w-4" />{' '}{tr('Reopen')}</> : <><Check className="h-4 w-4" />{' '}{tr('Mark as done')}</>}
                  </button>
                </div>
              </Panel>
            </div>

            <Panel title={tr('Key steps')} actions={<button type="button" onClick={() => { const step = newStep(goal.id, goalSteps.length); setGoalSteps(goal.id, [...goalSteps, step]); focusField(step.id); }} className="btn btn-text"><Plus className="h-4 w-4" />{' '}{tr('Add step')}</button>}>
              {goalSteps.length === 0 && <Empty>{tr('Break the goal into small steps.')}</Empty>}
              <ol className="-mx-1">
                {goalSteps.map((s, i) => (
                  <li key={s.id} className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-center border-b border-divider py-1 last:border-0 print-keep lg:grid-cols-[44px_minmax(0,1fr)_160px_160px_44px]">
                    <Check44 checked={s.done} label={tr('Step {0} done', i + 1)} onChange={() => patchStep(s.id, { done: !s.done })} />
                    <GrowText value={s.description} data-field={s.id} aria-label={tr('Step {0}', i + 1)} placeholder={tr('Step {0}', i + 1)} onText={(description) => patchStep(s.id, { description })} className={s.done ? 'text-muted line-through' : ''} />
                    <div className="order-last col-span-3 grid grid-cols-2 gap-2 pl-11 lg:order-none lg:col-span-2 lg:gap-0 lg:pl-0">
                      <label className="text-micro text-muted"><span className="pl-2 lg:sr-only">{tr('Start')}</span>{dateField(s.start_date, tr('Step {0} start', i + 1), (v) => patchStep(s.id, { start_date: v }))}</label>
                      <label className="text-micro text-muted"><span className="pl-2 lg:sr-only">{tr('Finish')}</span>{dateField(s.finish_date, tr('Step {0} finish', i + 1), (v) => patchStep(s.id, { finish_date: v }))}</label>
                    </div>
                    {deleteButton(tr('Delete step {0}', i + 1), () => dropStep({ ...s, sort_order: i }))}
                  </li>
                ))}
              </ol>
            </Panel>

            <Panel
              title={tr('Milestones')}
              hint={tr('Log a number each time you measure progress.')}
              actions={<button type="button" onClick={() => setGoalMiles(goal.id, [...goalMiles, { id: crypto.randomUUID(), smart_goal_id: goal.id, user_id: userId, date: today(), measure: 0, note: '' }])} className="btn btn-text"><Plus className="h-4 w-4" />{' '}{tr('Log progress')}</button>}
            >
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <ul>
                  {goalMiles.length === 0 && <li className="text-muted">{tr('No progress logged yet.')}</li>}
                  {goalMiles.map((m, i) => (
                    <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_90px_44px] items-center gap-x-1 border-b border-divider py-1 last:border-0 xl:grid-cols-[150px_90px_minmax(0,1fr)_44px]">
                      {dateField(m.date, tr('Milestone {0} date', i + 1), (v) => patchMile(m.id, { date: v }))}
                      <input type="number" inputMode="decimal" value={m.measure || ''} placeholder="0" aria-label={tr('Milestone {0} value', i + 1)} onChange={(e) => patchMile(m.id, { measure: parseFloat(e.target.value) || 0 })} className="field-bare text-right font-semibold" />
                      <input value={m.note ?? ''} placeholder={tr('Note')} aria-label={tr('Milestone {0} note', i + 1)} onChange={(e) => patchMile(m.id, { note: e.target.value })} className="field-bare order-last col-span-3 xl:order-none xl:col-span-1" />
                      {deleteButton(tr('Delete milestone {0}', i + 1), () => dropMile(m))}
                    </li>
                  ))}
                </ul>
                <div className="h-56">
                  {chart.length < 2 ? (
                    <p className="flex h-full items-center justify-center rounded-control bg-canvas p-4 text-center text-label text-muted">{tr('Log two dates or more to see your progress line.')}</p>
                  ) : (
                    <div className="h-full" role="img" aria-label={tr('Progress: {0}', chart.map((c) => `${c.date} ${c.value}`).join(', '))}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chart} margin={{ top: 12, right: 12, left: -16, bottom: 0 }} accessibilityLayer={false}>
                          <CartesianGrid stroke={token('divider')} vertical={false} />
                          <XAxis dataKey="date" tick={{ fontSize: 12, fill: token('muted') }} tickLine={false} axisLine={{ stroke: token('divider') }} />
                          <YAxis tick={{ fontSize: 12, fill: token('muted') }} tickLine={false} axisLine={false} />
                          <Tooltip
                            cursor={{ stroke: token('muted') }}
                            contentStyle={{ background: token('surface'), border: `1px solid ${token('divider')}`, borderRadius: 8, fontSize: 13 }}
                            itemStyle={{ color: token('ink') }}
                            separator=""
                            formatter={(v, _n, item) => [`${v}${item.payload.note ? ` (${item.payload.note})` : ''}`, '']}
                          />
                          <Line type="linear" dataKey="value" stroke={token('primary')} strokeWidth={2} dot={{ r: 4, fill: token('primary'), stroke: token('surface'), strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            </Panel>
          </>
        )}
      </div>
    </PageFrame>
  );
};
