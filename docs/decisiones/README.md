# Registro de decisiones (ADR)

Cada decisión técnica importante de `2026-website` se documenta aquí en una nota corta: elección de arquitectura, integración de servicios, estrategia de traducción o despliegue. Así, cualquier persona que llegue nueva entiende por qué el proyecto funciona como funciona sin tener que repetir discusiones pasadas.

## Cómo se escribe uno

1. Copia [`0000-plantilla.md`](./0000-plantilla.md) con el siguiente número libre y un título corto en minúsculas con guiones, por ejemplo `0004-adoptar-linter.md`.
2. Rellena los apartados (basta con unas pocas líneas claras por sección).
3. Súbelo en un PR hacia `developer` y añádelo a la tabla índice de abajo.

## Estados

- **Propuesta**: se está discutiendo.
- **Aceptada**: es lo que se aplica actualmente.
- **Rechazada**: se discutió y se descartó.
- **Sustituida por la NNNN**: se cambió de criterio más adelante.

Un ADR **no se borra** aunque cambie la decisión: se marca como «sustituida por la NNNN» y se crea uno nuevo.

## Índice

| Nº | Decisión | Estado | Fecha |
| :--- | :--- | :--- | :--- |
| 0001 | [SPA estática y sincronización en compilación con Docker y cron](./0001-spa-estatica-y-sync-en-build.md) | Aceptada | 2026-11-29 |
| 0002 | [Integración con Supabase self-hosted para Comunidad, Tienda y Panel de Administración](./0002-integracion-supabase-self-hosted.md) | Aceptada | 2027-01-02 |
| 0003 | [Traducción automática ES→EN en compilación con Transformers.js](./0003-traduccion-automatica-build-i18n.md) | Aceptada | 2026-11-29 |
