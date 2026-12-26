// Robot: usa la app EN LÍNEA (con sesión iniciada) como cliente, negocio y domiciliario, contra un Supabase de mentira.
// 1) abre las pantallas de cada uno  2) hace un pedido completo, del carrito a «Entregado».
// Uso: node robot.js <url>   (ej. http://127.0.0.1:8102). Falla si algo falla: así esa versión no se publica.
const { chromium } = require('playwright');
const { crear, conectar, sesion, TEL, NEG } = require('./supabase-falso.js');
const URL0 = process.argv[2], FOTOS = process.env.ROBOT_FOTOS || '';
const CAIDA = 'Algo no cargó bien', ESPERA = 12000;
const PANTALLAS = {
  cliente: ['#/', '#/inicio', '#/buscar', '#/r/' + NEG, '#/r/robot-pizza', '#/r/robot-tienda', '#/negocio/' + NEG, '#/pedidos', '#/pedido/0101', '#/pedido/0102', '#/pedido/0103', '#/pedido/0104', '#/pedido/0106', '#/pedido/0107', '#/pedido/0107/chat',
    '#/calificar/0102', '#/reclamo/0105', '#/perfil', '#/cuenta', '#/domis', '#/pueblo', '#/sugerir', '#/legal', '#/preguntas', '#/confirmar', '#/promo', '#/embajadores', '#/alcalde'],
  negocio: ['#/rest', '#/rest?t=preparando', '#/rest/menu', '#/rest/menu/dia', '#/rest/menu/desayuno', '#/rest/negocio', '#/rest/negocio/fotos', '#/rest/negocio/datos', '#/rest/negocio/domicilios', '#/rest/negocio/promocion', '#/rest/negocio/costos', '#/rest/negocio/horario', '#/rest/negocio/estado',
    '#/rest/domiciliarios', '#/rest/enviar/0106', '#/rest/chat/0107/nd', '#/rest/reclamo/0105', '#/rest/novedades', '#/rest/resenas', '#/rest/cifras', '#/rest/equipo', '#/rest/qr', '#/kit/' + NEG, '#/hoja/' + NEG, '#/rest/facturacion', '@factura', '#/rest/facturacion', '#/rest/mes'],
  domiciliario: ['#/dom', '#/dom/perfil', '#/dom/negocios', '#/dom/pagina', '#/dom/pagina/numeros', '#/dom/pagina/negocios', '#/dom/invitaciones', '#/dom/propinas', '#/dom/propinas/meta', '#/dom/propinas/lograda', '#/entrega/107-clave107', '#/entrega/107/chat/cd', '#/perfil', '#/inicio']
};
const errores = [], faltan = new Set();
const donde = {};
const anota = (quien, que) => { const l = quien + ' · ' + (donde[quien] || '') + ' · ' + String(que).split('\n')[0].slice(0, 260); if (!errores.includes(l)) errores.push(l); };

async function abrir(b, base, quien) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await conectar(c, base, faltan);
  // Las fotos de ejemplo salen de esta misma copia: así también se nota si falta un archivo.
  await c.route(/^https:\/\/pidoyido\.co\/img\/ejemplo\//, async r => { const u = new URL(r.request().url()), x = await r.fetch({ url: URL0 + u.pathname }); if (!x.ok()) anota(quien, 'falta la foto de ejemplo ' + u.pathname); await r.fulfill({ response: x }); });
  const clave = { cliente: 'cli', negocio: 'neg', domiciliario: 'dom' }[quien];
  const guardado = {
    'pyi-cust': sesion(quien === 'domiciliario' ? 'dom' : 'cli'), 'pyi-town': 'Villanueva', 'pyi-installed': '1',
    pidoyido_live_v1: { v: 2, live: true, role: quien === 'negocio' ? 'rest' : quien === 'domiciliario' ? 'dom' : 'cliente', user: { name: 'Robot Cliente', phone: TEL[clave], address: 'Barrio El Centro, casa azul' }, open: {}, ratings: {}, cart: { restId: null, items: {}, mode: 'dom' },
      co: { pay: 'ef', cash: 'exact', note: '', geo: { lat: 4.612, lng: -72.931 } }, restId: null, riders: {}, myRiders: {}, myProfile: null, promo: { restId: null, slug: '', pct: 5 }, ref: null, chats: {}, orders: [], restCache: [], legalOk: 1, datosOk: 1, nextId: 1 }
  };
  // Como un celular que ya usó la app: cada quien entra con su propia sesión.
  if (quien === 'negocio') guardado['pyi-rest'] = sesion('neg');
  await c.addInitScript(g => { if (localStorage.getItem('robot')) return; localStorage.setItem('robot', '1'); for (const k in g) localStorage.setItem(k, typeof g[k] === 'string' ? g[k] : JSON.stringify(g[k])); }, guardado);
  await c.addInitScript(() => { window.PYI_FALLOS_PRUEBA = 1; }); // aquí no es pidoyido.co: sin esto la app no reporta fallos
  const p = await c.newPage();
  p.setDefaultTimeout(ESPERA);
  p.on('pageerror', e => anota(quien, 'error de JavaScript: ' + e.message));
  p.on('console', m => {
    const t = m.text();
    // «sync» = no se pudieron traer los datos: la pantalla se queda en «Cargando…» (22 dic 2026, panel del negocio).
    if (/^sync\b/.test(t)) anota(quien, 'los datos no cargan: ' + t.slice(5));
    else if (m.type() === 'error' && !/Failed to load resource|net::|ERR_|WebSocket|Blocked call to navigator\.vibrate/.test(t)) anota(quien, t);
  });
  donde[quien] = 'abrir la app';
  await p.goto(URL0 + '/#/' + { cliente: 'inicio', negocio: 'rest', domiciliario: 'dom' }[quien]);
  await p.waitForFunction(() => { const s = JSON.parse(localStorage.getItem('pidoyido_live_v1') || '{}'); return (s.restCache || []).length || (s.orders || []).length; }).catch(() => anota(quien, 'los datos no llegaron a la pantalla'));
  return p;
}

async function mirar(p, quien, ruta) {
  donde[quien] = ruta;
  if (ruta === '@factura') { await p.fill('#fc1', '1234'); await p.click('[data-a="factClaveDo"]'); await p.waitForSelector('#fc1', { state: 'detached' }); return; }
  await p.evaluate(h => { location.hash = h; }, ruta);
  await p.waitForTimeout(350);
  // «Cargando…» puede salir un momento; si se queda, está rota.
  const lista = await p.waitForFunction(() => { const t = document.getElementById('app').innerText.trim(); return t.length > 15 && !/^(Cargando|Un momento)…?$/m.test(t); }, null, { timeout: 8000 }).then(() => 1, () => 0);
  const txt = await p.evaluate(() => document.getElementById('app').innerText);
  if (txt.includes(CAIDA)) anota(quien, 'la pantalla falla: «' + CAIDA + '»');
  else if (!lista) anota(quien, 'la pantalla se queda cargando o vacía: ' + txt.replace(/\s+/g, ' ').slice(0, 80));
  if (/\bundefined\b|\bNaN\b|\[object Object\]/.test(txt)) anota(quien, 'sale texto roto en la pantalla: …' + txt.replace(/\s+/g, ' ').match(/.{0,30}(undefined|NaN|\[object Object\]).{0,20}/)[0]);
  if (FOTOS) await p.screenshot({ path: FOTOS + '/' + quien + ruta.replace(/[^a-z0-9]+/gi, '-') + '.png' });
}

const limpio = p => p.evaluate(() => { document.querySelectorAll('.big-alert').forEach(x => x.remove()); });
async function toca(p, sel) { await limpio(p); await p.locator(sel).first().click(); }

// La app debe avisar sola cuando algo falla (086), y sin datos personales.
async function avisaFallos(base, p) {
  donde.robot = 'aviso de fallos';
  // Lo que la app reportó durante el recorrido es un error de verdad (menos lo que solo le falta a la base de datos de mentira).
  base.fallos.filter(f => !/^PGRST20/.test(f.mensaje)).forEach(f => anota('robot', 'la app reportó un fallo: ' + f.tipo + ' en ' + f.pantalla + ': ' + f.mensaje));
  base.fallos.length = 0;
  await p.evaluate(() => { location.hash = '#/pedido/0101'; });
  await p.evaluate(() => { localStorage.removeItem('pyi-fallos'); window.PYI_FALLO('pantalla', new TypeError('prueba "Marta Pérez" ana@correo.co 3001234567')); });
  for (let i = 0; i < 30 && !base.fallos.length; i++) await new Promise(r => setTimeout(r, 100));
  const f = base.fallos[0], t = JSON.stringify(Object.assign({}, f, { cel: '', version: '' }));
  if (!f) throw new Error('la app no avisó el fallo de prueba');
  if (/Marta|ana@|300123|0101/.test(t)) throw new Error('el aviso de fallo lleva datos personales: ' + t);
  if (f.pantalla !== 'pedido/…' || !f.version) throw new Error('al aviso de fallo le falta la pantalla o la versión: ' + t);
}

// Un pedido completo. Los tres están abiertos a la vez y comparten la base de datos de mentira.
async function pedido(base, cli, neg, dom) {
  const paso = async (t, f) => { ['robot', 'cliente', 'negocio', 'domiciliario'].forEach(q => { donde[q] = 'pedido: ' + t; }); await f(); };
  const refresca = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.reload(); };
  const estado = async (id, e) => { for (let i = 0; i < 40; i++) { if (base.db.orders.find(o => o.id === id).status === e) return; await new Promise(r => setTimeout(r, 150)); } throw new Error('el pedido quedó en «' + base.db.orders.find(o => o.id === id).status + '», debía ser «' + e + '»'); };
  let id;
  await paso('el cliente agrega un plato', async () => { await refresca(cli, '#/r/' + NEG); await toca(cli, '[data-a="add"][data-d="carne"]'); });
  await paso('el cliente confirma', async () => {
    const antes = base.db.orders.length;
    await cli.evaluate(() => { location.hash = '#/confirmar'; }); await toca(cli, '[data-a="placeOrder"]');
    await cli.waitForFunction(() => /^#\/pedido\//.test(location.hash));
    if (base.db.orders.length !== antes + 1) throw new Error('el pedido no se guardó');
    id = base.db.orders[antes].id;
  });
  const num = String(id).padStart(4, '0');
  await paso('el negocio acepta', async () => { await refresca(neg, '#/rest'); await toca(neg, '[data-a="accept"][data-id="' + num + '"]'); await estado(id, 'preparando'); });
  await paso('el negocio elige domiciliario', async () => {
    await neg.evaluate(h => { location.hash = h; }, '#/rest/enviar/' + num);
    await toca(neg, '[data-a="choose"][data-v="' + base.db.riders[0].id + '"]'); await toca(neg, '[data-a="sendRider"]');
    for (let i = 0; i < 40 && base.db.orders.find(o => o.id === id).rider_id !== base.db.riders[0].id; i++) await new Promise(r => setTimeout(r, 150));
    if (base.db.orders.find(o => o.id === id).rider_id !== base.db.riders[0].id) throw new Error('no quedó guardado el domiciliario');
  });
  await paso('el domiciliario acepta, recoge y entrega', async () => {
    await refresca(dom, '#/entrega/' + id + '-clave' + id);
    await toca(dom, '[data-a="entregaAns"][data-v="1"]'); await toca(dom, '[data-a="entregaPick"]'); await estado(id, 'en_camino');
    await dom.fill('#entPin', '7788'); await toca(dom, '[data-a="entregaDo"]'); await estado(id, 'entregado');
  });
  await paso('el cliente lo ve entregado', async () => { await refresca(cli, '#/pedido/' + num); await cli.waitForFunction(() => /entregad|recib|califica/i.test(document.getElementById('app').innerText)); });
}

// 088: el negocio invita desde la bolsa, el domiciliario acepta y muestra su número, y el cliente lo guarda después de la entrega.
async function invitar(base, cli, neg, dom) {
  const foto = (p, n) => (FOTOS ? p.screenshot({ path: FOTOS + '/inv-' + n + '.png' }) : null);
  const hasta = async (f, t) => { for (let i = 0; i < 40; i++) { if (f()) return; await new Promise(r => setTimeout(r, 150)); } throw new Error(t); };
  donde.robot = donde.negocio = 'invitar a un domiciliario';
  await neg.evaluate(() => { location.hash = '#/rest/domiciliarios'; }); await limpio(neg);
  await neg.locator('[data-a="domInvAsk"]').first().scrollIntoViewIfNeeded(); await foto(neg, '1-bolsa');
  await toca(neg, '[data-a="domInvAsk"]'); await neg.waitForTimeout(400); await foto(neg, '2-mensaje');
  await toca(neg, '[data-a="domInvEnviar"]'); await hasta(() => Object.keys(base.db.inv).length === 1, 'la invitación no se guardó'); await neg.waitForTimeout(400); await foto(neg, '2b-enviada');
  donde.robot = donde.domiciliario = 'aceptar una invitación';
  await dom.evaluate(() => { location.hash = '#/dom/pagina'; }); await dom.waitForTimeout(500); await limpio(dom); await foto(dom, '4a-pagina');
  await toca(dom, '[data-a="domMostrar"][data-v="1"]'); await hasta(() => base.db.mostrar === true, 'no se guardó «mostrar mi número»');
  await dom.evaluate(() => { location.hash = '#/dom/invitaciones'; }); await dom.waitForTimeout(400); await foto(dom, '3-invitacion');
  await toca(dom, '[data-a="domInvSi"]'); await hasta(() => base.db.rest_riders.length === 2, 'la invitación aceptada no quedó'); await dom.waitForTimeout(3500); await foto(dom, '4-pagina');
  // 089: el cliente da propina para la meta, el domiciliario da las gracias y ahí el cliente lo guarda.
  donde.robot = donde.cliente = 'dar propina';
  await cli.evaluate(() => { location.hash = '#/propina/0102'; }); await toca(cli, '[data-a="propVal"][data-v="2000"]'); await toca(cli, '[data-a="propMeta"]'); await foto(cli, '7-propina');
  // Copia la llave, sale al banco y vuelve: la app pregunta si ya la envió.
  await toca(cli, '#prBtn'); await cli.waitForTimeout(3200); await cli.evaluate(() => { location.hash = '#/inicio'; }); await cli.reload(); await cli.waitForSelector('[data-a="propYa"]'); await foto(cli, '7b-volver');
  await toca(cli, '[data-a="propYa"]'); await hasta(() => base.db.prop && base.db.prop.valor === 2000 && base.db.prop.para_meta && base.db.prop.medio === 'llave', 'la propina no se guardó'); await cli.waitForSelector('.pr-esc [data-listo]'); await cli.waitForTimeout(2600); await foto(cli, '8-animacion'); await toca(cli, '[data-listo]');
  donde.robot = donde.domiciliario = 'dar las gracias';
  await dom.evaluate(() => { location.hash = '#/dom/propinas'; }); await dom.reload(); await dom.evaluate(() => { location.hash = '#/dom/propinas/1'; });
  await toca(dom, '[data-a="propFrase"][data-v="0"]'); await foto(dom, '9-gracias'); await toca(dom, '[data-a="propGracias"]'); await hasta(() => base.db.prop.gracias, 'las gracias no se guardaron');
  donde.robot = donde.cliente = 'guardar al domiciliario';
  await cli.evaluate(() => { location.hash = '#/propina/0102'; }); await cli.reload(); await cli.waitForSelector('[data-a="domGuardaSi"]'); await foto(cli, '5-guardar');
  await toca(cli, '[data-a="domGuardaSi"]'); await hasta(() => base.db.guardado, 'el domiciliario no quedó guardado');
  await cli.evaluate(() => { location.hash = '#/domi/robot'; }); await cli.waitForTimeout(700); await foto(cli, '6-su-pagina');
}

// El negocio sube su carta (40 platos): las fotos de ejemplo se ponen solas; lo que no se reconoce queda sin foto.
const CARTA = [['Hamburguesa sencilla', 'Hamburguesas'], ['Criolla', 'Hamburguesas'], ['Hamburguesa con papas', 'Hamburguesas', 'hamb_papas'], ['Hamburguesa doble', 'Hamburguesas', 'hamb_doble'], ['Llanera', 'Hamburguesas'], ['Perro caliente', 'Perros', 'perro'], ['Choriperro', 'Perros', 'choriperro'], ['Perro ranchero', 'Perros', 'perro'],
  ['Pizza de chorizo', 'Pizzas', 'pizza'], ['Pizza hawaiana', 'Pizzas', 'pizza_hawaiana'], ['Salchipapa especial', 'Platos', 'salchipapa'], ['Mazorcada mixta', 'Platos', 'mazorcada'], ['Alitas BBQ x8', 'Platos', 'alitas'], ['Bandeja paisa', 'Platos', 'bandeja'], ['Mamona a la llanera', 'Platos', 'mamona'], ['Churrasco', 'Platos', 'churrasco'],
  ['Pechuga a la plancha', 'Platos', 'pechuga'], ['Mojarra frita', 'Platos', 'pescado'], ['Medio pollo broaster', 'Platos', 'pollo_frito'], ['Pollo asado entero', 'Platos', 'pollo_asado'], ['Costillas BBQ', 'Platos', 'costillas'], ['Arroz con pollo', 'Platos', 'arroz_pollo'], ['Picada familiar', 'Platos', 'picada'], ['Sancocho de gallina', 'Sopas', 'sancocho'],
  ['Mondongo', 'Sopas', 'sopa'], ['Caldo de costilla', 'Desayunos', 'caldo'], ['Huevos pericos', 'Desayunos', 'huevos'], ['Arepa con queso', 'Entradas', 'arepa_queso'], ['Empanadas', 'Entradas', 'empanadas'], ['Patacón con hogao', 'Entradas', 'patacon'], ['Limonada de coco', 'Bebidas', 'limonada'], ['Jugo de mora en agua', 'Bebidas', 'jugo'], ['Gaseosa 400 ml', 'Bebidas', 'gaseosa'], ['Cerveza Poker', 'Bebidas', 'cerveza'], ['Malteada de brownie', 'Bebidas', 'malteada'],
  ['Tres leches', 'Postres', 'tres_leches'], ['Arroz con carne', 'Platos', ''], ['La Bomba', 'Platos', ''], ['Combo familiar', 'Combos', ''], ['Queso extra', 'Adicionales', '']].map(x => [x[0], x[1], x[2] === undefined ? 'hamburguesa' : x[2]]);
async function carta(base, neg) {
  const foto = n => (FOTOS ? neg.waitForTimeout(700).then(() => neg.screenshot({ path: FOTOS + '/carta-' + n + '.png' })) : null), platos = () => base.db.restaurants.find(r => r.id === NEG).dishes;
  const hasta = async (f, t) => { for (let i = 0; i < 40; i++) { if (f()) return; await new Promise(r => setTimeout(r, 150)); } throw new Error(t); };
  donde.robot = donde.negocio = 'subir la carta';
  await neg.evaluate(() => { location.hash = '#/rest/menu'; }); await limpio(neg);
  // Platos que ya estaban sin foto: un botón les pone la de ejemplo, menos al que se quita a mano.
  await toca(neg, '[data-a="ejTodas"]'); await neg.click('[data-a="ejTodasNo"][data-v="jugo"]'); await foto('1-sin-foto'); await neg.click('[data-a="ejTodasDo"]');
  await hasta(() => platos().find(d => d.id === 'pollo').ej === 'pollo_asado', 'las fotos de ejemplo del menú no se guardaron');
  if (platos().find(d => d.id === 'jugo').img) throw new Error('puso foto a un plato que el negocio quitó');
  // La pantalla se vuelve a dibujar al guardar: esperar, para no elegir el archivo en un botón que ya no está.
  await neg.waitForSelector('[data-a="ejTodasDo"]', { state: 'detached' }); await neg.waitForTimeout(1000);
  await neg.setInputFiles('[data-file="menuDoc"]', { name: 'carta.csv', mimeType: 'text/csv', buffer: Buffer.from('plato;precio;descripcion;seccion\n' + CARTA.map(x => x[0] + ';15000;;' + x[1]).join('\n')) });
  await neg.waitForSelector('#iaGo'); await neg.waitForSelector('text=Pido leyó 40 platos'); await foto('2-leida');
  await neg.click('#iaF0'); // esta foto no se parece: queda sin foto
  await neg.fill('#iaN37', 'Pizza La Bomba'); // al corregir el nombre aparece la foto
  await neg.waitForSelector('#iaF37 img'); await foto('3-revisar'); await neg.click('#iaGo');
  await hasta(() => platos().length === 43, 'la carta no se guardó');
  const mal = platos().slice(3).map((d, i) => [d, i === 0 ? '' : i === 37 ? 'pizza' : CARTA[i][2]]).filter(([d, k]) => (d.ej || '') !== k || !!d.img !== !!k).map(([d, k]) => d.name + ': ' + (d.ej || 'sin foto') + ', debía ser ' + (k || 'sin foto'));
  if (mal.length) throw new Error('fotos de ejemplo equivocadas: ' + mal.join('; '));
  await neg.waitForSelector('#iaGo', { state: 'detached' }); await neg.waitForTimeout(3200); await foto('4-menu');
  if (await neg.$('[data-a="ejTodas"]')) throw new Error('vuelve a ofrecer las fotos que el negocio quitó');
}

// El dueño olvidó su clave: SMS al número del negocio, código y clave nueva. Termina en «Iniciar sesión».
async function claveOlvidada(p) {
  donde.cliente = '#/rest/clave';
  await p.evaluate(() => { location.hash = '#/rest/clave'; });
  await p.fill('#cl1', TEL.neg); if (FOTOS) await p.screenshot({ path: FOTOS + '/clave-1.png' });
  await p.click('[data-a="claveSmsEnviar"]');
  await p.fill('#cl2', '123456'); await p.fill('#cl3', 'nueva1');
  // El ojito muestra la clave, sigue así si la pantalla se vuelve a dibujar, y la oculta otra vez.
  const tipo = async (t, que) => { const x = await p.evaluate(() => { const i = document.getElementById('cl3'); return i.type + ' ' + i.value; }); if (x !== t + ' nueva1') throw new Error('ojito (' + que + '): ' + x); };
  await tipo('password', 'al abrir'); await p.click('[data-a="verClave"][data-v="cl3"]'); await tipo('text', 'ver');
  await p.evaluate(() => window.dispatchEvent(new Event('hashchange'))); await tipo('text', 'volver a dibujar');
  await p.click('[data-a="verClave"][data-v="cl3"]'); await tipo('password', 'ocultar'); if (FOTOS) await p.screenshot({ path: FOTOS + '/clave-2.png' });
  await p.click('[data-a="claveSmsGuardar"]');
  await p.waitForFunction(() => location.hash === '#/rest/login');
}

// Mucha gente a la vez: Supabase rechaza la cuenta anónima (429). El cliente igual ve los negocios, confirma su número y pide.
async function visita(b, base, pags) {
  donde.cliente = 'visita sin cuenta anónima';
  // Solo el negocio escucha en vivo: con todos los clientes conectados la base de datos se atascaba.
  if (pags.cliente.context().enVivo || pags.domiciliario.context().enVivo) throw new Error('un cliente o domiciliario abrió conexión en vivo');
  if (!pags.negocio.context().enVivo) throw new Error('el negocio no abrió conexión en vivo');
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  let intentos = 0;
  await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await conectar(c, base, faltan);
  await c.route(/\/auth\/v1\/signup/, r => { if (r.request().method() === 'POST') intentos++; return r.fulfill({ status: 429, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: '{"code":429,"error_code":"over_request_rate_limit","msg":"Request rate limit reached"}' }); });
  await c.addInitScript(() => { localStorage.setItem('pyi-town', 'Villanueva'); });
  const p = await c.newPage(); p.setDefaultTimeout(ESPERA);
  p.on('pageerror', e => anota('cliente', 'error de JavaScript: ' + e.message));
  await p.goto(URL0 + '/#/inicio');
  await p.waitForFunction(() => /Asadero Robot/.test(document.getElementById('app').innerText)).catch(() => { throw new Error('la visita no ve los negocios'); });
  if (FOTOS) await p.screenshot({ path: FOTOS + '/visita-1.png' });
  await p.evaluate(h => { location.hash = h; }, '#/r/' + NEG); await toca(p, '[data-a="add"][data-d="carne"]');
  await p.evaluate(() => { location.hash = '#/confirmar'; });
  await p.fill('#ph', TEL.cli); await toca(p, '[data-a="datosTel"]');
  await p.fill('#dCode', '123456'); await p.waitForSelector('#dCode', { state: 'detached' });
  if (FOTOS) await p.screenshot({ path: FOTOS + '/visita-2.png' });
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('pyi-cust') || '{}').access_token);
  if (intentos > 1) throw new Error('la visita pidió ' + intentos + ' cuentas anónimas en vez de 1');
  await c.close();
}

(async () => {
  const b = await chromium.launch();
  const base = crear(), pags = {};
  try {
    await Promise.all(Object.keys(PANTALLAS).map(async q => {
      pags[q] = await abrir(b, base, q);
      for (const r of PANTALLAS[q]) {
        if (errores.filter(e => e.startsWith(q + ' ')).length >= 4) { console.log('Robot: ' + q + ' ya tiene 4 errores, no sigue con las demás pantallas'); break; }
        await mirar(pags[q], q, r).catch(e => anota(q, e.message));
      }
    }));
    if (!errores.length) await visita(b, base, pags).catch(e => anota('cliente', e.message));
    if (!errores.length) await pedido(base, pags.cliente, pags.negocio, pags.domiciliario).catch(e => anota('robot', e.message));
    if (!errores.length) await invitar(base, pags.cliente, pags.negocio, pags.domiciliario).catch(e => anota('robot', e.message));
    if (!errores.length) await carta(base, pags.negocio).catch(e => anota('negocio', e.message));
    if (!errores.length) await claveOlvidada(pags.cliente).catch(e => anota('cliente', 'clave olvidada: ' + e.message));
    if (!errores.length) await avisaFallos(base, pags.cliente).catch(e => anota('robot', e.message));
  } finally { await b.close(); }
  if (faltan.size) console.log('Aviso: la app pidió esto y el robot no lo tiene (agrégalo en supabase-falso.js): ' + [...faltan].join(', '));
  const n = Object.values(PANTALLAS).reduce((a, l) => a + l.filter(x => x[0] === '#').length, 0);
  if (errores.length) { errores.forEach(e => console.log('::error::Robot: ' + e)); console.log('ROBOT FALLÓ: ' + errores.length + ' problemas'); process.exit(1); }
  console.log('Robot OK: ' + n + ' pantallas con sesión y un pedido completo, sin errores');
})().catch(e => { console.log('::error::Robot: ' + e.message); process.exit(1); });
