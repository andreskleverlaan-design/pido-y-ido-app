// Prueba la copia empacada contra el código original, en el demo (sin internet, sin Supabase).
// Uso: node prueba.js <url-original> <url-empacada>   (ej. http://127.0.0.1:8101 http://127.0.0.1:8102)
// Falla si una pantalla se ve distinta o si hay un error de JavaScript.
const { chromium } = require('playwright');
const RUTAS = ['#/', '#/inicio', '#/r/llanero', '#/buscar', '#/confirmar', '#/pedidos', '#/perfil', '#/legal', '#/rest', '#/rest/menu',
  '#/rest/negocio', '#/rest/qr', '#/rest/mes', '#/rest/facturacion', '#/rest/cifras', '#/rest/domiciliarios', '#/promo', '#/kit/llanero',
  '#/dom', '#/dom/perfil', '#/embajadores', '#/alcalde', '#/sugerir', '#/cuenta', '#/pueblo', '#/inicio'];
async function correr(b, base) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::|ERR_/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.goto(base + '/demo/'); await p.waitForTimeout(1000);
  const out = {};
  for (const r of RUTAS) {
    await p.evaluate(h => { location.hash = h; }, r); await p.waitForTimeout(900);
    out[r] = await p.evaluate(() => document.getElementById('app').innerHTML.replace(/\d+/g, '0'));
  }
  await c.close(); return { out, errs };
}
(async () => {
  const b = await chromium.launch();
  const [a, z] = [await correr(b, process.argv[2]), await correr(b, process.argv[3])];
  await b.close();
  let mal = 0;
  for (const r of RUTAS) if (a.out[r] !== z.out[r]) { mal++; console.log('DISTINTA: ' + r); }
  if (z.errs.length) { mal++; console.log('ERRORES en la copia empacada:\n' + z.errs.join('\n')); }
  console.log(mal ? 'PRUEBA FALLÓ' : 'Prueba OK: ' + RUTAS.length + ' pantallas iguales, sin errores');
  process.exit(mal ? 1 : 0);
})();
