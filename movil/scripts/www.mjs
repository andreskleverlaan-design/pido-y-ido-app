// Copia la app web (la que está en vivo en pidoyido.co, rama gh-pages) a movil/www para meterla en la app.
// Uso: WEB_SRC=/ruta/a/gh-pages node scripts/www.mjs   (por defecto ../web-src)
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const src = resolve(process.env.WEB_SRC || '../web-src');
const out = resolve('www');
const KEEP = ['index.html', 'app.css', 'app.js', 'cloud.js', 'config.js', 'native.js', 'qrcode.js', 'municipios.js', 'favicon.ico', 'manifest.webmanifest', 'icons', 'img', 'vendor'];
if (!existsSync(join(src, 'index.html'))) { console.error('No encuentro la app web en ' + src); process.exit(1); }
if (!existsSync(join(src, 'native.js'))) console.warn('Aviso: la app web todavía no tiene native.js, así que la app no tendrá avisos push.');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of KEEP) if (existsSync(join(src, f))) cpSync(join(src, f), join(out, f), { recursive: true });
// Sin service worker dentro de la app (la app ya trae los archivos).
let html = readFileSync(join(out, 'index.html'), 'utf8');
html = html.replace(/<script>\s*if \('serviceWorker'[\s\S]*?<\/script>\s*/, '');
// En la app: sin zoom (iOS hace zoom al tocar un campo de texto) y sin moverse de lado a lado.
html = html.replace(/<meta name="viewport" content="[^"]*">/, '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">');
// Ojo: overflow-x:hidden va SOLO en html. En body lo vuelve una caja con scroll propio y, con overscroll-behavior:none,
// Android (Chrome/WebView recientes) ya no pasa el gesto a la página: la app no sube ni baja (falla de la 1.6, 23 dic).
html = html.replace('</head>', '<style>html{overflow-x:hidden}body{overflow-x:clip}html,body{max-width:100%;overscroll-behavior:none;touch-action:pan-x pan-y}</style>\n</head>');
// Ayuda propia de la app (reintentos del token de avisos): justo después de native.js.
cpSync(resolve('scripts/app-extra.js'), join(out, 'app-extra.js'));
html = html.replace(/(<script src="\.\/native\.js[^"]*"><\/script>)/, '$1\n<script src="./app-extra.js"></script>');
writeFileSync(join(out, 'index.html'), html);
console.log('www listo desde ' + src);
