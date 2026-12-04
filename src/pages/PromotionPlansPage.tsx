import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { PageFrame } from '../components/layout/PageFrame';
import { DateInput, MoneyInput } from '../components/fields';
import { Check44, Empty, Panel, StatusChip } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAutosave } from '../context/AutosaveContext';
import { useToast } from '../context/ToastContext';
import { deletePromotionPlan, getGoals, getPromotionPlans, savePromotionPlan, savePromotionPlanItems } from '../lib/dataService';
import { settleSaves } from '../lib/autosave';
import { daysUntil, describeDays, formatINR, GOAL_STATUS } from '../lib/formatters';
import { restoreRow } from '../lib/store';
import { focusField, useShowItem } from '../lib/focus';
import { LoadState, useLoad } from '../lib/useLoad';
import type { Goal, PromotionPlan, PromotionPlanItem } from '../types/database';
import { tr } from '../i18n/tr';

export const PromotionPlansPage: React.FC = () => {
  const { user } = useAuth();
  const { triggerSave } = useAutosave();
  const flash = useToast();
  const userId = user!.id;
  const [plans, setPlans] = useState<PromotionPlan[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [itemsMap, setItemsMap] = useState<Record<string, PromotionPlanItem[]>>({});
  const [params, setParams] = useSearchParams();
  const activeId = params.get('id');
  const wantedTask = params.get('task');
  const setActiveId = (id: string | null) => setParams(id ? { id } : {}, { replace: true });

  const { ready, failed, reload } = useLoad(userId, async () => {
    const [promo, goalList] = await Promise.all([getPromotionPlans(userId), getGoals(userId)]);
    return () => {
      setPlans(promo.plans);
      setItemsMap(promo.items);
      setGoals(goalList);
    };
  });

  useShowItem(ready, wantedTask);

  if (!ready) return <PageFrame title={tr('Promotion plans')}><LoadState failed={failed} reload={reload} label={tr('Opening your plans')} /></PageFrame>;

  const plan = plans.find((p) => p.id === activeId) ?? plans[0];
  const items = plan ? itemsMap[plan.id] ?? [] : [];
  const total = items.reduce((n, i) => n + (Number(i.budget) || 0), 0);
  const late = items.filter((i) => !i.done && i.plan_of_action.trim() && (daysUntil(i.deadline) ?? 0) < 0).length;
  const goal = goals.find((g) => g.id === plan?.linked_goal_id);

  const update = (updates: Partial<PromotionPlan>) => {
    const next = { ...plan, ...updates };
    setPlans(plans.map((p) => (p.id === next.id ? next : p)));
    triggerSave(`plan:${next.id}`, () => savePromotionPlan(userId, next));
  };
  const setItems = (id: string, rows: PromotionPlanItem[]) => {
    const numbered = rows.map((r, i) => ({ ...r, sl_no: i + 1 }));
    setItemsMap((all) => ({ ...all, [id]: numbered }));
    triggerSave(`items:${id}`, () => savePromotionPlanItems(userId, id, numbered));
  };
  const patch = (id: string, updates: Partial<PromotionPlanItem>) => setItems(plan.id, items.map((i) => (i.id === id ? { ...i, ...updates } : i)));
  const blank = (planId: string): PromotionPlanItem => ({
    id: crypto.randomUUID(), plan_id: planId, user_id: userId, sl_no: 0, plan_of_action: '', responsibility: '', budget: 0, deadline: null, done: false,
  });

  const create = async () => {
    const id = crypto.randomUUID();
    const next: PromotionPlan = { id, user_id: userId, title: tr('New plan'), objective: '', linked_goal_id: null };
    setPlans([next, ...plans]);
    setActiveId(id);
    triggerSave(`plan:${id}`, () => savePromotionPlan(userId, next), 0);
    await settleSaves(); // the plan row must exist before its tasks
    setItems(id, [0, 1, 2, 3].map(() => blank(id)));
  };

  const del = () => {
    if (!window.confirm(tr('Delete “{0}” and its tasks?', plan.title || tr('this plan')))) return;
    const { id } = plan;
    setPlans(plans.filter((p) => p.id !== id));
    setActiveId(null);
    triggerSave(`items:${id}`, async () => undefined, 0); // cancel edits still waiting
    triggerSave(`plan:${id}`, () => deletePromotionPlan(userId, id), 0);
  };

  const dropItem = (item: PromotionPlanItem, index: number) => {
    setItems(plan.id, items.filter((x) => x.id !== item.id));
    flash(tr('Task deleted.'), {
      undo: async () => {
        await settleSaves();
        await restoreRow('promotion_plan_items', userId, { ...item, sl_no: index + 1 }, { plan_id: item.plan_id }, 'sl_no');
      },
    });
  };

  const due = (item: PromotionPlanItem) => {
    if (item.done) return <StatusChip tone="success">{tr('Done')}</StatusChip>;
    const days = daysUntil(item.deadline);
    if (days === null || days > 3 || !item.plan_of_action.trim()) return null;
    return <StatusChip tone={days < 0 ? 'danger' : 'warning'}>{describeDays(days)}</StatusChip>;
  };

  return (
    <PageFrame title={tr('Promotion plans')} subtitle={plan?.title}>
      <div className="space-y-6">
        <p className="max-w-2xl text-label text-muted">{tr('Plan a campaign: who does what, what it costs and when it is due.')}</p>
        <div className="no-print flex flex-wrap items-center gap-2">
          {plans.length > 0 && (
            <select value={plan?.id} aria-label={tr('Choose a plan')} onChange={(e) => setActiveId(e.target.value)} className="field min-w-0 flex-1 basis-60 sm:max-w-md">
              {plans.map((p) => <option key={p.id} value={p.id}>{p.title || tr('Untitled plan')}</option>)}
            </select>
          )}
          <button type="button" onClick={() => void create()} className="btn btn-primary max-sm:w-full"><Plus className="h-4 w-4" />{' '}{tr('New plan')}</button>
        </div>

        {!plan ? (
          <Panel><Empty action={<button type="button" onClick={() => void create()} className="btn btn-quiet">{tr('Start your first plan')}</button>}>{tr('Plan a campaign: what to do, who does it, what it costs and when it is due.')}</Empty></Panel>
        ) : (
          <>
            <Panel
              title={tr('The plan')}
              actions={<button type="button" onClick={del} className="btn btn-icon btn-danger" aria-label={tr('Delete this plan')}><Trash2 className="h-4 w-4" /></button>}
            >
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-4">
                  <div>
                    <label htmlFor="plan-title" className="label">{tr('Title')}</label>
                    <input id="plan-title" value={plan.title} onChange={(e) => update({ title: e.target.value })} className="field font-semibold" />
                  </div>
                  <div>
                    <label htmlFor="plan-goal" className="label">{tr('Linked goal')}{goal && <span className="font-normal text-muted"> ({tr(GOAL_STATUS[goal.status])})</span>}</label>
                    <select id="plan-goal" value={plan.linked_goal_id ?? ''} onChange={(e) => update({ linked_goal_id: e.target.value || null })} className="field">
                      <option value="">{tr('No linked goal')}</option>
                      {goals.map((g) => <option key={g.id} value={g.id}>{g.goal || tr('Untitled goal')}</option>)}
                    </select>
                    {goal && <Link to={`/goals?show=${goal.id}`} className="no-print inline-flex min-h-[44px] items-center text-caption font-semibold text-primary-hover hover:underline">{tr('View this goal')}</Link>}
                  </div>
                </div>
                <div>
                  <label htmlFor="plan-objective" className="label">{tr('Objective')}</label>
                  <textarea id="plan-objective" rows={5} value={plan.objective} placeholder={tr('What should this campaign achieve?')} onChange={(e) => update({ objective: e.target.value })} className="field" />
                </div>
              </div>
            </Panel>

            <Panel title={tr('Tasks')} hint={items.some((i) => i.done) || late ? late ? tr('{0} done, {1} late', items.filter((i) => i.done).length, late) : tr('{0} done', items.filter((i) => i.done).length) : undefined} actions={<button type="button" onClick={() => { const row = blank(plan.id); setItems(plan.id, [...items, row]); focusField(row.id); }} className="btn btn-text"><Plus className="h-4 w-4" />{' '}{tr('Add task')}</button>}>
              <div className="hidden items-center gap-x-1 border-b border-divider pb-2 text-caption font-semibold text-muted xl:grid xl:grid-cols-[44px_minmax(0,1fr)_150px_120px_160px_44px] print:grid print:grid-cols-[44px_minmax(0,1fr)_130px_100px_120px_0]">
                <span>{tr('Done')}</span><span className="px-2">{tr('Plan of action')}</span><span className="px-2">{tr('Responsibility')}</span><span className="px-2 text-right">{tr('Budget')}</span><span className="px-2">{tr('Deadline')}</span><span className="sr-only">{tr('Delete')}</span>
              </div>
              {items.length === 0 && <Empty>{tr('No tasks yet.')}</Empty>}
              <ol>
                {items.map((item, i) => (
                  <li key={item.id} id={`task-${item.id}`} data-item={item.id} className={`${item.id === wantedTask ? 'rounded-control bg-primary-tint' : ''} grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)_44px] items-center gap-x-1 border-b border-divider py-2 last:border-0 print-keep xl:grid-cols-[44px_minmax(0,1fr)_150px_120px_160px_44px] xl:py-1 print:grid-cols-[44px_minmax(0,1fr)_130px_100px_120px_0]`}>
                    <Check44 checked={item.done} label={tr('Task {0} done', i + 1)} onChange={() => patch(item.id, { done: !item.done })} />
                    <div className="col-span-2 xl:col-span-1 print:col-span-1">
                      <textarea rows={1} value={item.plan_of_action} data-field={item.id} aria-label={tr('Task {0}', i + 1)} placeholder={tr('What needs doing')} onChange={(e) => patch(item.id, { plan_of_action: e.target.value })} className={`field-bare ${item.done ? 'text-muted line-through' : ''}`} />
                      <div className="px-2">{due(item)}</div>
                    </div>
                    <div className="order-1 col-start-2 xl:order-none xl:col-span-1 xl:col-start-auto print:order-none print:col-span-1 print:col-start-auto">
                      <span aria-hidden="true" className="small-label">{tr('Responsibility')}</span>
                      <input value={item.responsibility} aria-label={tr('Task {0} responsibility', i + 1)} placeholder={tr('Who')} onChange={(e) => patch(item.id, { responsibility: e.target.value })} className="field-bare" />
                    </div>
                    <div className="order-2 xl:order-none xl:col-span-1 xl:col-start-auto print:order-none print:col-span-1 print:col-start-auto">
                      <span aria-hidden="true" className="small-label text-right">{tr('Budget')}</span>
                      <MoneyInput label={tr('Task {0} budget in rupees', i + 1)} value={Number(item.budget) || 0} onAmount={(budget) => patch(item.id, { budget })} className="field-bare text-right" />
                    </div>
                    <div className="order-3 col-span-2 col-start-2 xl:order-none xl:col-span-1 xl:col-start-auto print:order-none print:col-span-1 print:col-start-auto">
                      <span aria-hidden="true" className="small-label">{tr('Deadline')}</span>
                      <DateInput bare label={tr('Task {0} deadline', i + 1)} value={item.deadline} onDate={(deadline) => patch(item.id, { deadline })} />
                    </div>
                    <button type="button" onClick={() => dropItem(item, i)} className="btn btn-icon btn-danger no-print max-xl:col-start-4 max-xl:row-start-1" aria-label={tr('Delete task {0}', i + 1)}><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ol>
              <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-divider pt-4">
                <span className="text-label font-semibold">{tr('Total budget')}</span>
                <span className="font-heading text-metric font-bold">{formatINR(total)}</span>
              </div>
            </Panel>
          </>
        )}
      </div>
    </PageFrame>
  );
};
