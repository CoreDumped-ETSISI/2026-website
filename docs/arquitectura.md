# Arquitectura · 2026-website

## Visión general

`2026-website` es una aplicación web de página única (SPA) construida con **React 19**, **Vite 8**, **React Router 7**, **Mantine 7** y **Leaflet**. Se compila como sitio estático servido por **Nginx** dentro de un contenedor **Docker** con auto-actualización mediante `cron` (ver [`despliegue.md`](./despliegue.md)).

El repositorio contiene únicamente el frontend cliente y scripts de compilación:
- El **Tablón de proyectos** y las traducciones base **ES→EN** se generan en tiempo de compilación mediante scripts de Node.js (`fetchProjects.mjs` y `translate.mjs`).
- La **autenticación**, **Comunidad** (Academies, Blog, Hemeroteca), **Tienda** y **Panel de administración** se comunican en tiempo de ejecución con la instancia self-hosted de **Supabase** de Core Dumped (`2026-supabase-backend`, `https://api.coredumped.etsisi.upm.es`).

## Componentes

```mermaid
flowchart LR
    subgraph BUILD["Compilación y Cron (Node 22 LTS)"]
        GH["GitHub Projects #11 (GraphQL API)"] -->|"fetchProjects.mjs"| PJ["src/data/projects.json"]
        SRC["Código React (src/)"] -->|"translate.mjs (opus-mt-es-en)"| I18N["src/i18n/translations.en.json"]
        PJ --> VITE["Vite Build (npm run build)"]
        I18N --> VITE
        SRC --> VITE
        VITE --> DIST["dist/ (estáticos)"]
    end

    DIST --> NGINX["Nginx (main-website :80)"]
    NGINX --> USER["Navegador (coredumped.etsisi.upm.es)"]

    USER -->|"Auth, PostgREST (RLS) y RPCs"| SUPA["Supabase Self-Hosted (api.coredumped.etsisi.upm.es)"]
    USER -->|"Edge Functions + Storage/imgproxy"| SUPA
    USER -->|"Tiles del mapa en /contacto"| CARTO["CARTO / Leaflet"]
```

| Componente | Qué hace | Dónde está el código |
| :--- | :--- | :--- |
| **Enrutado y carga progresiva** | Define las rutas SPA con carga diferida (`lazy`) y esqueletos de carga (`Suspense`) dentro de `MainLayout`. | `src/App.jsx`, `src/utils/router/AppRouter.jsx`, `src/common/Loading/` |
| **Layout y navegación** | Barra superior con menú **Comunidad** (`Academies`, `Blog`, `Hemeroteca`, `Tablón`), `Tienda`, `Contacto`, acceso a `Mi cuenta` y enlace condicional `Admin`. | `src/components/layout/MainLayout/`, `src/components/layout/Navbar/` |
| **Autenticación y roles** | Gestiona la sesión de Supabase (`coredumped-auth-token`), consulta `public.user_roles`, expone `isAdmin`, `isEditor`, `canAccessAdminPanel` y valida redirecciones seguras (`getSafeRedirect`). | `src/context/AuthContext.jsx`, `src/utils/services/supabaseClient.js`, `src/pages/Login/` |
| **Contenido público y Tienda** | Consulta posts publicados (`blog_posts`, `activities`), plazas disponibles y autores públicos, gestiona inscripciones a actividades, reservas de tienda y cancelaciones en Supabase. | `src/utils/services/publicContent.js`, `src/pages/Academies/`, `src/pages/Blog/`, `src/pages/Hemeroteca/`, `src/pages/Tienda/` |
| **Panel de administración** | Interfaz por pestañas según rol (`editor`: Blog y Hemeroteca; `admin`: además Academies, Tienda y Usuarios) con llamadas autenticadas a Edge Functions y subida directa de media. | `src/pages/Admin/`, `src/utils/services/adminApi.js`, `src/components/ui/SafeMarkdown.jsx` |
| **Tablón de proyectos** | Sincroniza en `predev`/`prebuild` el catálogo de `CoreDumped-ETSISI` (ProjectV2 `#11`) vía GraphQL en `src/data/projects.json` sin exponer tokens al navegador. | `src/scripts/fetchProjects.mjs`, `src/utils/services/githubProjects.js`, `src/utils/projectTeam.js`, `src/pages/Tablon/` |
| **Internacionalización (i18n)** | Extrae cadenas `<T>`, `t(...)` y `msg(...)` en compilación y traduce solo las nuevas de ES a EN con `Transformers.js` (`Xenova/opus-mt-es-en`); para contenido dinámico usa traducciones JSONB de Supabase. | `src/scripts/translate.mjs`, `src/i18n/lang.jsx`, `src/i18n/translations.en.json` |
| **Conócenos y Contacto** | Portada principal (`/`) con secciones de la asociación y galería; página `/contacto` con mapa interactivo (`Leaflet` + `CARTO`). | `src/pages/Conocenos/`, `src/sections/`, `src/pages/Contacto/`, `src/components/Map/` |

### Rutas de la aplicación

- `/` — `Conocenos` (portada principal)
- `/academies` y `/academies/:slug` — `Academies`
- `/blog` y `/blog/:slug` — `Blog`
- `/hemeroteca` y `/hemeroteca/:slug` — `Hemeroteca`
- `/tienda` y `/tienda/:slug` — `Tienda`
- `/tablon` — `Tablon`
- `/contacto` — `Contacto`
- `/login`, `/auth/callback`, `/reset-password` — `SignIn` y *Mi cuenta* (*Mis inscripciones* y *Mis reservas*)
- `/admin` y `/admin/:section` — `AdminPanel` (`academies`, `tienda`, `blog`, `hemeroteca`, `usuarios`)

## Flujo principal

### 1. Compilación y actualización automática de contenidos estáticos
1. Al ejecutar `npm run build` (en local o desde los crons del contenedor Docker), `prebuild` lanza `fetchProjects.mjs` (consulta GraphQL a GitHub Projects `#11` o usa el respaldo `src/data/projects.json` si no hay `GITHUB_TOKEN`) y `translate.mjs` (actualiza `src/i18n/translations.en.json` solo para textos nuevos).
2. Vite genera el bundle en `dist/` incrustando las variables públicas `VITE_*` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_CARTO_KEY`).
3. Nginx sirve `dist/` con enrutado SPA (`try_files $uri $uri/ /index.html;`).

### 2. Interacción dinámica con Supabase (Comunidad, Tienda y `/admin`)
1. El navegador carga el cliente de `supabaseClient.js` con la clave pública `anon`.
2. Las vistas públicas (`Academies`, `Blog`, `Hemeroteca`, `Tienda`) consultan tablas protegidas con **RLS** y RPCs seguras (`get_activity_seat_counts`, reservas e inscripciones), sirviendo imágenes públicas desde Storage + `imgproxy`.
3. Al iniciar sesión (`/login`), `AuthContext` mantiene el JWT en `localStorage` (`coredumped-auth-token`) y resuelve los roles de `public.user_roles`.
4. Las operaciones privilegiadas del panel `/admin` se envían mediante `adminApi.js` con `Bearer <JWT>` a las **Supabase Edge Functions** (`blog-posts`, `hemeroteca-posts`, `hemeroteca-photos`, `store-admin`, `admin-users`, `media-upload`) del repositorio `2026-supabase-backend`.

## Datos

- **En el repositorio:** instantánea pública del catálogo de proyectos (`src/data/projects.json`), diccionario ES→EN (`src/i18n/translations.en.json`) y activos estáticos (`public/`, `assets/`). No se almacenan credenciales ni datos personales.
- **En el navegador:** sesión de autenticación de Supabase en `localStorage` bajo la clave `coredumped-auth-token` y preferencia de idioma.
- **En Supabase (`2026-supabase-backend`):** cuentas, roles, publicaciones de Blog/Academies, actividades e inscripciones, entradas/fotos de Hemeroteca, catálogo/tallas/reservas de Tienda y archivos multimedia en buckets públicos (`blog-media`, `hemeroteca-media`, `store-media`) y privados (`draft-media`).

## Dependencias externas

- **Supabase self-hosted de Core Dumped** (`https://api.coredumped.etsisi.upm.es`, mantenido en `2026-supabase-backend`): Auth, PostgreSQL/PostgREST, Storage, `imgproxy` y Edge Functions.
- **API GraphQL de GitHub (`CoreDumped-ETSISI`, ProjectV2 `#11`)**: fuente del Tablón en build y en el cron horario.
- **Hugging Face (`Xenova/opus-mt-es-en`)**: descargado en caché local (`.cache/models`) solo cuando existen cadenas nuevas sin traducir en `src/i18n/translations.en.json`.
- **CARTO / Leaflet**: proveedor de tiles del mapa interactivo en `/contacto`.
- **API propia:** este repositorio **no expone una API propia** (por eso `docs/api.md` no aplica); la API y las políticas RLS viven en `2026-supabase-backend`.

## Despliegue

Toda la configuración de Docker, crons, variables de entorno de producción, actualización manual, logs y rollback está documentada en [`docs/despliegue.md`](./despliegue.md).

## Decisiones relacionadas

- [0001 · SPA estática y sincronización en compilación con Docker y cron](./decisiones/0001-spa-estatica-y-sync-en-build.md)
- [0002 · Integración con Supabase self-hosted para Comunidad, Tienda y Panel de Administración](./decisiones/0002-integracion-supabase-self-hosted.md)
- [0003 · Traducción automática ES→EN en compilación con Transformers.js](./decisiones/0003-traduccion-automatica-build-i18n.md)
