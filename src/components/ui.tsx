import React from 'react';
import { AlertTriangle, Check, CheckCircle2, Clock, Info } from 'lucide-react';

export const Loading: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex flex-col items-center gap-4 py-24 text-label text-muted" role="status">
    <svg viewBox="0 0 64 32" className="w-16" aria-hidden="true">
      <path d="M4 26C20 26 22 8 32 8s12 18 28 18" fill="none" strokeWidth="4" strokeLinecap="round" className="animate-pulse stroke-primary" />
    </svg>
    {label}
  </div>
);

type Tone = 'info' | 'success' | 'warning' | 'danger';
const NOTICE: Record<Tone, [string, React.ComponentType<{ className?: string }>, string]> = {
  info: ['bg-primary-tint', Info, 'text-primary'],
  success: ['bg-success/10', CheckCircle2, 'text-success'],
  warning: ['bg-warning/15', Clock, 'text-ink'],
  danger: ['bg-danger/10', AlertTriangle, 'text-danger'],
};

export const Notice: React.FC<{ tone?: Tone; children: React.ReactNode; actions?: React.ReactNode }> = ({ tone = 'success', children, actions }) => {
  const [bg, Icon, color] = NOTICE[tone];
  return (
    <div className={`no-print flex animate-rise flex-wrap items-center gap-3 rounded-control px-4 py-3 text-label text-ink ${bg}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon className={`h-5 w-5 shrink-0 ${color}`} />
      <div className="min-w-0 flex-1">{children}</div>
      {actions}
    </div>
  );
};

/** Coloured status with an icon and a word. Text stays ink so contrast holds on every tone. */
export const StatusChip: React.FC<{ tone: Tone | 'neutral'; children: React.ReactNode }> = ({ tone, children }) => {
  if (tone === 'neutral') return <span className="chip bg-canvas">{children}</span>;
  const [bg, Icon, color] = NOTICE[tone];
  return (
    <span className={`chip ${bg}`}>
      <Icon className={`h-4 w-4 ${color}`} />
      {children}
    </span>
  );
};

interface PanelProps {
  title?: React.ReactNode;
  hint?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  id?: string;
  children: React.ReactNode;
}

export const Panel: React.FC<PanelProps> = ({ title, hint, actions, className = '', id, children }) => (
  <section id={id} className={`panel min-w-0 p-4 sm:p-6 ${className}`}>
    {(title || actions) && (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-title">{title}</h2>
          {hint && <p className="mt-0.5 text-caption text-muted">{hint}</p>}
        </div>
        {actions && <div className="no-print -my-2 flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    )}
    {children}
  </section>
);

export const Empty: React.FC<{ children: React.ReactNode; action?: React.ReactNode }> = ({ children, action }) => (
  <div className="flex flex-col items-start gap-3 py-4 text-body text-muted">
    <p>{children}</p>
    {action}
  </div>
);

interface CheckProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  className?: string;
}

/** 44px hit area around a 22px box. */
export const Check44: React.FC<CheckProps> = ({ checked, onChange, label, className = '' }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className={`group flex h-11 w-11 shrink-0 items-center justify-center rounded-control ${className}`}
  >
    <span
      className={`flex h-[22px] w-[22px] items-center justify-center rounded-mark border-2 transition-colors duration-quick ${
        checked ? 'border-primary bg-primary text-surface' : 'border-muted/70 bg-surface group-hover:border-primary'
      }`}
    >
      {checked && <Check className="h-4 w-4" strokeWidth={3} />}
    </span>
  </button>
);

export const ProgressBar: React.FC<{ value: number; label: string }> = ({ value, label }) => (
  <div className="h-2 w-full overflow-hidden rounded-full bg-divider" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
    <div className="h-full rounded-full bg-primary transition-[width] duration-calm ease-settle" style={{ width: `${value}%` }} />
  </div>
);
