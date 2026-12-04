import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { MobileNav } from './MobileNav';
import { TopHeader } from './TopHeader';
import { QuickCaptureModal } from './QuickCaptureModal';
import { PoweredBy } from './PoweredBy';
import { SearchDialog } from './SearchDialog';
import { Loading } from '../ui';
import { PlanningReminder } from '../PlanningReminder';
import { ToastProvider } from '../../context/ToastContext';
import { storageKey } from '../../config/brand.config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { tr } from '../../i18n/tr';

const SIDEBAR_KEY = storageKey('sidebar_collapsed');

export const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === 'true');
  const [captureOpen, setCaptureOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { user } = useAuth();
  const { t } = useLanguage();
  const toggleSidebar = () => {
    localStorage.setItem(SIDEBAR_KEY, String(!collapsed));
    setCollapsed(!collapsed);
  };
  const openCapture = useCallback(() => setCaptureOpen(true), []);
  const closeCapture = useCallback(() => setCaptureOpen(false), []);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCaptureOpen((prev) => !prev);
      } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const typing = (e.target as HTMLElement).closest('input, textarea, select, dialog');
        if (typing) return;
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-screen print:block">
      <a href="#main" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-50">
        {tr('Skip to content')}
      </a>
      <Sidebar collapsed={collapsed} onToggleCollapse={toggleSidebar} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader onOpenQuickCapture={openCapture} onOpenSearch={openSearch} />
        <main id="main" tabIndex={-1} className="outline-none mx-auto w-full max-w-[1240px] flex-1 px-4 pb-10 pt-5 sm:px-6 lg:px-8">
          {/* Keyed by account so no state of one user is ever shown to the next */}
          <ToastProvider key={user?.id}>
            <PlanningReminder />
            <Suspense fallback={<Loading label={t.app.loading} />}>
              <Outlet />
            </Suspense>
          </ToastProvider>
        </main>
        <div className="mx-auto w-full max-w-[1240px] px-4 pb-24 sm:px-6 md:pb-4 lg:px-8">
          <PoweredBy className="border-t border-divider pt-2" />
        </div>
      </div>
      <MobileNav onOpenQuickCapture={openCapture} onOpenSearch={openSearch} />
      {captureOpen && <QuickCaptureModal onClose={closeCapture} />}
      {searchOpen && user && <SearchDialog onClose={closeSearch} />}
    </div>
  );
};
