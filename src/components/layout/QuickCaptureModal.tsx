import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { addDays, isValid, parseISO } from 'date-fns';
import { format } from '../../i18n/date';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_TIME_SLOTS, quickAddTodoToDay } from '../../lib/dataService';
import { settleSaves } from '../../lib/autosave';
import { CATEGORIES, DURATIONS, formatMinutes, slotLabel } from '../../lib/formatters';
import { useToday } from '../../lib/useToday';
import { DateInput } from '../fields';
import { Notice } from '../ui';
import { tr } from '../../i18n/tr';

const isDate = (value: string | null): value is string => Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value)));

export const QuickCaptureModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const today = useToday();
  const tomorrow = format(addDays(parseISO(today), 1), 'yyyy-MM-dd');
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Starts on the day being viewed in the planner.
  const [date, setDate] = useState(() => {
    const viewed = pathname === '/daily' ? new URLSearchParams(search).get('date') : null;
    return isDate(viewed) ? viewed : today;
  });
  const [picking, setPicking] = useState(date !== today && date !== tomorrow);
  const [slot, setSlot] = useState('');
  const [text, setText] = useState('');
  const [minutes, setMinutes] = useState<number | null>(30);
  const [category, setCategory] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  // Native dialog: focus trap, Escape and background inertness come from the browser.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const dayName = date === today ? tr('today') : date === tomorrow ? tr('tomorrow') : format(parseISO(date), 'EEE d MMM');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !user || busy) return;
    setBusy(true);
    try {
      await settleSaves();
      await quickAddTodoToDay(user.id, date, text.trim(), { estimated_minutes: minutes, category, scheduled_slot: slot || null });
      window.dispatchEvent(new CustomEvent('todo_captured', { detail: { date } }));
      setMessage({ tone: 'success', text: slot ? tr('Added “{0}” to {1} at {2}.', text.trim(), dayName, slotLabel(slot)) : tr('Added “{0}” to {1}.', text.trim(), dayName) });
      setText('');
      setSlot('');
      document.getElementById('capture-text')?.focus();
    } catch (err) {
      console.error('Could not add the task:', err);
      setMessage({ tone: 'danger', text: tr('The task was not added. Try again.') });
    } finally {
      setBusy(false);
    }
  };

  const pill = (active: boolean) =>
    `btn px-3 ${active ? 'border border-primary bg-primary-tint text-primary-hover' : 'btn-quiet'}`;
  const day = (label: string, value: string) => (
    <button type="button" aria-pressed={!picking && date === value} onClick={() => { setDate(value); setPicking(false); }} className={pill(!picking && date === value)}>
      {label}
    </button>
  );

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && dialogRef.current?.close()}
      aria-labelledby="capture-title"
      className="m-auto w-full max-w-lg rounded-panel border border-divider bg-surface p-0 text-ink shadow-float backdrop:bg-ink/40 max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none"
    >
      <form onSubmit={submit} className="space-y-4 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="capture-title" className="text-heading">{tr('Add a task')}</h2>
            <p className="text-label text-muted">{format(parseISO(date), 'EEEE, d MMMM')}</p>
          </div>
          <button type="button" onClick={() => dialogRef.current?.close()} className="btn btn-icon -mr-2 -mt-1" aria-label={tr('Close')}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {message && <Notice tone={message.tone}>{message.text}</Notice>}

        <div>
          <label htmlFor="capture-text" className="label">{tr('What needs doing?')}</label>
          <input id="capture-text" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={tr('Call the supplier')} className="field" />
        </div>

        <fieldset>
          <legend className="label">{tr('Day')}</legend>
          <div className="grid grid-cols-3 gap-2">
            {day(tr('Today'), today)}
            {day(tr('Tomorrow'), tomorrow)}
            <button type="button" aria-pressed={picking} onClick={() => setPicking(true)} className={pill(picking)}>{tr('Pick a date')}</button>
          </div>
          {picking && (
            <DateInput label={tr('Date')} value={date} onDate={(d) => isDate(d) && setDate(d)} className="mt-2" />
          )}
        </fieldset>

        <div>
          <label htmlFor="capture-slot" className="label">{tr('Hour (optional)')}</label>
          <select id="capture-slot" value={slot} onChange={(e) => setSlot(e.target.value)} className="field">
            <option value="">{tr('No hour')}</option>
            {DEFAULT_TIME_SLOTS.map((s) => <option key={s} value={s}>{slotLabel(s)}</option>)}
          </select>
        </div>

        <fieldset>
          <legend className="label">{tr('Time needed')}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {DURATIONS.map((m) => (
              <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(minutes === m ? null : m)} className={pill(minutes === m)}>
                {formatMinutes(m)}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">{tr('Category')}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(CATEGORIES).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(category === id ? null : id)} className={pill(category === id)}>
                {tr(label)}
              </button>
            ))}
          </div>
        </fieldset>

        <button type="submit" disabled={!text.trim() || busy} className="btn btn-primary w-full">
          {busy ? tr('Adding') : tr('Add to {0}', dayName)}
        </button>
      </form>
    </dialog>
  );
};
