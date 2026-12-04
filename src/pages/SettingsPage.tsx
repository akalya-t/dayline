import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { format } from '../i18n/date';
import { Download } from 'lucide-react';
import { PageFrame } from '../components/layout/PageFrame';
import { Panel } from '../components/ui';
import { brandConfig } from '../config/brand.config';
import { useAuth } from '../context/AuthContext';
import { useAutosave } from '../context/AutosaveContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { exportAllData, getGoals, getProfile, updateProfile } from '../lib/dataService';
import { settleSaves } from '../lib/autosave';
import { alertsAllowed, alertsSupported, getReminder, setReminder } from '../lib/reminder';
import { downloadCsv, downloadFile, GOAL_STATUS } from '../lib/formatters';
import { LoadState, useLoad } from '../lib/useLoad';
import type { Profile } from '../types/database';
import { tr } from '../i18n/tr';

export const SettingsPage: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const { triggerSave } = useAutosave();
  const { language, setLanguage, t } = useLanguage();
  const { hash } = useLocation();
  const userId = user!.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [time, setTime] = useState(() => getReminder().time);
  const [enabled, setEnabled] = useState(() => getReminder().enabled);
  const [alerts, setAlerts] = useState(alertsAllowed);
  const flash = useToast();
  const changes = useRef<Partial<Profile>>({});

  const { ready, failed, reload } = useLoad(userId, async () => {
    const p = await getProfile(userId);
    return () => setProfile(p);
  });

  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' });
  }, [ready, hash]);

  if (!ready || !profile) return <PageFrame title={tr('Settings')}><LoadState failed={failed} reload={reload} label={tr('Opening settings')} /></PageFrame>;

  const update = (updates: Partial<Profile>) => {
    setProfile({ ...profile, ...updates });
    changes.current = { ...changes.current, ...updates };
    triggerSave('profile', async () => {
      const batch = changes.current;
      changes.current = {};
      await updateProfile(userId, batch);
      await refreshProfile();
    });
  };

  const exporting = (make: () => Promise<string>) => async () => {
    try {
      await settleSaves();
      flash(await make());
    } catch (err) {
      console.error('Export failed:', err);
      flash(tr('The export did not finish. Check your connection and try again.'), { tone: 'danger' });
    }
  };
  const stamp = format(new Date(), 'yyyy-MM-dd');
  const exportJson = exporting(async () => {
    downloadFile(`${brandConfig.slug}-backup-${stamp}.json`, JSON.stringify(await exportAllData(userId), null, 2), 'application/json');
    return tr('Backup downloaded.');
  });
  const exportCsv = exporting(async () => {
    const goals = await getGoals(userId);
    downloadCsv(
      `${brandConfig.slug}-goals-${stamp}.csv`,
      [tr('Goal'), tr('Result indicator'), tr('Action plan'), tr('To-do'), tr('Status')],
      goals.map((g) => [g.goal, g.result_indicator, g.action_plan, g.todo, tr(GOAL_STATUS[g.status])])
    );
    return tr('Goals downloaded.');
  });

  const text = (key: 'name' | 'business_name' | 'phone' | 'logo_url', label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={key} className="label">{label}</label>
      <input id={key} value={profile[key] ?? ''} onChange={(e) => update({ [key]: e.target.value })} className="field" {...props} />
    </div>
  );

  const labels = (key: 'daily_checks_labels' | 'time_audit_labels', name: string) => (
    <div className="space-y-3">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="w-4 shrink-0 font-heading font-bold text-primary">{i + 1}</span>
          <input aria-label={`${name} ${i + 1}`} value={tr(profile[key]?.[i] ?? '')} onChange={(e) => update({ [key]: [0, 1, 2, 3].map((n) => (n === i ? e.target.value : profile[key]?.[n] ?? '')) })} className="field" />
        </div>
      ))}
    </div>
  );

  return (
    <PageFrame title={tr('Settings')}>
      <div className="space-y-6">
        <Panel title={tr('Your details')}>
          <div className="grid gap-4 md:grid-cols-2">
            {text('name', tr('Name'), { autoComplete: 'name' })}
            {text('business_name', tr('Business name'), { autoComplete: 'organization' })}
            {text('phone', tr('Phone'), { type: 'tel', autoComplete: 'tel' })}
            {text('logo_url', tr('Business logo link (shown on printed pages)'), { type: 'url', placeholder: 'https://' })}
            <div>
              <label htmlFor="language" className="label">{t.app.language}</label>
              <select id="language" value={language} onChange={(e) => setLanguage(e.target.value === 'ta' ? 'ta' : 'en')} className="field">
                <option value="en">{'English'}</option>
                <option value="ta">தமிழ்</option>
              </select>
            </div>
          </div>
          <p className="mt-4 text-caption text-muted">{tr('Dates and times follow this device ({0}).', Intl.DateTimeFormat().resolvedOptions().timeZone)}</p>
        </Panel>

        <div className="grid items-start gap-6 md:grid-cols-2">
          <Panel title={tr('Daily checks')} hint={tr('Shown at the top of your planner.')}>{labels('daily_checks_labels', tr('Daily check'))}</Panel>
          <Panel title={tr('Time audit slots')} hint={tr('Shown in your monthly review.')}>{labels('time_audit_labels', tr('Time slot'))}</Panel>
        </div>

        <div className="grid items-start gap-6 md:grid-cols-2">
          <Panel id="reminder-settings" title={tr('Planning reminder')} hint={tr('A nudge if today is still empty. It works while Dayline is open on this device, or the next time you open it.')}>
            <label className="flex min-h-[44px] items-center justify-between gap-4">
              <span className="text-body">{tr('Remind me to plan')}</span>
              <input type="checkbox" checked={enabled} className="h-6 w-6" onChange={(e) => { setEnabled(e.target.checked); setReminder({ enabled: e.target.checked }); }} />
            </label>
            {enabled && (
              <label className="mt-2 flex min-h-[44px] items-center justify-between gap-4">
                <span className="text-body">{tr('Time')}</span>
                <input type="time" value={time} className="field w-auto" onChange={(e) => { if (e.target.value) { setTime(e.target.value); setReminder({ time: e.target.value }); } }} />
              </label>
            )}
            {enabled && alertsSupported() && (
              <div className="mt-2 flex min-h-[44px] flex-wrap items-center justify-between gap-2">
                <span className="text-body">{tr('Device notifications')}</span>
                {alerts ? (
                  <span className="text-label text-muted">{tr('On')}</span>
                ) : Notification.permission === 'denied' ? (
                  <span className="text-label text-muted">{tr('Blocked in your browser settings')}</span>
                ) : (
                  <button type="button" className="btn btn-quiet" onClick={() => void Notification.requestPermission().then((p) => setAlerts(p === 'granted'))}>{tr('Turn on')}</button>
                )}
              </div>
            )}
          </Panel>

          <Panel id="export" title={tr('Your data')} hint={tr('Only you can read your planner. Download a copy any time.')}>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={exportJson} className="btn btn-primary"><Download className="h-4 w-4" />{' '}{tr('Full backup (JSON)')}</button>
              <button type="button" onClick={exportCsv} className="btn btn-quiet"><Download className="h-4 w-4" />{' '}{tr('Goals (CSV)')}</button>
            </div>
          </Panel>
        </div>
      </div>
    </PageFrame>
  );
};
