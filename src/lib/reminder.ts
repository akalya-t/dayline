import { brandConfig, storageKey } from '../config/brand.config';

const TIME = storageKey('reminder_time');
const ENABLED = storageKey('reminder_enabled');

export const getReminder = () => ({
  time: localStorage.getItem(TIME) || '07:00',
  enabled: localStorage.getItem(ENABLED) !== 'false',
});

export function setReminder(next: { time?: string; enabled?: boolean }): void {
  if (next.time) localStorage.setItem(TIME, next.time);
  if (next.enabled !== undefined) localStorage.setItem(ENABLED, String(next.enabled));
}

export const alertsSupported = () => 'Notification' in window;
export const alertsAllowed = () => alertsSupported() && Notification.permission === 'granted';

/** System notification, for when Dayline is open behind other windows. False when not possible. */
export async function notify(body: string): Promise<boolean> {
  if (!alertsAllowed()) return false;
  const options = { body, icon: '/icon-192.png', tag: 'plan-day', data: { path: '/daily' } };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification(brandConfig.appName, options);
    else new Notification(brandConfig.appName, options);
    return true;
  } catch (err) {
    console.warn('Could not show the reminder:', err);
    return false;
  }
}
