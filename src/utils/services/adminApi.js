import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  supabase,
} from "./supabaseClient";

const signedUrlCache = new Map();

export class AdminApiError extends Error {
  constructor(message, { status = 500, code = "UNKNOWN_ERROR" } = {}) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
  }
}

async function getAccessToken() {
  if (!supabase) {
    throw new AdminApiError("Supabase no está configurado en este entorno.", {
      status: 500,
      code: "SUPABASE_NOT_CONFIGURED",
    });
  }
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) {
    throw new AdminApiError("Tu sesión ha expirado. Vuelve a iniciar sesión.", {
      status: 401,
      code: "UNAUTHORIZED",
    });
  }
  return token;
}

/**
 * Llama a una Supabase Edge Function autenticada con Bearer JWT + apikey.
 * `path` se indica relativo a `/functions/v1/` (p. ej. `admin-users`).
 */
export async function edgeFetch(path, options = {}) {
  const token = await getAccessToken();
  const normalizedPath = path.replace(/^\/+/, "");
  const url = `${SUPABASE_URL}/functions/v1/${normalizedPath}`;

  const headers = new Headers(options.headers || {});
  headers.set("apikey", SUPABASE_ANON_KEY);
  headers.set("Authorization", `Bearer ${token}`);

  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const text = await res.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const code = parsed?.error?.code || `HTTP_${res.status}`;
    const message =
      parsed?.error?.message ||
      parsed?.message ||
      `Error de servidor (HTTP ${res.status}).`;
    throw new AdminApiError(message, { status: res.status, code });
  }

  return parsed;
}

/**
 * Sube una imagen sanitizada a través de POST /functions/v1/media-upload.
 */
export async function uploadMedia({ target, postId, file, altText = "", caption = "" }) {
  const form = new FormData();
  form.append("target", target);
  form.append("post_id", postId);
  form.append("file", file);
  if (altText && altText.trim()) {
    form.append("alt_text", altText.trim());
  }
  if (caption && caption.trim()) {
    form.append("caption", caption.trim());
  }
  return edgeFetch("media-upload", {
    method: "POST",
    body: form,
  });
}

function encodeStoragePath(storagePath) {
  return storagePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Devuelve una URL pública (si el recurso está publicado/activo) o una URL firmada
 * temporal desde `draft-media` para previsualizar borradores/ocultos.
 */
export async function resolveMediaPreviewUrl(publicBucket, storagePath, isPublic) {
  if (!storagePath) return null;
  if (isPublic) {
    return `${SUPABASE_URL}/storage/v1/object/public/${publicBucket}/${encodeStoragePath(storagePath)}`;
  }

  const cacheKey = `draft-media:${storagePath}`;
  const cached = signedUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.url;
  }

  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from("draft-media")
    .createSignedUrl(storagePath, 3600);

  if (error || !data?.signedUrl) return null;

  signedUrlCache.set(cacheKey, {
    url: data.signedUrl,
    expiresAt: Date.now() + 3500 * 1000,
  });
  return data.signedUrl;
}

/**
 * Genera un slug válido compatible con `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
 */
export function slugify(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function isValidSlug(slug) {
  return typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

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

export function formatPriceEur(cents) {
  const value = Number(cents || 0) / 100;
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDateOnly(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
  }).format(date);
}
