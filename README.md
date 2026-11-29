# 2026-website

> Web general para CoreDumped

**Estado:** Activo · Abierto a colaboración · [Ficha en el catálogo](https://github.com/CoreDumped-ETSISI/project-catalog/issues/13)  
**Área:** Software  
**Producción:** [coredumped.etsisi.upm.es](https://coredumped.etsisi.upm.es)

## ¿Qué es?

Web general para CoreDumped incluyendo una sección de fotos, un tablón de eventos y una tienda.

Está desarrollada como aplicación web en React 18, Vite 8 y Mantine 7, con soporte bilingüe (ES/EN generado automáticamente en compilación mediante `Transformers.js`) y sincronización del tablón de proyectos desde el Catálogo de GitHub Projects de `CoreDumped-ETSISI` mediante GraphQL.

Secciones principales:
- `/` — Inicio
- `/conocenos` — Quiénes somos, departamentos, colaboradores y galería de fotos
- `/tablon` — Tablón sincronizado con el catálogo de proyectos de Core Dumped
- `/tienda` — Tienda y catálogo de productos
- `/contacto` — Información de contacto y ubicación

## Requisitos

- **Node.js** (v20 o superior) y **npm**
- **Docker** y **Docker Compose** *(opcional, solo para despliegue en contenedor)*

## Instalación y uso

```bash
git clone https://github.com/CoreDumped-ETSISI/2026-website.git
cd 2026-website
npm install
npm run dev
```

`npm run dev` funciona desde cero sin configurar variables de entorno: si no existe `GITHUB_TOKEN`, el script de sincronización utiliza automáticamente el archivo de respaldo `src/data/projects.json` incluido en el repositorio.

### Variables de entorno (opcional en local)

Si quieres sincronizar el tablón en local directamente contra la API GraphQL de GitHub Projects:

```bash
cp .env.example .env
# Rellena GITHUB_TOKEN con un token con permiso read:project (y read:org en tokens clásicos)
```

> **Seguridad:** nunca subas tu archivo `.env` ni ningún token al repositorio. El `GITHUB_TOKEN` de producción reside únicamente en el servidor de la asociación y lo gestiona `@adriansantor`.

### Scripts disponibles

| Comando | Qué hace |
| :--- | :--- |
| `npm run dev` | Sincroniza proyectos (o usa respaldo), actualiza traducciones i18n y levanta el servidor de desarrollo de Vite |
| `npm run build` | Sincroniza proyectos, ejecuta traducción i18n y compila la aplicación para producción en `dist/` |
| `npm run simplebuild` | Compila directamente con `vite build` sin resincronizar proyectos ni ejecutar el traductor |
| `npm run preview` | Sirve localmente la compilación generada en `dist/` |
| `npm run projects:sync` | Ejecuta únicamente `src/scripts/fetchProjects.mjs` |
| `npm run i18n` | Ejecuta únicamente `src/scripts/translate.mjs` (`Xenova/opus-mt-es-en`) |

## Tests y verificación

Actualmente el proyecto **no dispone de suite de tests automatizados ni linter**. La verificación consiste en comprobar que la compilación finaliza sin errores y revisar visualmente los cambios en local:

```bash
npm run build
# o sin resincronizar proyectos/traducciones:
npm run simplebuild
```

## Estructura

- `src/` — Código fuente de la aplicación (`pages/`, `sections/`, `components/`, `common/`, `i18n/`, `scripts/`, `utils/`, `data/`, `styles/`)
- `public/` — Recursos estáticos servidos directamente (SVGs)
- `assets/` — Imágenes, iconos y tipografías
- `docs/` — Documentación técnica ([arquitectura y despliegue](./docs/arquitectura.md))
- `.github/` — Plantillas de issues y Pull Requests
- `Dockerfile` y `docker-compose.yml` — Configuración de despliegue con Nginx y cron (ver [docs/arquitectura.md](./docs/arquitectura.md))
- `.env.example` — Plantilla de variables de entorno (sin valores reales)
- [CHANGELOG.md](./CHANGELOG.md) — Historial de cambios por versión

## Cómo contribuir

El proyecto está **abierto a colaboración** (nivel principiante), especialmente para aportaciones puntuales en **frontend y diseño** mediante Pull Requests (no cuenta con plazas fijas de equipo ni canal propio de Discord).

Lee [CONTRIBUTING.md](./CONTRIBUTING.md) para ver el flujo de ramas (`developer`), convenciones de commits y cómo enviar tu Pull Request.

## Equipo

- **Responsable:** Adrián Sánchez (`@adriansantor`)
- **Miembros:** Adrián Sánchez (`@adriansantor`), Nicolas Pezo Ccama (`@Nicowooow`), Alberto (`@kareiku`), Daniel Rodríguez de la Calle, Hacking-jack

## Licencia

Apache-2.0 · ver [LICENSE](./LICENSE) · Proyecto de Core Dumped (ETSISI, UPM)
