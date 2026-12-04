import React, { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { CalendarDays, LogOut, Megaphone, Menu, Plus, Search, Sun, Target, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { isDemoMode } from '../../lib/supabase';
import { DEMO_USERS } from '../../lib/demoUsers';
import { ADMIN_NAV, DAY_NAV, SETTINGS_NAV, WORK_NAV } from './navigation';
import { tr } from '../../i18n/tr';

const TABS = [
  { path: '/', key: 'home', icon: Sun },
  { path: '/daily', key: 'daily', icon: CalendarDays },
  { path: '/goals', key: 'goals', icon: Target },
  { path: '/promotion', key: 'plans', icon: Megaphone },
] as const;

const tabClass = (active: boolean) =>
  `relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-micro transition-colors duration-quick ${
    active
      ? 'font-semibold text-primary before:absolute before:top-0 before:h-[3px] before:w-10 before:rounded-full before:bg-primary'
      : 'font-medium text-muted'
  }`;

export const MobileNav: React.FC<{ onOpenQuickCapture: () => void; onOpenSearch: () => void }> = ({ onOpenQuickCapture, onOpenSearch }) => {
  const [open, setOpen] = useState(false);
  const { profile, user, isAdmin, logout, switchDemoUser } = useAuth();
  const { t } = useLanguage();
  const sheetRef = useRef<HTMLDialogElement>(null);
  // Closing the dialog itself hands focus back to the More button.
  const close = () => sheetRef.current?.close();

  useEffect(() => {
    const sheet = sheetRef.current;
    if (open && sheet && !sheet.open) sheet.showModal();
  }, [open]);

  const extra = [DAY_NAV[2], WORK_NAV[1], WORK_NAV[3], SETTINGS_NAV, ...(isAdmin ? [ADMIN_NAV] : [])];

  return (
    <>
      {open && (
        <dialog
          ref={sheetRef}
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === sheetRef.current && close()}
          aria-label={t.nav.more}
          className="no-print m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-panel bg-surface p-0 text-ink shadow-float backdrop:bg-ink/40"
        >
          <div className="p-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' }}>
            <div className="mb-2 flex items-center justify-between">
              <div className="min-w-0">
                <p className="truncate font-heading text-title font-bold">{profile?.name || user?.name}</p>
                <p className="truncate text-caption text-muted">{profile?.business_name || user?.email}</p>
              </div>
              <button type="button" autoFocus onClick={close} className="btn btn-icon" aria-label={tr('Close menu')}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <button type="button" onClick={() => { close(); onOpenQuickCapture(); }} className="btn btn-primary mb-2 w-full">
              <Plus className="h-5 w-5" /> {t.nav.quickAdd}
            </button>
            <button type="button" onClick={() => { close(); onOpenSearch(); }} className="flex min-h-[48px] w-full items-center gap-3 rounded-control px-3 text-body">
              <Search className="h-5 w-5" strokeWidth={1.75} /> {t.nav.search}
            </button>
            {extra.map(({ path, key, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                onClick={close}
                className={({ isActive }) =>
                  `flex min-h-[48px] items-center gap-3 rounded-control px-3 text-body ${isActive ? 'bg-primary-tint font-semibold text-primary-hover' : 'text-ink'}`
                }
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} /> {t.nav[key]}
              </NavLink>
            ))}
            {isDemoMode && (
              <div className="mt-2 flex items-center gap-1 border-t border-divider pt-2">
                <span className="px-3 text-caption text-muted">{tr('Demo')}</span>
                {([1, 2, 3] as const).map((i) => (
                  <button key={i} type="button" onClick={() => { close(); void switchDemoUser(i); }} className="btn btn-text flex-1">
                    {DEMO_USERS[i].label}
                  </button>
                ))}
              </div>
            )}
            <button type="button" onClick={() => { close(); void logout(); }} className="mt-2 flex min-h-[48px] w-full items-center gap-3 border-t border-divider px-3 text-body font-medium text-danger">
              <LogOut className="h-5 w-5" /> {t.nav.signOut}
            </button>
          </div>
        </dialog>
      )}

      <nav
        aria-label={tr('Main')}
        className="no-print fixed inset-x-0 bottom-0 z-40 flex border-t border-divider bg-surface md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {TABS.map(({ path, key, icon: Icon }) => (
          <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => tabClass(isActive)}>
            <Icon className="h-5 w-5" strokeWidth={1.75} />
            {t.nav[key]}
          </NavLink>
        ))}
        <button type="button" onClick={() => setOpen(true)} className={tabClass(open)} aria-haspopup="dialog" aria-expanded={open}>
          <Menu className="h-5 w-5" strokeWidth={1.75} />
          {t.nav.more}
        </button>
      </nav>
    </>
  );
};
