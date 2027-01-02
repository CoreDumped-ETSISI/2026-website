# 0003 · Traducción automática ES→EN en compilación con Transformers.js

Fecha: 2026-11-29 · Estado: aceptada

## Contexto

La web de Core Dumped necesita estar disponible en español e inglés sin obligar a los colaboradores a mantener manualmente dos diccionarios sincronizados en cada cambio de interfaz ni depender de APIs de pago de traducción en cada build.

## Decisión

Utilizar un script de compilación (`src/scripts/translate.mjs`, ejecutado en `predev` y `prebuild`) que escanea las cadenas marcadas con `<T>`, `t(...)` y `msg(...)` en `src/`, elimina claves obsoletas y traduce únicamente las cadenas nuevas de español a inglés mediante `@huggingface/transformers` con el modelo local `Xenova/opus-mt-es-en`, guardando el resultado versionado en `src/i18n/translations.en.json`. Para el contenido dinámico publicado desde el Panel de Administración (Blog, Academies, Hemeroteca), se soporta adicionalmente traducción en campos JSONB (`translations`) desde Supabase.

## Alternativas descartadas

- **Mantenimiento 100 % manual de ficheros de idioma (p. ej. `i18next` sin generación):** descartado por la fricción para colaboradores principiantes y el riesgo frecuente de dejar textos nuevos sin traducir.
- **Traducción mediante API externa en nube (DeepL / Google Translate):** descartado para evitar gestionar claves adicionales, costes o fallos de build por límites de cuota.

## Consecuencias

- **Ventajas:** cero coste de API externa, el diccionario `src/i18n/translations.en.json` es editable manualmente para pulir traducciones y, si no hay cadenas nuevas (`0 nuevas`), la compilación en producción no necesita descargar el modelo de Hugging Face.
- **A mantener/vigilar:** la primera vez que se añaden cadenas nuevas en un entorno sin caché (`.cache/models`), `translate.mjs` descarga los pesos ONNX (~110 MB, ignorados en Git); conviene ejecutar `npm run i18n` y commitear `src/i18n/translations.en.json` actualizado en cada PR para que las builds en Docker sean rápidas.
