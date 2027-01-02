# Tests · 2026-website

El proyecto dispone de tests unitarios con el corredor nativo de Node.js (`node:test`) para la integración del Tablón de proyectos, combinados con verificación de compilación (`vite build`) y comprobación manual de los flujos de interfaz y Supabase. Actualmente no hay linter ni tests E2E automatizados.

## Cómo se ejecutan

```bash
# Tests unitarios (Node.js 22 LTS)
node --test src/utils/services/githubProjects.test.mjs

# Verificación completa de compilación (sincronización de proyectos + i18n + Vite build)
npm run build

# Compilación rápida sin resincronizar proyectos ni ejecutar el traductor i18n
npm run simplebuild
```

## Qué cubren

| Parte | Qué se prueba | Archivo |
| :--- | :--- | :--- |
| Query GraphQL del Catálogo | Valida `PROJECT_CATALOG_QUERY` frente al esquema oficial de GitHub (`@octokit/graphql-schema`) con la extensión `MULTI_SELECT`. | [`src/utils/services/githubProjects.test.mjs`](../src/utils/services/githubProjects.test.mjs) |
| Parseo de propuestas de issue | Verifica `parseIssueProposalBody` sobre formularios de issue de GitHub y limpieza de `_No response_`. | [`src/utils/services/githubProjects.test.mjs`](../src/utils/services/githubProjects.test.mjs) |
| Normalización del catálogo | Verifica `normalizeProjectCatalog` (mapeo de campos personalizados, exclusión del repo catálogo como código y filtrado de archivados). | [`src/utils/services/githubProjects.test.mjs`](../src/utils/services/githubProjects.test.mjs) |
| Equipo y asignados | Verifica `parseTeamHandles` y `getProjectTeamMembers` (combinación sin duplicados de *assignees* y `### Team`). | [`src/utils/services/githubProjects.test.mjs`](../src/utils/services/githubProjects.test.mjs) |

Lo que **no** está cubierto por tests automatizados y conviene probar a mano antes de cada PR (en escritorio y móvil con `npm run dev` o `npm run preview`):

- **Navegación y traducción (ES/EN):** cambio de idioma en la barra superior, enlaces del menú **Comunidad** (`Academies`, `Blog`, `Hemeroteca`, `Tablón`) y carga progresiva con esqueletos.
- **Comunidad con Supabase:** listados de `/academies`, `/blog` y `/hemeroteca`, filtros activos, apertura directa de modales por URL `:slug`, contador de plazas en actividades, carrusel de fotos (touchpad y flechas) e inscripción/desinscripción.
- **Tienda y Mi cuenta:** selección de tallas, stock disponible, creación de reserva, visualización en **Mi cuenta** (`/login`: *Mis inscripciones* y *Mis reservas*) y cancelación de reservas pendientes devolviendo stock.
- **Autenticación y Panel de administración (`/admin`):** login, recuperación de contraseña, restricciones por rol (`editor` solo ve `Blog` y `Hemeroteca`; `admin` ve además `Academies`, `Tienda` y `Usuarios`), subida de imágenes y `SafeMarkdown`.
- **Contacto y Tablón:** renderizado del mapa Leaflet en `/contacto` y apertura de modales de proyecto en `/tablon`.

## Cómo añadir un test

1. Crea un archivo `*.test.mjs` junto al módulo que quieras probar en `src/utils/` (por ejemplo `src/utils/services/<modulo>.test.mjs`) utilizando `node:test` y `node:assert/strict`.
2. Ejemplo mínimo:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { getSafeRedirect } from "./supabaseClient.js";

test("getSafeRedirect rechaza URLs externas", () => {
  assert.equal(getSafeRedirect("https://evil.example", "/"), "/");
  assert.equal(getSafeRedirect("/tienda", "/"), "/tienda");
});
```

3. Ejecútalo con `node --test src/utils/services/<modulo>.test.mjs` (o `node --test "src/**/*.test.mjs"`).
