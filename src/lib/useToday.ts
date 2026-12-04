import { useEffect, useState } from 'react';
import { format } from '../i18n/date';

export const todayKey = () => format(new Date(), 'yyyy-MM-dd');

const isTyping = () => document.hasFocus() && document.activeElement?.matches('input, textarea, select');

/**
 * Today's date as yyyy-MM-dd, kept right when the app stays open past midnight.
 * While someone is typing it waits, so a page never changes under their hands.
 */
export function useToday(): string {
  const [today, setToday] = useState(todayKey);

  useEffect(() => {
    const check = () => setToday(todayKey());
    const tick = () => !isTyping() && check();
    const timer = setInterval(tick, 30_000);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    document.addEventListener('focusout', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
      document.removeEventListener('focusout', tick);
    };
  }, []);

  return today;
}
