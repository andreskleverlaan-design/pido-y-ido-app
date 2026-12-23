#!/usr/bin/env bash
# Hace la copia publicada en $1 (carpeta vacía) desde la carpeta actual (rama gh-pages).
# 1) parte app.js en app.js + app-panel.js (partir.js)  2) empaca (esbuild)  3) prueba contra el original.
# Antes: revisar.sh busca errores de programación en el código (si hay uno, no se publica nada).
# La prueba (3) son dos: prueba.js (demo igual al original) y robot.js (cliente, negocio y domiciliario con sesión iniciada + un pedido completo).
# Si la parte (1) o la prueba falla, publica sin partir (solo empacado). Si eso también falla, no publica nada.
set -euo pipefail
OUT="$1"; HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$(pwd)"
copiar() { rm -rf "$OUT"; mkdir -p "$OUT"; tar --exclude=./.git --exclude=./.github -cf - . | tar -xf - -C "$OUT"; }
empacar() {
  for f in "$@"; do esbuild "$OUT/$f" --minify --target=es2017 --charset=utf8 --legal-comments=none --outfile="$OUT/$f" --allow-overwrite --log-level=error; node --check "$OUT/$f"; done
  esbuild app.css --minify --target=chrome61,safari11 --charset=utf8 --outfile="$OUT/app.css" --allow-overwrite --log-level=error
}
probar() {
  node "$HERE/servir.js" "$SRC" 8101 & S1=$!; node "$HERE/servir.js" "$OUT" 8102 & S2=$!; sleep 1
  local ok=0; node "$HERE/prueba.js" http://127.0.0.1:8101 http://127.0.0.1:8102 || ok=1
  # Un segundo intento, por si el computador de GitHub iba lento; un error de verdad falla las dos veces.
  if [ $ok = 0 ]; then node "$HERE/robot.js" http://127.0.0.1:8102 || { echo "Segundo intento del robot"; node "$HERE/robot.js" http://127.0.0.1:8102; } || ok=1; fi
  kill $S1 $S2 || true; return $ok
}
"$HERE/revisar.sh"
copiar
if node "$HERE/partir.js" app.js "$HERE/raices.txt" "$OUT" && empacar app.js app-panel.js cloud.js && probar; then
  echo "Publicado: app.js partido + empacado"
else
  echo "::warning::partir app.js falló; publico la versión sin partir"
  copiar; empacar app.js cloud.js; probar
  echo "Publicado: app.js empacado (sin partir)"
fi
node "$HERE/domi.js" "$OUT"
ls -l "$OUT"/app*.js "$OUT"/cloud.js "$OUT"/app.css
