import { supabase, isSupabaseConfigured } from './supabaseClient';

const STANDARD_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Normalizes an email address by trimming whitespace and lowercasing without altering its domain.
 */
export function normalizeEmailAddress(email) {
  return String(email || '').trim().toLowerCase();
}

/**
 * Validates any standard email address (Gmail, Outlook, Yahoo, university domains, etc.).
 */
export function isValidEmailAddress(email) {
  const clean = normalizeEmailAddress(email);
  return STANDARD_EMAIL_REGEX.test(clean);
}

function assertSupabaseReady() {
  if (!isSupabaseConfigured() || !supabase) {
    throw new Error('Supabase client is not configured. Check public environment variables.');
  }
}

/**
 * Reads the current persisted authentication session, if any.
 */
export async function getAuthSession() {
  if (!isSupabaseConfigured() || !supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.warn('Unable to read auth session:', error.message);
    return null;
  }
  return data?.session || null;
}

/**
 * Subscribes to Supabase auth state changes across logins, refreshes, and logouts.
 */
export function subscribeToAuthChanges(callback) {
  if (!isSupabaseConfigured() || !supabase) {
    return () => {};
  }
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback?.(event, session || null);
  });
  return () => {
    data?.subscription?.unsubscribe();
  };
}

/**
 * Fetches the authenticated student's own row from public.profiles (strictly RLS-scoped).
 */
export async function fetchOwnCloudProfile(userId) {
  assertSupabaseReady();
  if (!userId) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Failed to read cloud profile.');
  }
  return data || null;
}

/**
 * Ensures the signed-in user has a row in public.profiles.
 * Primarily created automatically by PostgreSQL trigger `on_auth_user_created`;
 * falls back to an idempotent self-insert only if needed.
 */
export async function ensureOwnCloudProfile(user) {
  assertSupabaseReady();
  if (!user?.id) return null;

  const existing = await fetchOwnCloudProfile(user.id);
  if (existing) return existing;

  const fallbackName =
    (user.user_metadata?.full_name || '').trim() || 'Engineering Student';

  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        email: user.email || null,
        full_name: fallbackName
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to provision student profile.');
  }
  return data;
}

/**
 * Registers a new student with Email and Password.
 * Preserves localStorage completely; never touches local study records.
 */
export async function signUpWithEmail({ email, password, fullName }) {
  assertSupabaseReady();
  const cleanEmail = normalizeEmailAddress(email);
  if (!isValidEmailAddress(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const cleanName = (fullName || '').trim() || 'Engineering Student';

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        full_name: cleanName
      }
    }
  });

  if (error) {
    throw new Error(error.message || 'Registration failed.');
  }

  let cloudProfile = null;
  if (data?.session && data?.user) {
    cloudProfile = await ensureOwnCloudProfile(data.user);
  }

  return {
    user: data?.user || null,
    session: data?.session || null,
    cloudProfile,
    requiresEmailConfirmation: Boolean(data?.user && !data?.session)
  };
}

/**
 * Signs in an existing student with Email and Password.
 */
export async function signInWithEmail({ email, password }) {
  assertSupabaseReady();
  const cleanEmail = normalizeEmailAddress(email);
  if (!isValidEmailAddress(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password
  });

  if (error) {
    throw new Error(error.message || 'Sign in failed.');
  }

  const cloudProfile = data?.user ? await ensureOwnCloudProfile(data.user) : null;
  return {
    user: data?.user || null,
    session: data?.session || null,
    cloudProfile
  };
}

/**
 * Signs out cleanly without clearing any localStorage student data.
 */
export async function signOutAccount() {
  if (!isSupabaseConfigured() || !supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message || 'Sign out failed.');
  }
}
