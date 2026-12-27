# Arquitectura · 2026-website

## Visión general

`2026-website` es una aplicación web de página única (SPA) estática construida con **React 18**, **Vite 8**, **React Router 7** y **Mantine 7**.

El proyecto no tiene backend propio: tanto los datos del tablón de proyectos como las traducciones al inglés se generan en tiempo de compilación mediante scripts de Node.js y se empaquetan junto con los activos estáticos servidos por **Nginx** dentro de un contenedor **Docker** con auto-actualización programada mediante `cron`.

## Diagrama de componentes y flujo principal

```mermaid
flowchart LR
    GH["GitHub Projects #11 (GraphQL API)"] -->|"fetchProjects.mjs (Octokit)"| PJ["src/data/projects.json"]
    SRC["Código React (src/)"] -->|"translate.mjs (Xenova/opus-mt-es-en)"| I18N["src/i18n/translations.en.json"]
    PJ --> VITE["Vite Build (npm run build)"]
    I18N --> VITE
    SRC --> VITE
    VITE --> DIST["dist/ (estáticos)"]
    DIST --> NGINX["Nginx (nginx-light :80)"]
    NGINX --> USER["Navegador (coredumped.etsisi.upm.es)"]

    CRON1["Cron diario (update-website.sh)"] -->|"git ls-remote HEAD"| REPO["GitHub Repo (main)"]
    CRON1 -->|"Si hay nuevo commit"| VITE
    CRON2["Cron horario (update-tablon.sh)"] -->|"GraphQL updatedAt"| GH
    CRON2 -->|"Si cambia el catálogo"| VITE
```

## Componentes principales

- **Enrutado y layout** (`src/App.jsx`, `src/utils/router/AppRouter.jsx`, `src/components/layout/MainLayout/`): envuelve la aplicación con `MantineProvider` y `LanguageProvider`, montando el layout común y las 5 rutas:
  - `/` (`src/pages/Home/`)
  - `/conocenos` (`src/pages/Conocenos/`)
  - `/tienda` (`src/pages/Tienda/`)
  - `/tablon` (`src/pages/Tablon/`)
  - `/contacto` (`src/pages/Contacto/`)
- **Secciones y componentes reutilizables** (`src/sections/`, `src/components/`, `src/common/`, `src/styles/`): bloques visuales (carga animada, quiénes somos, qué hacemos, tarjetas, overlays y diálogos) y estilos globales.
- **Sincronización del Tablón** (`src/scripts/fetchProjects.mjs`, `src/utils/services/githubProjects.js`, `src/data/projects.json`): consulta la API GraphQL de GitHub (`ProjectV2`) para el catálogo de `CoreDumped-ETSISI` (proyecto `#11`) en fase de `predev` / `prebuild` y guarda la instantánea en `src/data/projects.json`, sin exponer tokens en el navegador. Si `GITHUB_TOKEN` no está configurado, conserva el JSON existente como respaldo.
- **Internacionalización automática (i18n)** (`src/scripts/translate.mjs`, `src/i18n/lang.jsx`, `src/i18n/translations.en.json`): escanea los textos marcados con `<T>...</T>`, `t(...)` y `msg(...)` en `src/`, descarta cadenas en desuso y traduce únicamente las nuevas de español a inglés usando `@huggingface/transformers` con el modelo `Xenova/opus-mt-es-en` (caché local en `.cache/models`).
- **Activos estáticos** (`public/`, `assets/`): iconos SVG, imágenes y tipografías servidas en la build.

## API

**No aplica.** El proyecto no expone ninguna API propia; únicamente consume la API GraphQL de GitHub en tiempo de compilación/cron para alimentar el tablón.

## Despliegue

Documentación basada estrictamente en [Dockerfile](../Dockerfile) y [docker-compose.yml](../docker-compose.yml).

### Dónde y cómo se despliega

- **Entorno:** servidor de la asociación Core Dumped (`hostname: coredumped.etsisi.upm.es`).
- **Servicio Docker:** contenedor `main-website` (imagen `main-website:latest`, `restart: unless-stopped`), conectado a la red externa `server-network` y publicado únicamente en `127.0.0.1:8080:80`.
- **Arranque:**
  ```bash
  docker compose up -d --build
  ```

### Construcción multi-stage (`Dockerfile`)

1. **Etapa `builder` (`node:22-bookworm-slim`):** sobre Node.js 22 LTS + `npm`, instala `git` y `ca-certificates`; clona `REPO_URL` (`--depth 1`), guarda el hash del commit en `/tmp/website-commit`, ejecuta `npm install` y `npm run build`, y extrae `project.updatedAt` de `src/data/projects.json` a `/tmp/projects-updated-at`.
2. **Etapa final (`debian:stable-slim`):** instala `nginx-light`, `cron`, `git`, `ca-certificates`, `tzdata` y `curl`, deja configurada la fuente APT firmada de NodeSource (`node_22.x`) para las recompilaciones bajo demanda, configura Nginx para enrutado SPA (`try_files $uri $uri/ /index.html;`) y copia `dist/` a `/var/www/html`.

### Auto-actualización por `cron`

El punto de entrada (`/entrypoint.sh`) registra dos tareas programadas protegidas por un lock compartido (`flock` en `/var/lock/website-update.lock`) y arranca `cron` + `nginx -g "daemon off;"`:

- **`/usr/local/bin/update-website.sh`** (`CRON_SCHEDULE`, por defecto `59 23 * * *`): consulta `git ls-remote "$REPO_URL" HEAD`. Si el commit difiere de `/var/lib/website-commit`, instala temporalmente `nodejs` 22 LTS (que incluye `npm`), clona, compila, actualiza `/var/www/html`, purga `nodejs` y la caché temporal, y ejecuta `nginx -s reload`.
- **`/usr/local/bin/update-tablon.sh`** (`TABLON_CRON_SCHEDULE`, por defecto `0 * * * *`): si `GITHUB_TOKEN` está definido, consulta `projectV2.updatedAt` en la API GraphQL de GitHub. Si la fecha difiere de `/var/lib/projects-updated-at`, reconstruye sobre el commit actual del sitio, reemplaza `/var/www/html`, limpia las herramientas de build y ejecuta `nginx -s reload`.

### Variables de entorno

Referencia base para desarrollo local en [.env.example](../.env.example). **Ningún valor real debe subirse al repositorio.**

| Variable | Uso | Valor por defecto en Docker | Notas |
| :--- | :--- | :--- | :--- |
| `GITHUB_TOKEN` | Build (`build.args`) y runtime (`update-tablon.sh`) | `""` (vacío) | Permiso `read:project` (`read:org` en tokens clásicos). En producción solo reside en el servidor y lo gestiona `@adriansantor`. |
| `VITE_CARTO_KEY` | Build (`build.args`) y crons de recompilación (`update-website.sh`, `update-tablon.sh`) | `""` (vacío) | Clave de CARTO incrustada en el cliente para los tiles del mapa de Contacto (`MapaContacto.jsx`). |
| `VITE_SUPABASE_URL` | Build (`build.args`) y crons de recompilación (`update-website.sh`, `update-tablon.sh`) | `https://api.coredumped.etsisi.upm.es` | URL de la instancia de Supabase usada por el flujo de autenticación. |
| `VITE_SUPABASE_ANON_KEY` | Build (`build.args`) y crons de recompilación (`update-website.sh`, `update-tablon.sh`) | `""` (vacío) | Clave pública `anon` de Supabase usada por el flujo de autenticación; nunca usar la `SERVICE_ROLE_KEY`. |
| `GITHUB_ORG` | Script `fetchProjects.mjs` y `update-tablon.sh` | `CoreDumped-ETSISI` | Organización de GitHub del catálogo. |
| `GITHUB_PROJECT_NUMBER` | Script `fetchProjects.mjs` y `update-tablon.sh` | `11` | Número del ProjectV2 del catálogo. |
| `REPO_URL` | Build y scripts de `cron` en Docker | `https://github.com/CoreDumped-ETSISI/2026-website.git` | Repositorio clonado al compilar/actualizar. |
| `CRON_SCHEDULE` | `entrypoint.sh` | `59 23 * * *` | Frecuencia de comprobación de cambios en el repositorio. |
| `TABLON_CRON_SCHEDULE` | `entrypoint.sh` | `0 * * * *` | Frecuencia de comprobación de cambios en el tablón. |
| `TZ` | Contenedor Docker | `Europe/Madrid` | Zona horaria para `cron` y logs. |
