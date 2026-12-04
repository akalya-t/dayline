import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDays, isValid, parseISO, subDays } from 'date-fns';
import { format } from '../i18n/date';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Clock, Link as LinkIcon, MoreHorizontal, Plus, Tag, X } from 'lucide-react';
import { PageFrame } from '../components/layout/PageFrame';
import { Check44, Panel } from '../components/ui';
import { DateInput } from '../components/fields';
import { GrowText, leavesField } from '../components/GrowText';
import { storageKey } from '../config/brand.config';
import { useAuth } from '../context/AuthContext';
import { useAutosave } from '../context/AutosaveContext';
import { useToast } from '../context/ToastContext';
import {
  blankTodo, DEFAULT_TIME_SLOTS, getDailyPage, getGoals, getPastUnfinishedTodos, rollTodosIntoDate, saveDailyPage,
  saveDailySchedule, saveDailyTodos,
} from '../lib/dataService';
import { settleSaves } from '../lib/autosave';
import { CATEGORIES, DURATIONS, formatMinutes, slotLabel } from '../lib/formatters';
import { restoreRow } from '../lib/store';
import { useShowItem } from '../lib/focus';
import { LoadState, useLoad } from '../lib/useLoad';
import { useToday } from '../lib/useToday';
import type { DailyPage, DailySchedule, DailyTodo, Goal } from '../types/database';
import { tr, trn } from '../i18n/tr';

const CHECKS = ['check1', 'check2', 'check3', 'check4'] as const;
const CATEGORY_CYCLE = [null, ...Object.keys(CATEGORIES)];
const DURATION_CYCLE = [null, ...DURATIONS];
const shift = (date: string, n: number) => format(n < 0 ? subDays(parseISO(date), -n) : addDays(parseISO(date), n), 'yyyy-MM-dd');
const slotHour = (slot: string) => 6 + DEFAULT_TIME_SLOTS.indexOf(slot);

export const DailyPlannerPage: React.FC = () => {
  const { user, profile } = useAuth();
  const { triggerSave } = useAutosave();
  const userId = user!.id;

  const today = useToday();
  // The chosen day lives in the address, so links and Back work. No date means today, and follows it.
  const [params, setParams] = useSearchParams();
  const asked = params.get('date') ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(asked) && isValid(parseISO(asked)) ? asked : today;
  const part = params.get('at');
  const view = part === 'schedule' || part === 'focus' ? part : 'todos';
  const go = (nextDate: string, nextView: string) =>
    setParams({ ...(nextDate === today ? {} : { date: nextDate }), ...(nextView === 'todos' ? {} : { at: nextView }) }, { replace: true });
  const setDate = (next: string) => go(next, view);
  const setView = (next: string) => go(date, next);
  const wanted = params.get('show');
  const [page, setPage] = useState<DailyPage | null>(null);
  const [todos, setTodos] = useState<DailyTodo[]>([]);
  const [schedule, setSchedule] = useState<DailySchedule[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [past, setPast] = useState<DailyTodo[]>([]);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [goalMenu, setGoalMenu] = useState(false);
  const [slotMenu, setSlotMenu] = useState<string | null>(null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const flash = useToast();
  const todoInputs = useRef(new Map<string, HTMLTextAreaElement>());
  const priorityInputs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const focusNext = useRef<string | null>(null);
  const pastKey = storageKey(`${userId}_past_dismissed`);

  const { ready, failed, reload } = useLoad(`${userId}:${date}`, async () => {
    const [daily, goalList, unfinished] = await Promise.all([
      getDailyPage(userId, date),
      getGoals(userId),
      date === today && localStorage.getItem(pastKey) !== today ? getPastUnfinishedTodos(userId, date) : [],
    ]);
    return () => {
      setPage(daily.page);
      setTodos(daily.todos);
      setSchedule(daily.schedule);
      setGoals(goalList.filter((g) => g.goal.trim()));
      setPast(unfinished);
      setSkipped(new Set());
      if (daily.tidied) triggerSave(`schedule:${date}`, () => saveDailySchedule(userId, date, daily.schedule));
    };
  });

  useEffect(() => {
    const onCaptured = (e: Event) => {
      if ((e as CustomEvent<{ date: string }>).detail.date === date) void reload();
    };
    window.addEventListener('todo_captured', onCaptured);
    return () => window.removeEventListener('todo_captured', onCaptured);
  }, [date, reload]);

  useShowItem(ready, wanted);

  // The hour picker closes on Escape or a click elsewhere, like every other menu.
  useEffect(() => {
    if (!slotMenu) return;
    const menu = document.querySelector<HTMLElement>('[data-hours]');
    menu?.querySelector('button')?.focus();
    const opener = document.querySelector<HTMLElement>(`[data-hours-for="${slotMenu}"]`);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setSlotMenu(null);
      opener?.focus();
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menu?.contains(target) && !opener?.contains(target)) setSlotMenu(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [slotMenu]);

  useEffect(() => {
    if (!focusNext.current) return;
    todoInputs.current.get(focusNext.current)?.focus();
    focusNext.current = null;
  }, [todos]);

  if (!ready || !page) {
    return <PageFrame title={tr('Daily planner')}><LoadState failed={failed} reload={reload} label={tr('Opening your planner')} /></PageFrame>;
  }

  const updatePage = (updates: Partial<DailyPage>) => {
    const next = { ...page, ...updates };
    setPage(next);
    triggerSave(`page:${date}`, () => saveDailyPage(userId, next));
  };

  const updateTodos = (next: DailyTodo[]) => {
    setTodos(next);
    triggerSave(`todos:${date}`, () => saveDailyTodos(userId, date, next));
  };
  const patchTodo = (id: string, updates: Partial<DailyTodo>) => updateTodos(todos.map((t) => (t.id === id ? { ...t, ...updates } : t)));

  const updateSchedule = (next: DailySchedule[]) => {
    setSchedule(next);
    triggerSave(`schedule:${date}`, () => saveDailySchedule(userId, date, next));
  };

  const addRow = (index = todos.length) => {
    const row = blankTodo(userId, page.id, index);
    focusNext.current = row.id;
    updateTodos([...todos.slice(0, index), row, ...todos.slice(index)]);
  };

  const deleteTodo = (index: number) => {
    const row = { ...todos[index], sort_order: index };
    removeRow(index);
    flash(tr('To-do deleted.'), {
      undo: async () => {
        await settleSaves();
        await restoreRow('daily_todos', userId, row, { daily_page_id: page.id }, 'sort_order');
      },
    });
  };

  const removeRow = (index: number) => {
    focusNext.current = todos[Math.max(0, index - 1)]?.id ?? null;
    updateTodos(todos.filter((_, i) => i !== index));
  };

  const onTodoKey = (e: React.KeyboardEvent<HTMLTextAreaElement>, index: number) => {
    const focus = (i: number) => todoInputs.current.get(todos[i]?.id)?.focus();
    if (e.nativeEvent.isComposing) return; // Tamil and other keyboards confirm words with Enter
    if (e.key === 'Enter') {
      e.preventDefault();
      addRow(index + 1);
    } else if (e.key === 'Backspace' && !todos[index].text && todos.length > 1) {
      e.preventDefault();
      removeRow(index);
    } else if (e.key === 'ArrowUp' && leavesField(e.currentTarget, e.key)) {
      e.preventDefault();
      focus(index - 1);
    } else if (e.key === 'ArrowDown' && leavesField(e.currentTarget, e.key)) {
      e.preventDefault();
      focus(index + 1);
    }
  };

  const onPriorityKey = (e: React.KeyboardEvent<HTMLTextAreaElement>, index: number) => {
    if (e.key !== 'Enter' && !leavesField(e.currentTarget, e.key)) return;
    const step = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const target = step && priorityInputs.current[index + step];
    if (target && !e.nativeEvent.isComposing) {
      e.preventDefault();
      target.focus();
    }
  };

  const assignSlot = (todo: DailyTodo, slot: string) => {
    patchTodo(todo.id, { scheduled_slot: slot });
    setSlotMenu(null);
    todoInputs.current.get(todo.id)?.focus();
    flash(tr('Planned for {0}.', slotLabel(slot)));
  };

  const carryForward = async () => {
    const unfinished = todos.filter((t) => !t.done && t.text.trim());
    if (!unfinished.length) return flash(tr('Nothing unfinished to carry forward.'));
    await settleSaves();
    const added = await rollTodosIntoDate(userId, shift(date, 1), unfinished);
    flash(added ? trn(added, 'Copied {0} to-do to the next day.', 'Copied {0} to-dos to the next day.') : tr('Those to-dos are already on the next day.'));
  };

  const bringPast = async () => {
    await settleSaves();
    const added = await rollTodosIntoDate(userId, date, past.filter((t) => !skipped.has(t.id)));
    // The ones left unticked were a choice too. Do not ask about them again today.
    localStorage.setItem(pastKey, today);
    await reload();
    flash(trn(added, 'Added {0} to-do to today.', 'Added {0} to-dos to today.'));
  };

  const dismissPast = () => {
    localStorage.setItem(pastKey, today);
    setPast([]);
  };

  const safely = (action: () => Promise<void>) => () =>
    action().catch((err) => {
      console.error(err);
      flash(tr('That did not save. Try again.'), { tone: 'danger' });
    });

  const cycle = <T,>(values: readonly T[], current: T) => values[(values.indexOf(current) + 1) % values.length];
  const labels = profile?.daily_checks_labels ?? [];
  const timed = todos.filter((t) => t.estimated_minutes && t.text.trim());
  const planned = timed.reduce((n, t) => n + (t.estimated_minutes ?? 0), 0);
  const finished = timed.filter((t) => t.done).reduce((n, t) => n + (t.estimated_minutes ?? 0), 0);
  const nowHour = date === today ? new Date().getHours() : -1;
  const dateTitle = format(parseISO(date), 'EEEE, d MMMM yyyy');
  const tool = 'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-control px-2 text-caption font-semibold transition-colors duration-quick hover:bg-primary-tint hover:text-primary-hover';

  return (
    <PageFrame title={tr('Daily planner')} subtitle={dateTitle}>
        <button
          type="button"
          onClick={() => {
            if (view !== 'todos') setView('todos');
            setTimeout(() => todoInputs.current.get((todos.find((t) => !t.text) ?? todos[0])?.id)?.focus(), 30);
          }}
          className="btn btn-primary no-print sr-only focus:not-sr-only"
        >
          {tr('Jump to the to-do list')}
        </button>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-label text-muted">{format(parseISO(date), 'EEEE')}</p>
            <h2 className="text-display font-extrabold">{format(parseISO(date), 'd MMMM yyyy')}</h2>
          </div>
          <div className="no-print flex items-center gap-2">
            <button type="button" onClick={() => setDate(shift(date, -1))} className="btn btn-quiet w-11 px-0" aria-label={tr('Previous day')}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <DateInput label={tr('Jump to date')} value={date} onDate={(d) => d && isValid(parseISO(d)) && setDate(d)} />
            <button type="button" onClick={() => setDate(shift(date, 1))} className="btn btn-quiet w-11 px-0" aria-label={tr('Next day')}>
              <ChevronRight className="h-5 w-5" />
            </button>
            {date !== today && <button type="button" onClick={() => setDate(today)} className="btn btn-primary">{tr('Today')}</button>}
          </div>
        </div>

        {past.length > 0 && (
          <Panel
            title={tr('{0} unfinished from earlier days', past.length)}
            className="no-print"
            actions={<button type="button" onClick={dismissPast} className="btn btn-icon" aria-label={tr('Dismiss unfinished to-dos')}><X className="h-5 w-5" /></button>}
          >
            <ul className="-mx-3">
              {past.map((t) => (
                <li key={t.id} className="flex items-start">
                  <Check44
                    checked={!skipped.has(t.id)}
                    label={tr('Bring: {0}', t.text)}
                    onChange={() => {
                      const next = new Set(skipped);
                      if (!next.delete(t.id)) next.add(t.id);
                      setSkipped(next);
                    }}
                  />
                  <span className="min-w-0 py-2.5">{t.text}</span>
                </li>
              ))}
            </ul>
            <button type="button" disabled={skipped.size === past.length} onClick={safely(bringPast)} className="btn btn-primary mt-2">
              {tr('Add {0} to today', past.length - skipped.size)}
            </button>
          </Panel>
        )}

        <div className="segment no-print lg:hidden">
          {([['todos', tr('To-dos')], ['schedule', tr('Schedule')], ['focus', tr('Focus')]] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
          ))}
        </div>

        <section aria-label={tr('Daily checks')} className={`grid grid-cols-2 gap-2 lg:grid-cols-4 ${view === 'focus' ? '' : 'max-lg:hidden print:grid'}`}>
          {CHECKS.map((key, i) => (
            <button
              key={key}
              type="button"
              role="checkbox"
              aria-checked={page[key]}
              onClick={() => updatePage({ [key]: !page[key] })}
              className={`flex h-14 items-center gap-3 rounded-control border px-3 text-left text-label font-medium transition-colors duration-quick ${
                page[key] ? 'border-primary bg-primary-tint text-primary-hover' : 'border-divider bg-surface hover:border-primary'
              }`}
            >
              <span className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-mark border-2 ${page[key] ? 'border-primary bg-primary text-surface' : 'border-muted/70'}`}>
                {page[key] && <Check className="h-4 w-4" strokeWidth={3} />}
              </span>
              <span className="line-clamp-2 leading-tight">{labels[i] ? tr(labels[i]) : tr('Check {0}', i + 1)}</span>
            </button>
          ))}
        </section>

        <div className={`grid gap-6 lg:grid-cols-2 ${view === 'focus' ? '' : 'max-lg:hidden print:grid'}`}>
          <Panel
            title={tr('Goal for the day')}
            actions={goals.length > 0 && (
              <button type="button" onClick={() => setGoalMenu(!goalMenu)} aria-expanded={goalMenu} className="btn btn-text">
                <LinkIcon className="h-4 w-4" />{' '}{tr('Use a goal')}
              </button>
            )}
          >
            {goalMenu && (
              <ul className="no-print mb-3 max-h-56 animate-rise overflow-y-auto rounded-control border border-divider">
                {goals.map((g) => (
                  <li key={g.id} className="border-b border-divider last:border-0">
                    <button type="button" className="min-h-[44px] w-full px-3 py-2 text-left text-label hover:bg-primary-tint" onClick={() => { updatePage({ goal_for_day: g.goal, linked_goal_id: g.id }); setGoalMenu(false); }}>
                      {g.goal}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <textarea rows={4} value={page.goal_for_day} aria-label={tr('Goal for the day')} onChange={(e) => updatePage({ goal_for_day: e.target.value })} placeholder={tr('The one result that makes today a success')} className="field" />
          </Panel>

          <Panel title={tr('Priorities')} hint={tr('Up to five things that matter most.')}>
            <ol>
              {[0, 1, 2, 3, 4].map((i) => (
                <li key={i} className="flex items-start gap-2 border-b border-divider last:border-0">
                  <span className={`w-5 shrink-0 py-2.5 text-center font-heading font-bold print:py-1 ${page.priorities[i] ? 'text-primary' : 'text-muted'}`}>{i + 1}</span>
                  <GrowText
                    inputRef={(el) => { priorityInputs.current[i] = el; }}
                    value={page.priorities[i] ?? ''}
                    aria-label={tr('Priority {0}', i + 1)}
                    onKeyDown={(e) => onPriorityKey(e, i)}
                    onText={(text) => updatePage({ priorities: [0, 1, 2, 3, 4].map((n) => (n === i ? text : page.priorities[n] ?? '')) })}
                  />
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_1fr]">
          <Panel
            title={tr('To-do list')}
            hint={planned > 0 ? tr('{0} planned, {1} left', formatMinutes(planned), formatMinutes(Math.max(0, planned - finished))) + (planned > 480 ? `. ${tr('That is more than eight hours.')}` : '') : undefined}
            className={view === 'todos' ? '' : 'max-lg:hidden print:block'}
            actions={<button type="button" onClick={safely(carryForward)} className="btn btn-text"><ArrowRight className="h-4 w-4" />{' '}{tr('Carry forward')}</button>}
          >
            <ul className="-mx-2">
              {todos.map((todo, i) => (
                <li key={todo.id} data-item={todo.id} className={`${todo.id === wanted ? 'bg-primary-tint' : ''} group relative flex flex-wrap items-start border-b border-divider print-keep sm:flex-nowrap ${todo.text ? '' : 'print:hidden'}`}>
                  <Check44 checked={todo.done} label={tr('Done: {0}', todo.text || tr('to-do {0}', i + 1))} onChange={() => patchTodo(todo.id, { done: !todo.done })} />
                  <GrowText
                    inputRef={(el) => {
                      if (el) todoInputs.current.set(todo.id, el);
                      else todoInputs.current.delete(todo.id);
                    }}
                    value={todo.text}
                    aria-label={tr('To-do {0}', i + 1)}
                    placeholder={i === todos.findIndex((t) => !t.text) ? tr('Write a to-do') : ''}
                    onKeyDown={(e) => onTodoKey(e, i)}
                    onText={(text) => patchTodo(todo.id, { text })}
                    className={`min-w-0 flex-1 ${todo.done ? 'text-muted line-through' : ''}`}
                  />
                  {todo.text && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenRow(openRow === todo.id ? null : todo.id);
                        setSlotMenu(null);
                      }}
                      className="btn btn-icon no-print sm:hidden"
                      aria-expanded={openRow === todo.id}
                      aria-label={tr('Options: {0}', todo.text)}
                    >
                      <MoreHorizontal className="h-5 w-5" />
                    </button>
                  )}
                  {openRow !== todo.id && (todo.category || todo.estimated_minutes || todo.scheduled_slot) && todo.text && (
                    <p className="-mt-1.5 w-full pb-2.5 pl-[52px] text-caption text-muted sm:hidden">
                      {[todo.category && tr(CATEGORIES[todo.category] ?? todo.category), todo.estimated_minutes && formatMinutes(todo.estimated_minutes), todo.scheduled_slot && slotLabel(todo.scheduled_slot)].filter(Boolean).join(', ')}
                    </p>
                  )}
                  <div className={`w-full items-center justify-end pb-1 sm:w-auto sm:pb-0 ${!todo.text ? 'hidden' : openRow === todo.id ? 'flex' : 'hidden sm:flex'}`}>
                    <button type="button" onClick={() => patchTodo(todo.id, { category: cycle(CATEGORY_CYCLE, todo.category ?? null) })} className={`${tool} ${todo.category ? 'text-ink' : 'no-print text-muted'}`} title={tr('Change category')}>
                      {todo.category ? tr(CATEGORIES[todo.category] ?? todo.category) : <><Tag className="h-4 w-4" /><span className="sm:sr-only">{tr('Tag')}</span></>}
                    </button>
                    <button type="button" onClick={() => patchTodo(todo.id, { estimated_minutes: cycle(DURATION_CYCLE, todo.estimated_minutes ?? null) })} className={`${tool} ${todo.estimated_minutes ? 'text-ink' : 'no-print text-muted'}`} title={tr('Change time needed')}>
                      {todo.estimated_minutes ? formatMinutes(todo.estimated_minutes) : tr('+ Time')}
                    </button>
                    {todo.scheduled_slot ? (
                      <button type="button" onClick={() => patchTodo(todo.id, { scheduled_slot: null })} className={`${tool} text-primary-hover`} aria-label={tr('Planned for {0}. Remove', slotLabel(todo.scheduled_slot))} title={tr('Remove from this hour')}>
                        {slotLabel(todo.scheduled_slot)} <X className="no-print h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button type="button" onClick={() => setSlotMenu(slotMenu === todo.id ? null : todo.id)} className={`${tool} no-print text-muted`} data-hours-for={todo.id} aria-label={tr('Plan an hour')} aria-expanded={slotMenu === todo.id} title={tr('Plan an hour')}>
                        <Clock className="h-4 w-4" />
                      </button>
                    )}
                    <button type="button" onClick={() => deleteTodo(i)} className={`${tool} btn-danger no-print text-muted`} aria-label={tr('Delete: {0}', todo.text)}>
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {slotMenu === todo.id && (
                    <div data-hours role="group" aria-label={tr('Choose an hour')} className="no-print absolute right-2 top-full z-20 grid w-64 animate-rise grid-cols-4 gap-1 rounded-control border border-divider bg-surface p-2 shadow-float">
                      {DEFAULT_TIME_SLOTS.map((slot) => (
                        <button key={slot} type="button" onClick={() => assignSlot(todo, slot)} className={tool}>{slotLabel(slot)}</button>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => addRow()} className="btn btn-text no-print mt-2"><Plus className="h-4 w-4" />{' '}{tr('Add a to-do')}</button>
          </Panel>

          <Panel title={tr('Schedule')} className={view === 'schedule' ? '' : 'max-lg:hidden print:block'}>
            <ol className="relative before:absolute before:bottom-5 before:left-[86px] before:top-5 before:w-[3px] before:rounded-full before:bg-divider">
              {schedule.map((slot) => {
                const isNow = slotHour(slot.time_slot) === nowHour;
                const linked = todos.filter((t) => t.scheduled_slot === slot.time_slot && t.text.trim());
                return (
                  <li key={slot.id} data-item={slot.id} className={`relative flex items-start ${isNow || slot.id === wanted ? 'rounded-control bg-primary-tint' : ''}`}>
                    <label htmlFor={slot.id} className={`w-[70px] shrink-0 whitespace-nowrap py-3 text-right text-caption print:py-1.5 ${isNow ? 'font-bold text-primary-hover' : 'text-muted'}`}>{slotLabel(slot.time_slot)}</label>
                    <span
                      aria-hidden="true"
                      className={`relative mx-[10px] mt-[15px] h-3.5 w-3.5 shrink-0 rounded-full border-[3px] print:mt-2 ${
                        isNow ? 'border-surface bg-accent' : slot.activity || linked.length ? 'border-surface bg-primary' : 'border-surface bg-divider'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      {linked.map((t) => (
                        <p key={t.id} data-planned className={`px-2 pt-2.5 font-semibold print:pt-1 ${t.done ? 'text-muted line-through' : ''}`}>{t.text}</p>
                      ))}
                      <GrowText
                        id={slot.id}
                        value={slot.activity}
                        placeholder={linked.length ? tr('Add a note') : ''}
                        onText={(text) => updateSchedule(schedule.map((s) => (s.id === slot.id ? { ...s, activity: text } : s)))}
                        className={linked.length && !slot.activity ? 'print:hidden' : ''}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          </Panel>
        </div>
      </div>
    </PageFrame>
  );
};
