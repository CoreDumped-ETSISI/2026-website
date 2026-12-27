import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  SUPABASE_STORAGE_KEY,
  isSupabaseConfigured,
  supabase,
} from "../utils/services/supabaseClient";

const AuthContext = createContext(null);

function hasRecoveryOrInviteHash() {
  if (typeof window === "undefined") return false;
  const hash = window.location.hash || "";
  return hash.includes("type=invite") || hash.includes("type=recovery");
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [recoveryMode, setRecoveryMode] = useState(hasRecoveryOrInviteHash);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) {
          setSession(data?.session ?? null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
      } else if (event === "SIGNED_OUT") {
        setRecoveryMode(false);
      }
    });

    const handleStorage = (event) => {
      if (event.key !== SUPABASE_STORAGE_KEY) return;
      supabase.auth.getSession().then(({ data }) => {
        if (active) setSession(data?.session ?? null);
      });
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      active = false;
      subscription?.subscription?.unsubscribe();
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) {
      return {
        data: null,
        error: new Error("Supabase no está configurado (falta VITE_SUPABASE_ANON_KEY)."),
      };
    }
    return supabase.auth.signInWithPassword({ email, password });
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return { error: null };
    setRecoveryMode(false);
    return supabase.auth.signOut();
  }, []);

  const updatePassword = useCallback(async (password) => {
    if (!supabase) {
      return {
        data: null,
        error: new Error("Supabase no está configurado (falta VITE_SUPABASE_ANON_KEY)."),
      };
    }
    const result = await supabase.auth.updateUser({ password });
    if (!result.error) {
      setRecoveryMode(false);
    }
    return result;
  }, []);

  const requestPasswordReset = useCallback(async (email) => {
    if (!supabase) {
      return {
        data: null,
        error: new Error("Supabase no está configurado (falta VITE_SUPABASE_ANON_KEY)."),
      };
    }
    const redirectTo = `${window.location.origin}/reset-password`;
    return supabase.auth.resetPasswordForEmail(email, { redirectTo });
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      recoveryMode,
      isConfigured: isSupabaseConfigured,
      signIn,
      signOut,
      updatePassword,
      requestPasswordReset,
    }),
    [session, loading, recoveryMode, signIn, signOut, updatePassword, requestPasswordReset]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
