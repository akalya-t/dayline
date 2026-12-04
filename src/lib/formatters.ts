import { differenceInCalendarDays, isValid, parseISO } from 'date-fns';
import { tr, trn } from '../i18n/tr';

export function formatINR(amount: number | null | undefined): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0);
}

export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h ? tr('{0}h', h) : '', m || !h ? tr('{0}m', m) : ''].filter(Boolean).join(' ');
}

/** Whole calendar days until a date. Negative once it has passed, null without a valid date. */
export function daysUntil(date: string | null | undefined): number | null {
  if (!date) return null;
  const parsed = parseISO(date);
  return isValid(parsed) ? differenceInCalendarDays(parsed, new Date()) : null;
}

export function describeDays(days: number): string {
  if (days === 0) return tr('Due today');
  const n = Math.abs(days);
  return days < 0 ? trn(n, '{0} day late', '{0} days late') : trn(n, '{0} day left', '{0} days left');
}

/** An hour as people read it. The stored value ('6 AM') never changes. */
export const slotLabel = (slot: string) => tr(slot);

/** Names kept in English here. Wrap them in tr() when showing them. */
export const CATEGORIES: Record<string, string> = {
  strategy: 'Strategy',
  sales: 'Sales',
  systems: 'Systems',
  operations: 'Operations',
};

export const DURATIONS = [15, 30, 45, 60, 90, 120];

export const GOAL_STATUS = ['Not started', 'In progress', 'Done'] as const;

const csvCell = (value: unknown) => {
  const text = String(value ?? '');
  // A leading = + - @ would run as a formula in a spreadsheet.
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

export function downloadFile(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(name: string, header: string[], rows: unknown[][]): void {
  // The byte order mark makes Excel read Tamil text correctly.
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  downloadFile(name, `﻿${csv}`, 'text/csv;charset=utf-8');
}
