# Despliegue · 2026-website

Documentación basada en [`Dockerfile`](../Dockerfile) y [`docker-compose.yml`](../docker-compose.yml).

## Dónde está desplegado

- **Servidor:** servidor de la asociación Core Dumped (`core-server`, `hostname: coredumped.etsisi.upm.es`).
- **URL pública:** [https://coredumped.etsisi.upm.es](https://coredumped.etsisi.upm.es)
- **Servicio Docker:** contenedor `main-website` (imagen `main-website:latest`, `restart: unless-stopped`), conectado a la red externa `server-network` y publicado únicamente en `127.0.0.1:8080:80` (detrás del proxy inverso del servidor).
- **Acceso y gestión de secretos:** las credenciales y variables de producción residen en `core-server` / Vaultwarden y las gestiona `@adriansantor` (junto con el equipo de Infraestructuras).

## Cómo se despliega

### 1. Requisitos previos en `core-server`

Antes de desplegar una versión que introduzca cambios de esquema o funciones de backend (como `v1.2.0`), verifica en el stack `2026-supabase-backend`:
- Todos los contenedores `supabase-*` están `Up (healthy)`.
- Están aplicadas las migraciones SQL y desplegadas las Edge Functions requeridas por la versión del frontend.
- `CORS_ALLOWED_ORIGINS` en Kong incluye `https://coredumped.etsisi.upm.es`.

### 2. Arranque del contenedor

```bash
cp .env.example .env   # rellena los valores de producción (están en core-server / Vaultwarden)
chmod 600 .env
docker compose up -d --build
```

### Construcción multi-stage (`Dockerfile`)

1. **Etapa `builder` (`node:22-bookworm-slim`):** sobre Node.js 22 LTS + `npm`, instala `git` y `ca-certificates`; clona `REPO_URL` (`--depth 1`, rama por defecto `main`), guarda el hash del commit en `/tmp/website-commit`, ejecuta `npm install` y `npm run build` (pasando `GITHUB_TOKEN`, `VITE_CARTO_KEY`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`), y extrae `project.updatedAt` de `src/data/projects.json` a `/tmp/projects-updated-at`.
2. **Etapa final (`debian:stable-slim`):** instala `nginx-light`, `cron`, `git`, `ca-certificates`, `tzdata` y `curl`, deja configurada la fuente APT firmada de NodeSource (`node_22.x`) para recompilaciones bajo demanda, ajusta Nginx para enrutado SPA (`try_files $uri $uri/ /index.html;`) y copia `dist/` a `/var/www/html`.

### Auto-actualización por `cron`

El punto de entrada (`/entrypoint.sh`) registra dos tareas programadas protegidas por un lock compartido (`flock` en `/var/lock/website-update.lock`) y arranca `cron` junto a `nginx -g "daemon off;"`:

- **`/usr/local/bin/update-website.sh`** (`CRON_SCHEDULE`, por defecto `59 23 * * *`): consulta `git ls-remote "$REPO_URL" HEAD`. Si el commit difiere de `/var/lib/website-commit`, instala temporalmente `nodejs` 22 LTS, clona, compila, actualiza `/var/www/html`, purga `nodejs` y temporales, y ejecuta `nginx -s reload`.
- **`/usr/local/bin/update-tablon.sh`** (`TABLON_CRON_SCHEDULE`, por defecto `0 * * * *`): si `GITHUB_TOKEN` está definido, consulta `projectV2.updatedAt` en la API GraphQL de GitHub. Si cambia respecto a `/var/lib/projects-updated-at`, recompila sobre el commit actual del sitio, actualiza `/var/www/html`, limpia las herramientas de build y ejecuta `nginx -s reload`.

## Variables de entorno

Los nombres de referencia están en [`.env.example`](../.env.example). **Ningún valor real debe subirse al repositorio.**

| Variable | Para qué sirve | Obligatoria | Valor por defecto en Docker |
| :--- | :--- | :---: | :--- |
| `GITHUB_TOKEN` | Build y cron horario (`update-tablon.sh`) contra GitHub GraphQL (`read:project` / `read:org`) | Opcional *(sin ella usa el respaldo `projects.json`)* | `""` |
| `VITE_SUPABASE_URL` | URL del backend Supabase self-hosted incrustada en el bundle | Sí *(para Comunidad, Tienda, Auth y `/admin`)* | `https://api.coredumped.etsisi.upm.es` |
| `VITE_SUPABASE_ANON_KEY` | Clave pública `anon` de Supabase (**nunca** `SERVICE_ROLE_KEY`) | Sí *(para Comunidad, Tienda, Auth y `/admin`)* | `""` |
| `VITE_CARTO_KEY` | Clave pública de CARTO para los tiles del mapa en `/contacto` | Opcional *(el mapa degrada sin clave)* | `""` |
| `GITHUB_ORG` | Organización del catálogo de proyectos | No | `CoreDumped-ETSISI` |
| `GITHUB_PROJECT_NUMBER` | Número del ProjectV2 del catálogo | No | `11` |
| `REPO_URL` | Repositorio clonado en build y auto-actualización | No | `https://github.com/CoreDumped-ETSISI/2026-website.git` |
| `CRON_SCHEDULE` | Expresión cron de comprobación de cambios en `main` | No | `59 23 * * *` |
| `TABLON_CRON_SCHEDULE` | Expresión cron de comprobación del tablón | No | `0 * * * *` |
| `TZ` | Zona horaria del contenedor para cron y logs | No | `Europe/Madrid` |

## Actualizar, ver logs y volver atrás

```bash
# Forzar actualización inmediata tras un merge a main (sin esperar a las 23:59)
docker exec main-website /usr/local/bin/update-website.sh

# Forzar comprobación del tablón de proyectos
docker exec main-website /usr/local/bin/update-tablon.sh

# Reconstruir la imagen completa (necesario si cambian Dockerfile, docker-compose.yml o .env)
git pull && docker compose up -d --build

# Ver logs de Nginx y de los scripts de cron
docker compose logs -f main-website
```

### Volver a una versión anterior (rollback)

Dado que el `Dockerfile` clona siempre la rama por defecto (`main`) de `REPO_URL`:
1. Para un rollback estable y persistente (evitando que el cron de las `23:59` vuelva a desplegar el commit roto), revierte el merge en `main` en GitHub (`git revert -m 1 <hash-merge>`) y ejecuta:
   ```bash
   docker exec main-website /usr/local/bin/update-website.sh
   ```
2. Si también se requiere rehacer la imagen desde una versión anterior de `Dockerfile` / `docker-compose.yml`, sitúa el repositorio local en el tag deseado (`git checkout v1.1.0`) y recompila con `docker compose up -d --build`.
