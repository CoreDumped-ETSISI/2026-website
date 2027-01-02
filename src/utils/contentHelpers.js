import { SUPABASE_URL } from "./services/supabaseClient";

export function isSafeHttpUrl(raw) {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function encodeStoragePath(storagePath) {
  return String(storagePath || "")
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Construye una URL pública de Storage o de transformación al vuelo con imgproxy.
 * Si `storagePath` ya es una URL absoluta, relativa o data URI, se devuelve tal cual.
 */
export function getPublicMediaUrl(bucket, storagePath, { width = null, quality = 82 } = {}) {
  if (!storagePath || typeof storagePath !== "string") return null;
  const trimmed = storagePath.trim();
  if (!trimmed) return null;

  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }

  const encoded = encodeStoragePath(trimmed);
  if (width && Number(width) > 0) {
    const params = new URLSearchParams({
      width: String(Math.round(Number(width))),
      quality: String(Math.round(Number(quality) || 82)),
    });
    return `${SUPABASE_URL}/storage/v1/render/image/public/${bucket}/${encoded}?${params.toString()}`;
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${encoded}`;
}

/**
 * Devuelve el campo traducido en `record.translations[lang][field]` si existe,
 * o el valor base en español como fallback.
 */
export function getLocalizedField(record, field, lang = "es") {
  if (!record || typeof record !== "object") return "";
  if (lang && lang !== "es") {
    const translated = record.translations?.[lang]?.[field];
    if (typeof translated === "string" && translated.trim()) {
      return translated;
    }
  }
  const base = record[field];
  return typeof base === "string" ? base : "";
}

export function formatPriceEur(cents, lang = "es") {
  const value = Number(cents || 0) / 100;
  return new Intl.NumberFormat(lang === "en" ? "en-GB" : "es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

export function formatDateTimeLocale(iso, lang = "es") {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDateOnlyLocale(iso, lang = "es") {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "es-ES", {
    dateStyle: "medium",
  }).format(date);
}

export function extractActivity(post) {
  if (!post?.activities) return null;
  return Array.isArray(post.activities) ? post.activities[0] || null : post.activities;
}
