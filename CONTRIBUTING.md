# Cómo contribuir a 2026-website

¡Gracias por tu interés! Este proyecto está **abierto a colaboraciones puntuales** (nivel principiante), especialmente en **frontend y diseño**, siguiendo el Estándar de Documentación de Core Dumped.

## 1. Preparar el entorno de desarrollo

Requisitos: **Node.js** (v20 o superior) y **npm**.

```bash
git clone https://github.com/CoreDumped-ETSISI/2026-website.git
cd 2026-website
git checkout developer
npm install
npm run dev
```

No necesitas configurar `.env` para trabajar en local: si `GITHUB_TOKEN` no está definido, el tablón usa el archivo `src/data/projects.json` incluido en el repositorio. Si deseas probar la sincronización real con GitHub Projects, copia `.env.example` a `.env` y utiliza tu propio token personal con permiso `read:project` (el token de producción solo lo gestiona `@adriansantor` en el servidor).

## 2. Elegir o proponer una tarea

1. Revisa los issues abiertos (por ejemplo, con las etiquetas `good first issue`, `help wanted`, `bug` o `mejora`).
2. **Avisa antes de empezar** comentando en el issue que te encargas de ello para evitar trabajo duplicado.
3. Si quieres proponer una mejora o reportar un error, abre un issue usando las plantillas de `.github/ISSUE_TEMPLATE/`.

## 3. Ramas y commits

- Los Pull Requests se abren contra la rama **`developer`**.
- `main` refleja el estado de producción (desplegado automáticamente por Docker): **no se hacen commits directos a `main`**.
- Crea una rama descriptiva desde `developer`:
  - `feat/<descripcion>` para nuevas funcionalidades
  - `fix/<descripcion>` para correcciones
  - `docs/<descripcion>` para documentación
- Usa **Conventional Commits**:
  - `feat(tienda): añade filtro por categoría`
  - `fix(contacto): corrige enlace de ubicación`
  - `docs: actualiza guía de despliegue`

## 4. Tests, linter y formateo

Actualmente el proyecto **no cuenta con linter, formateador ni suite de tests automatizados**. Antes de abrir un Pull Request, verifica que la aplicación compila correctamente sin errores:

```bash
npm run build
# o compilación rápida sin resincronizar proyectos ni ejecutar i18n:
npm run simplebuild
```

Comprueba también visualmente tus cambios en local con `npm run dev` (o `npm run preview` tras compilar), incluyendo versión de escritorio y móvil.

## 5. Abrir un Pull Request

1. Abre un PR hacia la rama **`developer`** rellenando la plantilla (`.github/pull_request_template.md`) y enlazando el issue relacionado si existe.
2. Verifica que **no incluyes contraseñas, tokens, archivos `.env` reales ni datos personales**.
3. No subas lockfiles (`package-lock.json`, `pnpm-lock.yaml`) ni archivos temporales de prueba (`src/data/projects.sample.js`); ya están excluidos en `.gitignore`.
4. **Revisión:** al haber más de una persona en el equipo, el PR debe ser revisado por `@adriansantor` u otro miembro del equipo antes de hacer merge a `developer`.

## 6. Dónde preguntar

Este proyecto no dispone de canal propio de Discord. Para dudas técnicas o propuestas:

- Abre un issue en el repositorio con la etiqueta `duda`.
- Contacta con el responsable en GitHub: `@adriansantor`.
