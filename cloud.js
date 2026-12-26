/* Pido y Ido: conexión con la base de datos en línea (Supabase).
   Si config.js no tiene datos, la app sigue en modo demo (todo en este celular). */
(function () {
  'use strict';
  var cfg = window.PYI_CONFIG || {};
  var forceDemo = /[?&]demo\b/.test(location.search);

  // ---------- La app avisa cuando falla (086-fallos-app.sql) ----------
  // tipo: pantalla (se cae) · carga (los datos no llegan) · base (la base de datos rechaza algo) · js (error suelto) · lento (se queda cargando).
  // Nunca manda datos personales: ni números, ni correos, ni claves de enlaces, ni textos escritos por la gente. Sin internet no cuenta como fallo.
  // Solo desde pidoyido.co y las apps; en la demo y en pruebas no manda nada.
  var FALLO = (function () {
    var host = location.hostname, on = !!(cfg.supabaseUrl && cfg.supabaseKey) && !forceDemo && (window.PYI_NATIVE || /(^|\.)pidoyido\.(co|com)$/.test(host) || window.PYI_FALLOS_PRUEBA);
    var ver = ((document.currentScript && document.currentScript.src || '').match(/[?&]v=([\w.-]+)/) || [])[1] || '', n = 0, KF = 'pyi-fallos';
    var RED = /Failed to fetch|NetworkError|Load failed|network|sesion_red|fetch failed|timeout|abort|conexi[oó]n/i;
    // El nombre de la pantalla, sin el número del pedido ni el negocio: #/entrega/107-clave → entrega/…
    function pantalla() {
      var p = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
      return p.length ? p.map(function (x, i) { return i === 0 || /^[a-z]{2,14}$/.test(x) && ['rest', 'dom', 'admin', 'legal', 'pedido', 'entrega'].indexOf(p[0]) >= 0 ? x.replace(/[^a-z]/g, '') : '…'; }).join('/') : 'inicio';
    }
    function limpio(e) {
      var m = String((e && e.message) || e || ''), cod = e && e.code ? String(e.code) + ' ' : '';
      // Errores del navegador: el texto es técnico, pero puede citar un dato («… "Marta" is not valid JSON»).
      m = m.replace(/[^\s@]+@[^\s@]+/g, '…').replace(/=\([^)]*\)/g, '=(…)').replace(/(["'«“])([^"'»”]*)(["'»”])/g, function (t, a, q, b) { return /^[A-Za-z_$][\w$.]{0,40}$/.test(q) && !/JSON|token|invalid|invalido/i.test(m) ? t : a + '…' + b; }).replace(/\d{3,}/g, '#');
      return (cod + (e && e.name && e.name !== 'Error' && m.indexOf(e.name) !== 0 ? e.name + ': ' : '') + m).slice(0, 200);
    }
    function lugar(e) { var m = String((e && e.stack) || '').match(/([\w-]+\.js)[^\s:)]*:(\d+):(\d+)/); return m ? m[1] + ':' + m[2] + ':' + m[3] : ''; }
    function aparato() { var u = navigator.userAgent; return (window.PYI_NATIVE ? 'app ' : 'web ') + (/iPhone|iPad|iPod/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : 'computador'); }
    function manda(tipo, e) {
      try {
        if (!on || n >= 8 || navigator.onLine === false) return;
        var m = limpio(e); if (!m || (tipo !== 'pantalla' && !(e && e.code) && RED.test(m))) return;
        var k = tipo + '|' + m + '|' + (tipo === 'pantalla' || tipo === 'lento' ? pantalla() : ''), ya = {}, t = Date.now();
        try { ya = JSON.parse(localStorage.getItem(KF) || '{}') || {}; } catch (x) {}
        // El mismo fallo se cuenta como mucho cada 6 horas por celular.
        if (ya[k] && t - ya[k] < 216e5) return;
        Object.keys(ya).forEach(function (x) { if (x !== 'cel' && t - ya[x] > 216e5) delete ya[x]; });
        ya[k] = t; ya.cel = ya.cel || Math.random().toString(36).slice(2, 12); n++;
        try { localStorage.setItem(KF, JSON.stringify(ya)); } catch (x) {}
        fetch(cfg.supabaseUrl + '/rest/v1/rpc/app_fallo', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: cfg.supabaseKey },
          body: JSON.stringify({ p: { tipo: tipo, pantalla: pantalla(), mensaje: m, donde: lugar(e), version: ver, plataforma: aparato(), cel: ya.cel } }) }).catch(function () {});
      } catch (x) {}
    }
    // Errores sueltos: solo los de nuestros archivos (no extensiones del navegador ni «Script error»).
    window.addEventListener('error', function (ev) { if (ev && ev.error && /\/(app|app-panel|cloud|native|config)\.js/.test(ev.filename || '')) manda('js', ev.error); });
    window.addEventListener('unhandledrejection', function (ev) { var r = ev && ev.reason; if (r && r.stack && /\/(app|app-panel|cloud|native)\.js/.test(r.stack) && !/NotAllowedError|AbortError|NotSupportedError/.test(r.name || '')) manda('js', r); });
    return manda;
  })();
  window.PYI_FALLO = FALLO;
  if (!cfg.supabaseUrl || !cfg.supabaseKey || forceDemo || !window.supabase) { window.PYI_CLOUD = null; return; }

  // Two separate sessions on one phone: the customer (automatic, no sign-up) and the restaurant (phone + password).
  function mk(key) {
    return window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: { storageKey: key, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
  }
  var cust = mk('pyi-cust'), rest = mk('pyi-rest'), adm = mk('pyi-admin');
  var custUid = null, restUid = null, myRest = null, promoSlug = null;

  function phoneEmail(phone) { return 'r' + String(phone).replace(/\D/g, '').slice(-10) + '@pidoyido.app'; }
  function ms(t) { return t ? new Date(t).getTime() : null; }
  function pad(id) { return String(id).padStart(4, '0'); }
  // Errores que son culpa nuestra (falta una columna, una función o un permiso, un dato que la tabla no acepta), no respuestas normales como «cerrado».
  function deBase(c) { return /^(42\w{3}|22\w{3}|23502|23503|23514|PGRST20\d)$/.test(String(c || '')); }
  function check(r) { if (r.error) { var e = new Error(r.error.message || 'error'); e.code = r.error.code; e.raw = r.error; if (deBase(e.code)) FALLO('base', e); throw e; } return r.data; }

  // Supabase limita las cuentas anónimas nuevas por hora y por red (wifi o datos móviles compartidos). Si la rechaza,
  // el cliente sigue como visita: ve los negocios y puede confirmar su número. Se reintenta en 1 o 2 minutos.
  var custP = null, anonHasta = 0;
  function anonLleno() { return new Error('anon_lleno'); }
  function ensureCust() {
    if (custUid) return Promise.resolve(custUid);
    // Una sola cuenta aunque varias pantallas la pidan a la vez.
    if (!custP) custP = entraCust().then(function (u) { custP = null; return u; }, function (e) { custP = null; throw e; });
    return custP;
  }
  async function entraCust() {
    var s = (await cust.auth.getSession()).data.session;
    if (!s) {
      if (Date.now() < anonHasta) throw anonLleno();
      var r = await cust.auth.signInAnonymously();
      if (r.error && r.error.status >= 400) { anonHasta = Date.now() + 60000 + Math.random() * 60000; console.warn('anon', r.error.message); throw anonLleno(); }
      s = check(r).session;
    }
    if (!custUid) custUid = s.user.id;
    return custUid;
  }
  // true = hay cuenta; false = visita. Sin red sigue fallando como siempre.
  async function custOVisita() { try { await ensureCust(); return true; } catch (e) { if (e.message === 'anon_lleno') return false; throw e; } }
  // Cuenta del cliente con número confirmado por WhatsApp (019-cuenta-whatsapp.sql).
  // phone = 10 dígitos si el número está confirmado, si no ''.
  async function custAccount() {
    var s = (await cust.auth.getSession()).data.session, u = s && s.user;
    if (!u || u.is_anonymous || !u.phone || !u.phone_confirmed_at) return { phone: '' };
    return { phone: String(u.phone).replace(/\D/g, '').slice(-10) };
  }
  function e164(phone) { return '57' + String(phone).replace(/\D/g, '').slice(-10); }
  var ticket = null;
  async function sendCode(phone) {
    // Vale para pasar lo de este celular (pedidos, sellos) a la cuenta del número. Solo si hoy es anónimo.
    if (await custOVisita()) try { var t = await cust.rpc('cust_ticket'); if (!t.error && t.data) ticket = t.data; } catch (e) {}
    check(await cust.auth.signInWithOtp({ phone: e164(phone), options: { shouldCreateUser: true } }));
  }
  async function verifyCode(phone, code) {
    var r = await cust.auth.verifyOtp({ phone: e164(phone), token: String(code).replace(/\D/g, ''), type: 'sms' });
    check(r);
    custUid = r.data.user.id; promoSlug = null;
    var moved = 0;
    if (ticket) { try { var m = await cust.rpc('cust_merge', { p_token: ticket }); if (!m.error) moved = m.data || 0; } catch (e) {} ticket = null; }
    return moved;
  }
  async function custLogout() { try { await cust.auth.signOut({ scope: 'local' }); } catch (e) {} custUid = null; promoSlug = null; }
  // Sesión del negocio estable (feedback 12-12): si al volver a la app el token venció y la red falla un momento,
  // NO se cierra la sesión; se intenta renovar y, si no se puede, se reintenta en el próximo sync.
  var restFails = 0;
  async function restSession() {
    var r = await rest.auth.getSession(), s = r && r.data && r.data.session;
    if (!s) {
      var hasStored = false; try { hasStored = !!localStorage.getItem('pyi-rest'); } catch (e) {}
      if (hasStored) {
        try { var rf = await rest.auth.refreshSession(); s = rf && rf.data && rf.data.session; } catch (e) {}
        if (!s && ++restFails <= 3) throw new Error('sesion_red');
      }
    }
    restFails = 0;
    restUid = s && !s.user.is_anonymous ? s.user.id : null;
    liveSync();
    return restUid;
  }

  function mapRest(r) {
    return {
      id: r.id, owner: r.owner, kind: r.kind || 'restaurante', tipo: r.tipo || '', name: r.name, short: r.short || r.name, sub: r.sub || '', img: r.img || '', cats: r.cats || [],
      eta: r.eta, pickup: r.pickup, min: r.min, fee: r.fee, feeKm: r.fee_km == null ? null : Number(r.fee_km), feeBaseKm: r.fee_base_km == null ? 2 : Number(r.fee_base_km), feeTope: r.fee_tope == null ? null : Number(r.fee_tope), gastos: Array.isArray(r.gastos) ? r.gastos : [], address: r.address, phone: r.phone, nequi: r.nequi || r.phone, davi: r.davi || '', llave: r.llave || '', licencia: r.licencia || '',
      // 035-daviplata.sql: medios por transferencia que acepta el negocio. null = los dos (como antes).
      catalogo: !!r.catalogo,
      pagos: Array.isArray(r.pagos) ? r.pagos : null, pagosOk: Object.prototype.hasOwnProperty.call(r, 'pagos'),
      dishes: Array.isArray(r.dishes) ? r.dishes : [], open: r.open, createdAt: r.created_at ? Date.parse(r.created_at) : null, logo: r.logo || '', logoOk: Object.prototype.hasOwnProperty.call(r, 'logo'),
      // 017-lanzamiento.sql: negocio nuevo = en revisión hasta que Pido y Ido lo aprueba. Sin esa columna todo cuenta como aprobado.
      aprobado: r.aprobado !== false,
      rating: r.rating_count ? Number(r.rating_sum) / r.rating_count : 0, count: r.rating_count,
      town: /^villanueva( casanare)?( colombia)?$/.test(String(r.town || '').toLowerCase().replace(/[^a-z]+/g, ' ').trim()) ? 'Villanueva' : (r.town || 'Villanueva'), lat: r.lat == null ? null : Number(r.lat), lng: r.lng == null ? null : Number(r.lng), radius: r.radius_km == null ? 3 : Number(r.radius_km),
      abre: r.abre || null, cierra: r.cierra || null, progOk: Object.prototype.hasOwnProperty.call(r, 'abre'),
      horario: Array.isArray(r.horario) && r.horario.length === 7 ? r.horario : null, horOk: Object.prototype.hasOwnProperty.call(r, 'horario'),
      // 026-gemakken.sql: «Estoy lleno», días cerrados, domicilio por barrio, promoción, foto de la carta.
      pausaHasta: ms(r.pausa_hasta), pausaAutoAt: ms(r.pausa_auto_at), extraMin: r.extra_min || 0, extraHasta: ms(r.extra_hasta), cerradoDias: r.cerrado_dias || [],
      zonas: Array.isArray(r.zonas) ? r.zonas : [], promo: r.promo && typeof r.promo === 'object' ? r.promo : null, menuFotos: r.menu_fotos || [], gratisHasta: r.gratis_hasta || null, gemOk: Object.prototype.hasOwnProperty.call(r, 'zonas'),
      // 080: regalo del primer pedido.
      bienvenida: r.bienvenida && typeof r.bienvenida === 'object' ? r.bienvenida : null, bienvOk: Object.prototype.hasOwnProperty.call(r, 'bienvenida')
    };
  }
  function mapOrder(o, mine, pin) {
    return {
      id: pad(o.id), dbId: o.id, restId: o.rest_id, mine: !!mine, customer: o.customer || {}, items: o.items || [],
      subtotal: o.subtotal, fee: o.fee, empaque: o.empaque || 0, gastos: Array.isArray(o.gastos) ? o.gastos : [], total: o.total, mode: o.mode, note: o.note || '', pay: o.pay, cashGiven: o.cash_given,
      pin: pin || '', status: o.status, etaMin: o.eta_min, rejectReason: o.reject_reason, riderId: o.rider_id, rider: o.rider,
      discount: o.discount || 0, paidClaimAt: ms(o.paid_claim_at),
      geo: o.geo, ref: o.ref_slug ? { slug: o.ref_slug } : null, rating: o.rating, tags: o.tags || [], wish: o.wish || '', wishImg: o.wish_img || '', wishLines: Array.isArray(o.wish_lines) ? o.wish_lines : null,
      scheduledFor: ms(o.scheduled_for), createdAt: ms(o.created_at), acceptedAt: ms(o.accepted_at), sentAt: ms(o.sent_at), deliveredAt: ms(o.delivered_at), closedAt: ms(o.closed_at),
      riderKey: o.rider_key || '', pickedAt: ms(o.picked_at), riderOk: o.rider_ok || '', riderOkRider: o.rider_ok_rider || '', riderOkAt: ms(o.rider_ok_at), deliveredBy: o.delivered_by || '',
      phoneOk: !!o.phone_ok, readyAt: ms(o.ready_at), payOk: o.pay_ok == null ? null : !!o.pay_ok, flags: 0,
      issue: o.issue || '', issueNote: o.issue_note || '', issueAt: ms(o.issue_at), issueDoneAt: ms(o.issue_done_at),
      // 068-reclamo-chat.sql: chat del reclamo, propuesta del negocio y respuesta del cliente.
      chatCd: Array.isArray(o.chat_cd) ? o.chat_cd : [], chatDv: o.chat_dv || {}, issueFoto: o.issue_foto || '', chat: Array.isArray(o.chat) ? o.chat : [], chatVisto: o.chat_visto || {}, sol: o.sol || null, solResp: o.sol_resp || null,
      issueEsc: ms(o.issue_esc), issueFin: o.issue_fin || '', bonoUsado: o.bono_usado || null, bonoDesc: o.bono_desc || 0,
      domElegido: o.dom_elegido || null, vistoAt: o.visto_at ? Date.parse(o.visto_at) : null,
      promoDesc: o.promo_desc || 0, promoTxt: o.promo_txt || '', zona: o.zona || '', review: o.review || '', reviewReply: o.review_reply || '',
      agregar: o.agregar || null, agregados: o.agregados || [], pagoExtra: o.pago_extra || 0
    };
  }
  function mapRider(r) {
    return { id: r.id, name: r.name, phone: r.phone, vehicle: r.vehicle, barrio: r.barrio, hours: r.hours || [], docs: r.docs || [], board: r.board, owner: r.owner,
      modalidad: r.modalidad || '', horario: r.horario || {}, foto: r.foto || '', docPaths: r.doc_paths || {}, joinToken: r.join_token || '' };
  }

  // Everything the app shows, in one go.
  // Cerrar pedidos colgados (015-cierre.sql): como mucho una vez por minuto. Sin ese paso no pasa nada.
  var staleAt = 0;
  async function closeStale() {
    if (Date.now() - staleAt < 60000) return;
    staleAt = Date.now();
    try { await cust.rpc('close_stale'); } catch (e) {}
  }
  // ---------- menos datos (046-n-platos.sql) ----------
  // Lo que cambia poco (negocios, estados, bolsa…) se guarda unos minutos; los pedidos se siguen pidiendo cada vez.
  // gen sube con cada cambio hecho desde este celular: lo guardado antes ya no vale.
  var gen = 0, memo = {}, restCache = null, restDirty = false, liteOk = true;
  function bust() { gen++; }
  async function slow(key, ttl, force, fn) {
    var k = key + '|' + custUid + '|' + restUid + '|' + myRest, m = memo[k], g = gen;
    if (m && !force && m.gen === gen && Date.now() - m.at < ttl) return m.v;
    var v = await fn();
    if (g === gen) memo[k] = { at: Date.now(), gen: g, v: v };
    return v;
  }
  // Todos los negocios sin el menú (liviano) + el menú solo de mi municipio y de los negocios que hacen falta (mis pedidos, el que estoy viendo).
  var LITE = 'id,owner,name,short,sub,img,cats,eta,pickup,min,fee,address,phone,nequi,davi,pagos,open,rating_sum,rating_count,created_at,gastos,lat,lng,radius_km,' + (cfg.domicilioPorKm ? 'fee_km,fee_base_km,fee_tope,' : '') + 'kind,tipo,catalogo,town,abre,cierra,horario,aprobado,logo,pausa_hasta,extra_min,extra_hasta,cerrado_dias,zonas,promo,bienvenida,gratis_hasta,n_platos';
  async function loadRests(town, need, force) {
    need = need.filter(function (x, i) { return x && need.indexOf(x) === i; }).sort();
    var key = town + '|' + need.join(',') + '|' + custUid, g = gen;
    var age = restCache ? Date.now() - restCache.at : Infinity;
    if (restCache && !force && restCache.gen === gen && restCache.key === key && age < (restDirty ? 20000 : 180000)) return restCache.rows;
    restDirty = false;
    var rows = null;
    if (liteOk && town) {
      var q = [cust.from('restaurants').select(LITE).order('created_at'), (town === 'Villanueva' ? cust.from('restaurants').select('*').in('town', ['Villanueva', 'Villanueva Casanare', 'Villanueva, Casanare']) : cust.from('restaurants').select('*').eq('town', town))];
      if (need.length) q.push(cust.from('restaurants').select('*').in('id', need));
      var rs = await Promise.all(q);
      if (rs[0].error) { liteOk = false; console.warn('lite', rs[0].error); }
      else {
        var full = {};
        check(rs[1]).forEach(function (r) { full[r.id] = r; });
        if (rs[2]) check(rs[2]).forEach(function (r) { full[r.id] = r; });
        rows = rs[0].data.map(function (r) {
          if (full[r.id]) return mapRest(full[r.id]);
          var m = mapRest(r); m.lite = true; m.nPlatos = r.n_platos || 0; return m;
        });
      }
    }
    if (!rows) rows = check(await cust.from('restaurants').select('*').order('created_at')).map(mapRest);
    if (g === gen) restCache = { at: Date.now(), gen: g, key: key, rows: rows };
    return rows;
  }
  // o: { force: traer todo de nuevo, town: municipio del cliente, need: [ids de negocios cuyo menú hace falta] }
  async function fetchAll(o) {
    o = o || {};
    var force = !!o.force;
    var visita = !(await custOVisita()), nada = { data: null, error: null };
    await restSession();
    // Snelheid (2026-12-19): lo que no depende de nada va en paralelo, en vez de una petición tras otra.
    // Cerrar pedidos colgados corre al mismo tiempo; si cierra uno, se ve en el siguiente sync (10 s).
    var staleP = visita ? null : closeStale().catch(function () {});
    var acct = await custAccount();
    var out = { custPhone: acct.phone, custUid: custUid, restUid: restUid, myRest: null, restaurants: [], orders: [], riders: {}, myRiders: [], myProfile: null, reward: null };
    var q = [
      visita ? { data: [] } : cust.from('orders').select('*').eq('customer_uid', custUid).order('created_at', { ascending: false }).limit(50),
      // 031-domiciliarios.sql: la bolsa solo la ven negocios. Con la sesión de cliente solo traigo mi propio perfil.
      visita ? [] : slow('perfil', 60000, force, async function () { return check(await cust.from('riders').select('*').eq('owner', custUid).order('board', { ascending: false }).limit(5)); })
    ];
    // Una cuenta puede tener varios negocios (p. ej. los que Pido y Ido prepara antes de entregarlos): o.want elige cuál abrir (modo soporte).
    if (restUid) q.push(slow('mirest', 300000, force, async function () { return check(await rest.from('restaurants').select('id').eq('owner', restUid).order('created_at').limit(100)); }));
    var res = await Promise.all(q);
    var mineRows = check(res[0]);
    res[1].forEach(function (r) { out.riders[r.id] = mapRider(r); if (r.owner === custUid && !out.myProfile) out.myProfile = r.id; });
    myRest = restUid ? ((o.want && res[2].some(function (x) { return x.id === o.want; }) ? { id: o.want } : res[2][0]) || {}).id || null : null;
    // Ya se pueden pedir a la vez: premio, bolsa, estados, códigos de mis pedidos y mis datos de domiciliario.
    var soft = function (pr) { return Promise.resolve(pr).then(function (v) { return v; }, function (e) { return { error: e }; }); };
    var rwP = visita ? nada : soft(slow('premio', 120000, force, function () { return cust.rpc('my_reward'); }));
    var buP = visita ? nada : soft(slow('buscas', 120000, force, function () { return cust.from('rest_busca').select('*').eq('activo', true); }));
    var hsP = soft(slow('estados', 60000, force, function () { return cust.from('estados').select('*').gt('expires_at', new Date().toISOString()).eq('oculto', false).order('created_at'); }));
    var ncP = soft(slow('novcli|' + (o.town || ''), 120000, force, function () { return cust.rpc('novedades_cliente', { p_town: o.town || '' }); }));
    var rnP = out.myProfile ? soft(slow('rneg', 60000, force, function () { return cust.rpc('rider_negocios'); })) : null;
    var miP = out.myProfile ? soft(slow('minteres', 60000, force, function () { return cust.from('rider_interes').select('rest_id').eq('rider_id', out.myProfile); })) : null;
    // 084: mis domiciliarios (cliente) y mi página (domiciliario). Sin ese paso: vacío.
    var dmP = acct.phone ? soft(slow('dommis', 60000, force, function () { return cust.rpc('dom_mis'); })) : null;
    var dpP = acct.phone && out.myProfile ? soft(slow('dommia', 60000, force, function () { return cust.rpc('dom_mi_pagina'); })) : null;
    // 088: negocios que me invitan a llevar sus pedidos (también sin página).
    var diP = out.myProfile ? soft(slow('dominv', 60000, force, function () { return cust.rpc('dom_invitaciones_mias'); })) : null;
    var pinsP = mineRows.length ? cust.from('order_pins').select('order_id,pin').in('order_id', mineRows.map(function (o) { return o.id; })) : null;
    if (pinsP) pinsP = soft(pinsP);
    out.restaurants = (await loadRests(o.town || '', (o.need || []).concat(mineRows.map(function (x) { return x.rest_id; }), [myRest]), force)).map(function (r) { return Object.assign({}, r); });
    out.restRole = myRest ? 'owner' : null;
    // 026-gemakken.sql: empleado de un negocio (entra con su propia clave).
    if (restUid && !myRest) try { var rr = await slow('rol', 300000, force, function () { return rest.rpc('my_rest_role'); }); if (!rr.error && rr.data && rr.data.rest_id) { myRest = rr.data.rest_id; out.restRole = rr.data.role; } } catch (e) {}
    out.myRest = myRest;
    // Mi negocio todavía en revisión: los clientes no lo ven, así que lo traigo con la sesión del dueño.
    if (myRest && !out.restaurants.some(function (r) { return r.id === myRest; })) {
      var own = await slow('propio', 60000, force || restDirty, function () { return rest.from('restaurants').select('*').eq('id', myRest).maybeSingle(); });
      if (!own.error && own.data) out.restaurants.push(mapRest(own.data));
    } else if (myRest) {
      // Empleado de un negocio de otro municipio: su menú completo.
      var mio = out.restaurants.filter(function (r) { return r.id === myRest; })[0];
      if (mio && mio.lite) { var ow2 = await slow('propio', 60000, force || restDirty, function () { return rest.from('restaurants').select('*').eq('id', myRest).maybeSingle(); }); if (!ow2.error && ow2.data) out.restaurants = out.restaurants.map(function (r) { return r.id === myRest ? mapRest(ow2.data) : r; }); }
    }
    // ¿Ya guardó su código para recuperar la clave? (null = falta 017-lanzamiento.sql)
    out.hasRecovery = null;
    // Negocio: estas cuatro también a la vez.
    var recP = null, ctP = null, hmP = null, sgP = null, nnP = null;
    if (myRest) {
      recP = soft(slow('recov', 300000, force, function () { return rest.rpc('has_recovery_code'); }));
      if (out.restRole === 'owner') ctP = soft(slow('ctemp', 60000, force, function () { return rest.rpc('rest_clave_estado'); }));
      hmP = soft(slow('misestados', 60000, force, function () { return rest.from('estados').select('*').eq('rest_id', myRest).order('created_at', { ascending: false }).limit(30); }));
      nnP = soft(slow('novneg', 60000, force, function () { return rest.rpc('novedades_negocio', { p_rest: myRest }); }));
      sgP = soft(slow('seguidores', 60000, force, function () { return rest.rpc('rest_seguidores'); }));
    }
    if (recP) try { var hr = await recP; if (!hr.error) out.hasRecovery = !!hr.data; } catch (e) {}
    // 058-clave-temporal.sql: ¿el dueño entró con una clave temporal? null = no (o falta el paso 058).
    out.claveTemp = null;
    if (ctP) try { var ct = await ctP; if (!ct.error && ct.data) out.claveTemp = ct.data; } catch (e) {}

    // Premio "cada 5º pedido" (null si todavía no se pegó supabase/006-clientes-fieles.sql).
    try { var rw = await rwP; if (!rw.error && rw.data) out.reward = rw.data; } catch (e) {}

    // Negocios que guardaron mi perfil de domiciliario (null si todavía no se pegó supabase/022-domiciliario-negocios.sql).
    out.riderRests = null;
    if (rnP) try { var rn = await rnP; if (!rn.error) out.riderRests = (rn.data || []).map(function (x) { return { restId: x.rest_id, name: x.name, town: x.town || '', since: x.since ? Date.parse(x.since) : null, verificado: !!x.verificado }; }); } catch (e) {}
    // Negocios que buscan domiciliarios (031). Sin esa tabla: lista vacía.
    out.buscas = [];
    try { var bu = await buP; if (!bu.error) out.buscas = (bu.data || []).map(mapBusca); } catch (e) {}
    out.myInteres = [];
    if (miP) try { var mi = await miP; if (!mi.error) out.myInteres = (mi.data || []).map(function (x) { return x.rest_id; }); } catch (e) {}

    out.dom = { mis: [], proponer: [], mia: null, sol: [], eleg: [], inv: null, bolsa: null };
    if (dmP) try { var dm = await dmP; if (!dm.error && dm.data) { out.dom.mis = dm.data.mis || []; out.dom.proponer = dm.data.proponer || []; } } catch (e) {}
    if (dpP) try { var dq = await dpP; if (!dq.error && dq.data) out.dom.mia = dq.data; } catch (e) {}
    if (diP) try { var di = await diP; if (!di.error && di.data) out.dom.inv = di.data; } catch (e) {}
    // 088: cuántos clientes tiene cada uno de la bolsa (si lo quiso mostrar) y cómo va mi invitación.
    var dbP = myRest && out.restRole === 'owner' ? soft(slow('dombolsa', 60000, force, function () { return rest.rpc('dom_bolsa', { p_rest: myRest }); })) : null;
    if (myRest && out.restRole === 'owner') try { var ds = await soft(slow('domsol', 60000, force, function () { return rest.rpc('dom_interesados', { p_rest: myRest }); })); if (!ds.error) out.dom.sol = ds.data || []; } catch (e) {}
    if (dbP) try { var db = await dbP; if (!db.error) { out.dom.bolsa = {}; (db.data || []).forEach(function (x) { out.dom.bolsa[x.id] = x; }); } } catch (e) {}

    // Estados de los negocios (042-estados.sql): vigentes 24 h. Sin la tabla: nada.
    out.hist = [];
    try { var hs = await hsP; if (!hs.error) out.hist = (hs.data || []).map(mapHist); } catch (e) {}
    out.myHist = null;
    if (myRest) try {
      var hm = await hmP;
      if (!hm.error) { out.myHist = (hm.data || []).map(mapHist); histLimpiar(out.myHist); }
    } catch (e) {}

    // 079: estados de Pido y Ido para clientes y para mi negocio. Sin ese paso: nada.
    out.novCli = []; out.novNeg = [];
    try { var nc = await ncP; if (!nc.error) out.novCli = (nc.data || []).map(mapNov); } catch (e) {}
    if (nnP) try { var nn = await nnP; if (!nn.error) out.novNeg = (nn.data || []).map(mapNov); } catch (e) {}

    // 056: cuántos siguen mi negocio. Sin la función: null.
    out.seguidores = null;
    if (sgP) try { var sg = await sgP; if (!sg.error && sg.data) out.seguidores = sg.data; } catch (e) {}

    var pins = {};
    if (pinsP) {
      check(await pinsP).forEach(function (p) { pins[p.order_id] = p.pin; });
    }
    var byId = {};
    mineRows.forEach(function (o) { byId[o.id] = mapOrder(o, true, pins[o.id]); });
    if (myRest) {
      // La bolsa se pide al mismo tiempo que los pedidos del negocio.
      var r3P = slow('bolsa', 60000, force, function () { return Promise.all([
        rest.from('riders').select('*').eq('board', true).order('created_at', { ascending: false }).limit(200),
        rest.from('rider_interes').select('*').eq('rest_id', myRest).order('created_at', { ascending: false }),
        rest.from('rest_busca').select('*').eq('rest_id', myRest).maybeSingle()
      ]); });
      r3P.catch(function () {});
      var r2 = await Promise.all([
        rest.from('orders').select('*').eq('rest_id', myRest).order('created_at', { ascending: false }).limit(100),
        slow('misdomis', 60000, force, function () { return rest.from('rest_riders').select('*').eq('rest_id', myRest).order('created_at'); })
      ]);
      check(r2[0]).forEach(function (o) { if (!byId[o.id]) byId[o.id] = mapOrder(o, false); });
      // ¿Clientes con pedidos sin pagar o sin recibir? Solo para pedidos nuevos.
      var nuevos = check(r2[0]).filter(function (o) { return o.status === 'recibido'; }).map(function (o) { return o.id; });
      if (nuevos.length) try {
        var fl = await rest.rpc('order_flags', { p_ids: nuevos });
        if (!fl.error) (fl.data || []).forEach(function (x) { if (byId[x.order_id]) byId[x.order_id].flags = x.fallos || 0; });
      } catch (e) {}
      out.myRiders = check(r2[1]).map(function (x) { return x.rider_id; });
      // Un cliente eligió a un domiciliario que el negocio todavía no tiene en su lista.
      var elN = Object.keys(byId).map(function (k) { return byId[k]; }).filter(function (o) { return o.restId === myRest && o.domElegido && ['recibido', 'preparando', 'listo'].indexOf(o.status) >= 0 && (out.myRiders || []).indexOf(o.domElegido) < 0; }).map(function (o) { return o.domElegido; }).sort().join();
      if (elN) try { var de = await soft(slow('domeleg' + elN, 60000, force, function () { return rest.rpc('dom_elegidos', { p_rest: myRest }); })); if (!de.error) out.dom.eleg = de.data || []; } catch (e) {}
      out.riderMeta = {}; check(r2[1]).forEach(function (x) { out.riderMeta[x.rider_id] = { hoy: x.hoy || null, nota: x.nota || '', alias: x.alias || '', verificado: !!x.verificado }; });
      // La bolsa (solo negocios) + quién marcó «Me interesa» + mi aviso «Buscamos domiciliarios».
      var r3 = await r3P;
      if (!r3[0].error) (r3[0].data || []).forEach(function (r) { out.riders[r.id] = mapRider(r); });
      out.interesados = r3[1].error ? [] : (r3[1].data || []).map(function (x) { return { riderId: x.rider_id, at: Date.parse(x.created_at) }; });
      out.myBusca = !r3[2].error && r3[2].data ? mapBusca(r3[2].data) : null;
      // Mi WhatsApp y Nequi: ya no son públicos, solo los ve el dueño (006-clientes-fieles.sql).
      try {
        var ct = await slow('contacto', 300000, force, async function () { // eslint-disable-line no-redeclare
          // 069-llave-breb.sql: la llave Bre-B. Sin esa columna, como antes.
          var c = await rest.from('rest_contact').select('phone,nequi,davi,llave').eq('rest_id', myRest).maybeSingle();
          if (c.error) c = await rest.from('rest_contact').select('phone,nequi,davi').eq('rest_id', myRest).maybeSingle();
          if (c.error) c = await rest.from('rest_contact').select('phone,nequi').eq('rest_id', myRest).maybeSingle();
          return c;
        });
        if (!ct.error && ct.data) out.restaurants.forEach(function (r) { if (r.id === myRest) { r.phone = ct.data.phone || r.phone; var pg = r.pagos; r.nequi = pg && pg.indexOf('nequi') < 0 ? '' : ct.data.nequi || ct.data.phone || r.nequi; r.davi = pg && pg.indexOf('davi') < 0 ? '' : ct.data.davi || ''; r.llaveOk = Object.prototype.hasOwnProperty.call(ct.data, 'llave'); r.llave = pg && pg.indexOf('llave') < 0 ? '' : ct.data.llave || ''; } });
      } catch (e) {}
      var missing = out.myRiders.filter(function (id) { return !out.riders[id]; });
      if (missing.length) check(await slow('faltan:' + missing.join(','), 60000, force, function () { return rest.from('riders').select('*').in('id', missing); })).forEach(function (r) { out.riders[r.id] = mapRider(r); });
    }
    await staleP;
    out.orders = Object.keys(byId).map(function (k) { return byId[k]; }).sort(function (a, b) { return b.createdAt - a.createdAt; });
    // «Verificado por …» y fotos de perfil (privadas: enlace firmado por 1 día).
    var who = myRest ? rest : cust, ids = Object.keys(out.riders);
    out.verif = {};
    if (ids.length && (myRest || out.myProfile)) try {
      var vf = await slow('verif:' + ids.join(','), 120000, force, function () { return who.rpc('rider_verificados', { p_ids: ids }); });
      if (!vf.error) (vf.data || []).forEach(function (x) { (out.verif[x.rider_id] = out.verif[x.rider_id] || []).push(x.rest_name); });
    } catch (e) {}
    // Enlaces firmados guardados 20 h: así no cambian en cada sincronización (y la pantalla no se vuelve a dibujar).
    var t = Date.now(), fotos = ids.map(function (k) { return out.riders[k].foto; }).filter(function (f) { return f && !(signCache[f] && t - signCache[f].at < 72e6); });
    if (fotos.length) try {
      var su = await who.storage.from('domis').createSignedUrls(fotos, 86400);
      if (!su.error) (su.data || []).forEach(function (x) { if (x.signedUrl) signCache[x.path] = { url: x.signedUrl, at: t }; });
    } catch (e) {}
    ids.forEach(function (k) { var rd = out.riders[k]; if (rd.foto && signCache[rd.foto]) rd.fotoUrl = signCache[rd.foto].url; });
    return out;
  }

  // ---------- customer ----------
  async function placeOrder(p) { await ensureCust(); return check(await cust.rpc(p.dom ? 'place_order_dom' : 'place_order', { p: p })); }
  async function cancelOrder(dbId) { return check(await cust.rpc('cancel_order', { p_id: dbId })); }
  // Nequi del negocio (solo con pedido aceptado) y su teléfono (solo si lo lleva el mismo negocio y va en camino).
  async function orderContact(dbId) { await ensureCust(); return check(await cust.rpc('order_contact', { p_id: dbId })) || {}; }
  // 049-agregar.sql: el cliente agrega algo a su pedido; el negocio lo acepta o no.
  async function addToOrder(dbId, p) { await ensureCust(); return check(await cust.rpc('add_to_order', { p_id: dbId, p: p })); }
  async function addCancel(dbId) { await ensureCust(); return check(await cust.rpc('add_cancel', { p_id: dbId })); }
  async function restAgregar(dbId, ok, motivo) { var r = check(await rest.rpc('rest_agregar', { p_id: dbId, p_ok: !!ok, p_motivo: motivo || '' })); try { rest.functions.invoke('avisos-push', { body: { agregado: dbId } }).catch(function () {}); } catch (e) {} return r; }
  // 090: distancia por la vía (en moto) de los negocios hasta la casa del cliente, y su vereda.
  async function rutas(geo) { var r = await cust.functions.invoke('rutas', { body: { geo: geo } }); if (r.error || !r.data || r.data.error) throw new Error('rutas'); return r.data; }
  async function avisarAgregar(dbId) { try { await ensureCust(); await cust.functions.invoke('avisos-push', { body: { agregar: dbId } }); } catch (e) {} }
  async function markPaid(dbId) { await ensureCust(); return check(await cust.rpc('mark_paid', { p_id: dbId })); }
  async function rateOrder(dbId, stars, tags, text) {
    // 026-gemakken.sql: con comentario escrito. Sin esa función, como antes.
    var r = await cust.rpc('rate_order_txt', { p_id: dbId, p_stars: stars, p_tags: tags, p_text: text || '' });
    if (r.error && /function|schema cache/i.test(r.error.message || '')) return check(await cust.rpc('rate_order', { p_id: dbId, p_stars: stars, p_tags: tags }));
    return check(r);
  }
  // ---------- 026-gemakken.sql ----------
  async function restReviews(restId) { await ensureCust(); return check(await cust.rpc('rest_reviews', { p_rest: restId })) || []; }
  async function restReply(dbId, text) { return check(await rest.rpc('rest_reply', { p_id: dbId, p_text: text })); }
  async function restEstado(p) { return check(await rest.rpc('rest_estado', { p: p })); }
  async function restCifras(dias) { return check(await rest.rpc('rest_cifras', { p_dias: dias })); }
  async function riderHoy() { await ensureCust(); return check(await cust.rpc('rider_hoy')) || []; }
  async function staffInvite() { return check(await rest.rpc('staff_invite')); }
  async function staffList() { return check(await rest.from('rest_staff').select('*').eq('rest_id', myRest).order('created_at')) || []; }
  async function staffRemove(uid) { return check(await rest.rpc('staff_remove', { p_uid: uid })); }
  async function staffJoin(phone, pass, name, code) {
    var r = await rest.auth.signUp({ email: phoneEmail(phone), password: pass });
    if (r.error && /already|exists|registered/i.test(r.error.message || '')) {
      var li = await rest.auth.signInWithPassword({ email: phoneEmail(phone), password: pass });
      if (li.error) throw new Error('exists_wrong_pass');
      restUid = li.data.user.id;
    } else { check(r); if (!r.data.session) throw new Error('confirm_email_on'); restUid = r.data.user.id; }
    var j = check(await rest.rpc('staff_join', { p_code: code, p_name: name, p_phone: String(phone).replace(/\D/g, '').slice(-10) }));
    if (j === 'codigo' || j === 'es_dueno') { if (j === 'codigo') { try { await rest.auth.signOut({ scope: 'local' }); } catch (e) {} restUid = null; } throw new Error('staff_' + j); }
    if (j !== 'ya') myRest = j;
    return j;
  }
  // Administración (#/admin y beheer/): sesión propia con correo + código de un solo uso (037-admin-correo.sql).
  // Solo los correos de pyi_admin_emails entran; la base de datos lo revisa en cada función admin_* (admin_ok).
  // Sin sesión de correo se usa una sesión anónima: así la clave vieja del enlace sigue sirviendo hasta 037b.
  // 072: la sesión de administración se cierra tras 30 min sin usar (en este aparato) y la base de datos
  // la corta a las 12 h del código. El tiempo se guarda en pyi-admin-act (compartido con beheer/).
  var ADM_IDLE = 30 * 60000, ADM_ACT = 'pyi-admin-act';
  function admAct() { try { return +localStorage.getItem(ADM_ACT) || 0; } catch (e) { return 0; } }
  function admTocar() { try { localStorage.setItem(ADM_ACT, String(Date.now())); } catch (e) {} }
  function admIdle() { return Date.now() - admAct() > ADM_IDLE; }
  // Solo cuenta lo que la persona hace en #/admin (o en modo soporte), y no revive una sesión ya vencida.
  ['pointerdown', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, function () { if (!admIdle() && (/^#\/admin/.test(location.hash) || document.querySelector('.soporte-bar'))) admTocar(); }, true);
  });
  async function admVencer() {
    var s = (await adm.auth.getSession()).data.session;
    if (s && s.user && !s.user.is_anonymous && admIdle()) { try { await adm.auth.signOut({ scope: 'local' }); } catch (e) {} return true; }
    return false;
  }
  async function ensureAdm() {
    await admVencer();
    var s = (await adm.auth.getSession()).data.session;
    if (!s) check(await adm.auth.signInAnonymously());
  }
  async function adminSesion() {
    await admVencer();
    var s = (await adm.auth.getSession()).data.session;
    return s && s.user && !s.user.is_anonymous ? (s.user.email || '') : '';
  }
  async function adminCodigo(email) {
    email = String(email || '').trim().toLowerCase();
    if (!check(await adm.rpc('admin_puede', { p_email: email }))) throw new Error('admin_no');
    var s = (await adm.auth.getSession()).data.session;
    if (s && s.user && s.user.is_anonymous) { try { await adm.auth.signOut({ scope: 'local' }); } catch (e) {} }
    check(await adm.auth.signInWithOtp({ email: email, options: { shouldCreateUser: true } }));
  }
  async function adminConCodigo(email, code) {
    var r = await adm.auth.verifyOtp({ email: String(email || '').trim().toLowerCase(), token: String(code).replace(/\D/g, ''), type: 'email' });
    check(r);
    admTocar();
    return r.data.user && r.data.user.email;
  }
  async function adminSalir() { try { await adm.auth.signOut({ scope: 'local' }); } catch (e) {} }
  async function adminMenus(key) { await ensureAdm(); return check(await adm.rpc('admin_menus', { p_key: key })) || []; }
  async function adminMenuAdd(key, id, dishes) { await ensureAdm(); return check(await adm.rpc('admin_menu_add', { p_key: key, p_id: id, p_dishes: dishes, p_done: true })); }
  // Admin: leer con IA las fotos de la carta (Edge Function leer-carta). Devuelve { lineas, n, dudas }.
  async function adminLeerCarta(key, id) {
    await ensureAdm();
    var r = await adm.functions.invoke('leer-carta', { body: { key: key, id: id } });
    if (r.error) { var code = 'ia_error'; try { code = (await r.error.context.json()).error || code; } catch (e) {} throw new Error(code); }
    return r.data;
  }
  // Admin: borrar un domiciliario o un negocio (Edge Function admin-borrar). No se puede deshacer.
  async function adminBorrar(key, tipo, id) {
    await ensureAdm();
    var r = await adm.functions.invoke('admin-borrar', { body: { key: key, tipo: tipo, id: id } });
    if (r.error) { var code = 'error'; try { code = (await r.error.context.json()).error || code; } catch (e) {} throw new Error(code); }
    return r.data;
  }
  // Admin: «Entrar como este negocio» (Edge Function admin-entrar, 060-admin-entrar.sql). Sesión nueva del dueño en este celular,
  // sin tocar su clave. La sesión de negocio que hubiera aquí se guarda y vuelve al salir.
  async function adminEntrar(key, id) {
    await ensureAdm();
    var r = await adm.functions.invoke('admin-entrar', { body: { key: key, id: id } });
    if (r.error) { var code = 'error'; try { code = (await r.error.context.json()).error || code; } catch (e) {} throw new Error(code); }
    var d = r.data || {};
    if (!d.access_token) throw new Error('sesion');
    var prev = (await rest.auth.getSession()).data.session, keep = prev && !prev.user.is_anonymous ? { access_token: prev.access_token, refresh_token: prev.refresh_token } : null;
    try { localStorage.setItem('pyi-soporte-prev', keep ? JSON.stringify(keep) : ''); } catch (e) {}
    check(await rest.auth.setSession({ access_token: d.access_token, refresh_token: d.refresh_token }));
    restUid = null; myRest = null; bust(); restCache = null;
    await restSession();
    return d;
  }
  // Admin: «Entregar al dueño» (Edge Function admin-entregar). Crea la cuenta del dueño con su WhatsApp y una clave temporal,
  // le pasa el negocio «(Gracias)» y quita esa marca del nombre. Devuelve { clave, phone, name, expira }.
  async function adminEntregar(key, id, phone) {
    await ensureAdm();
    var r = await adm.functions.invoke('admin-entregar', { body: { key: key, id: id, phone: phone } });
    if (r.error) { var code = 'error'; try { code = (await r.error.context.json()).error || code; } catch (e) {} throw new Error(code); }
    return r.data || {};
  }
  // Salir del modo soporte: cierra SOLO esta sesión (el dueño sigue conectado en sus celulares).
  async function soporteSalir() {
    try { await rest.auth.signOut({ scope: 'local' }); } catch (e) {}
    restUid = null; myRest = null; bust(); restCache = null;
    var prev = null; try { prev = JSON.parse(localStorage.getItem('pyi-soporte-prev') || 'null'); localStorage.removeItem('pyi-soporte-prev'); } catch (e) {}
    if (prev && prev.refresh_token) { try { await rest.auth.setSession(prev); await restSession(); } catch (e) {} }
  }
  // Negocio: la IA lee las fotos de su carta (ya subidas a fotos/<uid>/). Devuelve { platos, n, dudas }.
  async function leerCarta(urls) {
    if (!restUid) throw new Error('not_logged');
    var r = await rest.functions.invoke('leer-carta', { body: Array.isArray(urls) ? { fotos: urls } : urls });
    if (r.error) { var code = 'ia_error'; try { code = (await r.error.context.json()).error || code; } catch (e) {} throw new Error(code); }
    return r.data;
  }
  async function pushSave(sub) { return check(await rest.rpc('push_save', { p_sub: sub })); }
  // Aviso push al negocio de un pedido nuevo (Edge Function avisos-push). Si falla, el negocio igual lo ve con la app abierta.
  async function pushKey() { await ensureCust(); var r = await cust.functions.invoke('avisos-push', { body: { key: true } }); return r.data && r.data.publicKey; }
  // 047-recordatorios.sql: aviso de prueba al negocio y avisos «un negocio no responde» a la administración.
  async function probarAviso() { var r = await rest.functions.invoke('avisos-push', { body: { probar: true } }); if (r.error) throw new Error('prueba'); return (r.data && r.data.sent) || 0; }
  async function adminPushSave(key, sub, token, platform) { await ensureAdm(); return check(await adm.rpc('admin_push_save', { p_key: key, p_sub: sub || null, p_token: token || '', p_platform: platform || '' })); }
  // 082-avisos-dueno.sql: celulares del dueño. Con código se une cualquier celular (sesión del cliente); sin código, el dueño desde su panel.
  async function duenoLista() { return check(await rest.rpc('dueno_lista')); }
  async function duenoCodigo() { return check(await rest.rpc('dueno_codigo')); }
  async function duenoActivo(on) { return check(await rest.rpc('dueno_activo', { p_on: !!on })); }
  async function duenoCodigoVer(code) { await ensureCust(); return check(await cust.rpc('dueno_codigo_ver', { p_code: code })); }
  async function duenoUnir(code, nombre, sub, token, platform) { if (code) await ensureCust(); return check(await (code ? cust : rest).rpc('dueno_unir', { p_code: code || '', p_nombre: nombre || '', p_sub: sub || null, p_token: token || '', p_platform: platform || '' })); }
  async function duenoRenovar(id, sub, token) { await ensureCust(); return check(await cust.rpc('dueno_renovar', { p_id: id, p_sub: sub || null, p_token: token || '' })); }
  async function duenoQuitar(id) { await ensureCust(); return check(await cust.rpc('dueno_quitar', { p_id: id })); }
  async function avisarPush(dbId) { try { await ensureCust(); await cust.functions.invoke('avisos-push', { body: { id: dbId } }); } catch (e) {} }
  // App de iPhone/Android (030-app-movil.sql): token de Firebase del celular. Negocio = sesión del negocio; cliente = sesión del cliente.
  async function pushNative(token, platform, asRest) {
    if (asRest) { if (!restUid) return 'no'; return check(await rest.rpc('push_native_save', { p_token: token, p_platform: platform })); }
    await ensureCust(); return check(await cust.rpc('push_native_save', { p_token: token, p_platform: platform }));
  }
  // 056-seguir.sql: seguir negocios, avisos web del cliente y aviso a los seguidores.
  async function seguir(restId, on) { await ensureCust(); return check(await cust.rpc('seguir', { p_rest: restId, p_on: !!on })); }
  async function seguirAvisos(restId, on) { await ensureCust(); return check(await cust.rpc('seguir_avisos', { p_rest: restId, p_on: !!on })); }
  async function seguirSync(ids) { await ensureCust(); return { uid: custUid, mudos: check(await cust.rpc('seguir_sync', { p_ids: ids })) || [] }; }
  async function pushCliSave(sub) { await ensureCust(); return check(await cust.rpc('push_cli_save', { p_sub: sub })); }
  async function avisarSeguidores(tipo, texto) { try { if (!restUid) return null; var r = await rest.functions.invoke('avisos-push', { body: { seguidores: tipo, texto: texto || '' } }); return r.data || null; } catch (e) { return null; } }
  // Aviso al cliente cuando cambia el estado de su pedido (solo llega si el cliente tiene la app de la tienda).
  function avisarCliente(dbId) { try { rest.functions.invoke('avisos-push', { body: { estado: dbId } }).catch(function () {}); } catch (e) {} }
  // Eliminar mi cuenta (cliente o negocio). Devuelve 'ok', 'negocio' o 'abiertos'.
  async function cuentaEliminar(asRest) {
    var c = asRest ? rest : cust;
    if (!asRest) await ensureCust();
    var r = check(await c.rpc('cuenta_eliminar'));
    if (r !== 'abiertos') { try { await c.auth.signOut({ scope: 'local' }); } catch (e) {} if (asRest) { restUid = null; myRest = null; } else { custUid = null; promoSlug = null; } }
    return r;
  }

  // ---------- delivery code (restaurant or rider link) ----------
  async function deliver(dbId, pin, asRest, key) {
    if (asRest && restUid) return check(await rest.rpc('deliver_order', { p_id: dbId, p_pin: pin }));
    // 025-seguridad.sql: el domiciliario manda la clave de su enlace; sin ella no puede intentar el código.
    await ensureCust(); return check(await cust.rpc('deliver_order', key ? { p_id: dbId, p_pin: pin, p_key: key } : { p_id: dbId, p_pin: pin }));
  }
  // Enlace del domiciliario: #/entrega/<id>-<clave> (014-entrega.sql).
  async function orderForRider(dbId, key) { await ensureCust(); return check(await cust.rpc('order_for_rider', { p_id: dbId, p_key: key || '' })); }
  // «Acepto» / «No puedo» (023-acepto.sql).
  async function riderAnswer(dbId, key, ok) { await ensureCust(); return check(await cust.rpc('rider_answer', { p_id: dbId, p_key: key || '', p_ok: !!ok })); }
  async function riderPicked(dbId, key) { await ensureCust(); return check(await cust.rpc('rider_picked', { p_id: dbId, p_key: key || '' })); }
  // El cliente confirma "Ya lo recibí".
  // "¿Algo salió mal?" (016-reclamo.sql).
  // 068-reclamo-chat.sql: reclamo con chat. Después de cada paso se avisa al otro lado (avisos-push { reclamo }).
  function avisarRecl(c, dbId) { try { c.functions.invoke('avisos-push', { body: { reclamo: dbId } }).catch(function () {}); } catch (e) {} }
  async function reportIssue(dbId, kind, note, foto) { await ensureCust(); var r = check(await cust.rpc('report_issue', { p_id: dbId, p_kind: kind, p_note: note || '', p_foto: foto || '' })); if (r === 'ok') avisarRecl(cust, dbId); return r; }
  async function reclMsg(dbId, quien, texto, foto) {
    var c = quien === 'neg' ? rest : cust; if (quien !== 'neg') await ensureCust();
    var r = check(await c.rpc('recl_msg', { p_id: dbId, p_quien: quien, p_texto: texto || '', p_foto: foto || '' }));
    if (r !== 'ok') throw new Error('recl_' + r);
    avisarRecl(c, dbId); return r;
  }
  async function reclVisto(dbId, quien) { var c = quien === 'neg' ? rest : cust; if (quien !== 'neg') await ensureCust(); var r = await c.rpc('recl_visto', { p_id: dbId, p_quien: quien }); return r.error ? null : r.data; }
  async function reclSol(dbId, sol) { var r = check(await rest.rpc('recl_sol', { p_id: dbId, p_sol: sol })); if (r !== 'ok') throw new Error('recl_' + r); avisarRecl(rest, dbId); return r; }
  async function reclResp(dbId, ok, texto) { await ensureCust(); var r = check(await cust.rpc('recl_resp', { p_id: dbId, p_ok: !!ok, p_texto: texto || '' })); if (r !== 'ok') throw new Error('recl_' + r); avisarRecl(cust, dbId); return r; }
  // ---------- chats del domiciliario (069-chat-domiciliario.sql) ----------
  // canal 'cd' = cliente <-> domiciliario, 'nd' = negocio <-> domiciliario. quien = cli | dom | neg.
  function avisarDom(c, body) { try { c.functions.invoke('avisos-dom', { body: body }).then(function () {}, function () {}); } catch (e) {} }
  async function domPedidos() { await ensureCust(); return check(await cust.rpc('dom_pedidos')) || []; }
  async function domMsg(dbId, canal, quien, texto, foto, key) {
    var c = quien === 'neg' ? rest : cust; if (quien !== 'neg') await ensureCust();
    var r = check(await c.rpc('dom_msg', { p_id: dbId, p_canal: canal, p_quien: quien, p_texto: texto || '', p_foto: foto || '', p_key: key || '' }));
    if (r !== 'ok') throw new Error('dchat_' + r);
    avisarDom(c, { domchat: dbId }); return r;
  }
  async function domVisto(dbId, canal, quien, key) { var c = quien === 'neg' ? rest : cust; if (quien !== 'neg') await ensureCust(); var r = await c.rpc('dom_visto', { p_id: dbId, p_canal: canal, p_quien: quien, p_key: key || '' }); return r.error ? null : r.data; }
  async function domChatNd(dbId) { return check(await rest.rpc('dom_chat_nd', { p_id: dbId })) || []; }
  async function domReclamar() { await ensureCust(); var r = await cust.rpc('dom_reclamar'); return r.error ? 0 : (r.data || 0); }
  // El negocio eligió domiciliario (o cambió la hora): aviso a su celular.
  function domAvisar(dbId) { avisarDom(rest, { domi: dbId }); }
  // El domiciliario respondió, recogió o entregó: aviso al negocio.
  function domResp(dbId) { avisarDom(cust, { domresp: dbId }); }
  async function reclFotoUp(blob, quien) {
    var c = cust, uid;
    if (quien === 'neg') { c = rest; uid = restUid; } else if (quien === 'pyi') { await ensureAdm(); c = adm; var ss = await adm.auth.getSession(); uid = ss.data && ss.data.session && ss.data.session.user.id; } else { await ensureCust(); uid = custUid; }
    if (!uid) throw new Error('not_logged');
    var path = uid + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.jpg';
    check(await c.storage.from('reclamos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false }));
    return { path: path, url: c.storage.from('reclamos').getPublicUrl(path).data.publicUrl };
  }
  async function adminReclamos(key) {
    await ensureAdm();
    return (check(await adm.rpc('admin_reclamos', { p_key: key })) || []).map(function (o) { var m = mapOrder(o, false, ''); m.restName = o.rest_name || ''; m.restShort = o.rest_short || o.rest_name || ''; return m; });
  }
  async function adminReclMsg(key, dbId, texto, foto) { await ensureAdm(); var r = check(await adm.rpc('admin_recl_msg', { p_key: key, p_id: dbId, p_texto: texto || '', p_foto: foto || '' })); avisarRecl(adm, dbId); return r; }
  async function adminReclCerrar(key, dbId, fin, texto) { await ensureAdm(); var r = check(await adm.rpc('admin_recl_cerrar', { p_key: key, p_id: dbId, p_fin: fin, p_texto: texto || '' })); avisarRecl(adm, dbId); return r; }
  async function confirmReceived(dbId) { await ensureCust(); return check(await cust.rpc('confirm_received', { p_id: dbId })); }

  // ---------- restaurant ----------
  async function restLogin(phone, pass) {
    var r = await rest.auth.signInWithPassword({ email: phoneEmail(phone), password: pass });
    check(r); restUid = r.data.user.id; return restUid;
  }
  // Clave de facturación aparte de la clave para entrar (062-clave-facturacion.sql).
  async function factClaveEstado() { return check(await rest.rpc('fact_clave_estado')); }
  async function factClaveCrear(entrar, nueva) { return check(await rest.rpc('fact_clave_crear', { p_entrar: entrar, p_nueva: nueva })); }
  async function factClaveOk(clave) { return check(await rest.rpc('fact_clave_ok', { p_clave: clave })); }
  async function factClaveCambiar(actual, nueva) { return check(await rest.rpc('fact_clave_cambiar', { p_actual: actual, p_nueva: nueva })); }
  async function factClaveOlvido(codigo) { return check(await rest.rpc('fact_clave_olvido', { p_codigo: codigo })); }
  async function adminFactClaveBorrar(key, id) { await ensureAdm(); return check(await adm.rpc('admin_fact_clave_borrar', { p_key: key, p_id: id })); }
  async function restSignup(phone, pass, data) {
    var r = await rest.auth.signUp({ email: phoneEmail(phone), password: pass });
    // El número ya tiene cuenta (por ejemplo un registro que quedó a medias): entra con esa clave y sigue.
    if (r.error && /already|exists|registered/i.test(r.error.message || '')) {
      var li = await rest.auth.signInWithPassword({ email: phoneEmail(phone), password: pass });
      if (li.error) throw new Error('exists_wrong_pass');
      restUid = li.data.user.id;
      var own = check(await rest.from('restaurants').select('id').eq('owner', restUid).limit(1));
      if (own && own.length) { myRest = own[0].id; return { existing: own[0].id }; }
      return createRest(data);
    }
    check(r);
    if (!r.data.session) throw new Error('confirm_email_on');
    restUid = r.data.user.id;
    return createRest(data);
  }
  async function createRest(data) {
    var row = Object.assign({ owner: restUid }, data);
    check(await rest.from('restaurants').insert(row));
    myRest = row.id;
    return row.id;
  }
  // Clave temporal (058-clave-temporal.sql): registro asistido por un ayudante; el dueño crea su propia clave al entrar.
  // Solo un embajador aprobado (sesión de embajador en este celular) marca la cuenta nueva como temporal.
  async function vendAyudaMarcar(restId) { return check(await vend.rpc('vend_ayuda_marcar', { p_rest: restId })); }
  async function vendAprobado() { if (!(await vendCheck())) return null; var r = await vend.rpc('vend_estado'); var d = r && !r.error ? r.data : null; return d && d.estado === 'aprobado' && d.activo !== false ? { nombre: d.nombre, codigo: d.codigo } : null; }
  async function claveEstado() { var r = await rest.rpc('rest_clave_estado'); if (r.error) return null; return r.data || null; }
  async function clavePropia(pass) { var r = check(await rest.rpc('rest_clave_propia', { p_pass: pass })); bust(); return r; }
  async function adminClaveTemporal(key, id) { await ensureAdm(); return check(await adm.rpc('admin_clave_temporal', { p_key: key, p_id: id })); }
  // Código de recuperación (017-lanzamiento.sql): se muestra una sola vez.
  async function newRecoveryCode() { return check(await rest.rpc('new_recovery_code')); }
  async function resetClave(phone, code, pass) {
    await ensureCust();
    return check(await cust.rpc('reset_clave', { p_phone: String(phone).replace(/\D/g, '').slice(-10), p_code: code, p_pass: pass }));
  }
  // Clave olvidada sin código de recuperación (087-clave-por-sms.sql): SMS al número del negocio.
  // Sesión aparte, solo en memoria: no toca la cuenta de cliente ni el panel que estén abiertos en este celular.
  var rec = null, recTel = '';
  async function claveSmsEnviar(phone) {
    if (!rec) rec = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { storageKey: 'pyi-clave', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    recTel = '';
    check(await rec.auth.signInWithOtp({ phone: e164(phone), options: { shouldCreateUser: true } }));
  }
  // El código sirve una sola vez: si ya quedó confirmado y falló lo de después, no se vuelve a pedir.
  async function claveSmsGuardar(phone, code, pass) {
    if (recTel !== e164(phone)) { check(await rec.auth.verifyOtp({ phone: e164(phone), token: String(code).replace(/\D/g, ''), type: 'sms' })); recTel = e164(phone); }
    var r = check(await rec.rpc('rest_clave_sms', { p_pass: pass }));
    if (r !== 'clave_corta') { recTel = ''; try { await rec.auth.signOut({ scope: 'local' }); } catch (e) {} }
    return r;
  }
  // Administración de Pido y Ido (018-sin-revision.sql).
  async function adminGratis(key, id, meses, hasta) { await ensureAdm(); return check(await adm.rpc('admin_gratis', { p_key: key, p_id: id || null, p_meses: meses || null, p_hasta: hasta || null })); }
  async function adminList(key) { await ensureAdm(); return check(await adm.rpc('admin_list', { p_key: key })); }
  async function adminSetKind(key, id, kind) { await ensureAdm(); return check(await adm.rpc('admin_set_kind', { p_key: key, p_id: id, p_kind: kind })); }
  async function adminSet(key, id, visible) { await ensureAdm(); return check(await adm.rpc('admin_set_visible', { p_key: key, p_id: id, p_visible: visible })); }
  async function adminSettings(key) { await ensureAdm(); return check(await adm.rpc('admin_settings', { p_key: key })); }
  async function adminSetAuto(key, on) { await ensureAdm(); return check(await adm.rpc('admin_set_auto', { p_key: key, p_on: on })); }
  async function adminClientes(key) { await ensureAdm(); return check(await adm.rpc('admin_clientes', { p_key: key })); }
  async function adminCliente(key, phone) { await ensureAdm(); return check(await adm.rpc('admin_cliente', { p_key: key, p_phone: phone })); }
  async function adminBlock(key, phone, on, reason) { await ensureAdm(); return check(await adm.rpc('admin_block', { p_key: key, p_phone: phone, p_on: !!on, p_reason: reason || '' })); }
  async function adminSetNeedPhone(key, on) { await ensureAdm(); return check(await adm.rpc('admin_set_need_phone', { p_key: key, p_on: !!on })); }
  // Cerrar sesión SOLO en este celular (17-12: antes cerraba en todos, y el celular de la caja dejaba de recibir pedidos).
  async function restLogout() { try { await rest.auth.signOut({ scope: 'local' }); } catch (e) {} restUid = null; myRest = null; liveSync(); }
  async function updateRest(fields) { return check(await rest.from('restaurants').update(fields).eq('id', myRest)); }
  // El negocio vio el pedido (033-negocio.sql): el cliente ve «El restaurante ya vio tu pedido».
  async function restVisto(dbId) {
    var r = await rest.rpc('rest_visto', { p_id: dbId });
    if (!r.error) { try { rest.functions.invoke('avisos-push', { body: { visto: dbId } }).catch(function () {}); } catch (e) {} }
    return !r.error;
  }
  async function updateOrder(dbId, fields) { var r = check(await rest.from('orders').update(fields).eq('id', dbId)); if (fields && fields.status) avisarCliente(dbId); return r; }
  // Nequi / Daviplata recibido o no, y cerrar sin entregar (015-cierre.sql).
  async function payOk(dbId, ok) { return check(await rest.rpc('rest_pay_ok', { p_id: dbId, p_ok: !!ok })); }
  async function issueDone(dbId) { return check(await rest.rpc('rest_issue_done', { p_id: dbId })); }
  async function notDelivered(dbId, reason) { return check(await rest.rpc('rest_not_delivered', { p_id: dbId, p_reason: reason || '' })); }
  async function addMyRider(r) {
    var row = check(await rest.from('riders').insert({ owner: restUid, name: r.name, phone: r.phone, vehicle: r.vehicle, barrio: r.barrio || '', board: false }).select().single());
    check(await rest.from('rest_riders').insert({ rest_id: myRest, rider_id: row.id }));
    return mapRider(row);
  }
  // Mis domiciliarios (028): quién trabaja hoy, nota y nombre propio por negocio; y editar un domiciliario que creó el negocio.
  async function riderMeta(id, patch) { return check(await rest.from('rest_riders').update(patch).eq('rest_id', myRest).eq('rider_id', id)); }
  async function riderEdit(id, row) { return check(await rest.from('riders').update(row).eq('id', id).eq('owner', restUid)); }
  async function linkRider(id) { return check(await rest.from('rest_riders').insert({ rest_id: myRest, rider_id: id })); }
  async function unlinkRider(id, ownPrivate) {
    check(await rest.from('rest_riders').delete().eq('rest_id', myRest).eq('rider_id', id));
    if (ownPrivate) check(await rest.from('riders').delete().eq('id', id).eq('owner', restUid));
  }

  // ---------- Estados (042-estados.sql) ----------
  function mapHist(e) {
    return { id: e.id, restId: e.rest_id, tipo: e.tipo, media: e.media || '', path: e.path || '', texto: e.texto || '', precio: e.precio == null ? null : e.precio,
      fondo: e.fondo || '', dur: e.dur || null, at: Date.parse(e.created_at), hasta: Date.parse(e.expires_at), oculto: !!e.oculto, vistas: e.vistas || 0 };
  }
  // Archivos de estados vencidos: se borran (una vez por sesión) para no pagar almacenamiento de más.
  var limpio = false;
  async function histLimpiar(list) {
    if (limpio) return; limpio = true;
    var old = list.filter(function (h) { return h.hasta < Date.now() - 3600000; });
    if (!old.length) return;
    var mine = old.map(function (h) { return h.path; }).filter(function (p) { return p && restUid && p.indexOf(restUid + '/') === 0; });
    try { if (mine.length) await rest.storage.from('estados').remove(mine); } catch (e) {}
    try { await rest.from('estados').delete().in('id', old.map(function (h) { return h.id; })); } catch (e) {}
  }
  async function histUpload(blob, ext, type) {
    if (!restUid) throw new Error('no_login');
    var path = restUid + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    check(await rest.storage.from('estados').upload(path, blob, { contentType: type, cacheControl: '86400', upsert: false }));
    return { path: path, url: rest.storage.from('estados').getPublicUrl(path).data.publicUrl };
  }
  async function histAdd(row) {
    row.rest_id = myRest;
    return mapHist(check(await rest.from('estados').insert(row).select().single()));
  }
  async function histDel(h) {
    check(await rest.from('estados').delete().eq('id', h.id));
    if (h.path) try { await rest.storage.from('estados').remove([h.path]); } catch (e) {}
  }
  async function histVisto(id) { try { await ensureCust(); await cust.rpc('estado_visto', { p_id: id }); } catch (e) {} }
  async function adminEstados(key) { await ensureAdm(); return check(await adm.rpc('admin_estados', { p_key: key })).map(function (e) { var h = mapHist(e); h.restName = e.rest_name; return h; }); }
  async function adminEstadoOcultar(key, id, on) { await ensureAdm(); return check(await adm.rpc('admin_estado_ocultar', { p_key: key, p_id: id, p_on: !!on, p_nota: '' })); }

  // ---------- Estados de Pido y Ido (079-novedades.sql) ----------
  function mapNov(n) {
    return { id: n.id, para: n.para || '', tipo: n.tipo, titulo: n.titulo || '', texto: n.texto || '', media: n.media || '', fondo: n.fondo || '', dur: n.dur || null,
      boton: n.boton || '', destino: n.destino || '', at: Date.parse(n.created_at), hasta: Date.parse(n.expires_at), visto: !!n.visto };
  }
  async function novMarca(quien, id, m) {
    try {
      var c = quien === 'neg' ? rest : cust;
      if (quien !== 'neg') await ensureCust();
      await c.rpc('novedad_marca', { p_id: id, p_rest: quien === 'neg' ? myRest : null, p_ver: !!m.ver, p_seg: Math.round((m.seg || 0) * 10) / 10, p_fin: !!m.fin, p_boton: !!m.boton });
    } catch (e) {}
  }
  async function adminNovedades(key) {
    await ensureAdm();
    return (check(await adm.rpc('admin_novedades', { p_key: key })) || []).map(function (n) {
      return Object.assign(mapNov(n), { alcance: n.alcance, municipios: n.municipios || [], rests: n.rests || [], clase: n.clase, push: !!n.push, pushAt: n.push_at ? Date.parse(n.push_at) : null, pushN: n.push_n, quitado: !!n.quitado,
        total: n.total, vieron: n.vieron || 0, vistas: n.vistas || 0, fin: n.fin || 0, toco: n.toco || 0, seg: +n.seg || 0 });
    });
  }
  async function adminNovedad(key, id) { await ensureAdm(); return check(await adm.rpc('admin_novedad', { p_key: key, p_id: id })); }
  async function adminNovUpload(blob, ext, type) {
    await ensureAdm();
    var path = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    check(await adm.storage.from('novedades').upload(path, blob, { contentType: type, cacheControl: '604800', upsert: false }));
    return { path: path, url: adm.storage.from('novedades').getPublicUrl(path).data.publicUrl };
  }
  async function adminNovBorraArchivo(path) { if (path) try { await adm.storage.from('novedades').remove([path]); } catch (e) {} }
  async function adminNovCrear(key, row) { await ensureAdm(); return check(await adm.rpc('admin_novedad_crear', { p_key: key, p_d: row })); }
  async function adminNovAvisar(id) { try { return (await adm.functions.invoke('avisos-push', { body: { novedad: id } })).data || {}; } catch (e) { return {}; } }
  async function adminNovQuitar(key, id) { await ensureAdm(); var path = check(await adm.rpc('admin_novedad_quitar', { p_key: key, p_id: id })); await adminNovBorraArchivo(path); }

  // Restaurant's own photo (cover or dish) -> public URL. Needs the 'fotos' bucket (supabase/003-fotos.sql).
  async function uploadPhoto(blob) {
    if (!restUid) { try { await restSession(); } catch (e) {} } // justo después de entrar o inscribirse puede faltar todavía
    if (!restUid) throw new Error('not_logged');
    var path = restUid + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.jpg';
    check(await rest.storage.from('fotos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false }));
    return rest.storage.from('fotos').getPublicUrl(path).data.publicUrl;
  }

  // ---------- shops: free order (list photo is private: only the customer and that shop can open it) ----------
  async function uploadList(blob) {
    await ensureCust();
    var path = custUid + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.jpg';
    check(await cust.storage.from('listas').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
    return path;
  }
  async function listUrl(path, asRest) {
    var c = asRest && restUid ? rest : cust;
    return check(await c.storage.from('listas').createSignedUrl(path, 3600)).signedUrl;
  }
  // 053-lista-por-producto.sql: con lines se guarda la lista por producto. Sin ese paso, solo el total (como antes).
  async function priceOrder(dbId, amount, eta, lines) {
    if (lines && lines.length) {
      var r = await rest.rpc('price_order', { p_id: dbId, p_amount: amount, p_eta: eta, p_lines: lines });
      if (!r.error) return r.data;
      if (!/p_lines|function|schema cache/i.test(String(r.error.message))) return check(r);
    }
    return check(await rest.rpc('price_order', { p_id: dbId, p_amount: amount, p_eta: eta }));
  }

  // ---------- rider board profile ----------
  var signCache = {};
  function mapBusca(b) { return { restId: b.rest_id, activo: !!b.activo, zonas: b.zonas || '', horario: b.horario || '', nota: b.nota || '', at: Date.parse(b.updated_at) }; }
  // Foto de perfil o documento: carpeta privada domis/<mi uid>/ (031-domiciliarios.sql).
  async function uploadDomi(blob, kind) {
    await ensureCust();
    var path = custUid + '/' + kind + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.jpg';
    check(await cust.storage.from('domis').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
    var su = await cust.storage.from('domis').createSignedUrl(path, 86400);
    if (su.data) signCache[path] = { url: su.data.signedUrl, at: Date.now() };
    return { path: path, url: su.data ? su.data.signedUrl : '' };
  }
  // ---------- 084-domi-clientes.sql ----------
  // Foto pública de la página del domiciliario (carpeta fotos/<mi uid>/). Pide cuenta con celular confirmado.
  async function domFoto(blob) {
    await ensureCust();
    var path = custUid + '/domi-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.jpg';
    check(await cust.storage.from('fotos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false }));
    return cust.storage.from('fotos').getPublicUrl(path).data.publicUrl;
  }
  function domRpc(fn, arg, porNegocio) { return async function () { var a = arg ? arg.apply(null, arguments) : {}; if (!porNegocio) await ensureCust(); bust(); try { return check(await (porNegocio ? rest : cust).rpc(fn, a)); } finally { bust(); } }; }
  var dom = {
    foto: domFoto,
    pagina: async function (slug) { await ensureCust(); return check(await cust.rpc('dom_pagina', { p_slug: slug })); },
    agregar: domRpc('dom_agregar', function (s) { return { p_slug: s }; }),
    quitar: domRpc('dom_quitar', function (id) { return { p_rider: id }; }),
    guardar: domRpc('dom_guardar_pagina', function (p) { return { p: p }; }),
    numeros: domRpc('dom_contactos_subir', function (l) { return { p_tels: l }; }),
    borrarNumeros: domRpc('dom_contactos_borrar'),
    pedir: domRpc('dom_pedir', function (r, m) { return { p_rest: r, p_msg: m }; }),
    responder: domRpc('dom_responder', function (id, si) { return { p_rest: myRest, p_rider: id, p_si: si }; }, true),
    // 088-invitar-domiciliario.sql: el negocio invita, el domiciliario decide.
    invitar: async function (id, m) { bust(); try { var q = check(await rest.rpc('dom_invitar', { p_rest: myRest, p_rider: id, p_msg: m })); if (q === 'invitado') avisarDom(rest, { dominv: myRest }); return q; } finally { bust(); } },
    contestar: async function (r, si) { await ensureCust(); bust(); try { check(await cust.rpc('dom_invitacion_responder', { p_rest: r, p_si: si })); if (si) avisarDom(cust, { dominvok: r }); } finally { bust(); } },
    mostrar: domRpc('dom_mostrar', function (si) { return { p_si: si }; }),
    dePedido: async function (id) { await ensureCust(); return check(await cust.rpc('dom_de_pedido', { p_order: id })); },
    ahoraNo: domRpc('dom_ahora_no', function (id) { return { p_order: id }; })
  };
  // ---------- 089-propinas.sql ----------
  // Lecturas sin bust(): no cambian nada guardado. avisar = aviso al celular (avisos-dom), una sola vez por propina.
  function propLee(fn, arg) { return async function () { await ensureCust(); return check(await cust.rpc(fn, arg ? arg.apply(null, arguments) : {})); }; }
  var prop = {
    avisar: function (b) { avisarDom(cust, b); },
    cambio: domRpc('prop_cambio_poner', function (id) { return { p_order: id, p_si: true }; }),
    dePedido: propLee('prop_de_pedido', function (id) { return { p_order: id }; }),
    enPedido: propLee('prop_en_pedido', function (id, key) { return { p_id: id, p_key: key || '' }; }),
    cliente: propLee('prop_cliente'), mias: propLee('prop_mias'),
    metaDe: propLee('prop_meta_de', function (id) { return { p_rider: id }; }),
    dar: domRpc('prop_dar', function (id, v, medio, meta) { return { p_order: id, p_valor: v, p_medio: medio, p_meta: !!meta }; }),
    visto: domRpc('prop_visto', function (id) { return { p_order: id }; }),
    reportar: domRpc('prop_reportar', function (id) { return { p_order: id }; }),
    metaVisto: domRpc('prop_meta_visto', function (id) { return { p_meta: id }; }),
    llave: domRpc('prop_llave', function (t) { return { p_llave: t }; }),
    apartar: domRpc('prop_apartar', function (id, v) { return { p_id: id, p_valor: v }; }),
    quitar: domRpc('prop_quitar', function (id, si) { return { p_id: id, p_si: si }; }),
    gracias: domRpc('prop_gracias', function (id, t) { return { p_id: id, p_texto: t }; }),
    metaGuardar: domRpc('prop_meta_guardar', function (t, v, i, q) { return { p_texto: t, p_valor: v, p_inicial: i, p_porque: q }; }),
    metaCumplida: domRpc('prop_meta_cumplida', function (f, t) { return { p_foto: f, p_mensaje: t }; })
  };
  async function adminPropinas(key, lista) { await ensureAdm(); return check(await adm.rpc(lista ? 'admin_propinas_guardar' : 'admin_propinas', lista ? { p_key: key, p_lista: lista } : { p_key: key })); }
  async function removeDomis(paths) { paths = (paths || []).filter(Boolean); if (paths.length) try { await cust.storage.from('domis').remove(paths); } catch (e) {} }
  // Documentos de un domiciliario: los abre un negocio (o él mismo).
  async function domiUrls(paths) {
    var who = myRest ? rest : cust; paths = (paths || []).filter(Boolean);
    if (!paths.length) return {};
    var su = check(await who.storage.from('domis').createSignedUrls(paths, 600)), m = {};
    (su || []).forEach(function (x) { if (x.signedUrl) m[x.path] = x.signedUrl; });
    return m;
  }
  async function riderVerif(id, on) { return check(await rest.from('rest_riders').update({ verificado: !!on, verificado_at: on ? new Date().toISOString() : null }).eq('rest_id', myRest).eq('rider_id', id)); }
  async function saveBusca(b) { return mapBusca(check(await rest.from('rest_busca').upsert({ rest_id: myRest, activo: !!b.activo, zonas: b.zonas || '', horario: b.horario || '', nota: b.nota || '', updated_at: new Date().toISOString() }).select().single())); }
  async function interes(restId, riderId, on) {
    await ensureCust();
    if (on) return check(await cust.from('rider_interes').insert({ rest_id: restId, rider_id: riderId }));
    return check(await cust.from('rider_interes').delete().eq('rest_id', restId).eq('rider_id', riderId));
  }
  async function interesQuitar(riderId) { return check(await rest.from('rider_interes').delete().eq('rest_id', myRest).eq('rider_id', riderId)); }
  async function joinInfo(token) { await ensureCust(); return (check(await cust.rpc('rider_join_info', { p_token: token })) || [])[0] || null; }
  async function joinRider(token) { await ensureCust(); return check(await cust.rpc('rider_join', { p_token: token })); }
  async function saveProfile(id, p) {
    await ensureCust();
    var row = { name: p.name, phone: p.phone, barrio: p.barrio, vehicle: p.vehicle, hours: p.hours, docs: p.docs, board: p.board !== false,
      modalidad: p.modalidad || '', horario: p.horario || {}, foto: p.foto || '', doc_paths: p.docPaths || {} };
    if (id) return mapRider(check(await cust.from('riders').update(row).eq('id', id).select().single()));
    row.owner = custUid;
    return mapRider(check(await cust.from('riders').insert(row).select().single()));
  }
  async function deleteProfile(id, paths) { await removeDomis(paths); return check(await cust.from('riders').delete().eq('id', id)); }

  // ---------- promoter ----------
  async function ensurePromoter(wanted) {
    if (promoSlug) return promoSlug;
    await ensureCust();
    var have = check(await cust.from('promoters').select('slug').eq('owner', custUid));
    if (have.length) return (promoSlug = have[0].slug);
    for (var i = 0; i < 4; i++) {
      var slug = (wanted || 'p') + Math.random().toString(36).slice(2, 6);
      var r = await cust.from('promoters').insert({ slug: slug, owner: custUid });
      if (!r.error) return (promoSlug = slug);
    }
    throw new Error('promo_slug');
  }
  // "Pronto en Pido y Ido": one request per person (anonymous customer account) per business
  async function voteBiz(slug) { await ensureCust(); return check(await cust.rpc('vote_pronto', { p_slug: slug })); }
  async function suggestBiz(x) { await ensureCust(); return check(await cust.rpc('suggest_biz', { p_slug: x.slug, p_name: x.name, p_kind: x.kind, p_town: x.town, p_note: x.note || '', p_tipo: x.tipo || '' })); }
  async function bizExtra() { await ensureCust(); return check(await cust.rpc('pronto_extra')) || []; }
  // 030-pidelo-alcalde.sql
  async function logInvite(slug, town, via) { await ensureCust(); return check(await cust.rpc('log_invite', { p_slug: slug, p_town: town || '', p_via: via })); }
  async function setVecino(nombre, oculto) { await ensureCust(); return check(await cust.rpc('set_vecino', { p_nombre: nombre || '', p_oculto: !!oculto })); }
  async function prontoLink(slug) { if (!restUid) return; return check(await rest.rpc('rest_pronto_link', { p_slug: slug })); }
  async function prontoMeta() { await ensureCust(); return check(await cust.rpc('pronto_meta')); }
  async function alcaldeRanking(town, mes) { await ensureCust(); return check(await cust.rpc('alcalde_ranking', { p_town: town, p_mes: mes || null })) || []; }
  async function adminPronto(key) { await ensureAdm(); return check(await adm.rpc('admin_pronto', { p_key: key })); }
  async function adminDomis(key) { await ensureAdm(); return check(await adm.rpc('admin_domiciliarios', { p_key: key })); }
  async function adminProntoKind(key, slug, kind) { await ensureAdm(); return check(await adm.rpc('admin_pronto_kind', { p_key: key, p_slug: slug, p_kind: kind || '' })); }
  async function adminProntoName(key, slug, name) { await ensureAdm(); return check(await adm.rpc('admin_pronto_name', { p_key: key, p_slug: slug, p_name: name || '' })); }
  async function adminSetName(key, id, name) { await ensureAdm(); return check(await adm.rpc('admin_set_name', { p_key: key, p_id: id, p_name: name })); }
  async function adminProntoSet(key, slug, inv, restId, sug) { await ensureAdm(); return check(await adm.rpc('admin_pronto_set', { p_key: key, p_slug: slug, p_invitado: inv, p_rest: restId, p_sug: sug })); }
  async function adminSetReto(key, at, meta, premio) { await ensureAdm(); return check(await adm.rpc('admin_set_reto', { p_key: key, p_invite_at: at, p_meta: meta, p_premio: premio })); }
  async function bizCounts() { await ensureCust(); return check(await cust.rpc('pronto_counts')) || []; }
  // Resumen del mes del negocio (supabase/010-resumen-mes.sql). ym = 'AAAA-MM'.
  // Facturación (020-facturacion.sql): pagos que el negocio avisó, y «Ya pagué».
  async function factPagos() { if (!restUid) throw new Error('no_rest'); return check(await rest.from('factura_pagos').select('*').eq('rest_id', myRest)) || []; }
  async function factPagar(ym, metodo, monto, ref) { return check(await rest.rpc('rest_factura_pagada', { p_mes: ym, p_metodo: metodo, p_monto: monto, p_ref: ref || '' })); }
  // Operación en vivo para #/admin (038-operacion.sql): pedidos de los últimos días + negocios + domiciliarios (solo cifras).
  // 086: fallos de la app para la administración.
  async function adminFallos(key) { await ensureAdm(); return check(await adm.rpc('admin_fallos', { p_key: key })) || []; }
  async function adminFalloListo(key, id) { await ensureAdm(); return check(await adm.rpc('admin_fallo_listo', { p_key: key, p_id: id })); }
  async function adminSinAvisos(key) { await ensureAdm(); return check(await adm.rpc('admin_sin_avisos', { p_key: key })) || []; }
  async function adminOperacion(key, dias) { await ensureAdm(); return check(await adm.rpc('admin_operacion', { p_key: key, p_dias: dias || 30 })); }
  async function adminFacturas(key) { await ensureAdm(); return check(await adm.rpc('admin_facturas', { p_key: key })); }
  async function adminFacturaSet(key, rest_id, ym, estado) { await ensureAdm(); return check(await adm.rpc('admin_factura_set', { p_key: key, p_rest: rest_id, p_mes: ym, p_estado: estado })); }
  async function restMonth(ym) { if (!restUid) throw new Error('no_rest'); return check(await rest.rpc('rest_resumen_mes', { p_mes: ym })); }
  async function promoOrders() { await ensureCust(); return check(await cust.rpc('promo_orders')); }

  // ---------- Vendedores (044-vendedores.sql): cuenta propia con WhatsApp + clave, aparte de negocio y cliente ----------
  var vend = mk('pyi-vend'), vendUid = null;
  function vendEmail(phone) { return 'v' + String(phone).replace(/\D/g, '').slice(-10) + '@pidoyido.app'; }
  async function vendCheck() { var s = (await vend.auth.getSession()).data.session; vendUid = s && s.user && !s.user.is_anonymous ? s.user.id : null; return vendUid; }
  async function vendLogin(phone, pass) { var r = await vend.auth.signInWithPassword({ email: vendEmail(phone), password: pass }); check(r); vendUid = r.data.user.id; return vendUid; }
  async function vendSignup(phone, pass, d) {
    if (!vendUid) {
      var r = await vend.auth.signUp({ email: vendEmail(phone), password: pass });
      if (r.error && /already|exists|registered/i.test(r.error.message || '')) {
        var li = await vend.auth.signInWithPassword({ email: vendEmail(phone), password: pass });
        if (li.error) throw new Error('exists_wrong_pass');
        vendUid = li.data.user.id;
      } else { check(r); if (!r.data.session) throw new Error('confirm_email_on'); vendUid = r.data.user.id; }
    }
    return check(await vend.rpc('vend_registrar', { p_nombre: d.nombre, p_phone: d.phone || '', p_town: d.town, p_nequi: d.nequi || '', p_version: d.version || '' }));
  }
  async function vendLogout() { try { await vend.auth.signOut({ scope: 'local' }); } catch (e) {} vendUid = null; }
  async function vendEstado() { if (!vendUid) throw new Error('not_logged'); return check(await vend.rpc('vend_estado')); }
  async function vendRanking() { return check(await vend.rpc('vend_ranking')) || []; }
  async function vendBuscar(q) { return check(await vend.rpc('vend_buscar', { p_q: q })) || []; }
  async function vendEditar(nequi, town) { return check(await vend.rpc('vend_editar', { p_nequi: nequi, p_town: town })); }
  async function vendInfo(code) { await ensureCust(); return check(await cust.rpc('vend_info', { p_codigo: code })); }
  async function vendAsignar(code) { if (!restUid) return 'no_rest'; return check(await rest.rpc('vend_asignar', { p_codigo: code })); }
  async function restEmbajador() { if (!restUid) return null; return check(await rest.rpc('rest_embajador')); }
  // 066-terminos-negocio.sql: versión de los términos para negocios que aceptó el dueño.
  async function restTerminos() { if (!restUid) return null; return check(await rest.rpc('rest_terminos')); }
  async function restTerminosAcepto(v) { return check(await rest.rpc('rest_terminos_acepto', { p_version: String(v || '') })); }
  async function adminTerminos(key) { await ensureAdm(); return check(await adm.rpc('admin_terminos', { p_key: key })) || {}; }
  async function restEmbajadorResponder(ok) { return check(await rest.rpc('rest_embajador_responder', { p_ok: !!ok })); }
  async function adminVendedores(key) { await ensureAdm(); return check(await adm.rpc('admin_vendedores', { p_key: key })) || []; }
  async function adminVendSet(key, accion, restId, codigo) { await ensureAdm(); return check(await adm.rpc('admin_vend_set', { p_key: key, p_accion: accion, p_rest: restId || '', p_codigo: codigo || '' })); }

  // ---------- live updates ----------
  // Solo los negocios escuchan en vivo. Con todos los celulares conectados la base de datos revisaba cada cambio para
  // cada uno y se atascaba (prueba de carga del 19-12-2026: 120 pedidos/min con unas 250 conexiones).
  // Clientes y domiciliarios se actualizan con el sync de app.js (cadaCuanto) y con los avisos.
  var liveCb = null, liveCh = null;
  function liveSync() {
    if (!liveCb) return;
    if (!restUid) { if (liveCh) { try { rest.removeChannel(liveCh); } catch (e) {} liveCh = null; } return; }
    if (liveCh) return;
    var poke = liveCb;
    try {
      liveCh = rest.channel('pyi-rest')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, poke)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurants' }, function () { restDirty = true; poke(); })
        .subscribe();
    } catch (e) { liveCh = null; }
  }
  function live(onChange) {
    var t = null;
    liveCb = function () { clearTimeout(t); t = setTimeout(onChange, 300); };
    liveSync();
    // the restaurant client must use its own login for live updates
    rest.auth.onAuthStateChange(function (ev, s) {
      if (s && s.access_token) try { rest.realtime.setAuth(s.access_token); } catch (e) {}
      setTimeout(liveSync, 0);
    });
  }

  var API = {
    fetchAll: fetchAll, probarAviso: probarAviso, adminPushSave: adminPushSave, placeOrder: placeOrder, orderContact: orderContact, markPaid: markPaid, cancelOrder: cancelOrder, rateOrder: rateOrder,
    deliver: deliver, orderForRider: orderForRider, riderPicked: riderPicked, riderAnswer: riderAnswer, confirmReceived: confirmReceived,
    restLogin: restLogin, factClaveEstado: factClaveEstado, factClaveCrear: factClaveCrear, factClaveOk: factClaveOk, factClaveCambiar: factClaveCambiar, factClaveOlvido: factClaveOlvido, adminFactClaveBorrar: adminFactClaveBorrar, restSignup: restSignup, createRest: createRest, restLogout: restLogout, updateRest: updateRest, updateOrder: updateOrder, payOk: payOk, notDelivered: notDelivered, reportIssue: reportIssue, issueDone: issueDone, reclMsg: reclMsg, reclVisto: reclVisto, reclSol: reclSol, reclResp: reclResp, reclFotoUp: reclFotoUp, adminReclamos: adminReclamos, adminReclMsg: adminReclMsg, adminReclCerrar: adminReclCerrar,
    addMyRider: addMyRider, uploadDomi: uploadDomi, removeDomis: removeDomis, domiUrls: domiUrls, riderVerif: riderVerif, saveBusca: saveBusca, interes: interes, interesQuitar: interesQuitar, joinInfo: joinInfo, joinRider: joinRider, uploadPhoto: uploadPhoto, uploadList: uploadList, listUrl: listUrl, priceOrder: priceOrder, linkRider: linkRider, unlinkRider: unlinkRider,
    prop: prop, adminPropinas: adminPropinas, restVisto: restVisto, saveProfile: saveProfile, deleteProfile: deleteProfile, ensurePromoter: ensurePromoter, promoOrders: promoOrders, restMonth: restMonth, factPagos: factPagos, factPagar: factPagar, adminFacturas: adminFacturas, adminOperacion: adminOperacion, adminSinAvisos: adminSinAvisos, adminFallos: adminFallos, adminFalloListo: adminFalloListo, adminFacturaSet: adminFacturaSet, voteBiz: voteBiz, bizCounts: bizCounts, logInvite: logInvite, setVecino: setVecino, prontoLink: prontoLink, prontoMeta: prontoMeta, alcaldeRanking: alcaldeRanking, adminPronto: adminPronto, adminProntoSet: adminProntoSet, adminProntoKind: adminProntoKind, adminDomis: adminDomis, adminBorrar: adminBorrar, adminEntrar: adminEntrar, adminEntregar: adminEntregar, adminSesion: adminSesion, adminCodigo: adminCodigo, adminConCodigo: adminConCodigo, adminSalir: adminSalir, admIdle: admIdle, admVencer: admVencer, soporteSalir: soporteSalir, adminProntoName: adminProntoName, adminSetName: adminSetName, adminSetReto: adminSetReto, suggestBiz: suggestBiz, bizExtra: bizExtra,
    newRecoveryCode: newRecoveryCode, vendAyudaMarcar: vendAyudaMarcar, vendAprobado: vendAprobado, claveEstado: claveEstado, clavePropia: clavePropia, adminClaveTemporal: adminClaveTemporal, resetClave: resetClave, claveSmsEnviar: claveSmsEnviar, claveSmsGuardar: claveSmsGuardar, adminList: adminList, adminSet: adminSet, adminSetKind: adminSetKind, adminSettings: adminSettings, adminSetAuto: adminSetAuto,
    adminClientes: adminClientes, adminCliente: adminCliente, adminBlock: adminBlock, adminSetNeedPhone: adminSetNeedPhone, sendCode: sendCode, verifyCode: verifyCode, custLogout: custLogout,
    restReviews: restReviews, restReply: restReply, restEstado: restEstado, restCifras: restCifras, riderHoy: riderHoy, staffInvite: staffInvite, staffList: staffList, staffRemove: staffRemove, staffJoin: staffJoin,
    adminMenus: adminMenus, adminMenuAdd: adminMenuAdd, adminLeerCarta: adminLeerCarta, leerCarta: leerCarta, riderMeta: riderMeta, riderEdit: riderEdit, adminGratis: adminGratis, pushSave: pushSave, pushKey: pushKey, avisarPush: avisarPush, pushNative: pushNative, avisarCliente: avisarCliente, cuentaEliminar: cuentaEliminar,
    duenoLista: duenoLista, duenoCodigo: duenoCodigo, duenoActivo: duenoActivo, duenoCodigoVer: duenoCodigoVer, duenoUnir: duenoUnir, duenoRenovar: duenoRenovar, duenoQuitar: duenoQuitar,
    addToOrder: addToOrder, addCancel: addCancel, restAgregar: restAgregar, avisarAgregar: avisarAgregar, rutas: rutas,
    seguir: seguir, seguirAvisos: seguirAvisos, seguirSync: seguirSync, pushCliSave: pushCliSave, avisarSeguidores: avisarSeguidores,
    histUpload: histUpload, histAdd: histAdd, histDel: histDel, histVisto: histVisto, adminEstados: adminEstados, adminEstadoOcultar: adminEstadoOcultar,
    novMarca: novMarca, adminNovedades: adminNovedades, adminNovedad: adminNovedad, adminNovUpload: adminNovUpload, adminNovBorraArchivo: adminNovBorraArchivo, adminNovCrear: adminNovCrear, adminNovAvisar: adminNovAvisar, adminNovQuitar: adminNovQuitar,
    restTerminos: restTerminos, restTerminosAcepto: restTerminosAcepto, adminTerminos: adminTerminos, vendCheck: vendCheck, vendLogin: vendLogin, vendSignup: vendSignup, vendLogout: vendLogout, vendEstado: vendEstado, vendRanking: vendRanking, vendBuscar: vendBuscar, vendEditar: vendEditar, vendInfo: vendInfo, vendAsignar: vendAsignar, adminVendedores: adminVendedores, adminVendSet: adminVendSet, restEmbajador: restEmbajador, restEmbajadorResponder: restEmbajadorResponder, vendUid: function () { return vendUid; },
    dom: dom, domPedidos: domPedidos, domMsg: domMsg, domVisto: domVisto, domChatNd: domChatNd, domReclamar: domReclamar, domAvisar: domAvisar, domResp: domResp,
    live: live, restUid: function () { return restUid; }, myRest: function () { return myRest; }
  };
  // Solo lectura: no tocan lo guardado. Todo lo demás (pedir, aceptar, guardar el menú, entrar, salir…) sí.
  var LEEN = ['duenoLista', 'duenoCodigo', 'duenoActivo', 'duenoCodigoVer', 'duenoUnir', 'duenoRenovar', 'duenoQuitar', 'fetchAll', 'live', 'restUid', 'myRest', 'orderContact', 'orderForRider', 'domiUrls', 'listUrl', 'restMonth', 'factPagos', 'promoOrders', 'restReviews', 'restCifras', 'staffList', 'joinInfo', 'pushKey', 'riderHoy', 'domPedidos', 'domChatNd', 'domAvisar', 'domResp', 'bizCounts', 'prontoMeta', 'alcaldeRanking', 'bizExtra', 'prontoLink', 'logInvite', 'adminPronto', 'uploadPhoto', 'uploadList', 'uploadDomi', 'histUpload', 'leerCarta', 'adminLeerCarta',
    'adminList', 'adminSettings', 'adminClientes', 'adminCliente', 'adminFacturas', 'adminOperacion', 'adminSinAvisos', 'adminFallos', 'adminFalloListo', 'adminMenus', 'adminEstados', 'adminDomis', 'adminPropinas', 'probarAviso', 'adminPushSave', 'avisarPush', 'avisarAgregar', 'avisarCliente', 'avisarSeguidores', 'histVisto', 'restVisto', 'novMarca', 'adminNovedades', 'adminNovedad', 'adminNovUpload', 'adminNovBorraArchivo', 'adminNovAvisar'];
  Object.keys(API).forEach(function (k) {
    var f = API[k];
    if (typeof f !== 'function' || LEEN.indexOf(k) >= 0) return;
    API[k] = function () {
      bust();
      var r;
      try { r = f.apply(this, arguments); } catch (e) { bust(); throw e; }
      if (r && typeof r.then === 'function') r.then(bust, bust);
      return r;
    };
  });
  window.PYI_CLOUD = API;
})();
