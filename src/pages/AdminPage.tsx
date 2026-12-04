import React, { useState } from 'react';
import { parseISO } from 'date-fns';
import { format } from '../i18n/date';
import { Download, ShieldCheck } from 'lucide-react';
import { PageFrame } from '../components/layout/PageFrame';
import { Notice, Panel } from '../components/ui';
import { brandConfig } from '../config/brand.config';
import { useAuth } from '../context/AuthContext';
import { getAdminUsersList } from '../lib/dataService';
import { downloadCsv } from '../lib/formatters';
import { LoadState, useLoad } from '../lib/useLoad';
import type { AdminUser } from '../types/database';
import { tr } from '../i18n/tr';

const day = (value: string | null) => (value ? format(parseISO(value), 'd MMM yyyy') : tr('Never'));

export const AdminPage: React.FC = () => {
  const { isAdmin } = useAuth();
  return isAdmin ? <AdminList /> : (
    <PageFrame title={tr('User accounts')}>
      <Notice tone="info">{tr('This page is for administrators. Ask the person who runs your {0} account for access.', brandConfig.appName)}</Notice>
    </PageFrame>
  );
};

const AdminList: React.FC = () => {
  const { user } = useAuth();
  const userId = user!.id;
  const [users, setUsers] = useState<AdminUser[]>([]);
  // The database checks administrator rights again on this call and refuses everyone else.
  const { ready, failed, reload } = useLoad(userId, async () => {
    const list = await getAdminUsersList(userId);
    return () => setUsers(list);
  });

  if (!ready) return <PageFrame title={tr('User accounts')}><LoadState failed={failed} reload={reload} label={tr('Opening accounts')} /></PageFrame>;

  const exportCsv = () =>
    downloadCsv(
      `${brandConfig.slug}-accounts-${format(new Date(), 'yyyy-MM-dd')}.csv`,
      ['ID', tr('Name'), tr('Business'), tr('Time zone'), tr('Administrator'), tr('Joined'), tr('Last sign-in')],
      users.map((u) => [u.id, u.name, u.business_name, u.timezone, u.is_admin ? tr('Yes') : tr('No'), u.created_at, u.last_sign_in_at])
    );

  const zones = Object.entries(users.reduce<Record<string, number>>((n, u) => ({ ...n, [u.timezone]: (n[u.timezone] ?? 0) + 1 }), {}));
  const stats = [
    [tr('Accounts'), users.length],
    [tr('With a business name'), users.filter((u) => u.business_name).length],
    [tr('Administrators'), users.filter((u) => u.is_admin).length],
    [tr('Time zones'), zones.length],
  ] as const;

  return (
    <PageFrame title={tr('User accounts')}>
      <div className="space-y-6">
        <Notice tone="info">
          <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0" />{' '}{tr('You see account details only. Nobody’s planner, goals or money figures are visible here.')}</span>
        </Notice>

        <dl className="panel grid grid-cols-2 divide-divider lg:grid-cols-4 lg:divide-x">
          {stats.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse justify-end gap-1 p-4 sm:p-6">
              <dt className="text-caption text-muted">{label}</dt>
              <dd className="font-heading text-metric font-bold">{value}</dd>
            </div>
          ))}
        </dl>

        <Panel title={tr('All accounts')} hint={zones.map(([z, n]) => `${z}: ${n}`).join(', ')} actions={<button type="button" onClick={exportCsv} className="btn btn-quiet"><Download className="h-4 w-4" />{' '}{tr('Export CSV')}</button>}>
          <div className="hidden overflow-x-auto md:block print:block">
            <table className="table">
              <thead><tr>{[tr('Name'), tr('Business'), tr('Time zone'), tr('Role'), tr('Joined'), tr('Last sign-in')].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    {[u.name || tr('No name'), u.business_name || tr('None'), u.timezone, u.is_admin ? tr('Administrator') : tr('Member'), day(u.created_at), day(u.last_sign_in_at)].map((cell, i) => (
                      <td key={i} className={`!px-3 !py-3 ${i ? '' : 'font-semibold'}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-divider md:hidden print:hidden">
            {users.map((u) => (
              <li key={u.id} className="py-3">
                <p className="font-semibold">{u.name || tr('No name')} {u.is_admin && <span className="font-normal text-muted">{tr('(administrator)')}</span>}</p>
                <p className="text-label text-muted">{u.business_name || tr('No business name')}, {u.timezone}</p>
                <p className="text-caption text-muted">{tr('Joined {0}. Last sign-in: {1}.', day(u.created_at), day(u.last_sign_in_at))}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </PageFrame>
  );
};
