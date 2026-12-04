import React, { useEffect, useState } from 'react';
import { slotLabel } from '../lib/formatters';
import type { DailySchedule } from '../types/database';
import { tr, trn } from '../i18n/tr';

const START = 6;
const END = 22;
const W = 1000;
const BASE = 96;
const RISE = 62;

const at = (hour: number) => (hour - START) / (END - START);
const x = (p: number) => 24 + p * (W - 48);
/** A day-long curve: low in the morning, high at midday, low at night. */
const y = (p: number) => BASE - RISE * Math.pow(Math.sin(Math.PI * p), 2);

const pathTo = (end: number) =>
  Array.from({ length: 81 }, (_, i) => {
    const p = (i / 80) * end;
    return `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(p).toFixed(1)}`;
  }).join('');

/** Dayline's signature: today as one line, with planned hours on it and "now" moving along. */
export const DayLine: React.FC<{ schedule: DailySchedule[] }> = ({ schedule }) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const p = Math.min(1, Math.max(0, at(now.getHours() + now.getMinutes() / 60)));
  const planned = schedule.map((s, i) => ({ ...s, hour: START + i })).filter((s) => s.activity.trim());
  const next = planned.find((s) => s.hour >= now.getHours());
  const summary = planned.length
    ? trn(planned.length, '{0} planned hour today.', '{0} planned hours today.') + (next ? ` ${tr('Next: {0} at {1}.', next.activity, slotLabel(next.time_slot))}` : '')
    : tr('No hours planned yet.');

  return (
    <figure className="print-keep">
      <svg viewBox={`0 0 ${W} 140`} className="hidden w-full sm:block" role="img" aria-label={summary}>
        <path d={pathTo(1)} className="fill-none stroke-divider" strokeWidth="5" strokeLinecap="round" />
        <path d={pathTo(p)} className="fill-none stroke-primary" strokeWidth="5" strokeLinecap="round" />
        {planned.map((s) => {
          const q = at(s.hour + 0.5);
          return (
            <circle key={s.time_slot} cx={x(q)} cy={y(q)} r="9" strokeWidth="4" className={q <= p ? 'fill-primary stroke-surface' : 'fill-surface stroke-primary'}>
              <title>{`${slotLabel(s.time_slot)}: ${s.activity}`}</title>
            </circle>
          );
        })}
        <circle cx={x(p)} cy={y(p)} r="12" strokeWidth="5" className="fill-accent stroke-surface" />
        {[6, 9, 12, 15, 18, 21].map((h) => (
          <text key={h} x={x(at(h))} y="134" textAnchor={h === 6 ? 'start' : 'middle'} className="fill-muted font-body" fontSize="15">
            {slotLabel(h === 12 ? 'Noon' : h < 12 ? `${h} AM` : `${h - 12} PM`)}
          </text>
        ))}
      </svg>
      <svg viewBox="0 0 360 120" className="w-full sm:hidden" role="img" aria-label={summary}>
        <g transform="scale(0.36 0.8)">
          <path d={pathTo(1)} className="fill-none stroke-divider" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path d={pathTo(p)} className="fill-none stroke-primary" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </g>
        {planned.map((s) => {
          const q = at(s.hour + 0.5);
          return <circle key={s.time_slot} cx={x(q) * 0.36} cy={y(q) * 0.8} r="5" strokeWidth="2.5" className={q <= p ? 'fill-primary stroke-surface' : 'fill-surface stroke-primary'} />;
        })}
        <circle cx={x(p) * 0.36} cy={y(p) * 0.8} r="8" strokeWidth="3" className="fill-accent stroke-surface" />
        {[6, 12, 18].map((h) => (
          <text key={h} x={x(at(h)) * 0.36} y="108" textAnchor={h === 6 ? 'start' : 'middle'} className="fill-muted font-body" fontSize="13">
            {slotLabel(h === 12 ? 'Noon' : h < 12 ? `${h} AM` : `${h - 12} PM`)}
          </text>
        ))}
      </svg>
      <figcaption className="mt-2 text-label text-muted">{summary}</figcaption>
    </figure>
  );
};
