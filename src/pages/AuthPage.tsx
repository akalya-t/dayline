import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { brandConfig, brandValue } from '../config/brand.config';
import { isDemoMode, isSupabaseConfigured } from '../lib/supabase';
import { DEMO_USERS } from '../lib/demoUsers';
import { PoweredBy } from '../components/layout/PoweredBy';
import { Loading, Notice } from '../components/ui';
import { PasswordInput } from '../components/fields';
import { tr } from '../i18n/tr';

type Mode = 'login' | 'signup' | 'forgot';

const PLAIN: [RegExp, string][] = [
  [/fetch|network|load failed/i, 'Dayline cannot reach the server. Check your internet connection and try again.'],
  [/invalid login credentials/i, 'That email and password do not match. Check both, or use “Forgot password?”.'],
  [/email not confirmed/i, 'Open the link we emailed you first. Then sign in.'],
  [/already registered|already been registered/i, 'This email already has an account. Sign in instead.'],
  [/rate limit|too many/i, 'Too many tries. Wait a few minutes, then try again.'],
  [/password should be|weak/i, 'Choose a longer or stronger password.'],
];

const errorText = (err: unknown) => {
  const message = err instanceof Error ? err.message : '';
  const plain = PLAIN.find(([pattern]) => pattern.test(message))?.[1];
  return plain ? tr(plain) : message || tr('That did not work. Try again.');
};

export const AuthPage: React.FC = () => {
  const auth = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const [mode, setMode] = useState<Mode>('login');
  const [form, setForm] = useState({ email: '', password: '', name: '', business: '' });
  const [notice, setNotice] = useState<{ tone: 'danger' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    document.title = `${brandConfig.appName} | ${t.app.tagline}`;
  }, [t.app.tagline]);
  const support = brandValue(brandConfig.supportEmail);

  if (auth.isLoading) return <Loading label={t.app.loading} />;
  if (auth.user && !auth.isRecovering) return <Navigate to="/" replace />;

  const run = async (action: () => Promise<unknown>) => {
    setNotice(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setNotice({ tone: 'danger', text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (auth.isRecovering) return auth.setNewPassword(form.password);
      if (mode === 'login') return auth.loginWithEmail(form.email, form.password);
      if (mode === 'signup') {
        const confirm = await auth.signupWithEmail(form.email, form.password, form.name.trim(), form.business.trim());
        if (confirm) {
          setMode('login');
          setNotice({ tone: 'success', text: tr('Check your email and open the link to finish creating your account.') });
        }
        return;
      }
      await auth.sendPasswordReset(form.email);
      setMode('login');
      setNotice({ tone: 'success', text: tr('If that email has an account, a reset link is on its way.') });
    });
  };

  const field = (key: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={`auth-${key}`} className="label">{label}</label>
      <input id={`auth-${key}`} className="field" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </div>
  );

  const newPassword = auth.isRecovering || mode === 'signup';
  const heading = auth.isRecovering ? tr('Choose a new password') : { login: tr('Sign in'), signup: tr('Create your account'), forgot: tr('Reset your password') }[mode];
  const action = auth.isRecovering ? tr('Save password') : { login: tr('Sign in'), signup: tr('Create account'), forgot: tr('Send reset link') }[mode];

  return (
    <main className="grid min-h-screen grid-rows-[auto_1fr] lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      <div className="flex flex-col justify-between overflow-hidden bg-primary px-6 pt-8 text-surface sm:px-12 lg:pt-12">
        <div className="flex items-center gap-3">
          <img src={brandConfig.logoUrl} alt="" className="h-10 w-10 rounded-control" />
          <span className="font-heading text-heading font-extrabold">{brandConfig.appName}</span>
        </div>
        <p className="max-w-md py-8 font-heading text-display font-extrabold text-surface lg:py-0">{t.app.tagline}</p>
        <svg viewBox="0 0 600 200" className="-mx-12 hidden w-[calc(100%+6rem)] lg:block" aria-hidden="true">
          <path d="M0 160C190 160 200 50 300 50S410 160 600 160" className="fill-none stroke-surface" strokeWidth="8" strokeLinecap="round" />
          <circle cx="300" cy="50" r="17" strokeWidth="8" className="fill-accent stroke-primary" />
        </svg>
      </div>

      <div className="flex items-start justify-center px-4 py-8 sm:px-12 lg:items-center">
        <div className="w-full max-w-sm">
          <button type="button" lang={language === 'ta' ? 'en' : 'ta'} onClick={() => setLanguage(language === 'ta' ? 'en' : 'ta')} className="btn btn-text -ml-3 mb-2">
            {language === 'ta' ? 'English' : 'தமிழ்'}
          </button>
          {isDemoMode ? (
            <>
              <h1 className="mb-2 text-heading">{tr('Try the demo')}</h1>
              <p className="mb-5 text-body text-muted">{tr('Sample data, stored only in this browser.')}</p>
              <div className="space-y-2">
                {([1, 2, 3] as const).map((i) => (
                  <button key={i} type="button" disabled={busy} onClick={() => run(() => auth.switchDemoUser(i))} className="btn btn-quiet w-full justify-between">
                    <span>{DEMO_USERS[i].name}</span>
                    <span className="font-normal text-muted">{DEMO_USERS[i].label}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h1 className="mb-5 text-heading">{heading}</h1>
              {notice && <div className="mb-4"><Notice tone={notice.tone}>{notice.text}</Notice></div>}
              {!isSupabaseConfigured && (
                <div className="mb-4">
                  <Notice tone="info">{tr('Sign-in is not set up yet. Add your Supabase URL and key to .env, then restart.')}</Notice>
                </div>
              )}
              <form onSubmit={submit} className="space-y-4">
                {!auth.isRecovering && mode === 'signup' && (
                  <>
                    {field('name', tr('Your name'), { required: true, autoComplete: 'name' })}
                    {field('business', tr('Business name (optional)'), { autoComplete: 'organization' })}
                  </>
                )}
                {!auth.isRecovering && field('email', tr('Email'), { type: 'email', required: true, autoComplete: 'email' })}
                {(auth.isRecovering || mode !== 'forgot') && (
                  <div>
                    <label htmlFor="auth-password" className="label">{auth.isRecovering ? tr('New password') : tr('Password')}</label>
                    <PasswordInput
                      id="auth-password"
                      required
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      minLength={newPassword ? 8 : undefined}
                      aria-describedby={newPassword ? 'password-rule' : undefined}
                      autoComplete={newPassword ? 'new-password' : 'current-password'}
                    />
                    {newPassword && <p id="password-rule" className="mt-1.5 text-caption text-muted">{tr('At least 8 characters.')}</p>}
                  </div>
                )}
                {mode === 'forgot' && !auth.isRecovering && <p className="text-label text-muted">{tr('We will email you a link to choose a new password.')}</p>}
                <button type="submit" disabled={busy || !isSupabaseConfigured} className="btn btn-primary w-full">
                  {busy ? tr('One moment') : action}
                </button>
              </form>
              {!auth.isRecovering && (
                <>
                  {mode !== 'forgot' && (
                    <button type="button" disabled={busy || !isSupabaseConfigured} onClick={() => run(auth.loginWithGoogle)} className="btn btn-quiet mt-3 w-full">
                      <img src="/google-g.svg" alt="" className="h-5 w-5" />{' '}{tr('Continue with Google')}
                    </button>
                  )}
                  <div className="mt-4 flex flex-wrap justify-between gap-x-2">
                    {([['login', tr('Sign in')], ['signup', tr('Create account')], ['forgot', tr('Forgot password?')]] as const)
                      .filter(([m]) => m !== mode)
                      .map(([m, label]) => (
                        <button key={m} type="button" onClick={() => { setMode(m); setNotice(null); }} className="btn btn-text">
                          {label}
                        </button>
                      ))}
                  </div>
                </>
              )}
            </>
          )}
          <PoweredBy className="mt-8 border-t border-divider pt-2" />
          {support && <p className="mt-6 text-caption text-muted">{tr('Need help? Write to')} <a className="text-primary-hover underline" href={`mailto:${support}`}>{support}</a>.</p>}
        </div>
      </div>
    </main>
  );
};
