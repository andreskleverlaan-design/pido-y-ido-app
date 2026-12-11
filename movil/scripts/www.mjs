// Copia la app web (la que está en vivo en pidoyido.co, rama gh-pages) a movil/www para meterla en la app.
// Uso: WEB_SRC=/ruta/a/gh-pages node scripts/www.mjs   (por defecto ../web-src)
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const src = resolve(process.env.WEB_SRC || '../web-src');
const out = resolve('www');
const KEEP = ['index.html', 'app.css', 'app.js', 'cloud.js', 'config.js', 'native.js', 'qrcode.js', 'favicon.ico', 'manifest.webmanifest', 'icons', 'img', 'vendor'];
if (!existsSync(join(src, 'index.html'))) { console.error('No encuentro la app web en ' + src); process.exit(1); }
if (!existsSync(join(src, 'native.js'))) console.warn('Aviso: la app web todavía no tiene native.js, así que la app no tendrá avisos push.');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of KEEP) if (existsSync(join(src, f))) cpSync(join(src, f), join(out, f), { recursive: true });
// Sin service worker dentro de la app (la app ya trae los archivos).
let html = readFileSync(join(out, 'index.html'), 'utf8');
html = html.replace(/<script>\s*if \('serviceWorker'[\s\S]*?<\/script>\s*/, '');
writeFileSync(join(out, 'index.html'), html);
console.log('www listo desde ' + src);
