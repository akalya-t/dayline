import React from 'react';
import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { brandConfig, brandValue } from '../../config/brand.config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { isDemoMode } from '../../lib/supabase';
import { DEMO_USERS } from '../../lib/demoUsers';
import { ADMIN_NAV, DAY_NAV, SETTINGS_NAV, WORK_NAV, type NavItem } from './navigation';
import { tr } from '../../i18n/tr';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggleCollapse }) => {
  const { user, profile, isAdmin, switchDemoUser } = useAuth();
  const { t } = useLanguage();
  const company = brandValue(brandConfig.companyName);

  const link = ({ path, key, icon: Icon }: NavItem) => (
    <NavLink
      key={path}
      to={path}
      end={path === '/'}
      title={collapsed ? t.nav[key] : undefined}
      aria-label={t.nav[key]}
      className={({ isActive }) =>
        `flex min-h-[44px] items-center gap-3 rounded-control text-label transition-colors duration-quick ${
          collapsed ? 'justify-center' : 'px-3'
        } ${isActive ? 'bg-primary-tint font-semibold text-primary-hover' : 'font-medium text-ink hover:bg-divider/50'}`
      }
    >
      <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} />
      {!collapsed && <span className="py-1 leading-tight">{t.nav[key]}</span>}
    </NavLink>
  );

  const group = (label: string, items: NavItem[]) => (
    <div className="space-y-0.5">
      {!collapsed && <p className="px-3 pb-1 text-caption text-muted">{label}</p>}
      {items.map(link)}
    </div>
  );

  return (
    <aside
      className={`no-print sticky top-0 z-20 hidden h-screen shrink-0 flex-col border-r border-divider bg-canvas transition-[width] duration-calm ease-settle md:flex ${
        collapsed ? 'w-[72px]' : 'w-60'
      }`}
    >
      <div className={`flex h-16 shrink-0 items-center gap-3 ${collapsed ? 'justify-center' : 'px-5'}`}>
        <img src={brandConfig.logoUrl} alt="" className="h-9 w-9" />
        {!collapsed && (
          <div className="min-w-0">
            <span className="block font-heading text-heading font-extrabold tracking-tight">{brandConfig.appName}</span>
            {company && <span className="block truncate text-micro text-muted">{company}</span>}
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label={tr('Main')}>
        {group(t.nav.planGroup, DAY_NAV)}
        {group(t.nav.growGroup, WORK_NAV)}
        <div className="space-y-0.5">
          {link(SETTINGS_NAV)}
          {isAdmin && link(ADMIN_NAV)}
        </div>

        {isDemoMode && !collapsed && (
          <div className="rounded-control border border-divider bg-surface p-3">
            <p className="mb-2 text-caption text-muted">{tr('Demo accounts')}</p>
            {([1, 2, 3] as const).map((i) => (
              <button key={i} type="button" onClick={() => switchDemoUser(i)} aria-pressed={user?.id === DEMO_USERS[i].id} className="btn btn-text w-full justify-start">
                {DEMO_USERS[i].label}
              </button>
            ))}
          </div>
        )}
      </nav>

      <div className={`flex shrink-0 items-center gap-2 border-t border-divider p-3 ${collapsed ? 'justify-center' : ''}`}>
        {!collapsed && (
          <div className="min-w-0 flex-1 px-2">
            <p className="truncate text-label font-semibold">{profile?.name || user?.name}</p>
            <p className="truncate text-caption text-muted">{profile?.business_name || user?.email}</p>
          </div>
        )}
        <button type="button" onClick={onToggleCollapse} className="btn btn-icon" aria-label={collapsed ? tr('Expand sidebar') : tr('Collapse sidebar')}>
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </button>
      </div>
    </aside>
  );
};
