# Etapa 1: Build inicial de la aplicación Vite + React desde GitHub (Node 22 LTS)
FROM node:22-bookworm-slim AS builder
ARG REPO_URL=https://github.com/CoreDumped-ETSISI/2026-website.git
ARG GITHUB_TOKEN=""
ARG VITE_CARTO_KEY=""
ARG VITE_SUPABASE_URL="https://api.coredumped.etsisi.upm.es"
ARG VITE_SUPABASE_ANON_KEY=""
ENV GITHUB_TOKEN=$GITHUB_TOKEN \
    VITE_CARTO_KEY=$VITE_CARTO_KEY \
    VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
RUN apt-get update && apt-get install -y --no-install-recommends \
    git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN git clone --depth 1 "$REPO_URL" . \
    && git rev-parse HEAD > /tmp/website-commit \
    && npm install \
    && npm run build \
    && node -e 'const fs = require("fs"); try { const p = JSON.parse(fs.readFileSync("src/data/projects.json", "utf8")); const u = (p && p.project && p.project.updatedAt) || ""; fs.writeFileSync("/tmp/projects-updated-at", u ? u + "\n" : ""); } catch { fs.writeFileSync("/tmp/projects-updated-at", ""); }'

# Etapa 2: Servidor web ligero sobre debian:stable-slim con auto-actualización
FROM debian:stable-slim

ENV TZ=Europe/Madrid \
    REPO_URL=https://github.com/CoreDumped-ETSISI/2026-website.git \
    CRON_SCHEDULE="59 23 * * *" \
    TABLON_CRON_SCHEDULE="0 * * * *" \
    GITHUB_TOKEN="" \
    VITE_CARTO_KEY="" \
    VITE_SUPABASE_URL="https://api.coredumped.etsisi.upm.es" \
    VITE_SUPABASE_ANON_KEY=""

RUN apt-get update && apt-get install -y --no-install-recommends \
    nginx-light cron git ca-certificates tzdata curl \
    && install -d -m 0755 /etc/apt/keyrings \
    && curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key -o /etc/apt/keyrings/nodesource.asc \
    && chmod a+r /etc/apt/keyrings/nodesource.asc \
    && echo "deb [signed-by=/etc/apt/keyrings/nodesource.asc] https://deb.nodesource.com/node_22.x nodistro main" > /etc/apt/sources.list.d/nodesource.list \
    && printf 'Package: nodejs\nPin: origin deb.nodesource.com\nPin-Priority: 600\n' > /etc/apt/preferences.d/nodesource \
    && rm -rf /var/lib/apt/lists/* \
    && rm -f /var/www/html/index.nginx-debian.html \
    && sed -i 's|try_files \$uri \$uri/ =404;|try_files \$uri \$uri/ /index.html;|' /etc/nginx/sites-available/default

COPY --from=builder /app/dist /var/www/html
COPY --from=builder /tmp/website-commit /var/lib/website-commit
COPY --from=builder /tmp/projects-updated-at /var/lib/projects-updated-at

RUN printf '%s\n' \
    '#!/bin/sh' \
    'set -e' \
    '' \
    'export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"' \
    'export DEBIAN_FRONTEND=noninteractive' \
    '' \
    'REPO_URL="${REPO_URL:-https://github.com/CoreDumped-ETSISI/2026-website.git}"' \
    'HASH_FILE="/var/lib/website-commit"' \
    'PROJECTS_UPDATED_FILE="/var/lib/projects-updated-at"' \
    'BUILD_DIR="/tmp/website-build"' \
    'LOCK_FILE="/var/lock/website-update.lock"' \
    '' \
    'mkdir -p /var/lock' \
    'exec 9>"$LOCK_FILE"' \
    'flock 9' \
    '' \
    'echo "[$(date "+%Y-%m-%d %H:%M:%S")] Comprobando cambios en $REPO_URL..."' \
    '' \
    'REMOTE_HASH=$(git ls-remote "$REPO_URL" HEAD | cut -f1)' \
    'if [ -z "$REMOTE_HASH" ]; then' \
    '    echo "[$(date "+%Y-%m-%d %H:%M:%S")] Error: no se pudo obtener el commit remoto."' \
    '    exit 1' \
    'fi' \
    '' \
    'LOCAL_HASH=""' \
    'if [ -f "$HASH_FILE" ]; then' \
    '    LOCAL_HASH=$(cat "$HASH_FILE")' \
    'fi' \
    '' \
    'if [ "$REMOTE_HASH" = "$LOCAL_HASH" ]; then' \
    '    echo "[$(date "+%Y-%m-%d %H:%M:%S")] Sin cambios en la web ($REMOTE_HASH)."' \
    '    exit 0' \
    'fi' \
    '' \
    'echo "[$(date "+%Y-%m-%d %H:%M:%S")] Cambio detectado en la web ($LOCAL_HASH -> $REMOTE_HASH). Descargando dependencias y compilando..."' \
    '' \
    'cleanup() {' \
    '    echo "[$(date "+%Y-%m-%d %H:%M:%S")] Eliminando código fuente y herramientas de compilación..."' \
    '    cd /' \
    '    rm -rf "$BUILD_DIR" /root/.npm' \
    '    apt-get purge -y --auto-remove nodejs >/dev/null 2>&1 || true' \
    '    rm -rf /var/lib/apt/lists/*' \
    '}' \
    'trap cleanup EXIT' \
    '' \
    'apt-get update' \
    'apt-get install -y --no-install-recommends nodejs' \
    '' \
    'rm -rf "$BUILD_DIR"' \
    'git clone --depth 1 "$REPO_URL" "$BUILD_DIR"' \
    'cd "$BUILD_DIR"' \
    'npm install' \
    'npm run build' \
    '' \
    'BUILT_PROJECTS_UPDATED=$(node -e '\''const fs=require("fs"); try { const p=JSON.parse(fs.readFileSync("src/data/projects.json","utf8")); console.log((p && p.project && p.project.updatedAt) || ""); } catch {}'\'' 2>/dev/null || true)' \
    '' \
    'rm -rf /var/www/html/*' \
    'cp -r "$BUILD_DIR"/dist/* /var/www/html/' \
    'echo "$REMOTE_HASH" > "$HASH_FILE"' \
    'if [ -n "$BUILT_PROJECTS_UPDATED" ]; then echo "$BUILT_PROJECTS_UPDATED" > "$PROJECTS_UPDATED_FILE"; fi' \
    '' \
    'nginx -s reload' \
    'echo "[$(date "+%Y-%m-%d %H:%M:%S")] Sitio actualizado y recargado con éxito ($REMOTE_HASH)."' \
    > /usr/local/bin/update-website.sh

RUN printf '%s\n' \
    '#!/bin/sh' \
    'set -e' \
    '' \
    'export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"' \
    'export DEBIAN_FRONTEND=noninteractive' \
    '' \
    'REPO_URL="${REPO_URL:-https://github.com/CoreDumped-ETSISI/2026-website.git}"' \
    'GITHUB_ORG="${GITHUB_ORG:-CoreDumped-ETSISI}"' \
    'GITHUB_PROJECT_NUMBER="${GITHUB_PROJECT_NUMBER:-11}"' \
    'HASH_FILE="/var/lib/website-commit"' \
    'PROJECTS_UPDATED_FILE="/var/lib/projects-updated-at"' \
    'BUILD_DIR="/tmp/website-build"' \
    'LOCK_FILE="/var/lock/website-update.lock"' \
    '' \
    'mkdir -p /var/lock' \
    'exec 9>"$LOCK_FILE"' \
    'flock 9' \
    '' \
    'if [ -z "$GITHUB_TOKEN" ]; then' \
    '    echo "[$(date "+%Y-%m-%d %H:%M:%S")] GITHUB_TOKEN no configurado; se omite la actualización del tablón."' \
    '    exit 0' \
    'fi' \
    '' \
    'echo "[$(date "+%Y-%m-%d %H:%M:%S")] Comprobando cambios en el tablón ($GITHUB_ORG/projects/$GITHUB_PROJECT_NUMBER)..."' \
    '' \
    'QUERY="{\"query\":\"query { organization(login: \\\"$GITHUB_ORG\\\") { projectV2(number: $GITHUB_PROJECT_NUMBER) { updatedAt } } }\"}"' \
    'REMOTE_PROJECTS_UPDATED=$(curl -fsSL -H "Authorization: Bearer $GITHUB_TOKEN" -H "Content-Type: application/json" -d "$QUERY" https://api.github.com/graphql 2>/dev/null | sed -n '\''s/.*"updatedAt":"\([^"]*\)".*/\1/p'\'' | head -n 1 || true)' \
    'if [ -z "$REMOTE_PROJECTS_UPDATED" ]; then' \
    '    echo "[$(date "+%Y-%m-%d %H:%M:%S")] Error: no se pudo obtener la fecha de actualización del tablón."' \
    '    exit 1' \
    'fi' \
    '' \
    'LOCAL_PROJECTS_UPDATED=""' \
    'if [ -f "$PROJECTS_UPDATED_FILE" ]; then' \
    '    LOCAL_PROJECTS_UPDATED=$(cat "$PROJECTS_UPDATED_FILE")' \
    'fi' \
    '' \
    'if [ "$REMOTE_PROJECTS_UPDATED" = "$LOCAL_PROJECTS_UPDATED" ]; then' \
    '    echo "[$(date "+%Y-%m-%d %H:%M:%S")] Sin cambios en el tablón ($REMOTE_PROJECTS_UPDATED)."' \
    '    exit 0' \
    'fi' \
    '' \
    'echo "[$(date "+%Y-%m-%d %H:%M:%S")] Cambio detectado en el tablón ($LOCAL_PROJECTS_UPDATED -> $REMOTE_PROJECTS_UPDATED). Descargando dependencias y compilando..."' \
    '' \
    'cleanup() {' \
    '    echo "[$(date "+%Y-%m-%d %H:%M:%S")] Eliminando código fuente y herramientas de compilación..."' \
    '    cd /' \
    '    rm -rf "$BUILD_DIR" /root/.npm' \
    '    apt-get purge -y --auto-remove nodejs >/dev/null 2>&1 || true' \
    '    rm -rf /var/lib/apt/lists/*' \
    '}' \
    'trap cleanup EXIT' \
    '' \
    'apt-get update' \
    'apt-get install -y --no-install-recommends nodejs' \
    '' \
    'LOCAL_HASH=""' \
    'if [ -f "$HASH_FILE" ]; then' \
    '    LOCAL_HASH=$(cat "$HASH_FILE")' \
    'fi' \
    '' \
    'rm -rf "$BUILD_DIR"' \
    'CLONED_LOCAL="0"' \
    'if [ -n "$LOCAL_HASH" ]; then' \
    '    mkdir -p "$BUILD_DIR"' \
    '    if git -C "$BUILD_DIR" init -q \' \
    '        && git -C "$BUILD_DIR" remote add origin "$REPO_URL" \' \
    '        && git -C "$BUILD_DIR" fetch --depth 1 origin "$LOCAL_HASH" \' \
    '        && git -C "$BUILD_DIR" checkout -q FETCH_HEAD; then' \
    '        CLONED_LOCAL="1"' \
    '    else' \
    '        rm -rf "$BUILD_DIR"' \
    '    fi' \
    'fi' \
    'if [ "$CLONED_LOCAL" != "1" ]; then' \
    '    git clone --depth 1 "$REPO_URL" "$BUILD_DIR"' \
    'fi' \
    '' \
    'cd "$BUILD_DIR"' \
    'npm install' \
    'npm run build' \
    '' \
    'BUILT_PROJECTS_UPDATED=$(node -e '\''const fs=require("fs"); try { const p=JSON.parse(fs.readFileSync("src/data/projects.json","utf8")); console.log((p && p.project && p.project.updatedAt) || ""); } catch {}'\'' 2>/dev/null || true)' \
    '' \
    'rm -rf /var/www/html/*' \
    'cp -r "$BUILD_DIR"/dist/* /var/www/html/' \
    'if [ "$CLONED_LOCAL" != "1" ]; then' \
    '    git -C "$BUILD_DIR" rev-parse HEAD > "$HASH_FILE"' \
    'fi' \
    'if [ -n "$BUILT_PROJECTS_UPDATED" ]; then' \
    '    echo "$BUILT_PROJECTS_UPDATED" > "$PROJECTS_UPDATED_FILE"' \
    'else' \
    '    echo "$REMOTE_PROJECTS_UPDATED" > "$PROJECTS_UPDATED_FILE"' \
    'fi' \
    '' \
    'nginx -s reload' \
    'echo "[$(date "+%Y-%m-%d %H:%M:%S")] Tablón actualizado y recargado con éxito (${BUILT_PROJECTS_UPDATED:-$REMOTE_PROJECTS_UPDATED})."' \
    > /usr/local/bin/update-tablon.sh

RUN printf '%s\n' \
    '#!/bin/sh' \
    'set -e' \
    '' \
    'REPO_URL="${REPO_URL:-https://github.com/CoreDumped-ETSISI/2026-website.git}"' \
    'CRON_SCHEDULE="${CRON_SCHEDULE:-59 23 * * *}"' \
    'TABLON_CRON_SCHEDULE="${TABLON_CRON_SCHEDULE:-0 * * * *}"' \
    'GITHUB_ORG="${GITHUB_ORG:-CoreDumped-ETSISI}"' \
    'GITHUB_PROJECT_NUMBER="${GITHUB_PROJECT_NUMBER:-11}"' \
    'HASH_FILE="/var/lib/website-commit"' \
    '' \
    'if [ -n "$TZ" ] && [ -f "/usr/share/zoneinfo/$TZ" ]; then' \
    '    ln -snf "/usr/share/zoneinfo/$TZ" /etc/localtime' \
    '    echo "$TZ" > /etc/timezone' \
    'fi' \
    '' \
    'if [ ! -s "$HASH_FILE" ]; then' \
    '    git ls-remote "$REPO_URL" HEAD 2>/dev/null | cut -f1 > "$HASH_FILE" || true' \
    'fi' \
    '' \
    'printf "%s\n" \' \
    '    "PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \' \
    '    "REPO_URL=$REPO_URL" \' \
    '    "GITHUB_TOKEN=$GITHUB_TOKEN" \' \
    '    "GITHUB_ORG=$GITHUB_ORG" \' \
    '    "GITHUB_PROJECT_NUMBER=$GITHUB_PROJECT_NUMBER" \' \
    '    "VITE_CARTO_KEY=$VITE_CARTO_KEY" \' \
    '    "VITE_SUPABASE_URL=$VITE_SUPABASE_URL" \' \
    '    "VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY" \' \
    '    "$CRON_SCHEDULE root /usr/local/bin/update-website.sh >> /proc/1/fd/1 2>>/proc/1/fd/2" \' \
    '    > /etc/cron.d/website-updater' \
    'chmod 0644 /etc/cron.d/website-updater' \
    '' \
    'printf "%s\n" \' \
    '    "PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \' \
    '    "REPO_URL=$REPO_URL" \' \
    '    "GITHUB_TOKEN=$GITHUB_TOKEN" \' \
    '    "GITHUB_ORG=$GITHUB_ORG" \' \
    '    "GITHUB_PROJECT_NUMBER=$GITHUB_PROJECT_NUMBER" \' \
    '    "VITE_CARTO_KEY=$VITE_CARTO_KEY" \' \
    '    "VITE_SUPABASE_URL=$VITE_SUPABASE_URL" \' \
    '    "VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY" \' \
    '    "$TABLON_CRON_SCHEDULE root /usr/local/bin/update-tablon.sh >> /proc/1/fd/1 2>>/proc/1/fd/2" \' \
    '    > /etc/cron.d/tablon-updater' \
    'chmod 0644 /etc/cron.d/tablon-updater' \
    '' \
    'cron' \
    'exec nginx -g "daemon off;"' \
    > /entrypoint.sh

RUN chmod +x /usr/local/bin/update-website.sh /usr/local/bin/update-tablon.sh /entrypoint.sh

EXPOSE 80
CMD ["/entrypoint.sh"]
