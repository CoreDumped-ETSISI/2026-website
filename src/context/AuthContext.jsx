import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  SUPABASE_STORAGE_KEY,
  isSupabaseConfigured,
  supabase,
} from "../utils/services/supabaseClient";

const AuthContext = createContext(null);

function parseAuthParams(raw) {
  if (!raw) return new URLSearchParams();
  const normalized = raw.startsWith("#") || raw.startsWith("?") ? raw.slice(1) : raw;
  return new URLSearchParams(normalized);
}

function readAuthLinkError() {
  if (typeof window === "undefined") return null;
  const hashParams = parseAuthParams(window.location.hash);
  const searchParams = parseAuthParams(window.location.search);

  const error = hashParams.get("error") || searchParams.get("error") || "";
  const errorCode = hashParams.get("error_code") || searchParams.get("error_code") || "";
  const errorDescription =
    hashParams.get("error_description") || searchParams.get("error_description") || "";

  if (!error && !errorCode && !errorDescription) return null;

  return { error, errorCode, errorDescription };
}

function clearAuthErrorFromUrl() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  let changed = false;

  const hashParams = parseAuthParams(url.hash);
  for (const key of ["error", "error_code", "error_description"]) {
    if (hashParams.has(key)) {
      hashParams.delete(key);
      changed = true;
    }
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }

  if (!changed) return;

  const nextHash = hashParams.toString();
  url.hash = nextHash ? `#${nextHash}` : "";
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

function hasRecoveryOrInviteHash() {
  if (typeof window === "undefined") return false;
  if (readAuthLinkError()) return false;
  const hash = window.location.hash || "";
  return hash.includes("type=invite") || hash.includes("type=recovery");
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [recoveryMode, setRecoveryMode] = useState(hasRecoveryOrInviteHash);
  const [authLinkError, setAuthLinkError] = useState(readAuthLinkError);

  useEffect(() => {
    if (authLinkError) {
      clearAuthErrorFromUrl();
    }
  }, [authLinkError]);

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
        setAuthLinkError(null);
      } else if (event === "SIGNED_IN") {
        setAuthLinkError(null);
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

  const clearAuthLinkError = useCallback(() => {
    setAuthLinkError(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      recoveryMode,
      authLinkError,
      isConfigured: isSupabaseConfigured,
      signIn,
      signOut,
      updatePassword,
      requestPasswordReset,
      clearAuthLinkError,
    }),
    [
      session,
      loading,
      recoveryMode,
      authLinkError,
      signIn,
      signOut,
      updatePassword,
      requestPasswordReset,
      clearAuthLinkError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
