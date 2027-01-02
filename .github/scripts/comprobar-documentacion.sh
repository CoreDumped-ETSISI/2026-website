#!/usr/bin/env bash
# Comprueba la checklist de revisión del Estándar de Documentación de Proyectos
# (apartado 10) y escribe el resultado como una tabla en Markdown.
#
# En GitHub Actions el resultado aparece en el resumen de la ejecución. En local
# se imprime por pantalla:  bash .github/scripts/comprobar-documentacion.sh
#
# NIVEL_DOCUMENTACION = 0 (por defecto: solo informa), 1 (falla si no cumple el
# nivel 1 · Activo) o 2 (falla si no cumple el nivel 2 · Cierre).
# Con `gh` y GH_TOKEN también comprueba etiquetas, issues y el origen del repo.

set -uo pipefail

raiz="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$raiz"

NIVEL="${NIVEL_DOCUMENTACION:-0}"
[[ "$NIVEL" =~ ^[0-2]$ ]] || NIVEL=0
ORG="CoreDumped-ETSISI"
PLANTILLA="plantilla-proyecto"
LIMITE_MB=10

fallos=0
filas_n1=()
filas_n2=()

# fila <nivel> <icono> <comprobación> <detalle>
fila() {
  local linea="| $2 | $3 | ${4:-} |"
  if [ "$1" = 1 ]; then filas_n1+=("$linea"); else filas_n2+=("$linea"); fi
}
ok()     { fila "$1" "✅" "$2" "${3:-}"; }
aviso()  { fila "$1" "⚠️" "$2" "${3:-}"; }
manual() { fila "$1" "👀" "$2" "${3:-Revisar a mano}"; }
na()     { fila "$1" "➖" "$2" "${3:-No aplica}"; }
mal() {
  fila "$1" "❌" "$2" "${3:-}"
  if [ "$NIVEL" -gt 0 ] && [ "$1" -le "$NIVEL" ]; then
    fallos=$((fallos + 1))
    echo "::error::Nivel $1 · $2: ${3:-}"
  fi
}

# Un documento está «pendiente» mientras conserve el comentario de la plantilla.
pendiente() { grep -q '<!-- PLANTILLA:' "$1" 2>/dev/null; }

# Comprueba que un documento existe y está rellenado.
documento() { # <nivel> <ruta> <descripción>
  if [ ! -f "$2" ]; then
    mal "$1" "$3" "Falta \`$2\`"
  elif pendiente "$2"; then
    mal "$1" "$3" "\`$2\` sin rellenar"
  else
    ok "$1" "$3" "\`$2\`"
  fi
}

# Documento que solo se exige si existe la carpeta o el archivo de la que depende.
documento_si() { # <nivel> <condición: ruta> <ruta doc> <descripción>
  if [ -e "$2" ]; then documento "$1" "$3" "$4"; else na "$1" "$4" "No hay \`$2\`"; fi
}

# --- Contexto ---------------------------------------------------------------------
repo="${GH_REPO:-${GITHUB_REPOSITORY:-}}"
if [ -z "$repo" ]; then
  repo="$(git remote get-url origin 2>/dev/null | sed -E 's#(git@|https://)github.com[:/]##; s#\.git$##')"
fi
gh_ok=0
if [ -n "$repo" ] && command -v gh >/dev/null 2>&1 && gh api "repos/$repo" >/dev/null 2>&1; then
  gh_ok=1
fi

readme_area="$(grep -m1 -E '^\*\*(Á|A)rea:\*\*' README.md 2>/dev/null || true)"
es_software=0; es_computadores=0; es_datos=0
if [ -n "$readme_area" ]; then
  grep -q 'Software' <<<"$readme_area" && es_software=1
  grep -q 'Computadores' <<<"$readme_area" && es_computadores=1
  grep -q 'Datos' <<<"$readme_area" && es_datos=1
else
  [ -d src ] && es_software=1
  { [ -d hardware ] || [ -d firmware ]; } && es_computadores=1
  { [ -d data ] || [ -d notebooks ] || [ -d models ]; } && es_datos=1
fi
areas=()
[ $es_software = 1 ] && areas+=("Software")
[ $es_computadores = 1 ] && areas+=("Computadores")
[ $es_datos = 1 ] && areas+=("Datos e IA")

# ==================================================================================
# Nivel 1 · Activo
# ==================================================================================

# Repositorio en la organización y creado desde la plantilla.
if [ -d .plantillas ]; then
  mal 1 "Creado desde la plantilla e inicializado" "Falta ejecutar **Actions › Inicializar proyecto**"
elif [ $gh_ok = 1 ]; then
  origen="$(gh api "repos/$repo" --jq '.template_repository.full_name // ""' 2>/dev/null)"
  if [ "${repo%%/*}" != "$ORG" ]; then
    mal 1 "Creado desde la plantilla e inicializado" "El repositorio no está en $ORG"
  elif [ "$origen" = "$ORG/$PLANTILLA" ]; then
    ok 1 "Creado desde la plantilla e inicializado" "Desde \`$origen\`"
  else
    aviso 1 "Creado desde la plantilla e inicializado" "GitHub no indica que se creara desde \`$PLANTILLA\`"
  fi
else
  manual 1 "Creado desde la plantilla e inicializado" "Sin acceso a la API de GitHub"
fi

# README con las secciones obligatorias (apartado 4.1).
if [ ! -f README.md ]; then
  mal 1 "README con las secciones obligatorias" "Falta \`README.md\`"
else
  faltan=()
  while IFS='|' read -r seccion patron; do
    grep -qE "$patron" README.md || faltan+=("$seccion")
  done <<'EOF'
Título|^# .+
Estado|^\*\*Estado:\*\*
¿Qué es?|^##+ *¿?Qu(e|é) es
Requisitos|^##+ *Requisitos
Instalación y uso|^##+ *Instalaci(o|ó)n
Estructura|^##+ *Estructura
Cómo contribuir|^##+ *C(o|ó)mo contribuir
Equipo|^##+ *Equipo
Licencia|^##+ *Licencia
EOF
  if [ ${#faltan[@]} -gt 0 ]; then
    mal 1 "README con las secciones obligatorias" "Faltan: $(IFS=,; echo "${faltan[*]}" | sed 's/,/, /g')"
  elif pendiente README.md; then
    mal 1 "README con las secciones obligatorias" "Están todas, pero queda texto de la plantilla sin rellenar"
  else
    ok 1 "README con las secciones obligatorias"
  fi
fi
manual 1 "Los comandos del README funcionan" "Probarlos desde cero en una carpeta limpia"

# LICENSE y CONTRIBUTING.
if [ -f LICENSE ] || [ -f LICENSE.md ] || [ -f COPYING ]; then
  ok 1 "Hay LICENSE"
else
  mal 1 "Hay LICENSE" "Falta \`LICENSE\`"
fi
documento 1 CONTRIBUTING.md "Hay CONTRIBUTING"

# Etiquetas comunes e issues (apartado 5.2).
if [ $gh_ok = 1 ]; then
  etiquetas_tsv=""
  if [ -f .github/etiquetas.tsv ]; then
    etiquetas_tsv=".github/etiquetas.tsv"
  elif [ -f "$(dirname "${BASH_SOURCE[0]}")/../assets/github/etiquetas.tsv" ]; then
    etiquetas_tsv="$(dirname "${BASH_SOURCE[0]}")/../assets/github/etiquetas.tsv"
  fi
  if [ -n "$etiquetas_tsv" ]; then
    existentes="$(gh label list --repo "$repo" --limit 200 --json name --jq '.[].name' 2>/dev/null)"
    faltan=()
    while IFS=$'\t' read -r etiqueta _; do
      if [ -z "$etiqueta" ] || [[ "$etiqueta" == \#* ]]; then continue; fi
      grep -qxF "$etiqueta" <<<"$existentes" || faltan+=("$etiqueta")
    done < "$etiquetas_tsv"
    if [ ${#faltan[@]} -gt 0 ]; then
      mal 1 "Etiquetas comunes" "Faltan: $(IFS=,; echo "${faltan[*]}" | sed 's/,/, /g')"
    else
      ok 1 "Etiquetas comunes"
    fi
  else
    aviso 1 "Etiquetas comunes" "Falta \`.github/etiquetas.tsv\` para comprobar etiquetas"
  fi

  n_issues="$(gh issue list --repo "$repo" --state all --limit 1 --json number --jq length 2>/dev/null || echo 0)"
  if grep -qE '^\*\*Estado:\*\*.*Busca miembros' README.md 2>/dev/null; then
    n_gfi="$(gh issue list --repo "$repo" --state open --label 'good first issue' --limit 1 --json number --jq length 2>/dev/null || echo 0)"
    if [ "$n_gfi" -gt 0 ]; then
      ok 1 "Issues (y un good first issue si busca miembros)" "Busca miembros y tiene good first issue abiertos"
    else
      mal 1 "Issues (y un good first issue si busca miembros)" "Busca miembros pero no hay ningún \`good first issue\` abierto"
    fi
  elif [ "$n_issues" -gt 0 ]; then
    ok 1 "Issues (y un good first issue si busca miembros)"
  else
    mal 1 "Issues (y un good first issue si busca miembros)" "No hay ningún issue"
  fi
else
  manual 1 "Etiquetas comunes" "Sin acceso a la API de GitHub"
  manual 1 "Issues (y un good first issue si busca miembros)" "Sin acceso a la API de GitHub"
fi

# Sin claves ni contraseñas en el repositorio ni en su historial.
problemas=()
if git ls-files | grep -E '(^|/)\.env(\.[^/]+)?$' | grep -qvE '\.env\.example$'; then
  problemas+=("hay un \`.env\` en el repositorio")
fi
if ! grep -qxE '\.env\*?' .gitignore 2>/dev/null; then
  problemas+=("\`.env\` no está en el \`.gitignore\`")
fi
if git log --all --diff-filter=A --name-only --format= 2>/dev/null | grep -E '(^|/)\.env(\.[^/]+)?$' | grep -qvE '\.env\.example$'; then
  problemas+=("se subió un \`.env\` en el historial: hay que cambiar esas claves")
fi
patrones='-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36}|xox[abprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35}'
encontrados="$(git grep -I -l -E -e "$patrones" -- . ':!.github/scripts/comprobar-documentacion.sh' 2>/dev/null | head -5 | tr '\n' ' ')"
if [ -n "$encontrados" ]; then
  problemas+=("posibles claves en: $encontrados")
fi
if [ ${#problemas[@]} -gt 0 ]; then
  mal 1 "Sin claves, contraseñas ni datos personales" "$(IFS=';'; echo "${problemas[*]}" | sed 's/;/; /g')"
else
  ok 1 "Sin claves, contraseñas ni datos personales" "Nada obvio. Revisa también las alertas de *secret scanning* y que no haya datos personales"
fi

# Archivos grandes en Git.
grandes="$(git ls-files -z | xargs -0 -r du -k 2>/dev/null | awk -v lim=$((LIMITE_MB * 1024)) '$1 > lim {print $2}' | head -5 | tr '\n' ' ')"

# --- Requisitos N1 por área (apartado 7) -------------------------------------------
if [ $es_software = 1 ]; then
  documento 1 tests/README.md "Software · Tests: cómo se ejecutan y qué cubren"
fi

if [ $es_computadores = 1 ]; then
  if [ -d hardware ]; then
    if [ -f hardware/bom.csv ] && [ "$(grep -c . hardware/bom.csv)" -ge 2 ]; then
      ok 1 "Computadores · Lista de materiales (BOM)" "\`hardware/bom.csv\`"
    else
      mal 1 "Computadores · Lista de materiales (BOM)" "\`hardware/bom.csv\` no existe o no tiene filas"
    fi
    if compgen -G "hardware/esquemas/*.pdf" >/dev/null; then
      ok 1 "Computadores · Esquemas con PDF exportado"
    else
      mal 1 "Computadores · Esquemas con PDF exportado" "No hay ningún PDF en \`hardware/esquemas/\`"
    fi
  else
    na 1 "Computadores · Lista de materiales y esquemas" "No hay \`hardware/\`"
  fi
  documento_si 1 firmware firmware/README.md "Computadores · Firmware: toolchain, compilar y flashear"
  documento_si 1 docs/entorno.md docs/entorno.md "Computadores · Entorno (VM, QEMU…)"
fi

if [ $es_datos = 1 ]; then
  documento_si 1 data data/README.md "Datos e IA · Ficha del dataset"
  dependencias=""
  for f in requirements.txt environment.yml pyproject.toml; do
    if [ -f "$f" ] && grep -qvE '^[[:space:]]*(#|$)' "$f"; then dependencias="$f"; break; fi
  done
  if [ -z "$dependencias" ]; then
    mal 1 "Datos e IA · Reproducibilidad" "No hay dependencias con versión en requirements.txt, environment.yml ni pyproject.toml"
  else
    documento 1 docs/reproducibilidad.md "Datos e IA · Reproducibilidad"
  fi
  notebooks_grandes="$(git ls-files -z -- '*.ipynb' | xargs -0 -r du -k 2>/dev/null | awk '$1 > 1024 {print $2}' | head -5 | tr '\n' ' ')"
  if [ -z "$(git ls-files -- '*.ipynb')" ]; then
    na 1 "Datos e IA · Notebooks limpios" "No hay notebooks"
  elif [ -n "$notebooks_grandes" ]; then
    mal 1 "Datos e IA · Notebooks limpios" "Notebooks de más de 1 MB (¿salidas gigantes?): $notebooks_grandes"
  else
    ok 1 "Datos e IA · Notebooks limpios" "Tamaño correcto. Comprueba a mano que se ejecutan de arriba abajo"
  fi
  en_git="$(git ls-files -- data models | grep -vE '(README\.md|MODEL_CARD\.md|\.dvc|\.gitkeep)$' | head -5 | tr '\n' ' ')"
  if [ -n "$en_git$grandes" ]; then
    mal 1 "Datos e IA · Datos y modelos fuera de Git" "En Git: $en_git $grandes"
  else
    ok 1 "Datos e IA · Datos y modelos fuera de Git"
  fi
elif [ -n "$grandes" ]; then
  aviso 1 "Archivos grandes en Git" "Más de $LIMITE_MB MB: $grandes (mejor Git LFS o el servidor)"
fi

manual 1 "Regla de dos" "Al menos dos personas tienen acceso y saben cómo funciona"

# ==================================================================================
# Nivel 2 · Cierre
# ==================================================================================

documento 2 docs/arquitectura.md "Arquitectura (docs/arquitectura.md)"

if [ $es_software = 1 ]; then
  documento_si 2 docs/api.md docs/api.md "Software · API"
  documento 2 docs/despliegue.md "Software · Despliegue"
fi
if [ $es_computadores = 1 ]; then
  documento_si 2 hardware hardware/montaje.md "Computadores · Montaje"
  documento_si 2 hardware hardware/seguridad.md "Computadores · Seguridad"
fi
if [ $es_datos = 1 ]; then
  documento 2 docs/resultados.md "Datos e IA · Resultados con baseline"
  documento_si 2 models models/MODEL_CARD.md "Datos e IA · Model card"
fi

# ADR.
n_adr="$(find docs/decisiones -maxdepth 1 -name '[0-9][0-9][0-9][0-9]-*.md' ! -name '0000-*' 2>/dev/null | wc -l)"
if [ "$n_adr" -gt 0 ]; then
  ok 2 "ADR de las decisiones importantes" "$n_adr en \`docs/decisiones/\`"
else
  mal 2 "ADR de las decisiones importantes" "No hay ningún ADR en \`docs/decisiones/\` (aparte de la plantilla)"
fi

# Release con CHANGELOG.
ultima="$(git tag -l 'v*' --sort=-v:refname 2>/dev/null | head -1)"
version_changelog=0
grep -qE '^## \[v?[0-9]+\.[0-9]+' CHANGELOG.md 2>/dev/null && version_changelog=1
if [ -n "$ultima" ] && [ $version_changelog = 1 ]; then
  ok 2 "Release con su CHANGELOG" "Última etiqueta: \`$ultima\`"
elif [ -n "$ultima" ]; then
  mal 2 "Release con su CHANGELOG" "Hay etiqueta \`$ultima\` pero el CHANGELOG no tiene ninguna versión"
else
  mal 2 "Release con su CHANGELOG" "No hay ninguna etiqueta \`v*\`"
fi

if grep -qE '^\*\*Estado:\*\*.*Terminado' README.md 2>/dev/null; then
  manual 2 "README con el estado final y una demo" "Estado: Terminado. Comprueba que hay demo"
else
  mal 2 "README con el estado final y una demo" "El README no indica el estado Terminado"
fi

if [ -f docs/cierre.md ] && ! pendiente docs/cierre.md && ! grep -q 'AAAA-MM-DD' docs/cierre.md; then
  ok 2 "Acta de cierre" "\`docs/cierre.md\` (comprueba también la copia en Drive › Proyectos/)"
else
  mal 2 "Acta de cierre" "\`docs/cierre.md\` falta o sin rellenar"
fi
manual 2 "Material devuelto y recursos liberados" "Inventario y servidor"

# ==================================================================================
# Resumen
# ==================================================================================
case "$NIVEL" in
  0) texto_nivel="ninguno: solo informa" ;;
  1) texto_nivel="1 · Activo: falla si algo del nivel 1 no se cumple" ;;
  2) texto_nivel="2 · Cierre: falla si algo de los niveles 1 o 2 no se cumple" ;;
esac

{
  echo "## Documentación · ${repo:-$(basename "$raiz")}"
  echo
  texto_areas="$(IFS='|'; echo "${areas[*]:-sin indicar}" | sed 's/|/, /g')"
  echo "**Nivel exigido:** $texto_nivel · **Áreas:** $texto_areas"
  echo
  echo "### Nivel 1 · Activo"
  echo
  echo "| | Comprobación | Detalle |"
  echo "|---|---|---|"
  printf '%s\n' "${filas_n1[@]}"
  echo
  echo "### Nivel 2 · Cierre"
  echo
  echo "| | Comprobación | Detalle |"
  echo "|---|---|---|"
  printf '%s\n' "${filas_n2[@]}"
  echo
  echo "✅ cumple · ❌ no cumple · ⚠️ aviso · 👀 revisar a mano · ➖ no aplica. «Sin rellenar» = el documento conserva el comentario \`<!-- PLANTILLA: … -->\`."
  echo
  echo "El nivel 0 (ficha) se revisa en el catálogo. Para cambiar el nivel exigido: variable de repositorio \`NIVEL_DOCUMENTACION\` (0, 1 o 2)."
} >> "${GITHUB_STEP_SUMMARY:-/dev/stdout}"

if [ "$fallos" -gt 0 ]; then
  echo "No se cumple el nivel $NIVEL: $fallos comprobaciones fallan (detalles en el resumen)." >&2
  exit 1
fi
exit 0
