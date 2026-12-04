import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, CalendarDays, Check, ChevronRight, CloudOff, Download, LogOut, MoreVertical, Plus, Printer, RefreshCw, Search, Settings } from 'lucide-react';
import { format } from '../../i18n/date';
import { storageKey } from '../../config/brand.config';
import { useAutosave } from '../../context/AutosaveContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getDailyPage, getPastUnfinishedTodos } from '../../lib/dataService';
import { getReminder } from '../../lib/reminder';
import { ALL_NAV } from './navigation';
import { tr, trn } from '../../i18n/tr';

type Menu = 'alerts' | 'more' | null;
const POPOVER = 'absolute right-0 top-12 z-50 animate-rise overflow-hidden rounded-panel border border-divider bg-surface shadow-float';
const today = () => format(new Date(), 'yyyy-MM-dd');

export const TopHeader: React.FC<{ onOpenQuickCapture: () => void; onOpenSearch: () => void }> = ({ onOpenQuickCapture, onOpenSearch }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { status } = useAutosave();
  const { user, logout } = useAuth();
  const { t } = useLanguage();

  const [menu, setMenu] = useState<Menu>(null);
  const [alerts, setAlerts] = useState({ open: 0, checks: 0, past: 0 });
  const [dismissed, setDismissed] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const userId = user?.id;
  const settled = status !== 'saving';

  useEffect(() => {
    if (!userId || !settled) return;
    let cancelled = false;
    async function load() {
      try {
        const [daily, past] = await Promise.all([getDailyPage(userId!, today()), getPastUnfinishedTodos(userId!, today())]);
        if (cancelled) return;
        const { check1, check2, check3, check4 } = daily.page;
        setAlerts({
          open: daily.todos.filter((x) => !x.done && x.text.trim()).length,
          checks: 4 - [check1, check2, check3, check4].filter(Boolean).length,
          past: localStorage.getItem(storageKey(`${userId}_past_dismissed`)) === today() ? 0 : past.length,
        });
        setDismissed(localStorage.getItem(storageKey(`${userId}_dismissed`)) === today());
      } catch (err) {
        if (!cancelled) console.warn('Could not load reminders:', err);
      }
    }
    void load();
    window.addEventListener('focus', load);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', load);
    };
  }, [userId, settled, pathname]);

  // A new page starts at its top, and keyboard and screen reader users land on its name.
  const shownPath = useRef(pathname);
  useEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    window.scrollTo(0, 0);
    titleRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => !barRef.current?.contains(e.target as Node) && setMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      barRef.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
      setMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  const go = (path: string) => {
    setMenu(null);
    navigate(path);
  };
  const toggle = (name: Menu) => setMenu(menu === name ? null : name);
  const print = () => {
    setMenu(null);
    setTimeout(() => window.print(), 50);
  };

  const page = ALL_NAV.find((n) => (n.path === '/' ? pathname === '/' : pathname.startsWith(n.path)));
  const pageName = page ? t.nav[page.key] : t.app.name;
  useEffect(() => {
    document.title = pageName === t.app.name ? pageName : `${pageName} | ${t.app.name}`;
  }, [pageName, t.app.name]);

  const saveLabel = { saved: t.app.saved, saving: t.app.saving, offline_queued: t.app.offlineQueued, error: t.app.saveError }[status];
  const SaveIcon = { saved: Check, saving: RefreshCw, offline_queued: CloudOff, error: AlertTriangle }[status];
  const { enabled: reminderOn, time: reminderTime } = getReminder();
  const total = alerts.open + alerts.checks + alerts.past;

  const alertRows = [
    { text: alerts.open ? trn(alerts.open, '{0} to-do left today', '{0} to-dos left today') : tr('All to-dos done'), path: '/daily' },
    { text: alerts.checks ? trn(alerts.checks, '{0} daily check left', '{0} daily checks left') : tr('All daily checks done'), path: '/daily' },
    ...(alerts.past ? [{ text: tr('{0} unfinished from an earlier day', alerts.past), path: '/daily' }] : []),
    { text: reminderOn ? tr('Plan your day at {0}', reminderTime) : tr('Planning reminder is off'), path: '/settings#reminder-settings' },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-divider bg-canvas/95 backdrop-blur">
      <div ref={barRef} className="mx-auto flex h-16 max-w-[1240px] items-center gap-1 px-4 sm:gap-2 sm:px-6 lg:px-8">
        <h1 ref={titleRef} tabIndex={-1} className="line-clamp-2 min-w-0 text-title leading-tight outline-none lg:text-heading">{pageName}</h1>
        <span
          role="status"
          title={saveLabel}
          className={`flex shrink-0 items-center gap-1.5 text-caption ${status === 'error' ? 'text-danger' : 'text-muted'} ml-1 mr-auto sm:ml-3`}
        >
          <SaveIcon className={`h-4 w-4 ${status === 'saving' ? 'animate-spin' : ''} ${status === 'saved' ? 'text-success' : ''}`} />
          <span className="sr-only lg:not-sr-only">{saveLabel}</span>
        </span>

        <button type="button" onClick={onOpenQuickCapture} className="btn btn-icon lg:hidden" aria-label={t.nav.quickAdd}>
          <Plus className="h-5 w-5" />
        </button>
        <button type="button" onClick={onOpenQuickCapture} className="btn btn-quiet hidden whitespace-nowrap lg:inline-flex" title={tr('Ctrl+K or Cmd+K')}>
          <Plus className="h-4 w-4" /> {t.nav.quickAdd}
        </button>

        <button type="button" onClick={onOpenSearch} className="btn btn-icon hidden sm:inline-flex" aria-label={t.nav.search} title={`${t.nav.search} (/)`}>
          <Search className="h-5 w-5" />
        </button>

        <div className="relative">
          <button type="button" onClick={() => toggle('alerts')} className="btn btn-icon relative" aria-label={tr('Reminders, {0} open', total)} aria-expanded={menu === 'alerts'}>
            <Bell className="h-5 w-5" />
            {total > 0 && !dismissed && <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-canvas bg-accent" />}
          </button>
          {menu === 'alerts' && (
            <div className={`${POPOVER} w-80 max-w-[calc(100vw-2rem)] max-sm:-right-12`}>
              <div className="flex items-center justify-between py-2 pl-4 pr-2">
                <h2 className="text-title">{tr('Reminders')}</h2>
                {total > 0 && !dismissed && (
                  <button
                    type="button"
                    className="btn btn-text"
                    onClick={() => {
                      localStorage.setItem(storageKey(`${userId}_dismissed`), today());
                      setDismissed(true);
                    }}
                  >
                    {tr('Dismiss')}
                  </button>
                )}
              </div>
              {alertRows.map((row) => (
                <button key={row.text} type="button" onClick={() => go(row.path)} className="flex min-h-[48px] w-full items-center justify-between gap-3 border-t border-divider px-4 text-left text-label hover:bg-primary-tint">
                  {row.text}
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                </button>
              ))}
            </div>
          )}
        </div>

        {pathname === '/' ? (
          <button type="button" onClick={() => navigate('/daily')} className="btn btn-primary whitespace-nowrap max-lg:hidden">
            <CalendarDays className="h-4 w-4" /> {t.app.openPlanner}
          </button>
        ) : (
          <button type="button" onClick={print} className="btn btn-icon hidden sm:inline-flex" aria-label={t.app.printDownload} title={t.app.printDownload}>
            <Printer className="h-5 w-5" />
          </button>
        )}

        <div className="relative">
          <button type="button" onClick={() => toggle('more')} className="btn btn-icon" aria-label={tr('More actions')} aria-expanded={menu === 'more'}>
            <MoreVertical className="h-5 w-5" />
          </button>
          {menu === 'more' && (
            <div className={`${POPOVER} w-60 py-2`}>
              {[
                { label: t.nav.search, icon: Search, run: () => { setMenu(null); onOpenSearch(); } },
                { label: t.app.printDownload, icon: Printer, run: print },
                { label: tr('Export data'), icon: Download, run: () => go('/settings#export') },
                { label: t.nav.profileSettings, icon: Settings, run: () => go('/settings') },
                { label: t.nav.signOut, icon: LogOut, run: () => { setMenu(null); void logout(); } },
              ].map(({ label, icon: Icon, run }) => (
                <button key={label} type="button" onClick={run} className="flex min-h-[44px] w-full items-center gap-3 px-4 text-left text-label hover:bg-primary-tint">
                  <Icon className="h-4 w-4 text-muted" /> {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
