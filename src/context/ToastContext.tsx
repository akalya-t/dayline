import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { tr } from '../i18n/tr';

interface ToastOptions {
  tone?: 'success' | 'danger';
  undo?: () => Promise<void>;
  action?: { label: string; run: () => void };
}
type Show = (text: string, options?: ToastOptions) => void;
interface Toast extends ToastOptions {
  id: number;
  text: string;
}

const ToastContext = createContext<Show | undefined>(undefined);

/** One message at a time, fixed near the bottom of the screen, with optional Undo. */
export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toast, setToast] = useState<Toast | null>(null);
  const [held, setHeld] = useState(false);
  const nextId = useRef(0);

  const show = useCallback<Show>((text, options) => {
    setHeld(false);
    setToast({ id: ++nextId.current, text, ...options });
  }, []);

  useEffect(() => {
    if (!toast || held) return;
    const timer = setTimeout(() => setToast(null), toast.undo || toast.action ? 8000 : 5000);
    return () => clearTimeout(timer);
  }, [toast, held]);

  const runUndo = async () => {
    const undo = toast?.undo;
    setToast(null);
    try {
      await undo?.();
      show(tr('Restored.'));
    } catch (err) {
      console.error('Undo failed:', err);
      show(tr('That could not be restored. Try again.'), { tone: 'danger', undo });
    }
  };

  const Icon = toast?.tone === 'danger' ? AlertTriangle : CheckCircle2;
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        data-toast
        className="no-print pointer-events-none fixed inset-x-4 bottom-[calc(72px+env(safe-area-inset-bottom,0px))] z-50 flex justify-center md:bottom-6"
      >
        {toast && (
          <div
            key={toast.id}
            onMouseEnter={() => setHeld(true)}
            onMouseLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
            className="pointer-events-auto flex max-w-lg animate-rise items-center gap-2 rounded-control bg-ink py-1 pl-4 pr-1 text-label text-surface shadow-float"
          >
            <Icon className={`h-5 w-5 shrink-0 ${toast.tone === 'danger' ? 'text-accent' : 'text-surface'}`} />
            <span className="min-w-0 py-2">{toast.text}</span>
            {toast.undo && (
              <button type="button" onClick={() => void runUndo()} className="btn px-3 text-accent underline underline-offset-4">
                {tr('Undo')}
              </button>
            )}
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  setToast(null);
                  toast.action?.run();
                }}
                className="btn whitespace-nowrap px-3 text-accent underline underline-offset-4"
              >
                {toast.action.label}
              </button>
            )}
            <button type="button" onClick={() => setToast(null)} className="btn h-11 w-11 shrink-0 px-0" aria-label={tr('Dismiss message')}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): Show {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used within a ToastProvider');
  return show;
}
