import { supabase } from "./supabaseClient";
import { extractActivity } from "../contentHelpers";

function requireSupabaseClient() {
  if (!supabase) {
    throw new Error("Supabase no está configurado en este entorno.");
  }
  return supabase;
}

/**
 * Obtiene publicaciones publicadas de Blog ('blog') o Academies ('academy'),
 * junto con su actividad asociada, autor público y recuento público de plazas restantes.
 */
export async function fetchPublishedPosts(category = "blog") {
  const client = requireSupabaseClient();

  const { data: rows, error } = await client
    .from("blog_posts")
    .select("*, activities(*)")
    .eq("category", category)
    .eq("status", "published")
    .order("is_pinned", { ascending: false })
    .order("published_at", { ascending: false });

  if (error) {
    throw new Error(error.message || "No se pudieron cargar las publicaciones.");
  }

  const posts = (rows || []).map((row) => ({
    ...row,
    activity: extractActivity(row),
  }));

  const authorIds = [
    ...new Set(posts.map((p) => p.author_id).filter(Boolean)),
  ];
  const activityIds = [
    ...new Set(posts.map((p) => p.activity?.id).filter(Boolean)),
  ];

  const [authorsMap, seatsMap] = await Promise.all([
    fetchPublicAuthorsMap(authorIds),
    fetchActivitySeatCountsMap(activityIds),
  ]);

  return posts.map((post) => {
    const act = post.activity;
    const seatInfo = act ? seatsMap[act.id] || null : null;
    return {
      ...post,
      author: post.author_id ? authorsMap[post.author_id] || null : null,
      seatInfo,
    };
  });
}

async function fetchPublicAuthorsMap(authorIds) {
  if (!supabase || !authorIds.length) return {};
  try {
    const { data, error } = await supabase
      .from("public_authors")
      .select("id, display_name, username, avatar_path")
      .in("id", authorIds);
    if (error || !Array.isArray(data)) return {};
    const map = {};
    for (const row of data) {
      map[row.id] = row;
    }
    return map;
  } catch {
    return {};
  }
}

/**
 * Consulta la RPC pública `get_activity_seat_counts(uuid[])` (migración 0004).
 * Si la RPC todavía no está desplegada en el servidor, devuelve {} para fallback limpio.
 */
export async function fetchActivitySeatCountsMap(activityIds) {
  if (!supabase || !Array.isArray(activityIds) || activityIds.length === 0) {
    return {};
  }
  try {
    const { data, error } = await supabase.rpc("get_activity_seat_counts", {
      p_activity_ids: activityIds,
    });
    if (error || !Array.isArray(data)) return {};
    const map = {};
    for (const row of data) {
      if (!row?.activity_id) continue;
      map[row.activity_id] = {
        activity_id: row.activity_id,
        registered_count: Number(row.registered_count ?? 0),
        max_participants:
          row.max_participants === null || row.max_participants === undefined
            ? null
            : Number(row.max_participants),
        remaining_seats:
          row.remaining_seats === null || row.remaining_seats === undefined
            ? null
            : Number(row.remaining_seats),
      };
    }
    return map;
  } catch {
    return {};
  }
}

/**
 * Inscripciones activas del usuario autenticado (uso rápido en listados de Blog / Academies).
 */
export async function fetchMyActivityRegistrations(userId) {
  if (!supabase || !userId) return [];
  const { data, error } = await supabase
    .from("activity_registrations")
    .select("id, activity_id, status, registered_at")
    .eq("user_id", userId)
    .eq("status", "registered");

  if (error) {
    throw new Error(error.message || "No se pudieron cargar tus inscripciones.");
  }
  return data || [];
}

/**
 * Inscripciones del usuario con detalle de actividad y publicación (para "Mi cuenta").
 */
export async function fetchMyAccountRegistrations(userId) {
  const client = requireSupabaseClient();
  if (!userId) return [];

  const { data, error } = await client
    .from("activity_registrations")
    .select(
      "id, activity_id, status, registered_at, activities(id, starts_at, location, max_participants, registration_enabled, blog_posts(id, slug, title, category, image_path, image_alt, status, translations))"
    )
    .eq("user_id", userId)
    .order("registered_at", { ascending: false });

  if (error) {
    throw new Error(error.message || "No se pudieron cargar tus inscripciones.");
  }

  return (data || []).map((row) => {
    const act = Array.isArray(row.activities)
      ? row.activities[0] || null
      : row.activities || null;
    const post = act?.blog_posts
      ? Array.isArray(act.blog_posts)
        ? act.blog_posts[0] || null
        : act.blog_posts
      : null;
    return {
      ...row,
      activity: act,
      post,
    };
  });
}

export async function registerForActivity(activityId) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc("register_for_activity", {
    p_activity_id: activityId,
  });
  if (error) {
    throw new Error(error.message || "No se pudo completar la inscripción.");
  }
  return data;
}

export async function unregisterFromActivity(activityId, userId) {
  const client = requireSupabaseClient();
  const { error } = await client
    .from("activity_registrations")
    .delete()
    .eq("activity_id", activityId)
    .eq("user_id", userId);
  if (error) {
    throw new Error(error.message || "No se pudo cancelar la inscripción.");
  }
}

/**
 * Feed público de Hemeroteca con carrusel de fotos ordenado por position ASC.
 */
export async function fetchPublishedHemeroteca() {
  const client = requireSupabaseClient();

  const { data, error } = await client
    .from("hemeroteca_posts")
    .select("*, hemeroteca_photos(*)")
    .eq("status", "published")
    .order("event_date", { ascending: false, nullsFirst: false })
    .order("published_at", { ascending: false });

  if (error) {
    throw new Error(error.message || "No se pudo cargar la Hemeroteca.");
  }

  return (data || []).map((post) => ({
    ...post,
    photos: [...(post.hemeroteca_photos || [])].sort(
      (a, b) => (a.position ?? 0) - (b.position ?? 0)
    ),
  }));
}

/**
 * Catálogo público activo de Tienda con tallas/variantes ordenadas por position ASC.
 */
export async function fetchActiveStoreCatalog() {
  const client = requireSupabaseClient();

  const { data, error } = await client
    .from("store_products")
    .select("*, store_product_variants(*)")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || "No se pudo cargar el catálogo de la Tienda.");
  }

  return (data || []).map((product) => ({
    ...product,
    variants: [...(product.store_product_variants || [])]
      .filter((v) => v.is_active !== false)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
  }));
}

export async function createStoreReservation({ variantId, quantity = 1, notes = "" }) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc("create_store_reservation", {
    p_variant_id: variantId,
    p_quantity: Number(quantity),
    p_notes: notes && notes.trim() ? notes.trim() : null,
  });
  if (error) {
    throw new Error(error.message || "No se pudo completar la reserva.");
  }
  return data;
}

export async function cancelMyStoreReservation(reservationId) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc("cancel_my_store_reservation", {
    p_reservation_id: reservationId,
  });
  if (error) {
    throw new Error(error.message || "No se pudo cancelar la reserva.");
  }
  return data;
}

/**
 * Reservas del usuario autenticado (usado tanto en /tienda como en /login "Mi cuenta").
 */
export async function fetchMyStoreReservations(userId) {
  const client = requireSupabaseClient();
  if (!userId) return [];

  const { data, error } = await client
    .from("store_reservations")
    .select(
      "*, store_products(id, name, slug, image_path, image_alt, translations), store_product_variants(id, label)"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || "No se pudieron cargar tus reservas.");
  }

  return (data || []).map((row) => ({
    ...row,
    product: Array.isArray(row.store_products)
      ? row.store_products[0] || null
      : row.store_products || null,
    variant: Array.isArray(row.store_product_variants)
      ? row.store_product_variants[0] || null
      : row.store_product_variants || null,
  }));
}
