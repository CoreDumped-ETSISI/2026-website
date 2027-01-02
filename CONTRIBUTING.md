# Cómo contribuir a 2026-website

¡Gracias por tu interés! Este proyecto está **abierto a colaboraciones puntuales** (nivel principiante), especialmente en **frontend y diseño**, siguiendo el Estándar de Documentación de Core Dumped.

## 1. Prepara el entorno de desarrollo

Requisitos: **Node.js 22 LTS** y **npm**.

```bash
git clone https://github.com/CoreDumped-ETSISI/2026-website.git
cd 2026-website
git checkout developer
npm install
npm run dev
```

No necesitas configurar `.env` para arrancar la interfaz en local: si `GITHUB_TOKEN` no está definido, el tablón utiliza el respaldo `src/data/projects.json` incluido en el repositorio.

Si vas a trabajar en secciones conectadas a **Supabase** (Academies, Blog, Hemeroteca, Tienda, Mi cuenta o Panel de Administración), el mapa de **Contacto** (CARTO) o la sincronización real con **GitHub Projects**:

```bash
cp .env.example .env
# Rellena las variables necesarias:
# - VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (nunca SERVICE_ROLE_KEY)
# - VITE_CARTO_KEY (opcional, para tiles del mapa en /contacto)
# - GITHUB_TOKEN (token personal con permiso read:project si quieres probar projects:sync)
```

Las credenciales de producción se guardan únicamente en `core-server` / Vaultwarden y las gestiona `@adriansantor`.

## 2. Elige o proponer una tarea

1. Revisa los [issues abiertos](https://github.com/CoreDumped-ETSISI/2026-website/issues) (por ejemplo, con las etiquetas `good first issue`, `help wanted`, `bug` o `mejora`).
2. **Avisa antes de empezar** comentando en el issue que te encargas de ello para evitar trabajo duplicado.
3. Si quieres reportar un error, proponer una mejora o solicitar incorporarte, abre un issue usando los formularios YAML en `.github/ISSUE_TEMPLATE/`.
4. Si al final no puedes terminarlo, indícalo en el issue para que pueda cogerlo otra persona.

## 3. Ramas y commits

- Los Pull Requests se abren contra la rama **`developer`**.
- `main` refleja el estado de producción (desplegado automáticamente por Docker): **no se hacen commits directos a `main`**.
- Crea una rama descriptiva desde `developer`:
  - `feat/<descripcion>` para nuevas funcionalidades
  - `fix/<descripcion>` para correcciones
  - `docs/<descripcion>` para documentación
- Usa [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/) en presente y minúscula:
  - `feat(tienda): añade filtro por categoría`
  - `fix(contacto): corrige enlace de ubicación`
  - `docs: actualiza guía de despliegue`

## 4. Tests, verificación y formato

Actualmente el proyecto **no cuenta con linter ni formateador automático**, pero dispone de tests unitarios con `node:test` para la sincronización del tablón. Antes de abrir un Pull Request, ejecuta:

```bash
node --test src/utils/services/githubProjects.test.mjs
npm run build
# o compilación rápida sin resincronizar proyectos ni ejecutar i18n:
npm run simplebuild
```

Comprueba también visualmente tus cambios en local con `npm run dev` (o `npm run preview` tras compilar), en escritorio y móvil. Consulta qué cubren los tests y la checklist manual completa en [`tests/README.md`](./tests/README.md).

## 5. Abre un Pull Request

1. Abre un PR hacia la rama **`developer`** rellenando la plantilla (`.github/pull_request_template.md`). Si escribes `Closes #12`, el issue se cierra automáticamente al hacer merge.
2. Verifica que **no incluyes contraseñas, tokens, archivos `.env` reales ni datos personales**.
3. No subas lockfiles (`package-lock.json`, `pnpm-lock.yaml`) ni archivos temporales de prueba (`src/data/projects.sample.js`); están excluidos en `.gitignore`.
4. **Revisión:** al haber más de una persona en el equipo, el PR debe ser revisado por `@adriansantor` u otro miembro del equipo antes de hacer merge a `developer`.
5. **Versiones:** `@adriansantor` publica las releases siguiendo *Semantic Versioning* (`vX.Y.Z`) al integrar `developer` en `main`, actualizando [`CHANGELOG.md`](./CHANGELOG.md).

## 6. Normas básicas

- **Nunca** subas contraseñas, claves ni el archivo `.env`. Las claves compartidas residen en `core-server` / Vaultwarden.
- **Nunca** subas datos personales, aunque «solo sean correos» (Normativa de Proyectos, apartado 10).
- Si una discusión técnica deriva en una decisión relevante de arquitectura o herramientas, documéntala en un ADR en [`docs/decisiones/`](./docs/decisiones/README.md).

## Dónde preguntar

Este proyecto no dispone de canal propio de Discord. Para dudas técnicas o propuestas:

- Abre un issue en el repositorio con la etiqueta `duda`.
- Contacta con el responsable: Adrián Sánchez (`@adriansantor`).
