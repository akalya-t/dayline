import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isDemoMode, supabase } from '../lib/supabase';
import type { Profile } from '../types/database';
import { checkIsAdmin, getProfile, updateProfile } from '../lib/dataService';
import { clearDevice, setCloudUser, syncNow, unsyncedCount } from '../lib/store';
import { settleSaves } from '../lib/autosave';
import { DEMO_USERS } from '../lib/demoUsers';
import { storageKey } from '../config/brand.config';
import { tr } from '../i18n/tr';

export interface UserSession {
  id: string;
  email: string;
  name: string;
}

interface AuthContextType {
  user: UserSession | null;
  profile: Profile | null;
  isLoading: boolean;
  /** Answered by the database on each sign-in. Only decides what is shown: the database enforces access. */
  isAdmin: boolean;
  isRecovering: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  /** Resolves true when the person still has to confirm their email. */
  signupWithEmail: (email: string, password: string, name: string, businessName: string) => Promise<boolean>;
  loginWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  setNewPassword: (password: string) => Promise<void>;
  logout: () => Promise<void>;
  switchDemoUser: (index: 1 | 2 | 3) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const DEMO_KEY = storageKey('demo_user');
const NOT_CONFIGURED = 'Sign-in is not set up yet. Add your Supabase URL and key to .env, then restart.';

const toSession = (user: User): UserSession => ({
  id: user.id,
  email: user.email ?? '',
  name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || '',
});

const demoIndex = (): 1 | 2 | 3 | null => {
  const saved = Number(localStorage.getItem(DEMO_KEY));
  return saved === 1 || saved === 2 || saved === 3 ? saved : null;
};

function requireClient() {
  if (!supabase) throw new Error(tr(NOT_CONFIGURED));
  return supabase;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecovering, setIsRecovering] = useState(false);

  const enter = useCallback(async (session: UserSession) => {
    setUser(session);
    const [p, admin] = await Promise.all([
      getProfile(session.id).catch((err) => {
        console.error('Could not load the profile:', err);
        return null;
      }),
      checkIsAdmin(session.id).catch(() => false),
    ]);
    setProfile(p);
    setIsAdmin(admin);
    // Dates follow the device. The profile only keeps a record of its time zone.
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (p && timezone && p.timezone !== timezone) {
      updateProfile(session.id, { timezone }).catch((err) => console.warn('Could not record the time zone:', err));
    }
  }, []);

  const leave = useCallback(() => {
    setCloudUser(null);
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
  }, []);

  const switchDemoUser = useCallback(
    async (index: 1 | 2 | 3) => {
      if (!isDemoMode) return;
      const { id, email, name } = DEMO_USERS[index];
      await settleSaves();
      const { seedDemo } = await import('../lib/demoData');
      await seedDemo(id);
      localStorage.setItem(DEMO_KEY, String(index));
      await enter({ id, email, name });
    },
    [enter]
  );

  useEffect(() => {
    if (isDemoMode) {
      const index = demoIndex();
      (index ? switchDemoUser(index) : Promise.resolve()).finally(() => setIsLoading(false));
      return;
    }
    if (!supabase) {
      setIsLoading(false);
      return;
    }
    let currentId: string | null = null;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecovering(true);
      // Supabase calls must not run inside this callback, so step out of it first.
      setTimeout(() => {
        if (!session?.user) {
          currentId = null;
          leave();
          setIsLoading(false);
        } else if (session.user.id !== currentId) {
          currentId = session.user.id;
          setCloudUser(currentId);
          enter(toSession(session.user)).finally(() => setIsLoading(false));
        }
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [enter, leave, switchDemoUser]);

  const loginWithEmail = async (email: string, password: string) => {
    const { data, error } = await requireClient().auth.signInWithPassword({ email, password });
    if (error) throw error;
    setCloudUser(data.user.id);
    setUser(toSession(data.user));
  };

  const signupWithEmail = async (email: string, password: string, name: string, businessName: string) => {
    const { data, error } = await requireClient().auth.signUp({
      email,
      password,
      options: { data: { full_name: name, business_name: businessName }, emailRedirectTo: window.location.origin },
    });
    if (error) throw error;
    if (data.session && data.user) {
      setCloudUser(data.user.id);
      setUser(toSession(data.user));
    }
    return !data.session;
  };

  const loginWithGoogle = async () => {
    const { error } = await requireClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
  };

  const sendPasswordReset = async (email: string) => {
    const { error } = await requireClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth`,
    });
    if (error) throw error;
  };

  const setNewPassword = async (password: string) => {
    const { error } = await requireClient().auth.updateUser({ password });
    if (error) throw error;
    setIsRecovering(false);
  };

  const logout = async () => {
    await settleSaves();
    if (user && !isDemoMode) {
      await syncNow(user.id);
      const waiting = unsyncedCount(user.id);
      if (
        waiting &&
        !window.confirm(tr('{0} change(s) have not reached the cloud yet. Signing out now deletes them. Sign out anyway?', waiting))
      ) {
        return;
      }
      // A shared computer should not keep anyone's planner after sign-out.
      clearDevice(user.id);
      await supabase?.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
    localStorage.removeItem(DEMO_KEY);
    leave();
  };

  const refreshProfile = async () => {
    if (user) setProfile(await getProfile(user.id));
  };

  return (
    <AuthContext.Provider
      value={{
        user, profile, isLoading, isAdmin, isRecovering, loginWithEmail, signupWithEmail, loginWithGoogle,
        sendPasswordReset, setNewPassword, logout, switchDemoUser, refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
