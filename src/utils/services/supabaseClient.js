import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = (
  import.meta.env.VITE_SUPABASE_URL || "https://api.coredumped.etsisi.upm.es"
).replace(/\/+$/, "");

export const SUPABASE_ANON_KEY = (
  import.meta.env.VITE_SUPABASE_ANON_KEY || ""
).trim();

// Clave compartida en localStorage con PrintBridge (/impresora/) en el mismo origen.
export const SUPABASE_STORAGE_KEY = "coredumped-auth-token";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storageKey: SUPABASE_STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Valida ?redirect= para evitar open redirects.
 * Solo acepta rutas relativas del mismo origen (p. ej. /impresora/, /tablon).
 */
export function getSafeRedirect(raw, fallback = "/") {
  if (!raw || typeof raw !== "string") return fallback;
  const candidate = raw.trim();
  if (!candidate.startsWith("/") || candidate.startsWith("//") || candidate.includes("\\")) {
    return fallback;
  }
  try {
    const base = typeof window !== "undefined" ? window.location.origin : "https://coredumped.etsisi.upm.es";
    const parsed = new URL(candidate, base);
    if (parsed.origin !== base) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function isExternalToSpa(path) {
  return path === "/impresora" || path.startsWith("/impresora/");
}
