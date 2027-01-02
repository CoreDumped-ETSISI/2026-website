# 0002 · Integración con Supabase self-hosted para Comunidad, Tienda y Panel de Administración

Fecha: 2027-01-02 · Estado: aceptada

## Contexto

A partir de `v1.1.0`, la web necesitaba funcionalidades dinámicas con persistencia, cuentas de socios, control de roles y subida de imágenes: Academies y Blog con inscripciones a actividades y límite de plazas, Hemeroteca fotográfica, Tienda con stock/tallas y reservas cancelables, y un Panel de Administración (`/admin`) diferenciado para roles `editor` y `admin`. Mantener la web puramente estática no permitía gestionar estado transaccional ni autenticación.

## Decisión

Mantener `2026-website` como frontend estático y conectar en tiempo de ejecución con la instancia self-hosted de **Supabase** de Core Dumped (`https://api.coredumped.etsisi.upm.es`, mantenida en el repositorio `2026-supabase-backend`):
- Autenticación y roles desde `AuthContext` (`@supabase/supabase-js` con clave pública `VITE_SUPABASE_ANON_KEY`).
- Lecturas públicas y operaciones de usuario mediante PostgREST protegido con **RLS** y RPCs atómicas (`get_activity_seat_counts`, inscripciones y reservas/cancelaciones en `publicContent.js`).
- Operaciones administrativas y subida/recodificación de imágenes WebP mediante **Supabase Edge Functions** autenticadas por JWT (`adminApi.js`) y servicio de imágenes vía Storage + `imgproxy`.

## Alternativas descartadas

- **Construir un backend REST propio dentro de `2026-website`:** descartado para no duplicar infraestructura de autenticación, almacenamiento de archivos, control de acceso y mantenimiento respecto al stack común de socios de Core Dumped.
- **Usar un servicio SaaS externo propietario (Firebase / Supabase Cloud):** descartado por preferencia de soberanía de datos en el servidor propio de la asociación (`core-server`) y cumplimiento RGPD.

## Consecuencias

- **Ventajas:** separación limpia entre frontend (`2026-website`) y backend/políticas de seguridad (`2026-supabase-backend`); la clave privada `SERVICE_ROLE_KEY` nunca toca el frontend; las imágenes se optimizan al vuelo con `imgproxy` y los borradores quedan aislados en `draft-media`.
- **A mantener/vigilar:** las releases del frontend que dependan de nuevas tablas, RPCs o Edge Functions (como `v1.2.0`) requieren desplegar previamente las migraciones correspondientes en `core-server` y verificar `CORS_ALLOWED_ORIGINS` en Kong antes de mergear a `main`.
