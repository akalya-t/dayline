import {
  Briefcase, CalendarDays, CalendarRange, Megaphone, Settings, ShieldCheck, Sparkles, Sun, Target,
  type LucideIcon,
} from 'lucide-react';
import type { Dictionary } from '../../i18n/translations';

export interface NavItem {
  path: string;
  key: keyof Dictionary['nav'];
  icon: LucideIcon;
}

export const DAY_NAV: NavItem[] = [
  { path: '/', key: 'dashboard', icon: Sun },
  { path: '/daily', key: 'dailyPlanner', icon: CalendarDays },
  { path: '/monthly', key: 'monthlyReview', icon: CalendarRange },
];

export const WORK_NAV: NavItem[] = [
  { path: '/goals', key: 'goalTracker', icon: Target },
  { path: '/smart-goals', key: 'smartGoals', icon: Sparkles },
  { path: '/promotion', key: 'promotionPlans', icon: Megaphone },
  { path: '/management', key: 'managementSystems', icon: Briefcase },
];

export const SETTINGS_NAV: NavItem = { path: '/settings', key: 'profileSettings', icon: Settings };
export const ADMIN_NAV: NavItem = { path: '/admin', key: 'adminPanel', icon: ShieldCheck };

export const ALL_NAV = [...DAY_NAV, ...WORK_NAV, SETTINGS_NAV, ADMIN_NAV];
