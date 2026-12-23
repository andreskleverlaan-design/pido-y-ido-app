#!/usr/bin/env bash
# Revisa el código de la carpeta actual: errores de programación (eslint). El robot corre después, sobre la copia empacada.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
eslint -c "$HERE/eslint.config.mjs" app.js cloud.js native.js config.js sw.js beheer/*.js
echo "Revisión del código OK"
