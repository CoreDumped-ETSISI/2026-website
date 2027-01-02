# 2026-website

> Web general para CoreDumped

**Estado:** Activo · Abierto a colaboración · [Ficha en el catálogo](https://github.com/CoreDumped-ETSISI/project-catalog/issues/13)  
**Área:** Software  
**Producción:** [coredumped.etsisi.upm.es](https://coredumped.etsisi.upm.es)

## ¿Qué es?

Web general para Core Dumped (ETSISI, UPM) con información de la asociación, apartados de comunidad (Academies, Blog, Hemeroteca y Tablón de proyectos), tienda con reservas, cuentas de usuario y panel de administración.

Está construida como aplicación web de página única (SPA) con **React 19**, **Vite 8**, **React Router 7**, **Mantine 7** y **Leaflet/CARTO**. Integra la instancia self-hosted de **Supabase** de Core Dumped (`@supabase/supabase-js`) para autenticación, contenido dinámico, reservas y administración, sincroniza el tablón desde el Catálogo de GitHub Projects (`CoreDumped-ETSISI`, ProjectV2 `#11`) mediante GraphQL en compilación, y ofrece soporte bilingüe **ES/EN** (traducción automática en build con `Transformers.js` y soporte JSONB en contenido dinámico).

Secciones y rutas principales:
- `/` — Conócenos (portada, quiénes somos, departamentos, colaboradores y galería)
- `/academies` y `/academies/:slug` — Comunidad · Academies (talleres, cursos e inscripciones con plazas)
- `/blog` y `/blog/:slug` — Comunidad · Blog (publicaciones y actividades)
- `/hemeroteca` y `/hemeroteca/:slug` — Comunidad · Hemeroteca (archivo fotográfico con carrusel y modal)
- `/tablon` — Comunidad · Tablón sincronizado con el catálogo de proyectos de Core Dumped
- `/tienda` y `/tienda/:slug` — Tienda conectada a Supabase (productos, tallas, stock y reservas)
- `/contacto` — Información de contacto y mapa interactivo (Leaflet + CARTO)
- `/login`, `/auth/callback`, `/reset-password` — Inicio de sesión, recuperación de contraseña y *Mi cuenta* (*Mis inscripciones* y *Mis reservas*)
- `/admin` y `/admin/:section` — Panel de administración para roles `editor` y `admin` (`academies`, `tienda`, `blog`, `hemeroteca`, `usuarios`)

## Requisitos

- **Node.js 22 LTS** y **npm**
- **Docker** y **Docker Compose** *(opcional, solo para despliegue en contenedor)*

## Instalación y uso

```bash
git clone https://github.com/CoreDumped-ETSISI/2026-website.git
cd 2026-website
npm install
npm run dev
```

`npm run dev` arranca desde cero sin configurar variables de entorno:
- Si no existe `GITHUB_TOKEN`, el script de sincronización conserva el archivo de respaldo `src/data/projects.json` incluido en el repositorio.
- Si no se configuran `VITE_SUPABASE_ANON_KEY` o `VITE_CARTO_KEY`, la aplicación sigue funcionando en local, pero las funciones que dependen de Supabase (inicio de sesión, Academies, Blog, Hemeroteca, Tienda y `/admin`) o los tiles de CARTO en `/contacto` requieren dichas variables.

### Variables de entorno (opcional en local)

Copia la plantilla [`.env.example`](./.env.example) para habilitar la sincronización real con GitHub Projects, el mapa de CARTO o la conexión con Supabase:

```bash
cp .env.example .env
# Rellena las variables que necesites (sin valores reales en Git)
```

| Variable | Uso | Notas |
| :--- | :--- | :--- |
| `GITHUB_TOKEN` | Sincronización del tablón (`src/scripts/fetchProjects.mjs`) | Permiso `read:project` (`read:org` en tokens clásicos). Solo en build/cron, nunca en el navegador. |
| `GITHUB_ORG` | Organización de GitHub del catálogo | Por defecto `CoreDumped-ETSISI`. |
| `GITHUB_PROJECT_NUMBER` | Número del ProjectV2 del catálogo | Por defecto `11`. |
| `VITE_CARTO_KEY` | Tiles del mapa interactivo en `/contacto` | Prefijo `VITE_`: se incrusta en el bundle cliente. |
| `VITE_SUPABASE_URL` | URL del backend Supabase self-hosted | Por defecto `https://api.coredumped.etsisi.upm.es`. |
| `VITE_SUPABASE_ANON_KEY` | Clave pública `anon` de Supabase | **Nunca** usar la `SERVICE_ROLE_KEY` en el frontend. |

> **Seguridad:** nunca subas tu archivo `.env` ni ningún secreto al repositorio. Las variables de producción residen únicamente en `core-server` / Vaultwarden y las gestiona `@adriansantor`.

### Scripts disponibles

| Comando | Qué hace |
| :--- | :--- |
| `npm run dev` | Sincroniza proyectos (o usa respaldo), actualiza traducciones i18n y levanta el servidor de desarrollo de Vite |
| `npm run devShare` | Levanta el servidor de desarrollo de Vite expuesto en la red local (`vite --host`) |
| `npm run build` | Sincroniza proyectos, ejecuta traducción i18n y compila la aplicación para producción en `dist/` |
| `npm run simplebuild` | Compila directamente con `vite build` sin resincronizar proyectos ni ejecutar el traductor |
| `npm run preview` | Sirve localmente la compilación generada en `dist/` |
| `npm run projects:sync` | Ejecuta únicamente `src/scripts/fetchProjects.mjs` |
| `npm run i18n` | Ejecuta únicamente `src/scripts/translate.mjs` (`Xenova/opus-mt-es-en`) |
| `node --test src/utils/services/githubProjects.test.mjs` | Ejecuta los tests unitarios del cliente/parser del tablón de proyectos |

## Tests y verificación

El proyecto incluye una suite unitaria de Node.js para la sincronización del tablón y se apoya en la compilación y revisión manual para la interfaz y los flujos de Supabase (no cuenta con linter configurado).

```bash
node --test src/utils/services/githubProjects.test.mjs
npm run build
```

Consulta el detalle de cobertura, checklist de pruebas manuales y cómo añadir tests en [`tests/README.md`](./tests/README.md).

## Estructura

- `src/` — Código fuente de la aplicación (`pages/`, `sections/`, `components/`, `common/`, `context/`, `i18n/`, `scripts/`, `utils/`, `data/`, `styles/`)
- `tests/` — Guía de pruebas y verificación manual ([`tests/README.md`](./tests/README.md))
- `public/` — Recursos estáticos servidos directamente (SVGs)
- `assets/` — Imágenes, iconos y tipografías
- `docs/` — Documentación técnica: [arquitectura](./docs/arquitectura.md), [despliegue](./docs/despliegue.md) y [registro de decisiones (ADR)](./docs/decisiones/README.md)
- `.github/` — Issue Forms YAML, plantilla de PR, etiquetas comunes y workflow de comprobación de documentación
- `Dockerfile` y `docker-compose.yml` — Despliegue en producción con Nginx, Node.js 22 LTS y crons de auto-actualización (ver [`docs/despliegue.md`](./docs/despliegue.md))
- `.env.example` — Plantilla de variables de entorno (sin valores reales)
- [`CHANGELOG.md`](./CHANGELOG.md) — Historial de cambios por versión

## Cómo contribuir

El proyecto está **abierto a colaboración** (nivel principiante), especialmente para aportaciones puntuales en **frontend y diseño** mediante Pull Requests (no dispone de canal propio de Discord).

Lee [`CONTRIBUTING.md`](./CONTRIBUTING.md) para ver el flujo de ramas (`developer`), las convenciones de commits y cómo enviar tu Pull Request, o revisa los [issues abiertos](https://github.com/CoreDumped-ETSISI/2026-website/issues).

## Equipo

- **Responsable:** Adrián Sánchez (`@adriansantor`)
- **Miembros:** Adrián Sánchez (`@adriansantor`), Nicolas Pezo Ccama (`@Nicowooow`), Alberto (`@kareiku`), Daniel Rodríguez de la Calle, Hacking-jack

## Licencia

Apache-2.0 · ver [LICENSE](./LICENSE) · Proyecto de [Core Dumped](https://github.com/CoreDumped-ETSISI) (ETSISI, UPM)
