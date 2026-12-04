import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addMonths, getDaysInMonth, parseISO, subMonths } from 'date-fns';
import { format } from '../i18n/date';
import { ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageFrame } from '../components/layout/PageFrame';
import { MoneyInput } from '../components/fields';
import { Panel } from '../components/ui';
import { token } from '../config/brand.config';
import { useAuth } from '../context/AuthContext';
import { useAutosave } from '../context/AutosaveContext';
import { useToast } from '../context/ToastContext';
import { countTicks, getMonthlyReview, saveMonthlyReview } from '../lib/dataService';
import { settleSaves } from '../lib/autosave';
import { LoadState, useLoad } from '../lib/useLoad';
import { useToday } from '../lib/useToday';
import type { MonthlyReview } from '../types/database';
import { tr } from '../i18n/tr';

const BUCKETS = [
  { key: 'hours_goal_planning', note: 'goal_planning', label: 'Goal planning', short: 'Planning' },
  { key: 'hours_implementation', note: 'implementation', label: 'Implementation', short: 'Doing' },
  { key: 'hours_review', note: 'review', label: 'Review', short: 'Review' },
  { key: 'hours_innovation', note: 'innovation', label: 'Innovation', short: 'New ideas' },
  { key: 'hours_solution', note: 'solution', label: 'Solving problems', short: 'Solving' },
] as const;

const positive = (value: string) => Math.max(0, parseFloat(value) || 0);

export const MonthlyReviewPage: React.FC = () => {
  const { user, profile } = useAuth();
  const { triggerSave } = useAutosave();
  const userId = user!.id;
  const [params, setParams] = useSearchParams();
  const today = useToday();
  const thisMonth = today.slice(0, 7);
  const [allDays, setAllDays] = useState(false);
  const auditRef = useRef<HTMLDivElement>(null);
  const asked = params.get('month') ?? '';
  const month = parseISO(`${/^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : thisMonth}-01`);
  const setMonth = (next: Date) => {
    const key = format(next, 'yyyy-MM');
    setParams(key === thisMonth ? {} : { month: key }, { replace: true });
  };
  const [review, setReview] = useState<MonthlyReview | null>(null);
  const [goalFromLast, setGoalFromLast] = useState('');
  const flash = useToast();

  const y = month.getFullYear();
  const m = month.getMonth() + 1;

  const { ready, failed, reload } = useLoad(`${userId}:${y}-${m}`, async () => {
    const prior = subMonths(month, 1);
    const [data, last] = await Promise.all([
      getMonthlyReview(userId, y, m),
      getMonthlyReview(userId, prior.getFullYear(), prior.getMonth() + 1),
    ]);
    return () => {
      setReview({ ...data, progress_last_month: data.progress_last_month || last.progress_this_month });
      setGoalFromLast(last.next_month_goal.trim());
    };
  });

  useEffect(() => {
    const box = auditRef.current;
    const row = box?.querySelector<HTMLElement>('[aria-current="date"]');
    if (ready && box && row) box.scrollTop = Math.max(0, row.offsetTop - 132);
  }, [ready]);

  if (!ready || !review) {
    return <PageFrame title={tr('Monthly review')}><LoadState failed={failed} reload={reload} label={tr('Opening the month')} /></PageFrame>;
  }

  const update = (updates: Partial<MonthlyReview>) => {
    const next = { ...review, ...updates };
    setReview(next);
    triggerSave(`month:${next.id}`, () => saveMonthlyReview(userId, next));
  };

  const toggle = (day: number, slot: number) => {
    const row = [...(review.time_audit[day] ?? [false, false, false, false])];
    row[slot] = !row[slot];
    update({ time_audit: { ...review.time_audit, [day]: row } });
  };

  const copyForward = async () => {
    if (!review.next_month_goal.trim()) return flash(tr('Write next month’s goal first.'));
    const next = addMonths(month, 1);
    await settleSaves();
    const target = await getMonthlyReview(userId, next.getFullYear(), next.getMonth() + 1);
    const before = target.progress_last_month.trim();
    // Add to what is there. Copying must never replace someone's own words.
    const combined = before ? `${target.progress_last_month.trimEnd()}\n${review.next_month_goal}` : review.next_month_goal;
    if (before.includes(review.next_month_goal.trim())) return flash(tr('Already copied.'));
    await saveMonthlyReview(userId, { ...target, progress_last_month: combined });
    flash(tr('Copied to {0}, under “Progress from last month”.', format(next, 'MMMM yyyy')));
  };

  const days = getDaysInMonth(month);
  const ticks = countTicks(review);
  const currentDay = format(month, 'yyyy-MM') === thisMonth ? Number(today.slice(8)) : 0;
  // Phones start with the seven days that end today, or the first week of another month.
  const lastShown = Math.max(7, currentDay);
  const onPhone = (day: number) => allDays || (day <= lastShown && day > lastShown - 7);
  const slots = profile?.time_audit_labels ?? [];
  const chart = BUCKETS.map((b) => ({ name: tr(b.short), fullName: tr(b.label), hours: Number(review[b.key]) || 0 }));
  const total = chart.reduce((n, c) => n + c.hours, 0);

  const area = (key: 'results' | 'progress_this_month' | 'progress_last_month' | 'next_month_goal', label: string, placeholder: string, rows = 4) => (
    <textarea rows={rows} aria-label={label} value={review[key]} placeholder={placeholder} onChange={(e) => update({ [key]: e.target.value })} className="field" />
  );

  return (
    <PageFrame title={tr('Monthly review')} subtitle={format(month, 'MMMM yyyy')}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-label text-muted">{tr('{0} of {1} time slots ticked', ticks, days * 4)}</p>
            <h2 className="text-display font-extrabold">{format(month, 'MMMM yyyy')}</h2>
            {goalFromLast && <p className="mt-1 max-w-2xl whitespace-pre-line"><span className="text-muted">{tr('This month’s goal:')}{' '}</span>{goalFromLast}</p>}
          </div>
          <div className="no-print flex gap-2">
            <button type="button" onClick={() => setMonth(subMonths(month, 1))} className="btn btn-quiet w-11 px-0" aria-label={tr('Previous month')}><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" onClick={() => setMonth(addMonths(month, 1))} className="btn btn-quiet w-11 px-0" aria-label={tr('Next month')}><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.35fr]">
          <Panel title={tr('Time audit')} hint={tr('Tick each slot you used well.')}>
            <div ref={auditRef} className="relative overflow-y-auto print-flow lg:max-h-[560px]">
              <table className="w-full table-fixed text-center">
                <thead className="sticky top-0 z-10 bg-surface">
                  <tr>
                    <th scope="col" className="w-14 pb-2 text-left text-caption font-semibold text-muted">{tr('Day')}</th>
                    {[0, 1, 2, 3].map((i) => (
                      <th key={i} scope="col" title={slots[i] && tr(slots[i])} className="px-1 pb-2 text-micro font-semibold leading-tight text-muted">
                        {tr(slots[i] || tr('Slot {0}', i + 1)).split(/[(:]/)[0].trim()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: days }, (_, i) => i + 1).map((day) => {
                    const weekday = format(new Date(y, m - 1, day), 'EEE');
                    return (
                      <tr key={day} aria-current={day === currentDay ? 'date' : undefined} className={`border-t border-divider ${day === currentDay ? 'bg-primary-tint' : ''} ${onPhone(day) ? '' : 'max-lg:hidden print:table-row'}`}>
                        <th scope="row" className="text-left text-label font-semibold">{day} <span className="text-micro font-normal text-muted">{weekday}</span></th>
                        {[0, 1, 2, 3].map((slot) => {
                          const on = Boolean(review.time_audit[day]?.[slot]);
                          return (
                            <td key={slot} className="p-0">
                              <button type="button" role="checkbox" aria-checked={on} aria-label={tr('Day {0}, {1}', day, slots[slot] ? tr(slots[slot]) : tr('Slot {0}', slot + 1))} onClick={() => toggle(day, slot)} className="group flex h-11 w-full items-center justify-center print:h-5">
                                <span className={`h-5 w-full max-w-[44px] rounded-mark border transition-colors duration-quick print:h-3 ${on ? 'border-primary bg-primary' : 'border-muted/50 bg-surface group-hover:border-primary'}`} />
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <button type="button" onClick={() => setAllDays(!allDays)} className="btn btn-text no-print mt-2 w-full lg:hidden">
              {allDays ? tr('Show one week') : tr('Show all {0} days', days)}
            </button>
          </Panel>

          <Panel title={tr('Where your hours went')} hint={tr('{0} hours in total', total)}>
            <div className="h-52" role="img" aria-label={chart.map((c) => tr('{0}: {1} hours', c.fullName, c.hours)).join(', ')}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 20, right: 0, left: 0, bottom: 0 }} accessibilityLayer={false}>
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: token('muted') }} interval={0} tickLine={false} axisLine={{ stroke: token('divider') }} />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: token('primary-tint') }}
                    contentStyle={{ background: token('surface'), border: `1px solid ${token('divider')}`, borderRadius: 8, fontSize: 13 }}
                    itemStyle={{ color: token('ink') }}
                    labelFormatter={(_, p) => p?.[0]?.payload.fullName ?? ''}
                    formatter={(v) => [tr('{0} hours', String(v)), '']}
                    separator=""
                  />
                  <Bar dataKey="hours" fill={token('primary')} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                    <LabelList dataKey="hours" position="top" fontSize={13} fontWeight={600} fill={token('ink')} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 divide-y divide-divider">
              {BUCKETS.map((b) => (
                <div key={b.key} className="grid grid-cols-[1fr_104px] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[140px_104px_1fr]">
                  <label htmlFor={b.key} className="text-label font-semibold">{tr(b.label)}</label>
                  <div className="relative">
                    <input id={b.key} type="number" min="0" step="0.5" inputMode="decimal" value={review[b.key] || ''} placeholder="0" onChange={(e) => update({ [b.key]: positive(e.target.value) })} className="field pr-8 text-right" />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-label text-muted">{tr('h')}</span>
                  </div>
                  <input value={review.notes[b.note] ?? ''} aria-label={tr('Notes on {0}', tr(b.label))} placeholder={tr('Notes')} onChange={(e) => update({ notes: { ...review.notes, [b.note]: e.target.value } })} className="field col-span-2 sm:col-span-1" />
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Panel title={tr('Results of the month')}>{area('results', tr('Results of the month'), tr('What you finished, won or fixed'), 5)}</Panel>
          <Panel title={tr('Salary for the results')} hint={tr('What was this month’s work worth?')}>
            <MoneyInput label={tr('Salary for the results in rupees')} value={Number(review.salary_for_results) || 0} onAmount={(n) => update({ salary_for_results: n })} className="field font-heading text-heading font-bold" />
          </Panel>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-3">
          <Panel title={tr('Progress from last month')}>{area('progress_last_month', tr('Progress from last month'), tr('Carried over from last month'))}</Panel>
          <Panel title={tr('Progress this month')}>{area('progress_this_month', tr('Progress this month'), tr('How far you got'))}</Panel>
          <Panel title={tr('Next month’s goal')} actions={<button type="button" onClick={() => void copyForward().catch(() => flash(tr('That did not save. Try again.'), { tone: 'danger' }))} className="btn btn-text"><Copy className="h-4 w-4" />{' '}{tr('Copy forward')}</button>}>
            {area('next_month_goal', tr('Next month’s goal'), tr('The main thing for next month'))}
          </Panel>
        </div>
      </div>
    </PageFrame>
  );
};
