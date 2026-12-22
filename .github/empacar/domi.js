// Vista previa en WhatsApp de la página de cada domiciliario: escribe domi/<nombre>/index.html con su foto y su frase.
// WhatsApp no ejecuta JavaScript, por eso cada página necesita su propio archivo. Al abrirlo, pasa a la app (#/domi/<nombre>).
// Uso: node domi.js <carpeta-salida>   (lee config.js; si algo falla, avisa y sigue: 404.html abre la página igual)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const out = process.argv[2];
const h = t => String(t || '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function pagina(p, web) {
  const t = p.nombre + ' te lo lleva · Pido y Ido', d = (p.lema ? p.lema + ' ' : '') + 'Pide conmigo en Pido y Ido.';
  const img = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/fotos\/[\w./-]+$/.test(p.tarjeta || '') ? p.tarjeta : web + 'icons/og.jpg';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(t)}</title>
<meta name="robots" content="noindex"><meta name="description" content="${h(d)}"><meta property="og:type" content="profile"><meta property="og:site_name" content="Pido y Ido">
<meta property="og:title" content="${h(t)}"><meta property="og:description" content="${h(d)}"><meta property="og:url" content="${web}domi/${p.slug}">
<meta property="og:image" content="${h(img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<script>location.replace('/#/domi/${p.slug}');</script></head><body><a href="/#/domi/${p.slug}">Abrir la página de ${h(p.nombre)}</a></body></html>
`;
}
(async () => {
  const w = { window: {}, location: { hostname: 'pidoyido.co', pathname: '/', search: '', hash: '' } }; vm.runInNewContext(fs.readFileSync('config.js', 'utf8'), w);
  const c = w.window.PYI_CONFIG || {}, url = c.supabaseUrl || c.url, key = c.supabaseKey || c.supabaseAnonKey || c.anonKey || c.key;
  if (!url || !key) throw new Error('config.js sin dirección o clave pública');
  const r = await fetch(url + '/rest/v1/rpc/dom_publicas', { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('dom_publicas ' + r.status);
  const l = (await r.json()).filter(p => /^[a-z0-9]{2,24}$/.test(p.slug));
  for (const p of l) { const dir = path.join(out, 'domi', p.slug); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'index.html'), pagina(p, 'https://pidoyido.co/')); }
  console.log('domi.js: ' + l.length + ' páginas de domiciliarios');
})().catch(e => console.log('::warning::domi.js: ' + e.message + ' (la vista previa queda para la próxima vez)'));
