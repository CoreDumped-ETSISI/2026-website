# Changelog

Todos los cambios relevantes de este proyecto se documentan aquí siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Semantic Versioning](https://semver.org/lang/es/).

## [Sin publicar]

## [v1.2.0] - 2027-01-02

### Añadido
- **Autenticación y Mi cuenta con Supabase** (`/login`, `/auth/callback`, `/reset-password`): inicio de sesión, recuperación de contraseña, gestión de sesión y roles (`AuthContext`), enlace de acceso en la barra de navegación y apartados **Mis inscripciones** y **Mis reservas**.
- **Panel de administración (`/admin`, `/admin/:section`)** restringido por roles (`editor` y `admin`), cliente autenticado para Edge Functions (`src/utils/services/adminApi.js`) y renderizador seguro `SafeMarkdown`:
  - Gestión de **Blog** y **Academies** con actividades asociadas y listado de inscritos.
  - Gestión de **Hemeroteca** con posts, carrusel de fotos y subida directa de imágenes con drag-and-drop y previsualización.
  - Gestión de **Tienda** (productos, tallas, stock y reservas).
  - Gestión de **Usuarios** (cuentas, roles, invitaciones y lista negra).
- **Menú Comunidad y feeds públicos conectados a Supabase** (`src/utils/services/publicContent.js`):
  - **Academies** (`/academies`, `/academies/:slug`) y **Blog** (`/blog`, `/blog/:slug`) con filtros activos, modales enlazables por `:slug`, contador público de plazas e inscripción/desinscripción a actividades.
  - **Hemeroteca** (`/hemeroteca`, `/hemeroteca/:slug`) con carrusel de fotos, modal por `:slug` y navegación por touchpad y teclas de flecha.
- **Tienda conectada a Supabase** (`/tienda`, `/tienda/:slug`): catálogo dinámico, selector de tallas, control de stock, reservas y cancelación de reservas pendientes por parte del usuario devolviendo stock.
- **Mapa interactivo en Contacto** (`/contacto`) con `Leaflet`, `react-leaflet` y tiles de CARTO (`VITE_CARTO_KEY`).
- **Pre-carga progresiva con esqueletos** en todas las páginas lazy-loaded (`src/common/Loading/Loading.jsx`).
- **Documentación ampliada al estándar de Core Dumped**: `tests/README.md`, `docs/despliegue.md`, registro de decisiones técnicas (`docs/decisiones/` con 3 ADRs), Issue Forms YAML y workflow CI de documentación (`.github/workflows/documentacion.yml`).

### Cambiado
- Actualización del frontend a **React 19** (`react` `^19.3.1`) y del entorno de compilación/crons en `Dockerfile` a **Node.js 22 LTS** con soporte para variables `VITE_CARTO_KEY`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- `Conocenos` pasa a ser la página de inicio directa (`/`) y se reorganiza la barra de navegación con el menú desplegable **Comunidad** (`Academies`, `Blog`, `Hemeroteca`, `Tablón`) y enlaces a `Admin` y `Mi cuenta`.
- Mejoras visuales en el **Tablón** (colores y brillo según estado del proyecto, estilo monocromo del enlace a GitHub, combinación sin duplicados de *assignees* y `### Team`), en modales adaptados a la proporción de pantalla y en la ventana de inicio de sesión.
- Actualización completa de traducciones ES→EN (`src/i18n/translations.en.json`) para Panel de administración, Comunidad, Tienda, Mi cuenta y Contacto.

### Corregido
- Endurecimiento de seguridad en claves de almacenamiento y codificación de `:slug` en rutas públicas, así como validación `getSafeRedirect` contra *open redirects* en el login.
- Manejo de enlaces de recuperación o invitación caducados en autenticación y mejora de errores al solicitar restablecimiento de contraseña.
- Correcciones en el panel de administración (crash por `currentTarget` nulo, enlaces externos, renderizado Markdown, contraste de etiquetas y separación de cuentas baneadas en Lista negra).
- Restauración de estilos base de Leaflet en `MapaContacto`, protección ante `VITE_CARTO_KEY` vacía, altura de portada en modales, estados vacíos en Tienda y textos/horarios en Conócenos y Contacto.

### Eliminado
- Página independiente `Home` y ruta separada `/conocenos` (unificadas en `/`).
- Índices numéricos y botones redundantes en las secciones de Conócenos.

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
