import React, { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CircleDashed, CircleDot, Megaphone, Plus, Sparkles, Trash2 } from 'lucide-react';
import { PageFrame } from '../components/layout/PageFrame';
import { Empty, Panel, ProgressBar } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAutosave } from '../context/AutosaveContext';
import { useToast } from '../context/ToastContext';
import { deleteGoal, getGoals, getPromotionPlans, getSmartGoals, planForGoal, saveGoal, trackedGoalId } from '../lib/dataService';
import { settleSaves } from '../lib/autosave';
import { GOAL_STATUS } from '../lib/formatters';
import { focusField, useShowItem } from '../lib/focus';
import { LoadState, useLoad } from '../lib/useLoad';
import type { Goal, GoalStatus, PromotionPlan } from '../types/database';
import { tr } from '../i18n/tr';

const STATUS_STYLE = [
  { icon: CircleDashed, box: 'bg-canvas', color: 'text-muted' },
  { icon: CircleDot, box: 'bg-primary-tint', color: 'text-primary' },
  { icon: CheckCircle2, box: 'bg-success/10', color: 'text-success' },
];

const COLUMNS = [
  { key: 'goal', label: 'Goal', width: 'w-[25%]' },
  { key: 'result_indicator', label: 'Result indicator', width: 'w-[19%]' },
  { key: 'action_plan', label: 'Action plan', width: 'w-[21%]' },
  { key: 'todo', label: 'To-do', width: 'w-[19%]' },
] as const;

export const GoalTrackerPage: React.FC = () => {
  const { user } = useAuth();
  const { triggerSave } = useAutosave();
  const userId = user!.id;
  const [goals, setGoals] = useState<Goal[]>([]);
  const [plans, setPlans] = useState<PromotionPlan[]>([]);
  const [smartFor, setSmartFor] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const running = useRef(false); // set at once, so a fast second click is ignored
  const flash = useToast();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | GoalStatus>('all');

  const { ready, failed, reload } = useLoad(userId, async () => {
    const [list, promo, smart] = await Promise.all([getGoals(userId), getPromotionPlans(userId), getSmartGoals(userId)]);
    const pairs = await Promise.all(smart.smartGoals.map(async (g) => [await trackedGoalId(g.id), g.id] as const));
    return () => {
      setSmartFor(Object.fromEntries(pairs));
      setGoals(list);
      setPlans(promo.plans);
    };
  });

  const wanted = useSearchParams()[0].get('show');
  useShowItem(ready, wanted);

  if (!ready) return <PageFrame title={tr('Goal tracker')}><LoadState failed={failed} reload={reload} label={tr('Opening your goals')} /></PageFrame>;

  const save = (goal: Goal) => {
    setGoals((all) => all.map((g) => (g.id === goal.id ? goal : g)));
    triggerSave(`goal:${goal.id}`, () => saveGoal(userId, goal));
  };

  const add = () => {
    const goal: Goal = {
      id: crypto.randomUUID(), user_id: userId, goal: '', result_indicator: '', action_plan: '', todo: '', status: 0,
      sort_order: Math.max(-1, ...goals.map((g) => g.sort_order)) + 1,
    };
    setFilter('all');
    setGoals([...goals, goal]);
    focusField(goal.id);
    triggerSave(`goal:${goal.id}`, () => saveGoal(userId, goal));
  };

  const del = (goal: Goal) => {
    if (goal.goal.trim() && !window.confirm(tr('Delete “{0}”?', goal.goal))) return;
    setGoals(goals.filter((g) => g.id !== goal.id));
    // Same key as the edit, so a pending edit cannot bring the goal back.
    triggerSave(`goal:${goal.id}`, () => deleteGoal(userId, goal.id), 0);
  };

  const done = goals.filter((g) => g.status === 2).length;
  const percent = goals.length ? Math.round((done / goals.length) * 100) : 0;
  const shown = goals.filter((g) => filter === 'all' || g.status === filter);

  const statusButton = (g: Goal) => {
    const { icon: Icon, box, color } = STATUS_STYLE[g.status];
    return (
      <button type="button" onClick={() => save({ ...g, status: ((g.status + 1) % 3) as GoalStatus })} title={tr('Change status')} className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-3 text-caption font-semibold ${box}`}>
        <Icon className={`h-5 w-5 ${color}`} /> {tr(GOAL_STATUS[g.status])}
      </button>
    );
  };

  const deleteButton = (g: Goal) => (
    <button type="button" onClick={() => del(g)} className="btn btn-icon btn-danger no-print" aria-label={tr('Delete goal: {0}', g.goal || tr('untitled'))}>
      <Trash2 className="h-4 w-4" />
    </button>
  );

  const startPlan = async (g: Goal) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await settleSaves(); // the goal must be saved before a plan can point to it
      navigate(`/promotion?id=${await planForGoal(userId, g)}`);
    } catch (err) {
      console.error(err);
      flash(tr('The plan was not created. Try again.'), { tone: 'danger' });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const linkStyle = 'inline-flex min-h-[44px] items-center gap-1.5 px-2 text-left text-caption font-semibold text-primary-hover hover:underline';
  const linked = (g: Goal) => {
    const own = plans.filter((p) => p.linked_goal_id === g.id);
    return (
      <div className="flex flex-wrap">
        {smartFor[g.id] && (
          <Link to={`/smart-goals?id=${smartFor[g.id]}`} className={linkStyle}>
            <Sparkles className="h-4 w-4 shrink-0" />{' '}{tr('SMART goal')}
          </Link>
        )}
        {own.map((p) => (
          <Link key={p.id} to={`/promotion?id=${p.id}`} className={linkStyle}>
            <Megaphone className="h-4 w-4 shrink-0" /> {p.title || tr('Untitled plan')}
          </Link>
        ))}
        {own.length === 0 && g.goal.trim() && (
          <button type="button" disabled={busy} onClick={() => void startPlan(g)} className={`${linkStyle} no-print !text-muted hover:!text-primary-hover`}>
            <Megaphone className="h-4 w-4 shrink-0" />{' '}{tr('Plan a promotion')}
          </button>
        )}
      </div>
    );
  };

  return (
    <PageFrame title={tr('Goal tracker')} subtitle={tr('{0} of {1} goals done', done, goals.length)}>
      <div className="space-y-6">
        <div className="max-w-xl space-y-3">
          <h2 className="text-display font-extrabold">{tr('{0} of {1} goals done', done, goals.length)}</h2>
          <p className="text-label text-muted">{tr('Every goal you are working on, in one list.')}</p>
          <ProgressBar value={percent} label={tr('Goals done')} />
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="segment max-w-full overflow-x-auto">
            {(['all', 0, 1, 2] as const).map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{tr(f === 'all' ? 'All' : GOAL_STATUS[f])}</button>
            ))}
          </div>
          <button type="button" onClick={add} className="btn btn-primary max-sm:w-full"><Plus className="h-4 w-4" />{' '}{tr('Add goal')}</button>
        </div>

        {shown.length === 0 && (
          <Panel><Empty action={filter === 'all' && <button type="button" onClick={add} className="btn btn-quiet">{tr('Add your first goal')}</button>}>{filter === 'all' ? tr('No goals yet. Write one you want to reach this quarter.') : tr('No goals with this status.')}</Empty></Panel>
        )}

        {shown.length > 0 && (
          <div className="panel hidden overflow-x-auto px-3 lg:block print:block">
            <table className="table table-fixed">
              <thead>
                <tr>
                  {COLUMNS.map((c) => <th key={c.key} scope="col" className={c.width}>{tr(c.label)}</th>)}
                  <th scope="col" className="w-[150px]">{tr('Status')}</th>
                  <th className="no-print w-[60px]"><span className="sr-only">{tr('Delete')}</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((g) => (
                  <tr key={g.id} data-item={g.id} className={g.id === wanted ? 'bg-primary-tint' : ''}>
                    {COLUMNS.map((c) => (
                      <td key={c.key}>
                        <textarea rows={1} value={g[c.key]} data-field={c.key === 'goal' ? g.id : undefined} aria-label={tr(c.label)} placeholder={c.key === 'goal' ? tr('Write a goal') : ''} onChange={(e) => save({ ...g, [c.key]: e.target.value })} className={`field-bare ${c.key === 'goal' ? 'font-semibold' : ''}`} />
                        {c.key === 'goal' && linked(g)}
                      </td>
                    ))}
                    <td>{statusButton(g)}</td>
                    <td className="no-print">{deleteButton(g)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="space-y-4 lg:hidden print:hidden">
          {shown.map((g) => (
            <div key={g.id} data-item={g.id}>
            <Panel className={g.id === wanted ? 'bg-primary-tint' : ''}>
              <div className="mb-3 flex items-center justify-between">
                {statusButton(g)}
                {deleteButton(g)}
              </div>
              <div className="space-y-3">
                {COLUMNS.map((c) => (
                  <div key={c.key}>
                    <label htmlFor={`${c.key}-${g.id}`} className="label">{tr(c.label)}</label>
                    <textarea id={`${c.key}-${g.id}`} data-field={c.key === 'goal' ? g.id : undefined} rows={1} value={g[c.key]} onChange={(e) => save({ ...g, [c.key]: e.target.value })} className="field" />
                    {c.key === 'goal' && <div className="-ml-2">{linked(g)}</div>}
                  </div>
                ))}
              </div>
            </Panel>
            </div>
          ))}
        </div>
      </div>
    </PageFrame>
  );
};
