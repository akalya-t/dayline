import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/supabase';
import { storageKey } from '../config/brand.config';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

/** Sample accounts with browser-only storage. Off unless explicitly set to "true". */
export const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true';

export const isSupabaseConfigured =
  !isDemoMode &&
  url.startsWith('http') &&
  Boolean(anonKey) &&
  !url.includes('your-project-id') &&
  anonKey !== 'your-anon-key-here';

// In demo mode no client exists at all, so demo data cannot reach Supabase.
export const supabase = isSupabaseConfigured
  ? createClient<Database>(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: storageKey('auth') },
    })
  : null;
