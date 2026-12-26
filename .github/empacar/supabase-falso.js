// Supabase de mentira para robot.js: nada sale a internet y no se toca la base de datos real.
// Guarda todo en memoria y lo comparten el cliente, el negocio y el domiciliario del robot.
// Los datos se parecen a los reales a propósito: aquí va lo que el demo NO tiene (sesión iniciada, domiciliario guardado
// por un negocio con fecha, pedidos en todos los estados, facturas…). ¿Función nueva en la app? Agrega aquí sus datos.
const HORA = 3600000, DIA = 24 * HORA;
const iso = ms => new Date(ms).toISOString();
const UID = { cli: '00000000-0000-4000-8000-000000000001', neg: '00000000-0000-4000-8000-000000000002', dom: '00000000-0000-4000-8000-000000000003' };
const TEL = { cli: '3000000001', neg: '3000000002', dom: '3000000003' };
const NEG = 'robot-asadero', DOM = '10000000-0000-4000-8000-000000000001', DOM2 = '10000000-0000-4000-8000-000000000002';

function crear() {
  const t = Date.now();
  const plato = (id, name, price, mas) => Object.assign({ id, name, price, desc: 'Plato del robot', sec: 'Platos', img: '' }, mas);
  const negocio = (id, name, mas) => Object.assign({
    id, owner: UID.neg, name, short: name, sub: 'Asados', img: '', logo: '', cats: ['asados'], eta: '30-40', pickup: '15 min', min: 0, fee: 3000, gastos: [], address: 'Calle 1 # 2-3',
    phone: '', nequi: '', davi: '', llave: '', pagos: ['nequi', 'llave'], open: true, rating_sum: 9, rating_count: 2, created_at: iso(t - 200 * DIA), lat: 4.61, lng: -72.93, radius_km: 5,
    kind: 'restaurante', tipo: '', catalogo: false, town: 'Villanueva', abre: null, cierra: null, horario: null, aprobado: true, pausa_hasta: null, extra_min: 0, extra_hasta: null, cerrado_dias: [],
    zonas: [], promo: null, bienvenida: null, gratis_hasta: '2020-01-01', menu_fotos: [], n_platos: 3,
    dishes: [plato('carne', 'Carne a la llanera', 28000), plato('pollo', 'Pollo asado', 22000), plato('jugo', 'Jugo de mora', 5000, { sec: 'Bebidas' })]
  }, mas);
  const cliente = { name: 'Robot Cliente', phone: TEL.cli, address: 'Barrio El Centro, casa azul' };
  let sig = 100;
  const pedido = mas => {
    const id = ++sig;
    return Object.assign({
      id, rest_id: NEG, customer_uid: UID.cli, customer: cliente, items: [{ id: 'carne', name: 'Carne a la llanera', price: 28000, qty: 1 }], subtotal: 28000, fee: 3000, empaque: 0, gastos: [], total: 31000,
      mode: 'dom', note: '', pay: 'ef', cash_given: 50000, status: 'recibido', eta_min: null, rider_id: null, rider: null, discount: 0, geo: { lat: 4.612, lng: -72.931 }, tags: [], rating: null,
      created_at: iso(t), rider_key: 'clave' + id, chat_cd: [], chat_dv: {}, chat: [], chat_visto: {}, agregados: [], dom_elegido: null, phone_ok: true
    }, mas);
  };
  const moto = { name: 'Robot Domi', phone: TEL.dom, vehicle: 'Moto' };
  const db = {
    restaurants: [negocio(NEG, 'Asadero Robot'), negocio('robot-pizza', 'Pizza Robot', { owner: 'otro', cats: ['pizza'], promo: null, abre: '11:00', cierra: '22:00' }), negocio('robot-tienda', 'Tienda Robot', { owner: 'otro', kind: 'tienda', dishes: [], n_platos: 0, cats: [] })],
    orders: [
      // Un pedido viejo en cada estado, para que cada pantalla y cada pestaña tenga algo.
      pedido({ status: 'entregado', created_at: iso(t - 40 * DIA), accepted_at: iso(t - 40 * DIA), delivered_at: iso(t - 40 * DIA + HORA), rating: 5, tags: ['Llegó caliente'], rider_id: DOM, rider: moto, picked_at: iso(t - 40 * DIA) }),
      pedido({ status: 'entregado', created_at: iso(t - 3 * HORA), accepted_at: iso(t - 3 * HORA), delivered_at: iso(t - 2 * HORA), rider_id: DOM, rider: moto, rider_ok: 'si', rider_ok_rider: DOM, picked_at: iso(t - 2.5 * HORA) }),
      pedido({ status: 'rechazado', created_at: iso(t - 5 * DIA), reject_reason: 'Se acabó un producto.' }),
      pedido({ status: 'no_entregado', created_at: iso(t - 6 * DIA), closed_at: iso(t - 6 * DIA + HORA), reject_reason: 'La dirección estaba mal.' }),
      pedido({ status: 'entregado', created_at: iso(t - 2 * DIA), delivered_at: iso(t - 2 * DIA + HORA), rider_id: 'yo', issue: 'falta', issue_note: 'Faltó el jugo', issue_at: iso(t - 2 * DIA + 2 * HORA), chat: [{ de: 'cli', t: 'Faltó el jugo', at: t - 2 * DIA + 2 * HORA }] }),
      pedido({ status: 'preparando', created_at: iso(t - 0.3 * HORA), accepted_at: iso(t - 0.2 * HORA), eta_min: 35, dom_elegido: DOM2, pay: 'nequi', cash_given: 0 }),
      pedido({ status: 'en_camino', created_at: iso(t - HORA), accepted_at: iso(t - HORA), sent_at: iso(t - 0.3 * HORA), eta_min: 35, rider_id: DOM, rider: moto, rider_ok: 'si', rider_ok_rider: DOM, picked_at: iso(t - 0.3 * HORA) })
    ],
    order_pins: [],
    riders: [
      { id: DOM, owner: UID.dom, name: 'Robot Domi', phone: TEL.dom, vehicle: 'Moto', barrio: 'El Centro', hours: [], docs: [], board: true, modalidad: 'horas', horario: { lun: ['18:00', '22:00'] }, foto: '', doc_paths: {}, join_token: 'robot', created_at: iso(t - 90 * DIA) },
      { id: DOM2, owner: 'otro', name: 'Otro Domi', phone: '3000000004', vehicle: 'Bicicleta', barrio: 'La Floresta', hours: [], docs: [], board: true, modalidad: 'fulltime', horario: {}, foto: '', doc_paths: {}, join_token: '', created_at: iso(t - 9 * DIA) }
    ],
    rest_riders: [{ rest_id: NEG, rider_id: DOM, created_at: iso(t - 30 * DIA), hoy: null, nota: '', alias: '', verificado: true }],
    rider_interes: [{ rest_id: NEG, rider_id: DOM2, created_at: iso(t - DIA) }],
    rest_busca: [{ rest_id: NEG, activo: true, zonas: 'Centro', horario: 'Noches', nota: '', updated_at: iso(t - DIA) }],
    rest_contact: [{ rest_id: NEG, phone: TEL.neg, nequi: TEL.neg, davi: '', llave: '@robot' }],
    rest_staff: [], promoters: [], factura_pagos: [], order_notes: [],
    estados: [{ id: 1, rest_id: NEG, tipo: 'texto', texto: 'Hoy hay lechona', media: '', path: '', fondo: '', precio: null, created_at: iso(t - HORA), expires_at: iso(t + 20 * HORA), oculto: false, vistas: 3 }]
  };
  db.order_pins = db.orders.map(o => ({ order_id: o.id, pin: '4321' }));
  const ped = id => db.orders.find(o => o.id === +id), neg = id => db.restaurants.find(r => r.id === id);
  const domMio = (o, key, uid) => o && (o.rider_key === key || db.riders.some(r => r.owner === uid && r.id === o.rider_id));
  Object.assign(db, { inv: {}, mostrar: null, guardado: false });
  const PAG = () => ({ id: DOM, slug: 'robot', nombre: 'Robot', vehiculo: 'Moto', diseno: 'portada', color: '#1D4E89', lema: 'Siempre con cambio.', barrios: ['El Centro'], municipio: 'Villanueva', foto: '', portada: '', mano: false, turnos: ['18:00-22:00'], hoy: true, negocios: db.rest_riders.filter(x => x.rider_id === DOM).map(x => x.rest_id), nuevos: db.rest_riders.filter(x => x.rider_id === DOM && x.rest_id !== NEG).map(x => x.rest_id) });
  const PEND = ['preparando', 'listo', 'en_camino'];
  // Funciones de la base de datos que usa el robot. Las que no están aquí contestan «no existe», como si faltara pegar el SQL.
  const fallos = []; // lo que la app reporta sola (086): el robot lo cuenta como error
  const rpc = {
    rest_clave_sms: b => (String(b.p_pass || '').length < 6 ? 'clave_corta' : 'ok'),
    app_fallo: a => { fallos.push(a.p); return null; },
    close_stale: () => 0, my_reward: () => null, recl_visto: () => ({}), novedades_cliente: () => [], novedades_negocio: () => [], dom_mis: () => ({ mis: [], proponer: [] }), dom_mi_pagina: (b, uid) => (uid === UID.dom ? { pagina: PAG(), activa: true, compartida: true, clientes: 12, trajo: 9, numeros: 40, entregas: 3, elegido: 1, solicitudes: {}, piden: [], quieren: [] } : null),
    // 088: el negocio invita al otro domiciliario; Pizza Robot invitó al domiciliario del robot; el cliente puede guardar a quien le llevó el pedido.
    dom_bolsa: () => [Object.assign({ id: DOM2, clientes: 45, aqui: 8, negocios: 2 }, db.inv[DOM2] ? { inv: 'nueva', inv_at: iso(Date.now()) } : {})],
    dom_invitar: b => { db.inv[b.p_rider] = b.p_msg; return 'invitado'; },
    dom_invitaciones_mias: (b, uid) => ({ lista: uid === UID.dom && !db.rest_riders.some(x => x.rest_id === 'robot-pizza') && !db.dijoNo ? [{ rest: 'robot-pizza', nombre: 'Pizza Robot', mensaje: 'Hola, Robot. ¿Quieres llevar nuestros pedidos?', at: iso(t - HORA), phone: '3000000009', n: 8 }] : [], mostrar: db.mostrar }),
    dom_invitacion_responder: b => { if (b.p_si) db.rest_riders.push({ rest_id: b.p_rest, rider_id: DOM, created_at: iso(Date.now()), hoy: null, nota: '', alias: '', verificado: false }); else db.dijoNo = true; return null; },
    dom_mostrar: b => (db.mostrar = b.p_si), dom_de_pedido: b => (ped(b.p_order).rider_id === DOM && !db.guardado ? PAG() : null), dom_ahora_no: () => null, dom_agregar: () => { db.guardado = true; return PAG(); }, dom_pagina: () => PAG(), dom_interesados: () => [], dom_reclamar: () => 0,
    // 089: propina, meta y gracias. Solo el pedido 102.
    prop_de_pedido: b => { const q = db.prop, d = { id: DOM, nombre: 'Robot', slug: 'robot', foto: '', color: '#1D4E89' }; return +b.p_order !== 102 ? null : { dom: d, guardado: db.guardado, max: 3100, opciones: [1000, 2000, 3000], llave: q ? '' : '@robot', meta: { texto: 'Un casco nuevo' }, propina: q ? { id: 1, valor: q.valor, medio: q.medio, para_meta: q.para_meta, gracias: q.gracias, gracias_at: q.gracias ? iso(Date.now()) : null, reportada: false, meta: q.para_meta ? { texto: 'Un casco nuevo', estado: 'activa', pct: 50 } : null } : null }; },
    prop_dar: b => { db.prop = { valor: b.p_valor, medio: b.p_medio, para_meta: b.p_meta, gracias: '' }; return rpc.prop_de_pedido(b); },
    prop_mias: (b, uid) => (uid !== UID.dom ? null : { llave: '@robot', meta: { id: 1, texto: 'Un casco nuevo', valor: 150000, apartado: 75000 }, mes: { total: db.prop ? db.prop.valor : 0, n: db.prop ? 1 : 0 }, lista: db.prop ? [Object.assign({ id: 1, nombre: 'Robot', activa: true, apartado: db.prop.para_meta ? db.prop.valor : 0, quitada: false, at: iso(Date.now()) }, db.prop)] : [] }),
    prop_gracias: (b, uid) => { db.prop.gracias = b.p_texto; return rpc.prop_mias(b, uid); },
    prop_cliente: () => ({ gracias: [], metas: [] }), prop_meta_de: () => ({ texto: 'Un casco nuevo', pct: 50, ayudas: 1 }), prop_visto: () => null, prop_en_pedido: () => false, prop_cambio_poner: () => null,
    dom_elegidos: () => [{ id: DOM2, nombre: 'Otro Domi', slug: 'otro', foto: '', trajo: 3, aqui: 1, negocios: 2 }], has_recovery_code: () => true, rest_clave_estado: () => null, rest_seguidores: () => ({ n: 4 }), rest_terminos: () => null,
    my_rest_role: () => null, fact_clave_estado: () => true, fact_clave_ok: () => ({ ok: true }), order_contact: () => ({}), rest_reviews: () => [{ id: 1, stars: 5, review: 'Muy rico', reply: '', at: iso(t - DIA), nombre: 'Robot', tags: [] }], rider_hoy: () => [],
    pronto_meta: () => ({}), pronto_extra: () => [], pronto_counts: () => [], alcalde_ranking: () => [], rest_embajador: () => null, dom_chat_nd: () => [],
    rest_cifras: b => ({ dias: b.p_dias, pedidos: 2, ventas: 56000, platos: [{ id: 'carne', name: 'Carne a la llanera', n: 2, monto: 56000 }], horas: { 19: 2 }, dias_semana: { 5: 2 }, clientes: 1, vuelven: 1, estrellas: 5, rechazados: 1 }),
    order_flags: b => (b.p_ids || []).map(id => ({ order_id: id, fallos: 0 })), rest_visto: b => { const o = ped(b.p_id); if (o) o.visto_at = iso(Date.now()); return 'ok'; },
    // «since» = el dato que el demo no tenía y por el que la app falló del 16 al 23 de diciembre.
    rider_negocios: (b, uid) => db.rest_riders.filter(x => db.riders.some(r => r.id === x.rider_id && r.owner === uid)).map(x => ({ rest_id: x.rest_id, name: neg(x.rest_id).name, town: neg(x.rest_id).town, since: x.created_at, verificado: x.verificado })),
    rider_verificados: b => (b.p_ids || []).filter(id => id === DOM).map(id => ({ rider_id: id, rest_name: 'Asadero Robot' })),
    rest_resumen_mes: b => ({ mes: b.p_mes, comision_pct: 5, pedidos: 12, ventas: 400000, domicilios: 36000, premios: 0, clientes: 8, nuevos: 3, pedidos_nuevos: 3, repiten: 4, volvieron: 5, antes: { pedidos: 9, ventas: 300000 }, top: [{ name: 'Carne a la llanera', qty: 7 }], dias: {} }),
    dom_pedidos: (b, uid) => db.orders.filter(o => domMio(o, null, uid) && (PEND.includes(o.status) || o.status === 'entregado')).map(o => ({ id: o.id, key: o.rider_key, status: o.status, rest: neg(o.rest_id).short, address: o.customer.address, name: 'Robot', total: o.total, pay: o.pay, ready_at: o.ready_at, picked_at: o.picked_at, delivered_at: o.delivered_at, rider_ok: o.rider_ok_rider === o.rider_id ? o.rider_ok : null, chat_dv: {} })),
    order_for_rider: (b, uid) => { const o = ped(b.p_id); if (!domMio(o, b.p_key, uid)) return null; const r = neg(o.rest_id); return { id: o.id, status: o.status, rest: r.name, kind: r.kind, address: o.customer.address, name: 'Robot', total: o.total, pay: o.pay, pay_ok: null, cash_given: o.cash_given, ready_at: o.ready_at, picked_at: o.picked_at, delivered_at: o.delivered_at, delivered_by: o.delivered_by, rider_ok: o.rider_ok_rider === o.rider_id ? o.rider_ok : null, key: o.rider_key, geo: o.geo, chat_cd: [], chat_nd: [], chat_dv: {}, cd_abierto: true, nd_abierto: true }; },
    rider_answer: (b, uid) => { const o = ped(b.p_id); if (!domMio(o, b.p_key, uid)) return 'no_existe'; o.rider_ok = b.p_ok ? 'si' : 'no'; o.rider_ok_rider = o.rider_id; o.rider_ok_at = iso(Date.now()); return 'ok'; },
    rider_picked: (b, uid) => { const o = ped(b.p_id); if (!domMio(o, b.p_key, uid)) return 'no_existe'; o.picked_at = o.sent_at = iso(Date.now()); o.status = 'en_camino'; return 'ok'; },
    deliver_order: b => { const o = ped(b.p_id), p = db.order_pins.find(x => x.order_id === +b.p_id); if (!o || o.status !== 'en_camino') return 'cerrado'; if (p.pin !== b.p_pin) return 'pin_mal'; o.status = 'entregado'; o.delivered_at = iso(Date.now()); o.delivered_by = 'domiciliario'; return 'ok'; },
    place_order: (b, uid) => {
      const r = neg(b.p.rest_id), items = b.p.items.map(i => { const d = r.dishes.find(x => x.id === i.id); return { id: d.id, name: d.name, price: d.price, qty: i.qty }; });
      const sub = items.reduce((a, i) => a + i.price * i.qty, 0), fee = b.p.mode === 'dom' ? r.fee : 0;
      const o = pedido({ customer_uid: uid, customer: b.p.customer, items, subtotal: sub, fee, total: sub + fee, mode: b.p.mode, note: b.p.note, pay: b.p.pay, cash_given: b.p.cash_given, geo: b.p.geo, created_at: iso(Date.now()) });
      db.orders.push(o); db.order_pins.push({ order_id: o.id, pin: '7788' });
      return { id: o.id, pin: '7788', discount: 0, promo: 0, fee, total: o.total, empaque: 0 };
    }
  };
  return { db, rpc, fallos };
}

// Filtros de PostgREST que usa cloud.js (eq, in, gt…) + orden + límite.
function filtrar(filas, q) {
  let r = filas.slice();
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(k)) continue;
    const m = v.match(/^(eq|neq|gt|gte|lt|lte|is|in)\.([\s\S]*)$/); if (!m) continue;
    const [, op, x] = m, s = f => f[k] == null ? 'null' : String(f[k]);
    const lista = op === 'in' ? (x.slice(1, -1).match(/"(?:[^"\\]|\\.)*"|[^,]+/g) || []).map(y => y.replace(/^"|"$/g, '')) : null;
    r = r.filter(f => op === 'in' ? lista.includes(s(f)) : op === 'eq' || op === 'is' ? s(f) === x : op === 'neq' ? s(f) !== x : op === 'gt' ? s(f) > x : op === 'gte' ? s(f) >= x : op === 'lt' ? s(f) < x : s(f) <= x);
  }
  const ord = q.get('order'); if (ord) { const [c, d] = ord.split(',')[0].split('.'); r.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (d === 'desc' ? -1 : 1)); }
  return q.get('limit') ? r.slice(0, +q.get('limit')) : r;
}

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function sesion(quien) {
  const exp = Math.floor(Date.now() / 1000) + 86400, id = UID[quien], esNeg = quien === 'neg';
  const user = { id, aud: 'authenticated', role: 'authenticated', email: esNeg ? 'r' + TEL.neg + '@pidoyido.app' : '', phone: esNeg ? '' : '57' + TEL[quien], phone_confirmed_at: esNeg ? null : iso(Date.now()), is_anonymous: false, app_metadata: {}, user_metadata: {}, identities: [], created_at: iso(Date.now()) };
  return { access_token: b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: id, exp, role: 'authenticated' }) + '.robot', refresh_token: 'robot-' + quien, token_type: 'bearer', expires_in: 86400, expires_at: exp, user };
}
const quienEs = req => { try { return JSON.parse(Buffer.from((req.headers().authorization || '').split('.')[1], 'base64url')).sub || ''; } catch (e) { return ''; } };

// Conecta una página del navegador con esta base de datos. faltan = funciones que la app pidió y aquí no existen.
async function conectar(ctx, base, faltan) {
  ctx.enVivo = 0; await ctx.routeWebSocket(/./, () => { ctx.enVivo++; }); // avisos en vivo: conectado, pero callado
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  await ctx.route(/^https:\/\/[a-z0-9]+\.supabase\.co\//, async route => {
    const req = route.request(), u = new URL(req.url()), met = req.method(), uid = quienEs(req);
    const di = (status, body) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    if (met === 'OPTIONS') return di(200);
    let cuerpo = null; try { cuerpo = req.postDataJSON(); } catch (e) {}
    const p = u.pathname;
    if (p.startsWith('/rest/v1/rpc/')) {
      const f = p.split('/').pop();
      if (!base.rpc[f]) { faltan.add(f); return di(404, { code: 'PGRST202', message: 'Could not find the function ' + f, details: null, hint: null }); }
      return di(200, base.rpc[f](cuerpo || {}, uid));
    }
    if (p.startsWith('/rest/v1/')) {
      const tabla = p.split('/').pop(), filas = base.db[tabla];
      if (!filas) { faltan.add('tabla ' + tabla); return di(404, { code: 'PGRST205', message: 'Could not find the table ' + tabla, details: null, hint: null }); }
      const uno = /vnd\.pgrst\.object/.test(req.headers().accept || '');
      const sale = l => uno ? (l.length === 1 ? di(200, l[0]) : di(406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: 'The result contains ' + l.length + ' rows', hint: null })) : di(200, l);
      if (met === 'POST') { const n = [].concat(cuerpo).map(x => Object.assign({ id: Date.now(), created_at: iso(Date.now()) }, x)); filas.push(...n); return sale(n); }
      const sel = filtrar(filas, u.searchParams);
      if (met === 'PATCH') { sel.forEach(f => Object.assign(f, cuerpo)); return di(200, sel); }
      if (met === 'DELETE') { base.db[tabla] = filas.filter(f => !sel.includes(f)); return di(200, sel); }
      return sale(sel);
    }
    if (p.startsWith('/auth/v1/user')) { const q = Object.keys(UID).find(k => UID[k] === uid); return q ? di(200, sesion(q).user) : di(401, { message: 'sin sesión' }); }
    if (p.startsWith('/auth/v1/')) { const s = sesion('cli'); return di(200, s); }
    if (p.startsWith('/storage/v1/object/sign')) return di(200, []);
    // La «IA» de la carta: cada fila del archivo (nombre, precio, descripción, sección) es un plato.
    if (p === '/functions/v1/leer-carta') {
      const platos = String((cuerpo || {}).texto || '').split('\n').map(l => l.split('\t')).filter(x => +x[1]).map(x => ({ nombre: x[0], precio: +x[1], descripcion: x[2] || '', seccion: x[3] || '' }));
      return di(200, { platos, n: platos.length, dudas: '' });
    }
    return di(200, {}); // functions/v1 (avisos push): no hacen nada
  });
}
module.exports = { crear, conectar, sesion, UID, TEL, NEG, DOM };
