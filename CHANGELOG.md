# Changelog

Todos los cambios relevantes de este proyecto se documentan aquí siguiendo *Semantic Versioning*.

## [v1.1.0] - 2026-11-29

### Añadido
- Nueva aplicación web construida con **React 18**, **Vite 8**, **React Router 7** y **Mantine 7**.
- Páginas y secciones principales: Inicio (`/`), Conócenos (`/conocenos`), Tienda (`/tienda`), Tablón (`/tablon`) y Contacto (`/contacto`).
- Integración del **Tablón** con el Catálogo de Proyectos de GitHub (`CoreDumped-ETSISI`, ProjectV2 `#11`) mediante GraphQL (`src/scripts/fetchProjects.mjs`) y respaldo en `src/data/projects.json`.
- Traducción automática ES→EN en tiempo de compilación (`src/scripts/translate.mjs`) con `@huggingface/transformers` (`Xenova/opus-mt-es-en`).
- Actualización del despliegue en Docker con script y `cron` independiente cada hora para el tablón (`/usr/local/bin/update-tablon.sh`) y paso de `GITHUB_TOKEN` en `docker-compose.yml`.
- Enlace e icono de Discord en Contacto, créditos de desarrolladores en el footer y licencia `Apache-2.0`.

### Cambiado
- Rediseño completo de componentes visuales, galería con modal, tarjetas de departamentos/colaboradores y diseño responsive.
- Eliminación de proyectos de prueba del tablón en el repositorio (`src/data/projects.sample.js` ignorado en Git).

### Corregido
- Ajustes de enrutado SPA en Nginx, visualización de SVGs, botón de cierre en modales del tablón y ubicación en Contacto.

## [v1.0.0] - 2026-10-19

### Añadido
- Versión web estática inicial (`Stable static`) de Core Dumped.
- Configuración inicial de despliegue en contenedor Docker con Nginx.
