import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { brandConfig } from '../config/brand.config';
import { Panel } from './ui';
import { tr } from '../i18n/tr';

interface StartGuideProps {
  goal: string;
  todoCount: number;
  hasHour: boolean;
  onGoal: (goal: string) => void;
  onAddTodo: () => void;
  onClose: () => void;
}

/** Three small steps for someone's first day. Each ticks itself off. */
export const StartGuide: React.FC<StartGuideProps> = ({ goal, todoCount, hasHour, onGoal, onAddTodo, onClose }) => {
  const [draft, setDraft] = useState('');
  const steps = [
    {
      title: tr('Write one goal for today'),
      done: Boolean(goal.trim()),
      body: (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) onGoal(draft.trim());
          }}
          className="flex flex-wrap gap-2"
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={tr('Goal for today')} placeholder={tr('Send the quote before 5 PM')} className="field min-w-0 flex-1 basis-56" />
          <button type="submit" disabled={!draft.trim()} className="btn btn-primary">{tr('Save goal')}</button>
        </form>
      ),
    },
    {
      title: tr('Add your first to-do'),
      done: todoCount > 0,
      body: <button type="button" onClick={onAddTodo} className="btn btn-quiet">{tr('Add a to-do')}</button>,
    },
    {
      title: tr('Plan one hour'),
      done: hasHour,
      body: <Link to="/daily?at=schedule" className="btn btn-quiet">{tr('Open the schedule')}</Link>,
    },
  ];
  const finished = steps.every((s) => s.done);
  const current = steps.findIndex((s) => !s.done);

  return (
    <Panel
      title={finished ? tr('Your first day is planned') : tr('Start with {0}', brandConfig.appName)}
      hint={finished ? tr('Come back tonight and tick off what you finished.') : tr('Three small steps. Everything saves by itself.')}
      className="no-print"
      actions={<button type="button" onClick={onClose} className="btn btn-icon" aria-label={tr('Close the starting guide')}><X className="h-5 w-5" /></button>}
    >
      <ol className="divide-y divide-divider">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3 py-3">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-heading text-label font-bold ${step.done ? 'bg-primary text-surface' : 'bg-primary-tint text-primary-hover'}`}>
              {step.done ? <Check className="h-4 w-4" strokeWidth={3} aria-label={tr('Done')} /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`py-0.5 font-semibold ${step.done ? 'text-muted line-through' : ''}`}>{step.title}</p>
              {i === current && <div className="mt-2">{step.body}</div>}
            </div>
          </li>
        ))}
      </ol>
      {finished && <button type="button" onClick={onClose} className="btn btn-primary mt-2">{tr('Done')}</button>}
    </Panel>
  );
};
