import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Trash2 } from 'lucide-react';
import { PageFrame } from '../components/layout/PageFrame';
import { Empty, Panel } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAutosave } from '../context/AutosaveContext';
import { getManagementItems, saveManagementItems } from '../lib/dataService';
import { focusField, useShowItem } from '../lib/focus';
import { LoadState, useLoad } from '../lib/useLoad';
import type { ManagementItem, ManagementStatus, ManagementType } from '../types/database';
import { tr, trn } from '../i18n/tr';

const TABS: Record<ManagementType, { label: string; hint: string }> = {
  system: { label: 'System', hint: 'How work gets done: tools, steps and handovers.' },
  service: { label: 'Service', hint: 'How customers are looked after.' },
  sales: { label: 'Sales', hint: 'How leads become orders.' },
};
const FIELDS = [
  { key: 'challenge', label: 'Challenge', placeholder: 'What went wrong?' },
  { key: 'reason', label: 'Reason', placeholder: 'Why did it happen?' },
  { key: 'solution', label: 'Solution', placeholder: 'How will you stop it happening again?' },
] as const;
const TYPES = Object.keys(TABS) as ManagementType[];

export const ManagementSystemsPage: React.FC = () => {
  const { user } = useAuth();
  const { triggerSave } = useAutosave();
  const userId = user!.id;
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const asked = params.get('tab') as ManagementType | null;
  const tab: ManagementType = asked && TYPES.includes(asked) ? asked : 'system';
  const go = (nextTab: ManagementType, q: string) => setParams({ ...(nextTab === 'system' ? {} : { tab: nextTab }), ...(q ? { q } : {}) }, { replace: true });
  const [filter, setFilter] = useState<'all' | ManagementStatus>('all');
  const [items, setItems] = useState<ManagementItem[]>([]);

  const { ready, failed, reload } = useLoad(userId, async () => {
    const all = await getManagementItems(userId);
    return () => setItems(all);
  });

  const wanted = params.get('show');
  useShowItem(ready, wanted);

  if (!ready) return <PageFrame title={tr('Management systems')}><LoadState failed={failed} reload={reload} label={tr('Opening your systems')} /></PageFrame>;

  const update = (next: ManagementItem[], type: ManagementType) => {
    setItems(next);
    const rows = next.filter((i) => i.type === type);
    triggerSave(`mgmt:${type}`, () => saveManagementItems(userId, type, rows));
  };
  const patch = (item: ManagementItem, updates: Partial<ManagementItem>) => update(items.map((i) => (i.id === item.id ? { ...i, ...updates } : i)), item.type);
  const add = () => {
    setFilter('all');
    if (search) go(tab, '');
    const id = crypto.randomUUID();
    focusField(id);
    update([...items, {
      id, user_id: userId, type: tab, challenge: '', reason: '', solution: '', status: 'Open',
      sort_order: Math.max(-1, ...items.filter((i) => i.type === tab).map((i) => i.sort_order)) + 1,
    }], tab);
  };
  const del = (item: ManagementItem) => {
    if (item.challenge.trim() && !window.confirm(tr('Delete “{0}”?', item.challenge))) return;
    update(items.filter((i) => i.id !== item.id), item.type);
  };

  const hits = items.filter(
    (i) =>
      (filter === 'all' || i.status === filter) &&
      `${i.challenge} ${i.reason} ${i.solution}`.toLowerCase().includes(search.toLowerCase())
  );
  const shown = hits.filter((i) => i.type === tab);
  const open = items.filter((i) => i.type === tab && i.status === 'Open' && i.challenge.trim()).length;

  return (
    <PageFrame title={tr(`${TABS[tab].label} management`)} subtitle={tr(TABS[tab].hint)}>
      <div className="space-y-6">
        <div>
          <h2 className="text-display font-extrabold">{open === 0 ? tr('No open challenges') : trn(open, '{0} open challenge', '{0} open challenges')}</h2>
          <p className="mt-1 text-label text-muted">{tr(TABS[tab].hint)}</p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-3">
          <div className="segment max-sm:w-full" aria-label={tr('System')}>
            {TYPES.map((type) => (
              <button key={type} type="button" aria-pressed={tab === type} onClick={() => go(type, search)}>
                {tr(TABS[type].label)}{search && ` (${hits.filter((i) => i.type === type).length})`}
              </button>
            ))}
          </div>
          <div className="relative min-w-0 flex-1 basis-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input value={search} onChange={(e) => go(tab, e.target.value)} placeholder={tr('Search')} aria-label={tr('Search challenges, reasons and solutions')} className="field pl-9" />
          </div>
          <div className="segment max-sm:w-full" aria-label={tr('Status')}>
            {(['all', 'Open', 'Solved'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}>{tr(s === 'all' ? 'All' : s)}</button>
            ))}
          </div>
          <button type="button" onClick={add} className="btn btn-primary max-sm:w-full"><Plus className="h-4 w-4" />{' '}{tr('Add challenge')}</button>
        </div>

        {shown.length === 0 && (
          <Panel><Empty>{search || filter !== 'all' ? tr('Nothing matches. Try another search, status or tab.') : tr('Write down a problem that keeps coming back, why it happens and how to fix it.')}</Empty></Panel>
        )}

        <div className="space-y-4">
          {shown.map((item) => (
            <section key={item.id} data-item={item.id} className={`${item.id === wanted ? '!bg-primary-tint' : ''} panel p-4 print-keep sm:p-5`} aria-label={item.challenge || tr('New challenge')}>
              <div className="grid gap-x-4 gap-y-3 lg:grid-cols-3">
                {FIELDS.map((f) => (
                  <div key={f.key}>
                    <label htmlFor={`${f.key}-${item.id}`} className="label">{tr(f.label)}</label>
                    <textarea id={`${f.key}-${item.id}`} data-field={f.key === 'challenge' ? item.id : undefined} rows={2} value={item[f.key]} placeholder={tr(f.placeholder)} onChange={(e) => patch(item, { [f.key]: e.target.value })} className={`field ${f.key === 'challenge' ? 'font-semibold' : ''}`} />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.status === 'Solved'}
                  onClick={() => patch(item, { status: item.status === 'Open' ? 'Solved' : 'Open' })}
                  className="flex min-h-[44px] items-center gap-3 rounded-control pr-3 text-label font-semibold"
                >
                  <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors duration-quick ${item.status === 'Solved' ? 'bg-success' : 'bg-muted/60'}`}>
                    <span className={`h-5 w-5 rounded-full bg-surface transition-transform duration-quick ${item.status === 'Solved' ? 'translate-x-5' : ''}`} />
                  </span>
                  {tr(item.status)}
                </button>
                <button type="button" onClick={() => del(item)} className="btn btn-icon btn-danger no-print" aria-label={tr('Delete challenge: {0}', item.challenge || tr('untitled'))}><Trash2 className="h-4 w-4" /></button>
              </div>
            </section>
          ))}
        </div>
      </div>
    </PageFrame>
  );
};
