import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from '../i18n/date';
import { storageKey } from '../config/brand.config';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getDailyPage } from '../lib/dataService';
import { getReminder, notify } from '../lib/reminder';
import { todayKey } from '../lib/useToday';
import { tr } from '../i18n/tr';

/** Once a day, at or after the chosen time, asks for a plan if today is still empty. */
export const PlanningReminder: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    const key = storageKey(`${userId}_reminded`);
    let busy = false;

    const check = async () => {
      const { enabled, time } = getReminder();
      const today = todayKey();
      if (busy || !enabled || format(new Date(), 'HH:mm') < time || localStorage.getItem(key) === today) return;
      busy = true;
      try {
        const { page, todos } = await getDailyPage(userId, today);
        localStorage.setItem(key, today);
        const planned = todos.some((t) => t.text.trim()) || page.priorities.some((p) => p.trim()) || page.goal_for_day.trim();
        if (planned) return;
        const text = tr('Time to plan your day.');
        if (document.visibilityState === 'hidden' && (await notify(text))) return;
        toast(text, { action: { label: tr('Open planner'), run: () => navigate('/daily') } });
      } catch (err) {
        console.warn('Could not check the reminder:', err);
      } finally {
        busy = false;
      }
    };

    void check();
    const timer = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [userId, toast, navigate]);

  return null;
};
