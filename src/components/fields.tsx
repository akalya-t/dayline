import React, { useState } from 'react';
import { isValid, parseISO } from 'date-fns';
import { format } from '../i18n/date';
import { Eye, EyeOff } from 'lucide-react';
import { tr } from '../i18n/tr';

interface DateInputProps {
  value: string | null;
  label: string;
  onDate: (value: string | null) => void;
  bare?: boolean;
  className?: string;
}

/**
 * The browser's own date field, so the calendar and keyboard work as people expect.
 * On computers it reads "2 Dec 2026" until touched, because 12/02/2026 means different
 * days to different people. Phones already show dates in the phone's own format.
 */
export const DateInput: React.FC<DateInputProps> = ({ value, label, onDate, bare, className = '' }) => {
  const parsed = value ? parseISO(value) : null;
  return (
    <span className={`date-input relative block ${className}`}>
      <input type="date" value={value ?? ''} aria-label={label} onChange={(e) => onDate(e.target.value || null)} className={bare ? 'field-bare' : 'field'} />
      <span aria-hidden="true" className={`date-text ${bare ? 'left-2' : 'left-3'} ${parsed ? '' : 'text-muted'}`}>
        {parsed && isValid(parsed) ? format(parsed, 'd MMM yyyy') : tr('No date')}
      </span>
    </span>
  );
};

interface MoneyInputProps {
  value: number;
  label: string;
  onAmount: (value: number) => void;
  id?: string;
  className?: string;
}

const grouped = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

const readAmount = (text: string) => parseFloat(text.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')) || 0;

/**
 * Rupees with Indian grouping (₹ 1,50,000). While typing it shows exactly what was typed,
 * so the cursor and selection never move, and tidies up when the field is left.
 */
export const MoneyInput: React.FC<MoneyInputProps> = ({ value, label, onAmount, id, className = 'field' }) => {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      id={id}
      inputMode="decimal"
      autoComplete="off"
      aria-label={label}
      placeholder="₹ 0"
      value={draft ?? (value ? `₹ ${grouped.format(value)}` : '')}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        setDraft(e.target.value);
        onAmount(readAmount(e.target.value));
      }}
      className={className}
    />
  );
};

export const PasswordInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={shown ? 'text' : 'password'} className="field pr-12" />
      <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={tr('Show password')} className="absolute right-0 top-0 flex h-full w-11 min-h-[44px] items-center justify-center rounded-control text-muted hover:text-primary-hover">
        {shown ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
};
