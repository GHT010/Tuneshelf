import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, hasSupabase } from '../lib/supabase.js';

// Auth state. Without Supabase keys we run in local-only mode with a fake "local" user.

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

const LOCAL_USER = { local: true, id: 'local', email: null };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(hasSupabase ? null : LOCAL_USER);
  const [loading, setLoading] = useState(hasSupabase);

  useEffect(() => {
    if (!hasSupabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  /** Returns { needsConfirmation } - true when Supabase wants the email confirmed first. */
  const signUp = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return { needsConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    if (hasSupabase) await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ user, loading, hasSupabase, signIn, signUp, signOut }),
    [user, loading, signIn, signUp, signOut],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
