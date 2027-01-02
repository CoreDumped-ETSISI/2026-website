# 0001 · SPA estática y sincronización en compilación con Docker y cron

Fecha: 2026-11-29 · Estado: aceptada

## Contexto

La web de Core Dumped debe desplegarse en el servidor de la asociación (`core-server`) consumiendo pocos recursos, servir rápidamente sus páginas públicas y mostrar el Tablón de proyectos actualizado a partir del Catálogo de GitHub Projects (`CoreDumped-ETSISI`, ProjectV2 `#11`) sin exponer el `GITHUB_TOKEN` en el navegador.

## Decisión

Compilar el frontend como una SPA estática (React + Vite) servida por `nginx-light` en un contenedor Docker multi-stage (`Dockerfile` + `docker-compose.yml`), generando la instantánea del tablón (`src/data/projects.json`) en tiempo de compilación (`src/scripts/fetchProjects.mjs`). Dentro del contenedor, dos tareas `cron` protegidas con `flock` actualizan automáticamente el sitio cuando cambia `main` (`update-website.sh`, diario) o cuando cambia `projectV2.updatedAt` en GitHub (`update-tablon.sh`, cada hora), instalando y purgando `nodejs` 22 LTS bajo demanda.

## Alternativas descartadas

- **Consultar la API GraphQL de GitHub directamente desde el navegador:** descartado porque exige un token con permiso `read:project` que nunca debe exponerse en el cliente y sometería a los usuarios a límites de tasa.
- **Servidor SSR (Next.js / Node permanente en producción):** descartado para evitar mantener un proceso Node.js residente en memoria cuando las páginas informativas y el tablón pueden servirse como ficheros estáticos con Nginx.

## Consecuencias

- **Ventajas:** consumo mínimo en reposo (solo Nginx + cron), cero exposición de `GITHUB_TOKEN` al cliente, respaldo local (`src/data/projects.json`) que permite ejecutar `npm run dev` sin configurar secretos, y despliegue autónomo tras cada merge a `main`.
- **A mantener/vigilar:** cualquier variable `VITE_*` se incrusta en tiempo de compilación, por lo que al cambiar `.env` hay que reconstruir el contenedor; además, los merges a `main` tardan hasta las `23:59` en reflejarse salvo que se ejecute manualmente `docker exec main-website /usr/local/bin/update-website.sh`.
