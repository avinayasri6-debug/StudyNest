import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_KEY ||
  ''
).trim();

/**
 * Returns true when browser-safe public Supabase configuration is available.
 */
export function isSupabaseConfigured() {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

/**
 * Singleton Supabase client using only browser-safe public URL and publishable/anon key.
 * Session persistence and URL detection are enabled so Google OAuth can be added later cleanly.
 */
export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'sagevanta_supabase_auth'
      }
    })
  : null;
