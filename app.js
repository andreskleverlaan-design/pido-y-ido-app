/* Pido y Ido — prototipo funcional (datos de demo guardados en este celular) */
(function () {
  'use strict';
  var BASE = ((document.currentScript && document.currentScript.src) || '').replace(/app\.js[^/]*$/, '');
  var CLOUD = window.PYI_CLOUD || null;
  var ONLINE = !!CLOUD;
  // Dentro de la app de iPhone/Android (native.js). Los enlaces que se comparten siempre van a pidoyido.co.
  var NATIVE = window.PYI_NATIVE || null;
  var WEB = NATIVE ? 'https://pidoyido.co/' : '';
  function webBase() { return WEB || location.href.split('#')[0].split('?')[0]; }

  // ---------- Helpers ----------
  var PX = function (id, w) { return 'https://images.pexels.com/photos/' + id + '/pexels-photo-' + id + '.jpeg?auto=compress&cs=tinysrgb&w=' + (w || 500); };
  var US = function (id, w) { return 'https://images.unsplash.com/photo-' + id + '?w=' + (w || 500) + '&q=70&auto=format&fit=crop'; };
  // Free-licence stock photos (Pexels / Unsplash licence: free to use, no attribution needed).
  // Swap for the restaurants' own photos: they can upload them in Menú.
  var IMG = {
    asado: PX(31917730, 900),   // Pexels 31917730 "Traditional Argentine asado grilled steak" (Raul Corrado)
    carne: PX(18299599),        // Pexels 18299599 "Grilled meat on the barbecue"
    parrilla: PX(4294500, 900), // Pexels 4294500 "Roasting meat and sausages on barbecue grid"
    pollo: PX(6163330),         // Pexels 6163330 "Roasted chicken on a white plate" (Maksim Goncharenok)
    emp: PX(12263158),          // Pexels 12263158 "Close up of empanadas on plate"
    arepa: PX(29496090),
    almuerzo: PX(29450678),     // Pexels 29450678 "Delicious Latin American cuisine"
    fresh: PX(1640777, 900),    // Pexels 1640777 "Flat-lay photography of vegetable salad on plate" (Ella Olsson)
    pescado: PX(16931505),      // Pexels 16931505 "Fried fish with salad on plate"
    burger: PX(3356409),        // Pexels 3356409 "Hamburger and fries" (Engin Akyurt)
    pizza: US('1574071318508-1cdbab80d002'), pizza2: US('1513104890138-7c749659a591', 900),
    jugo: US('1546173159-315724a31696'), pincho: US('1555939594-58d7cb561ad1', 900),
    moto: PX(7362948, 1000)     // Pexels 7362948 "Man with food delivery bag riding a motorcycle"
  };
  // Photos that restaurants may already have saved in the database: show the better replacement.
  var IMG_OLD = { '14515096': 'asado', '6535195': 'emp', '1558030006-450675393462': 'carne', '1598103442097-8b74394b95c6': 'pollo', '1568901346375-23c9450c58cd': 'burger' };
  var IMG_ESC_ASADO, IMG_ESC_MOTO; // set after esc() exists
  function imgSrc(src, w) {
    src = String(src || '');
    var m = src.match(/photos\/(\d+)\/|photo-([\w-]+)\?/);
    var k = m && IMG_OLD[m[1] || m[2]]; if (k) src = IMG[k];
    if (w && /^https:\/\/images\.(pexels|unsplash)\.com\//.test(src)) src = src.replace(/([?&])w=\d+/, '$1w=' + w);
    return src;
  }
  function priceTxt(n) { return n ? fmt(n) : 'Gratis'; }
  function fmt(n) { return '$' + String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function now() { return Date.now(); }
  IMG_ESC_ASADO = esc(imgSrc(IMG.asado, 900)); IMG_ESC_MOTO = esc(imgSrc(IMG.moto, 900));
  function ago(t) {
    var m = Math.floor((now() - t) / 60000);
    if (m < 1) return 'hace un momento';
    if (m < 60) return 'hace ' + m + ' min';
    var h = Math.floor(m / 60);
    if (h < 24) return 'hace ' + h + ' h';
    return 'hace ' + Math.floor(h / 24) + ' d';
  }
  // Siempre hora de Colombia (2026-12-12), aunque el celular esté en otra zona horaria.
  function hora(t) { return horaCo(t); }
  // ---------- Hora de Colombia (UTC-5, sin horario de verano) y pedidos programados ----------
  var CO_OFF = 5 * 3600000;
  function coDay(t) { return Math.floor((t - CO_OFF) / 86400000); }
  function horaCo(t) {
    var d = new Date(t - CO_OFF), h = d.getUTCHours(), m = d.getUTCMinutes();
    var ap = h >= 12 ? 'p. m.' : 'a. m.'; h = h % 12 || 12;
    return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  }
  function aLasCo(t) { return (horaCo(t).indexOf('1:') === 0 ? 'a la ' : 'a las ') + horaCo(t); }
  function diaCo(t) { var d = coDay(t) - coDay(Date.now()); return d === 0 ? 'hoy' : d === 1 ? 'mañana' : d === -1 ? 'ayer' : 'el ' + ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][new Date(t - CO_OFF).getUTCDay()]; }
  function cuandoCo(t) { return diaCo(t) + ' ' + aLasCo(t); }
  function capi(s) { return String(s).charAt(0).toUpperCase() + String(s).slice(1); }
  function hm(s) { var p = String(s || '0:0').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }
  function hmTxt(s) { return horaCo(CO_OFF + hm(s) * 60000); }
  function initials(name) { return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase(); }
  function phoneFmt(p) { p = String(p || '').replace(/\D/g, ''); return p.length === 10 ? p.slice(0, 3) + ' ' + p.slice(3, 6) + ' ' + p.slice(6) : p.length > 10 ? '+' + p : p; }
  function waLink(phone, text) { var p = String(phone || '').replace(/\D/g, ''); if (p.length === 10) p = '57' + p; return 'https://wa.me/' + p + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function randPin() { return String(Math.floor(1000 + Math.random() * 9000)); }
  // Primer nombre, pero con su título: «Don Jairo», «Doña Rosa», «Sra. Marta» (no «Hola Don,»).
  function first(name) {
    var w = String(name || '').trim().split(/\s+/);
    return w.length > 1 && /^(don|doña|dona|do[nñ]a|se[nñ]or|se[nñ]ora|se[nñ]o|sr|sra|srta|dr|dra|doc|profe|tio|tío|tia|tía)\.?$/i.test(w[0]) ? w[0] + ' ' + w[1] : w[0];
  }
  function callName(name) { return /^(don|doña|dona)\s/i.test(String(name || '')) ? String(name).split(' ').slice(0, 2).join(' ') : first(name); }
  function isToday(t) { return coDay(+new Date(t)) === coDay(Date.now()); }
  var AV = [['#FFE9DE', '#B9440F'], ['#E3EFE8', '#1F4D3A'], ['#EAE6F5', '#4A3C7A'], ['#E4EEF8', '#24507A'], ['#FFF1E0', '#8A4A00']];
  function avColor(id) { var s = 0; String(id).split('').forEach(function (c) { s += c.charCodeAt(0); }); return AV[s % AV.length]; }

  // ---------- Icons (Lucide style) ----------
  var ICO = {
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><path d="M5 19h14"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    fb: '<path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H7v3h2v9h3v-9h2.5l.5-3h-3V6.8c0-.5.3-.8.8-.8H15z"/>',
    ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    wa: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.3-1.8-1-1 .8a4 4 0 0 1-2.4-2.4l.8-1-1-1.8z"/>',
    printer: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 7v6M12 17h.01"/>',
    bike: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5V14l-3-3 4-3 2 3h2"/>',
    store: '<path d="M3 9 4.5 4h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13v8h14v-8"/><path d="M10 21v-5h4v5"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    swap: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    cup: '<path d="M6 8h12l-1.4 12.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z"/><path d="M5 8h14M12 8l1.5-6H17"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    drumstick: '<path d="M15.4 15.63a7.875 6 135 1 1 6.23-6.23 4.5 3.43 135 0 0-6.23 6.23"/><path d="m8.29 12.71-2.6 2.6a2.5 2.5 0 1 0-1.65 4.65A2.5 2.5 0 1 0 8.7 18.3l2.59-2.59"/>',
    beef: '<circle cx="12.5" cy="8.5" r="2.5"/><path d="M12.5 2a6.5 6.5 0 0 0-6.22 4.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3A6.5 6.5 0 0 0 12.5 2Z"/><path d="m18.5 6 2.19 4.5a6.48 6.48 0 0 1 .31 2 6.49 6.49 0 0 1-2.6 5.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    bank: '<path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-7"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M8 16H3v5"/>',
    install: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01M12 6v7M9 10l3 3 3-3"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C9.5 3 11 5 12 8c1-3 2.5-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    camplus: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><path d="M12 10v6M9 13h6"/>',
    utensils: '<path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3zm0 0v7"/>',
    pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7z"/><path d="m8.5 8.5 7 7"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    up: '<path d="m18 15-6-6-6 6"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    basket: '<path d="m15 11-1 9M19 11l-4-7M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4M4.5 15.5h15M5 11l4-7M9 11l1 9"/>',
    wine: '<path d="M8 22h8M7 10h10M12 15v7"/><path d="M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5z"/>',
    flower: '<circle cx="12" cy="12" r="3"/><path d="M12 16.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 1 1 4.5 4.5 4.5 4.5 0 1 1-4.5 4.5"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    play: '<path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3.5v11L16 14"/>',
    vol: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    mute: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>',
        megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    fire: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.3.4 1.5 1.7 2.8 3.5 2.8z"/>'
  };
  function ic(name, size, opts) {
    opts = opts || {};
    var fill = opts.fill ? 'fill="currentColor"' : 'fill="none"';
    return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" ' + fill + ' stroke="currentColor" stroke-width="' + (opts.sw || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICO[name] + '</svg>';
  }
  // Mascotas Pido (el que pide) e Ido (el que va): ilustración, nunca un domiciliario de Pido y Ido.
  function masc(name, h, cls) { return '<img class="masc' + (cls ? ' ' + cls : '') + '" src="' + BASE + 'img/' + name + '.svg" alt="" aria-hidden="true" style="height:' + h + 'px">'; }
  // Logo "P met stip" (2a): kind = 'mark' (green P, light bg) | 'white' (dark bg) | 'icon' (green rounded square)
  function logo(size, kind) {
    kind = kind || 'mark';
    if (kind === 'icon') return '<svg class="logo" width="' + size + '" height="' + size + '" viewBox="0 0 100 100" aria-label="Pido y Ido"><rect width="100" height="100" rx="24" fill="#1F4D3A"/><path d="M38 80V45a18 18 0 1 1 13 17.4" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/><circle cx="62" cy="63" r="7" fill="#FF6B2C"/></svg>';
    return '<svg class="logo" width="' + size + '" height="' + size + '" viewBox="0 0 100 100" aria-label="Pido y Ido"><path d="M36 84V45a20 20 0 1 1 14 19.2" fill="none" stroke="' + (kind === 'white' ? '#fff' : '#1F4D3A') + '" stroke-width="11" stroke-linecap="round"/><circle cx="63" cy="65" r="8" fill="#FF6B2C"/></svg>';
  }
  // w = wanted width in px for the photo service (thumbs small, heroes big; phones are ~2x)
  var PH_OK = {};
  window.PYI_PHOK = function (im) { try { PH_OK[im.getAttribute('src').replace(/&amp;/g, '&')] = 1; } catch (e) {} };
  function photo(src, cls, style, w) {
    if (!w) w = /thumb/.test(cls || '') ? 200 : (style && /width:100%|inset:0/.test(style)) ? 900 : 400;
    // Foto ya cargada antes: se pinta de una vez (sin carga perezosa) y sin el fondo de espera, así no parpadea al volver a dibujar la pantalla.
    var u = src ? imgSrc(src, w) : '', ok = u && PH_OK[u];
    return '<div class="ph ' + (cls || '') + (ok ? ' ph-ok' : '') + '"' + (style ? ' style="' + style + '"' : '') + '>' + (ok ? '' : '<span class="ph-ico">' + ic('fire', 26) + '</span>') + (u ? '<img src="' + esc(u) + '" alt=""' + (ok ? ' class="in" decoding="sync"' : ' loading="lazy" decoding="async" onload="this.classList.add(\'in\');window.PYI_PHOK(this)"') + ' onerror="this.classList.add(\'broken\')">' : '') + '</div>';
  }

  // ---------- Kinds of business ----------
  // Restaurants sell from a menu. Every other kind gets a free order: the customer types a list or sends a photo,
  // and the shop sets the price when it accepts.
  var KINDS = [
    { id: 'restaurante', food: 1, t: 'Restaurante', pl: 'Restaurantes', icon: 'utensils', ex: 'Restaurante El Llanero', sub: 'Almuerzos · Platos típicos' },
    { id: 'comida_rapida', food: 1, t: 'Comida rápida', pl: 'Comida rápida', icon: 'zap', ex: 'Perros Donde Liz', sub: 'Perros · Hamburguesas · Salchipapas' },
    { id: 'asadero', food: 1, t: 'Asadero', pl: 'Asaderos', icon: 'beef', ex: 'Asadero El Llanero', sub: 'Carne a la llanera · Mamona' },
    { id: 'polleria', cat: 1, t: 'Pollería', pl: 'Pollerías', icon: 'drumstick', ex: 'Pollos y Carnes La Granja', sub: 'Pollo · Carnes · Huevos' },
    { id: 'pizzeria', food: 1, t: 'Pizzería', pl: 'Pizzerías', icon: 'utensils', ex: 'Pizzería La Toscana', sub: 'Pizza · Lasaña · Pastas' },
    { id: 'heladeria', food: 1, t: 'Heladería', pl: 'Heladerías', icon: 'cup', ex: 'Heladería Polo Norte', sub: 'Helados · Malteadas · Postres' },
    { id: 'panaderia', food: 1, t: 'Panadería', pl: 'Panaderías', icon: 'utensils', ex: 'Panadería El Trigal', sub: 'Pan · Pandebono · Tortas' },
    { id: 'cafeteria', food: 1, t: 'Cafetería y jugos', pl: 'Cafeterías y jugos', icon: 'cup', ex: 'Jugos La Fruta', sub: 'Jugos · Café · Desayunos' },
    { id: 'pasteleria', food: 1, t: 'Pastelería y repostería', pl: 'Pastelerías', icon: 'cup', ex: 'Pastelería Dulce Tentación', sub: 'Tortas · Postres · Cupcakes' },
    { id: 'comida_tipica', food: 1, t: 'Comida típica', pl: 'Comidas típicas', icon: 'utensils', ex: 'Donde Doña Rosa', sub: 'Mamona · Hayacas · Sancocho' },
    { id: 'comida_otra', food: 1, nofk: 1, t: 'Otra comida', pl: 'Otra comida', icon: 'utensils', ex: 'Mi negocio de comida', sub: 'Escribe qué vendes' },
    { id: 'carniceria', cat: 1, t: 'Carnicería', icon: 'beef', ex: 'Carnes La Res', sub: 'Res · Cerdo · Pollo crudo', ph: 'Ej.:\n2 libras de carne molida\n1 kilo de costilla de cerdo\n1 pollo entero despresado', hint: 'Di cómo lo quieres: molido, en bistec, despresado…' },
    { id: 'fruver', cat: 1, t: 'Fruver', icon: 'basket', ex: 'Fruver La Cosecha', sub: 'Frutas · Verduras · Hierbas' },
    { id: 'drogueria', t: 'Droguería', icon: 'pill', ex: 'Droguería La Salud', sub: 'Medicamentos · Aseo personal · Bebés', ph: 'Ej.:\nAcetaminofén 500 mg x 10\nSuero oral x 2\nPañales etapa 3', hint: '¿Tienes fórmula médica? Mándale la foto. La droguería decide si te lo puede vender. Los medicamentos de control especial no se piden por Pido y Ido.' },
    { id: 'minimercado', t: 'Mercado', icon: 'basket', ex: 'Minimercado El Ahorro', sub: 'Mercado · Aseo · Bebidas', ph: 'Ej.:\nArroz Diana 1 kg\n6 huevos\nLeche Alquería x 2\nPan tajado' },
    { id: 'licorera', t: 'Licorera', icon: 'wine', ex: 'Licorera La 10', sub: 'Cerveza · Aguardiente · Hielo', ph: 'Ej.:\n6 cervezas Águila\nAguardiente Llanero media\n1 bolsa de hielo', hint: 'Solo para mayores de 18 años. Te pueden pedir la cédula al entregar.' },
    { id: 'floristeria', t: 'Floristería', hide: 1, icon: 'flower', ex: 'Floristería Las Rosas', sub: 'Ramos · Arreglos · Detalles', ph: 'Ej.:\nRamo de 12 rosas rojas\nTarjeta: "Feliz cumpleaños, mamá"\nPara las 4 p. m.' },
    { id: 'ferreteria', t: 'Ferretería', hide: 1, icon: 'wrench', ex: 'Ferretería El Tornillo', sub: 'Herramientas · Eléctricos · Plomería', ph: 'Ej.:\nTubo PVC 1/2" x 3 m\n2 codos de 1/2"\nCinta teflón', hint: 'Si no sabes el nombre, mándale una foto de la pieza.' },
    { id: 'otro', t: 'Otro negocio', icon: 'store', ex: 'Ferretería El Tornillo', sub: 'Ferretería, papelería, floristería…', ph: 'Escribe lo que necesitas, uno por línea.' }
  ];
  // Productos por peso o unidad (ver «Productos por peso» más abajo).
  var CAT_KINDS = ['polleria', 'carniceria', 'fruver'];
  // '5' = «Gramos»: el cliente pide el peso que quiera, de 5 en 5 g (en el pedido sale como una línea «Pechuga (750 g)»).
  var MED = [['kg', '1 kg', 1000], ['lb', '1 libra', 500], ['250', '250 g', 250], ['5', '5 g', 5]];
  var G_MAX = 2000; // 2000 × 5 g = 10 kg por línea (igual que 052-productos.sql)
  var PROD_SECS = {
    polleria: [['Pollo', '🐔'], ['Carnes', '🥩'], ['Lácteos', '🧀'], ['Huevos', '🥚'], ['Embutidos', '🌭']],
    carniceria: [['Res', '🥩'], ['Cerdo', '🐖'], ['Pollo', '🐔'], ['Embutidos', '🌭'], ['Huevos', '🥚']],
    fruver: [['Frutas', '🍎'], ['Verduras', '🥕'], ['Hierbas', '🌿'], ['Granos', '🫘'], ['Huevos', '🥚']]
  };
  var PROD_EMO = { Pollo: '🐔', Carnes: '🥩', Res: '🥩', Cerdo: '🐖', 'Lácteos': '🧀', Huevos: '🥚', Embutidos: '🌭', Frutas: '🍎', Verduras: '🥕', Hierbas: '🌿', Granos: '🫘', Pescado: '🐟', Abarrotes: '🛒' };
  // Fotos para elegir tipo de negocio (2026-12-11, opción 3: foto completa con el nombre encima).
  var KIND_FOTO = { restaurante: 37024910, comida_rapida: 3356409, asadero: 31917730, pizzeria: US('1574071318508-1cdbab80d002', 300), heladeria: US('1497034825429-c343d7c6a68f', 300), panaderia: 18545412, cafeteria: US('1546173159-315724a31696', 300), pasteleria: 19651306, comida_tipica: 32655226, comida_otra: 37024910, polleria: 6210933, carniceria: 6896527, fruver: 15484709, drogueria: 15525818, minimercado: 264537, licorera: 15945604, otro: 30741854 };
  function kindFoto(id, w) { var f = KIND_FOTO[id] || KIND_FOTO.otro; return typeof f === 'number' ? PX(f, w || 300) : f; }
  // Elegir tipo de negocio (2026-12-15): pestañas Comidas / Tiendas, 3 fotos grandes y «Otros» con la lista corta.
  // «Otra categoría» = comida_otra (con menú) u otro (tienda); el dueño escribe qué es (o.tipo = {path, val, err}).
  var KIND_TOP = {
    food: [['restaurante', 'Restaurantes'], ['comida_rapida', 'Comidas rápidas'], ['asadero', 'Asaderos y pollo asado']],
    shop: [['minimercado', 'Mercados'], ['drogueria', 'Droguerías'], ['licorera', 'Licoreras']]
  };
  var KIND_MAS = {
    food: [['panaderia', '🥖', 'Panaderías'], ['pasteleria', '🧁', 'Pastelerías y reposterías'], ['heladeria', '🍦', 'Heladerías'], ['cafeteria', '☕', 'Cafeterías y jugos'], ['pizzeria', '🍕', 'Pizzerías'], ['comida_tipica', '🍲', 'Comidas típicas']],
    shop: [['polleria', '🐔', 'Pollerías (pollo crudo)'], ['carniceria', '🥩', 'Carnicerías'], ['fruver', '🥕', 'Fruver'], ['ferreteria', '🔧', 'Ferreterías'], ['floristeria', '💐', 'Floristerías']]
  };
  var TIPO_KINDS = ['otro', 'comida_otra'];
  function needsTipo(k) { return TIPO_KINDS.indexOf(k) >= 0; }
  function kindGroups(cur, action, o) {
    o = o || {};
    var isFood = !!kindOf({ kind: cur }).food, g = (ui.kgTab || {})[action] || (isFood || !cur ? 'food' : 'shop'), otra = g === 'food' ? 'comida_otra' : 'otro';
    var top = KIND_TOP[g], mas = KIND_MAS[g];
    var topOn = top.some(function (t) { return t[0] === cur || (t[2] || []).indexOf(cur) >= 0; });
    var masSel = mas.filter(function (m) { return m[0] === cur; })[0], otraOn = cur === otra;
    var kgo = (ui.kgOpen || {})[action], open = kgo != null ? kgo : !!(masSel || otraOn);
    var h = '<div class="kg" data-cur="' + esc(cur || '') + '" data-act="' + action + '"><div class="kg-tabs" role="tablist">' + [['food', 'utensils', 'Comidas'], ['shop', 'store', 'Tiendas']].map(function (t) {
      return '<button role="tab" class="' + (g === t[0] ? 'on' : '') + '" data-a="kgTab" data-v="' + t[0] + '" data-k="' + action + '" aria-selected="' + (g === t[0]) + '">' + ic(t[1], 17) + t[2] + '</button>';
    }).join('') + '</div>' +
      '<div class="kg-note">' + (g === 'food' ? ic('list', 14) + 'Con menú y precios: el cliente elige tus platos.' : isCatalog({ kind: cur }) ? ic('basket', 14) + 'Con tus productos y su precio por kilo, libra o unidad.' : ic('edit', 14) + 'Pollería, carnicería y fruver: con productos y precio por kilo o libra. Las demás: el cliente te manda su lista.') + '</div>';
    h += '<div class="kg-top">' + top.map(function (t) {
      var on = t[0] === cur || (t[2] || []).indexOf(cur) >= 0;
      return '<button class="kg-card' + (on ? ' on' : '') + '" data-a="' + action + '" data-v="' + (on ? cur : t[0]) + '" aria-pressed="' + on + '"><span class="kg-img"><img src="' + kindFoto(t[0], 300) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"></span><span class="kg-t">' + t[1] + '</span><i class="kf-ck">' + ic('check', 12, { sw: 3.2 }) + '</i></button>';
    }).join('') + '</div>';
    var headT = masSel ? masSel[2] : otraOn ? (String((o.tipo && o.tipo.val) || '').trim() || 'Otra categoría') : 'Otros', headS = masSel || otraOn ? 'Tu categoría' : 'Ver más categorías';
    h += '<div class="kg-mas' + (open ? ' open' : '') + (masSel || otraOn ? ' sel' : '') + '"><button class="kg-head" data-a="kgOpen" data-k="' + action + '" data-v="' + (open ? 0 : 1) + '" aria-expanded="' + open + '"><span class="kg-ico">' + (masSel ? '<em>' + masSel[1] + '</em>' : otraOn ? ic('plus', 20, { sw: 2.6 }) : ic('grid', 20)) + '</span><span class="kg-ht"><b>' + esc(headT) + '</b><small>' + headS + '</small></span>' + (masSel || otraOn ? '<i class="kg-ok">' + ic('check', 12, { sw: 3.2 }) + '</i>' : '') + '<span class="kg-car">' + ic('down', 18) + '</span></button>';
    if (open) {
      h += '<div class="kg-list">' + mas.map(function (m) {
        var on = m[0] === cur;
        return '<button class="kg-row' + (on ? ' on' : '') + '" data-a="' + action + '" data-v="' + m[0] + '" aria-pressed="' + on + '"><em>' + m[1] + '</em><span>' + m[2] + '</span>' + (on ? ic('check', 16, { sw: 3 }) : '') + '</button>';
      }).join('') +
        '<div class="kg-otra' + (otraOn ? ' on' : '') + '"><button class="kg-row" data-a="' + action + '" data-v="' + otra + '" aria-pressed="' + otraOn + '"><em class="kg-plus">' + ic('plus', 15, { sw: 3 }) + '</em><span>Otra categoría</span>' + (otraOn ? ic('check', 16, { sw: 3 }) : '') + '</button>' +
        (otraOn && o.tipo ? '<input class="input' + (o.tipo.err ? ' err' : '') + '" id="tipoOtro" data-m="' + o.tipo.path + '" data-dirty="1" maxlength="40" value="' + esc(o.tipo.val || '') + '" placeholder="' + (g === 'food' ? 'Ej.: Comida china, Mariscos, Arepas' : 'Ej.: Papelería, Óptica, Tienda de ropa') + '">' : '') + '</div></div>';
    }
    return h + '</div></div>';
  }
  // En una hoja (beheer) no hay render(): se vuelve a dibujar solo el bloque, con los data- extra de sus botones.
  function kgRefresh(el) {
    var box = el.closest('.kg');
    if (!box || !box.closest('#sheet-root')) { render(); return; }
    var act = box.dataset.act, ex = box.querySelector('[data-a="' + act + '"]'), t = document.createElement('div');
    t.innerHTML = kindGroups(box.dataset.cur, act);
    if (ex) [].forEach.call(t.querySelectorAll('[data-a="' + act + '"]'), function (b) { for (var k in ex.dataset) if (k !== 'a' && k !== 'v') b.dataset[k] = ex.dataset[k]; });
    box.replaceWith(t.firstChild);
  }
  function kindOf(r) {
    var k = (r && r.kind) || 'restaurante', x = KINDS[KINDS.length - 1];
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i].id === k) { x = KINDS[i]; break; }
    // «Otro negocio»: el dueño (o quien lo sugirió) escribe qué es, por ejemplo «Papelería».
    var t = needsTipo(x.id) && r && String(r.tipo || '').trim();
    if (!t) return x;
    var o = {}; for (var y in x) o[y] = x[y]; o.t = o.pl = t; return o;
  }
  function tipoField(path, val, err) {
    return '<div class="field mt12"><label class="label" for="tipoOtro">¿Qué tipo de negocio es?' + REQ + '</label><input class="input' + (err ? ' err' : '') + '" id="tipoOtro" data-m="' + path + '" data-dirty="1" maxlength="40" value="' + esc(val || '') + '" placeholder="Ej.: Papelería, Óptica, Tienda de ropa"></div>';
  }
  // Secciones del menú (platos, adicionales, bebidas…). Platos viejos sin sección se adivinan por el nombre.
  // El orden es el de una carta: entradas, platos fuertes, combos, adicionales, bebidas, postres. 'Platos' se muestra como «Platos fuertes».
  var SECS = ['Entradas', 'Platos', 'Combos', 'Adicionales', 'Bebidas', 'Postres'];
  var SEC_TXT = { Platos: 'Platos fuertes' };
  var SEC_HINT = { Entradas: 'Para empezar: empanadas, patacones, sopas…', Platos: 'El plato principal: carnes, pollo, pescado…', Combos: 'Plato + bebida, o para compartir', Adicionales: 'Lo que el cliente le agrega a su plato: pollo extra, queso, salsas. Precio 0 = gratis. Salen al abrir cada plato.', Bebidas: 'Jugos, gaseosas, cerveza, café…', Postres: 'Tortas, helados, flan…' };
  function secTxt(x) { return SEC_TXT[x] || x; }
  function secOf(d) {
    if (d.sec && SECS.indexOf(d.sec) >= 0) return d.sec;
    if (d.sec && String(d.sec).trim()) return String(d.sec).trim(); // sección propia del negocio
    var n = String(d.name || '').toLowerCase();
    if (/jugo|gaseosa|limonada|cerveza|agua |agua$|bebida|coca|pony|malteada|caf[eé]|tinto|t[eé] |avena|chicha|refresco|batido|milo/.test(n)) return 'Bebidas';
    if (/postre|helado|torta|flan|brownie|tres leches|arroz con leche|cuajada con/.test(n)) return 'Postres';
    if (/adicional|porci[oó]n de|extra |salsa|^papas$/.test(n)) return 'Adicionales';
    if (/combo/.test(n)) return 'Combos';
    return 'Platos';
  }
  // Secciones propias (2026-12-09): el negocio crea las que quiera (Hamburguesas, Perros…). Van después de Platos fuertes.
  function customSecs(dishes, extra) {
    var out = [];
    (dishes || []).map(function (d) { return d && d.sec; }).concat(extra || []).forEach(function (x) { x = String(x || '').trim(); if (x && SECS.indexOf(x) < 0 && out.indexOf(x) < 0) out.push(x); });
    return out;
  }
  function allSecs(dishes, extra) { return SECS.slice(0, 2).concat(customSecs(dishes, extra), SECS.slice(2)); }
  function secChips(cur, action, did) {
    var r = R(S.restId), list = allSecs(r && r.dishes, (ui.newSecs || []).concat(cur ? [cur] : []));
    return list.map(function (x) { return '<button class="chip sm' + (x === cur ? ' on' : '') + '" data-a="' + action + '" data-v="' + esc(x) + '"' + (did ? ' data-d="' + esc(did) + '"' : '') + '>' + esc(secTxt(x)) + '</button>'; }).join('') +
      '<button class="chip sm chip-new" data-a="secNew" data-act="' + action + '"' + (did ? ' data-d="' + esc(did) + '"' : '') + '>' + ic('plus', 12, { sw: 3 }) + 'Nueva sección</button>';
  }
  // Ingredientes y alérgenos por plato (todo opcional). Se guardan dentro del plato:
  // d.ing (texto), d.alg (lista de claves; [] = «ninguno de estos»; sin campo = no lo dijo).
  // El cliente marca sus alergias (S.avoid) y los platos que las tienen salen avisados en el menú.
  var ALG = [['gluten', 'Gluten', 'trigo, cebada, avena'], ['leche', 'Lácteos', 'leche, queso, crema'], ['huevo', 'Huevo'], ['mani', 'Maní'], ['nueces', 'Nueces', 'almendra, marañón…'], ['soya', 'Soya'], ['pescado', 'Pescado'], ['mariscos', 'Mariscos', 'camarón, langostino…'], ['ajonjoli', 'Ajonjolí'], ['sulfitos', 'Sulfitos', 'vino, frutas secas']];
  function algName(k) { var a = ALG.filter(function (x) { return x[0] === k; })[0]; return a ? a[1] : k; }
  function algKnown(d) { return Array.isArray(d.alg); }
  function algHit(d) { var av = S.avoid || []; return algKnown(d) ? d.alg.filter(function (k) { return av.indexOf(k) >= 0; }) : []; }
  function listTxt(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
  function menuSecs(dishes) { return allSecs(dishes).map(function (s) { return { t: secTxt(s), list: dishes.filter(function (d) { return secOf(d) === s; }) }; }).filter(function (x) { return x.list.length; }); }
  // Con menú (platos con precio): restaurante y pollería. Los demás reciben una lista escrita y ponen el precio.
  // Con platos o productos (no lista libre): comida (menú) y pollería / carnicería / fruver (productos por peso o unidad).
  var MENU_KINDS = KINDS.filter(function (k) { return k.food || k.cat; }).map(function (k) { return k.id; });
  function isShop(r) { return !!r && !!r.kind && MENU_KINDS.indexOf(r.kind) < 0; }
  // Pasos 021-negocios.sql: tipos nuevos y logo. Sin ese paso se guardan como antes.
  var OLD_KIND = { polleria: 'restaurante', carniceria: 'otro', comida_rapida: 'restaurante', asadero: 'restaurante', pizzeria: 'restaurante', heladeria: 'restaurante', panaderia: 'restaurante', cafeteria: 'restaurante', pasteleria: 'restaurante', comida_tipica: 'restaurante', comida_otra: 'restaurante' };
  function abreDe(r) { return (r && r.abre) || (enTiendas(r) ? '08:00' : '11:00'); }
  function cierraDe(r) { return (r && r.cierra) || (enTiendas(r) ? '20:00' : '21:00'); }
  // ---------- Horario por día (r.horario = 7 días desde el domingo; cada día ['11:00','21:00'] o null = cerrado) ----------
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function dowCo(t) { return new Date(t - CO_OFF).getUTCDay(); }
  function minCo(t) { var d = new Date(t - CO_OFF); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
  function diaHoras(r, dow) { return r && r.horario ? (r.horario[dow] || null) : [abreDe(r), cierraDe(r)]; }
  function rangoTxt(d) { return d ? hmTxt(d[0]) + ' – ' + hmTxt(d[1]) : 'Cerrado'; }
  function horarioTxt(r, dow) { var d = diaHoras(r, dow == null ? dowCo(now()) : dow); return d ? rangoTxt(d) : 'cerrado ese día'; }
  // Dentro del horario ahora (sin horario puesto: siempre, como antes, solo cuenta el botón Abierto/Cerrado).
  function enHorario(r, t) { if (cerradoHoy(r, t)) return false; if (!r || !r.horario) return true; var d = diaHoras(r, dowCo(t)), m = minCo(t); return !!d && m >= hm(d[0]) && m < hm(d[1]); }
  function abierto(r) { return !!r && !!S.open[r.id] && !enPausa(r) && enHorario(r, now()); }
  // Próxima vez que abre (hoy más tarde, mañana, o el día que toque), o null.
  function proxAbre(r) {
    if (!r || !r.horario) return null;
    for (var k = 0; k < 8; k++) {
      var day = coDay(now()) + k, d = diaHoras(r, new Date(day * 86400000).getUTCDay());
      if (d) { var t = day * 86400000 + CO_OFF + hm(d[0]) * 60000; if (t > now()) return t; }
    }
    return null;
  }
  // Lo que ve el cliente: "Abierto hasta las 9:00 p. m." / "Cerrado · abre mañana a las 11:00 a. m."
  function estadoTxt(r) {
    if (S.open[r.id] && enPausa(r)) return 'En pausa · vuelve a las ' + hora(r.pausaHasta);
    if (S.open[r.id] && cerradoHoy(r, now())) return 'Cerrado hoy';
    if (!r.horario) return abierto(r) ? 'Abierto' : 'Cerrado ahora';
    if (abierto(r)) return 'Abierto hasta ' + (hm(diaHoras(r, dowCo(now()))[1]) >= 13 * 60 ? 'las ' : 'la ') + hmTxt(diaHoras(r, dowCo(now()))[1]);
    var t = S.open[r.id] ? proxAbre(r) : null;
    return t ? 'Cerrado · abre ' + cuandoCo(t) : 'Cerrado ahora';
  }
  function punto(t) { return /\.$/.test(t) ? t : t + '.'; }
  // Semana completa, empezando el lunes, para mostrar en la página del negocio.
  function semanaHtml(r) {
    var hoy = dowCo(now());
    return '<div class="hor-week">' + [1, 2, 3, 4, 5, 6, 0].map(function (i) {
      return '<div class="row between' + (i === hoy ? ' b' : '') + '"><span>' + capi(DIAS[i]) + (i === hoy ? ' (hoy)' : '') + '</span><span' + (diaHoras(r, i) ? '' : ' class="muted"') + '>' + rangoTxt(diaHoras(r, i)) + '</span></div>';
    }).join('') + '</div>';
  }
  // Línea de horario en la página del negocio; con horario por día se abre la semana completa.
  function horarioLine(r) {
    if (r.horario) return '<details class="hor-line mt8"><summary class="xs row" style="gap:5px"><span class="' + (abierto(r) ? 'open-line' : 'muted') + ' row" style="gap:5px">' + ic('clock', 13) + estadoTxt(r) + '</span><span class="muted">· Ver horario</span>' + ic('down', 13) + '</summary>' + semanaHtml(r) + '</details>';
    return progOn() ? '<div class="xs muted mt8 row" style="gap:5px">' + ic('clock', 13) + 'Horario: ' + horarioTxt(r) + '</div>' : '';
  }
  // Horas para programar: cada 30 min, desde 30 min después de abrir hasta la hora de cerrar de ese día, y al menos 1 hora desde ahora.
  function slotsDe(r, dayOff) {
    var day = coDay(now()) + dayOff, base = day * 86400000 + CO_OFF, out = [], min = now() + 60 * 60000;
    var d = diaHoras(r, new Date(day * 86400000).getUTCDay());
    if (!d) return out;
    for (var m = Math.ceil((hm(d[0]) + 30) / 30) * 30; m <= hm(d[1]); m += 30) { var t = base + m * 60000; if (t >= min) out.push(t); }
    return out;
  }
  // Programar solo cuando la base de datos ya tiene el paso 009-programar.sql (si no, el pedido saldría como "lo antes posible").
  function progOn() { return !ONLINE || RESTAURANTS.some(function (r) { return r.progOk; }); }
  function wantsLater(r) { return progOn() && (!abierto(r) || !!S.co.later); }
  function progTag(o) { return o.scheduledFor && ['recibido', 'preparando', 'listo'].indexOf(o.status) >= 0 ? '<span class="badge prog">' + ic('clock', 12, { sw: 2.4 }) + capi(cuandoCo(o.scheduledFor)) + '</span>' : ''; }
  function bizWord(r) { return isShop(r) ? 'la tienda' : 'el restaurante'; }
  // Cover for a business: its photo, or (shops without a photo yet) a branded tile with the kind's icon.
  function cover(r, cls, style, w) {
    if (r && r.logo && /thumb/.test(cls || '')) return photo(r.logo, cls + ' logo-ph', style, w);
    if (r && r.img) return photo(r.img, cls, style, w);
    var k = kindOf(r), big = /thumb/.test(cls || '') ? 20 : 44;
    return '<div class="ph kt kt-' + k.id + ' ' + (cls || '') + '"' + (style ? ' style="' + style + '"' : '') + '><span class="kt-ico">' + ic(k.icon, big, { sw: 1.6 }) + '</span></div>';
  }

  // ---------- Seed data ----------
  // Demo: foto de Pexels (licencia libre) y logo de ejemplo (iniciales sobre un color).
  var P = PX;
  function LG(t, bg, fg) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="' + bg + '"/><circle cx="100" cy="100" r="80" fill="none" stroke="' + fg + '" stroke-opacity=".35" stroke-width="5"/><text x="100" y="100" dy=".35em" text-anchor="middle" font-family="Poppins,Arial,Helvetica,sans-serif" font-weight="700" font-size="' + (t.length > 1 ? 66 : 84) + '" fill="' + fg + '">' + t + '</text></svg>');
  }
  // Demo: un producto por peso o unidad (ver prodBuild).
  function PD(id, sec, name, desc, pv, img) { if (pv.kg && pv.med.indexOf('5') < 0) pv.med = pv.med.concat(['5']); var b = prodBuild(pv), d = { id: id, sec: sec, name: name, desc: desc, pv: pv, price: b.price, img: P(img, 600) }; if (b.opts.length) d.opts = b.opts; return d; }
  var RESTAURANTS = [
    { id: 'llanero', kind: 'asadero', name: 'Asadero El Llanero', short: 'El Llanero', img: IMG.asado, rating: 4.7, count: 86, eta: '25–35 min', pickup: '15 min', min: 15000, fee: 0,
      cats: ['Asados', 'Empanadas', 'Arepas', 'Jugos'], sub: 'Carne a la llanera · Pollo asado', address: 'Calle 10 # 8-24, El Centro', phone: '3100000001', nequi: '310 000 0001', davi: '311 000 0001', pagos: ['nequi', 'davi'], promo: { tipo: 'pct', valor: 10, min: 30000 },
      dishes: [
        { id: 'carne', name: 'Carne a la llanera', desc: '300 g a la brasa, yuca, papa y ají', price: 28000, img: IMG.carne, top: true, opts: [{ t: 'Término', ch: [{ n: 'Término medio', p: 0 }, { n: 'Tres cuartos', p: 0 }, { n: 'Bien asada', p: 0 }] }, { t: 'Acompañante', ch: [{ n: 'Yuca', p: 0 }, { n: 'Papa salada', p: 0 }, { n: 'Arroz', p: 0 }] }] },
        { id: 'pollo', name: 'Medio pollo asado', desc: 'Con arepa, papa salada y guacamole', price: 22000, img: IMG.pollo },
        { id: 'emp', name: 'Empanadas llaneras x3', desc: 'De carne, con ají de la casa', price: 9000, img: IMG.emp },
        { id: 'arepa', name: 'Arepa con queso', desc: 'Asada en budare, queso costeño', price: 6000, img: IMG.arepa },
        { id: 'jugo', name: 'Jugo de maracuyá', desc: 'En agua o en leche, 16 oz', price: 5000, img: IMG.jugo }
      ] },
    { id: 'plaza', kind: 'pizzeria', name: 'Pizzería La Plaza', short: 'La Plaza', img: IMG.pizza2, rating: 4.6, count: 112, eta: '30–40 min', pickup: '20 min', min: 20000, fee: 3000,
      cats: ['Pizza', 'Hamburguesas', 'Jugos'], sub: 'Pizza · Lasaña · Hamburguesas', address: 'Carrera 9 # 11-05, Parque principal', phone: '3100000002', nequi: '310 000 0002', pagos: ['nequi'], zonas: [{ n: 'El Centro', fee: 2000 }, { n: 'Barrio Nuevo', fee: 3000 }, { n: 'La Esperanza', fee: 4000 }],
      dishes: [
        { id: 'pcarnes', name: 'Pizza de carnes mediana', desc: '8 porciones: jamón, salami, pollo y tocineta', price: 32000, img: IMG.pizza, top: true },
        { id: 'phawa', name: 'Pizza hawaiana personal', desc: 'Jamón, piña y mucho queso', price: 16000, img: IMG.pizza2 },
        { id: 'burger', name: 'Hamburguesa de la casa', desc: 'Carne 150 g, queso, tocineta y papas', price: 18000, img: IMG.burger },
        { id: 'lasana', name: 'Lasaña de pollo', desc: 'Con pan de ajo', price: 19000, img: IMG.pizza },
        { id: 'jugo', name: 'Jugo de maracuyá', desc: 'En agua, 16 oz', price: 5000, img: IMG.jugo }
      ] },
    { id: 'rosa', name: 'Piqueteadero Doña Rosa', short: 'Doña Rosa', img: IMG.pincho, rating: 4.8, count: 54, eta: '20–30 min', pickup: '10 min', min: 12000, fee: 0,
      cats: ['Asados', 'Empanadas', 'Arepas'], sub: 'Picadas · Chorizo · Pinchos', address: 'Calle 8 # 6-40, Barrio Libertadores', phone: '3100000003', nequi: '310 000 0003',
      // Demo del horario por día: abre por la tarde; los lunes no abre.
      horario: [['12:00', '22:00'], null, ['16:00', '23:00'], ['16:00', '23:00'], ['16:00', '23:00'], ['16:00', '23:30'], ['12:00', '23:30']],
      dishes: [
        { id: 'picada', name: 'Picada para dos', desc: 'Carne, chorizo, morcilla, papa criolla y arepa', price: 38000, img: IMG.pincho, top: true },
        { id: 'pincho', name: 'Pincho de res', desc: 'Con papa salada y ají', price: 9000, img: IMG.carne },
        { id: 'chorizo', name: 'Chorizo con arepa', desc: 'Chorizo santarrosano y arepa asada', price: 8000, img: IMG.arepa },
        { id: 'emp', name: 'Empanadas x3', desc: 'De pipián o de carne', price: 7500, img: IMG.emp },
        { id: 'jugo', name: 'Jugo de maracuyá', desc: 'En agua o en leche', price: 5000, img: IMG.jugo }
      ] },
    { id: 'salud', kind: 'drogueria', name: 'Droguería La Salud', short: 'La Salud', img: P(9629685, 900), logo: LG('LS', '#0E7490', '#FFFFFF'), rating: 4.9, count: 23, eta: '20–30 min', pickup: '10 min', min: 0, fee: 2000,
      cats: [], sub: 'Medicamentos · Aseo personal · Bebés', address: 'Calle 9 # 7-15, El Centro', phone: '3100000004', nequi: '310 000 0004', dishes: [] },
    // ---- Más negocios de demo (nombres inventados; no son negocios reales de Villanueva) ----
    { id: 'sazon', name: 'La Sazón de Doña Inés', short: 'Doña Inés', img: P(37024910, 900), logo: LG('DI', '#7A3E1D', '#FFE7C2'), rating: 4.8, count: 203, eta: '25–35 min', pickup: '15 min', min: 15000, fee: 2000,
      cats: ['Almuerzos', 'Comida típica', 'Pescado'], sub: 'Comida típica · Almuerzo del día', address: 'Calle 11 # 9-18, El Centro', phone: '3100000005', nequi: '310 000 0005',
      horario: [['08:00', '16:00'], ['07:00', '16:00'], ['07:00', '16:00'], ['07:00', '16:00'], ['07:00', '16:00'], ['07:00', '16:00'], ['07:00', '16:00']],
      dishes: [
        { id: 'corriente', sec: 'Platos', name: 'Almuerzo del día', desc: 'Sopa, arroz, principio, carne o pollo, ensalada y jugo', price: 15000, img: P(37039789), top: true },
        { id: 'bandeja', sec: 'Platos', name: 'Bandeja paisa', desc: 'Frijoles, arroz, carne molida, chicharrón, huevo, chorizo, maduro y arepa', price: 26000, img: P(37024910) },
        { id: 'ajiaco', sec: 'Platos', name: 'Ajiaco con pollo', desc: 'Con mazorca, alcaparras, crema de leche, arroz y aguacate', price: 22000, img: P(37039787) },
        { id: 'sancocho', sec: 'Platos', name: 'Sancocho de gallina', desc: 'Presa de gallina criolla, yuca, plátano y mazorca. Con arroz', price: 24000, img: P(32655226) },
        { id: 'mojarra', sec: 'Platos', name: 'Mojarra frita', desc: 'Con patacón, arroz de coco y ensalada', price: 28000, img: P(37039789) },
        { id: 'tamal', sec: 'Entradas', name: 'Tamal llanero', desc: 'Envuelto en hoja de plátano, con pollo y cerdo', price: 9000, img: P(14179987) },
        { id: 'maduro', sec: 'Adicionales', name: 'Porción de maduro', desc: 'Plátano maduro frito', price: 3000, img: P(27556971) },
        { id: 'limonada', sec: 'Bebidas', name: 'Limonada natural', desc: '16 oz, bien fría', price: 4000, img: P(33107433) }
      ] },
    { id: 'crispy', kind: 'asadero', name: 'Pollos Crispy del Llano', short: 'Pollos Crispy', img: P(38644468, 900), logo: LG('PC', '#D62828', '#FFD23F'), rating: 4.6, count: 318, eta: '20–30 min', pickup: '10 min', min: 12000, fee: 0,
      cats: ['Pollo', 'Comida rápida'], sub: 'Pollo broaster · Pollo asado · Alitas', address: 'Carrera 10 # 12-40, Barrio Los Libertadores', phone: '3100000006', nequi: '310 000 0006',
      horario: [['11:00', '22:00'], ['11:00', '22:00'], ['11:00', '22:00'], ['11:00', '22:00'], ['11:00', '22:00'], ['11:00', '23:00'], ['11:00', '23:00']],
      dishes: [
        { id: 'combo4', sec: 'Combos', name: 'Combo familiar', desc: '8 presas de broaster, papa francesa grande, ensalada y gaseosa 1,5 L', price: 54000, img: P(38644468), top: true },
        { id: 'combo1', sec: 'Combos', name: 'Combo personal', desc: '2 presas, papa francesa, arepa y gaseosa personal', price: 17000, img: P(33254639) },
        { id: 'asado', sec: 'Platos', name: 'Pollo asado entero', desc: 'Con papa salada, arepa y guacamole', price: 38000, img: P(13458086) },
        { id: 'alitas', sec: 'Platos', name: 'Alitas BBQ x10', desc: 'Con papa francesa y salsa de la casa', price: 25000, img: P(38366578) },
        { id: 'salchi', sec: 'Platos', name: 'Salchipapa especial', desc: 'Salchicha, papa, queso gratinado, pollo desmechado y salsas', price: 16000, img: P(31533631) },
        { id: 'papa', sec: 'Adicionales', name: 'Porción de papa francesa', desc: 'Grande, para compartir', price: 6000, img: P(29150162) },
        { id: 'gaseosa', sec: 'Bebidas', name: 'Gaseosa 1,5 L', desc: 'Coca-Cola, Postobón o Colombiana', price: 7000, img: P(7414290) }
      ] },
    { id: 'parque', kind: 'comida_rapida', name: 'Hamburguesería del Parque', short: 'Del Parque', img: P(36869509, 900), logo: LG('HP', '#1F1F1F', '#FF8A3D'), rating: 4.7, count: 241, eta: '25–40 min', pickup: '15 min', min: 15000, fee: 2500,
      cats: ['Hamburguesas', 'Comida rápida'], sub: 'Hamburguesas · Perros · Salchipapas', address: 'Carrera 9 # 10-12, frente al parque principal', phone: '3100000007', nequi: '310 000 0007',
      horario: [['11:00', '23:30'], ['11:00', '22:00'], ['11:00', '23:00'], ['11:00', '23:00'], ['11:00', '23:00'], ['11:00', '23:30'], ['11:00', '23:30']],
      dishes: [
        { id: 'doble', sec: 'Platos', name: 'Hamburguesa doble carne', desc: '2 carnes de 150 g, doble queso, tocineta, cebolla caramelizada y papas', price: 26000, img: P(36869509), top: true },
        { id: 'clasica', sec: 'Platos', name: 'Hamburguesa clásica', desc: 'Carne 150 g, queso, lechuga, tomate y papas', price: 17000, img: P(4109233) },
        { id: 'perro', sec: 'Platos', name: 'Perro caliente gratinado', desc: 'Salchicha americana, queso, ripio de papa y salsas', price: 12000, img: P(29476591) },
        { id: 'salchi', sec: 'Platos', name: 'Salchipapa para dos', desc: 'Papa, salchicha, maíz tierno, queso y huevos de codorniz', price: 22000, img: P(31533630) },
        { id: 'combo', sec: 'Combos', name: 'Combo pareja', desc: '2 hamburguesas clásicas, papas grandes y 2 gaseosas', price: 38000, img: P(4109233) },
        { id: 'queso', sec: 'Adicionales', name: 'Queso extra', desc: 'Tajada de queso cheddar', price: 2500, img: '' },
        { id: 'tocineta', sec: 'Adicionales', name: 'Tocineta extra', desc: '2 tiras', price: 3500, img: '' },
        { id: 'malteada', sec: 'Bebidas', name: 'Malteada de vainilla', desc: '16 oz con crema', price: 9000, img: P(6463660) }
      ] },
    { id: 'wok', name: 'Wok Dragón de Oro', short: 'Dragón de Oro', img: P(37173662, 900), logo: LG('DO', '#B3121D', '#F7C948'), rating: 4.5, count: 132, eta: '30–45 min', pickup: '20 min', min: 18000, fee: 3000,
      cats: ['China', 'Comida rápida'], sub: 'Comida china · Arroz frito · Chow mein', address: 'Calle 12 # 8-55, El Centro', phone: '3100000008', nequi: '310 000 0008',
      horario: [['11:00', '21:30'], ['11:00', '21:30'], ['11:00', '21:30'], ['11:00', '21:30'], ['11:00', '21:30'], ['11:00', '22:30'], ['11:00', '22:30']],
      dishes: [
        { id: 'esp', sec: 'Platos', name: 'Arroz especial de la casa', desc: 'Arroz frito con camarón, pollo, cerdo y raíces chinas', price: 24000, img: P(37173662), top: true },
        { id: 'res', sec: 'Platos', name: 'Arroz frito con res', desc: 'Porción para una persona, con papas a la francesa', price: 19000, img: P(35228295) },
        { id: 'pollo', sec: 'Platos', name: 'Arroz frito con pollo', desc: 'Porción para una persona, con papas a la francesa', price: 17000, img: P(40262815) },
        { id: 'chowmein', sec: 'Platos', name: 'Chow mein de pollo', desc: 'Fideos salteados al wok con verduras', price: 20000, img: P(28895969) },
        { id: 'combo', sec: 'Combos', name: 'Combo para dos', desc: 'Arroz especial grande, 4 lumpias y 2 gaseosas', price: 45000, img: P(34683317) },
        { id: 'limonada', sec: 'Bebidas', name: 'Limonada de coco', desc: '16 oz', price: 7000, img: P(27551844) }
      ] },
    { id: 'nori', name: 'Nori Sushi & Bowls', short: 'Nori Sushi', img: P(34313381, 900), logo: LG('N', '#111827', '#F4F1EA'), rating: 4.7, count: 88, eta: '35–50 min', pickup: '25 min', min: 25000, fee: 3500,
      cats: ['Saludable', 'Mariscos'], sub: 'Sushi · Poke · Ramen', address: 'Carrera 8 # 13-20, Barrio Villa del Prado', phone: '3100000009', nequi: '310 000 0009',
      horario: [['12:00', '21:00'], null, ['12:00', '22:00'], ['12:00', '22:00'], ['12:00', '22:00'], ['12:00', '23:00'], ['12:00', '23:00']],
      dishes: [
        { id: 'llanero', sec: 'Platos', name: 'Rollo Llanero', desc: '10 piezas: carne a la parrilla, maduro, queso crema y salsa de ají', price: 32000, img: P(34313381), top: true },
        { id: 'hot', sec: 'Platos', name: 'Hot roll de salmón', desc: '10 piezas apanadas con salsa anguila', price: 34000, img: P(11064614) },
        { id: 'mixto', sec: 'Combos', name: 'Bandeja para compartir', desc: '30 piezas surtidas, salsa soya y jengibre', price: 85000, img: P(1028429) },
        { id: 'poke', sec: 'Platos', name: 'Poke de atún', desc: 'Arroz, atún, aguacate, mango, pepino y ajonjolí', price: 29000, img: P(4828100) },
        { id: 'ramen', sec: 'Platos', name: 'Ramen de cerdo', desc: 'Caldo de la casa, fideos, huevo y cebollín', price: 30000, img: P(31393431) },
        { id: 'te', sec: 'Bebidas', name: 'Té frío de limón', desc: '16 oz', price: 6000, img: P(16976656) }
      ] },
    { id: 'charro', kind: 'comida_rapida', name: 'Taquería El Charro', short: 'El Charro', img: P(28558349, 900), logo: LG('EC', '#0F7B52', '#FFF3D6'), rating: 4.5, count: 76, eta: '25–35 min', pickup: '15 min', min: 15000, fee: 2500,
      cats: ['Mexicana', 'Comida rápida'], sub: 'Tacos · Burritos · Nachos', address: 'Calle 10 # 11-03, Barrio San Agustín', phone: '3100000010', nequi: '310 000 0010',
      horario: [['12:00', '22:00'], ['12:00', '22:00'], ['12:00', '22:00'], ['12:00', '22:00'], ['12:00', '22:00'], ['12:00', '23:30'], ['12:00', '23:30']],
      dishes: [
        { id: 'tacos', sec: 'Platos', name: 'Tacos al pastor x3', desc: 'Cerdo marinado, piña, cebolla y cilantro', price: 18000, img: P(28558349), top: true },
        { id: 'burrito', sec: 'Platos', name: 'Burrito de res', desc: 'Carne, frijol, arroz, queso y pico de gallo', price: 20000, img: P(18330013) },
        { id: 'quesa', sec: 'Platos', name: 'Quesadilla de pollo', desc: 'Con guacamole y crema agria', price: 17000, img: P(32351725) },
        { id: 'nachos', sec: 'Entradas', name: 'Nachos supremos', desc: 'Carne, queso fundido, guacamole y jalapeños', price: 22000, img: P(29851128) },
        { id: 'guaca', sec: 'Adicionales', name: 'Guacamole extra', desc: 'Porción pequeña', price: 4000, img: '' },
        { id: 'jamaica', sec: 'Bebidas', name: 'Agua de jamaica', desc: '16 oz', price: 5000, img: P(39798571) }
      ] },
    { id: 'upia', name: 'Pescadería El Upía', short: 'El Upía', img: P(8250340, 900), logo: LG('EU', '#0B5C8A', '#D9F1FF'), rating: 4.6, count: 97, eta: '30–40 min', pickup: '20 min', min: 20000, fee: 2000,
      cats: ['Pescado', 'Mariscos', 'Almuerzos'], sub: 'Cachama · Mojarra · Ceviche', address: 'Vía a Barranca de Upía, km 1', phone: '3100000011', nequi: '310 000 0011',
      horario: [['10:00', '18:00'], ['10:00', '17:00'], ['10:00', '17:00'], ['10:00', '17:00'], ['10:00', '17:00'], ['10:00', '20:00'], ['10:00', '20:00']],
      dishes: [
        { id: 'cachama', sec: 'Platos', name: 'Cachama a la plancha', desc: 'Con arroz con coco, patacón y ensalada', price: 30000, img: P(8250340), top: true },
        { id: 'mojarra', sec: 'Platos', name: 'Mojarra frita grande', desc: 'Con patacón, arroz y limón', price: 32000, img: P(37039789) },
        { id: 'ceviche', sec: 'Entradas', name: 'Ceviche de camarón', desc: 'Con galletas de soda y aguacate', price: 22000, img: P(39320143) },
        { id: 'cazuela', sec: 'Platos', name: 'Cazuela de mariscos', desc: 'Camarón, calamar y pescado en salsa de coco', price: 38000, img: P(29168410) },
        { id: 'patacon', sec: 'Adicionales', name: 'Patacón extra', desc: '2 unidades', price: 3000, img: '' },
        { id: 'jugo', sec: 'Bebidas', name: 'Jugo de lulo', desc: 'En agua o en leche, 16 oz', price: 5000, img: P(30900665) }
      ] },
    { id: 'trigo', kind: 'panaderia', name: 'Panadería Trigo Dorado', short: 'Trigo Dorado', img: P(30403209, 900), logo: LG('TD', '#C8892B', '#FFF8EC'), rating: 4.9, count: 276, eta: '15–25 min', pickup: '10 min', min: 8000, fee: 1500,
      cats: ['Panadería'], sub: 'Pan · Pandebono · Tortas', address: 'Calle 9 # 8-30, El Centro', phone: '3100000012', nequi: '310 000 0012',
      horario: [['06:00', '20:00'], ['05:30', '20:30'], ['05:30', '20:30'], ['05:30', '20:30'], ['05:30', '20:30'], ['05:30', '21:00'], ['05:30', '21:00']],
      dishes: [
        { id: 'pandebono', sec: 'Entradas', name: 'Pandebonos x6', desc: 'Recién horneados, con queso costeño', price: 7200, img: P(18545412), top: true },
        { id: 'bunuelos', sec: 'Entradas', name: 'Buñuelos x6', desc: 'Calienticos', price: 7200, img: P(37178844) },
        { id: 'croissant', sec: 'Entradas', name: 'Croissant de jamón y queso', desc: 'Hojaldre de mantequilla', price: 5500, img: P(30403209) },
        { id: 'pan', sec: 'Platos', name: 'Pan francés grande', desc: 'Para el desayuno de la familia', price: 6000, img: P(7543099) },
        { id: 'desayuno', sec: 'Combos', name: 'Desayuno completo', desc: 'Huevos al gusto, arepa, queso, pandebono y chocolate', price: 14000, img: P(37025259) },
        { id: 'torta', sec: 'Postres', name: 'Torta de tres leches', desc: 'Porción', price: 6500, img: P(19651306) },
        { id: 'chocolate', sec: 'Bebidas', name: 'Chocolate caliente', desc: 'En leche, con queso', price: 4500, img: P(35210027) },
        { id: 'tinto', sec: 'Bebidas', name: 'Tinto', desc: 'Café de Colombia', price: 1500, img: P(459489) }
      ] },
    { id: 'verde', kind: 'cafeteria', name: 'Verde Natural', short: 'Verde Natural', img: P(38972076, 900), logo: LG('VN', '#2F7D4A', '#E8F7EC'), rating: 4.8, count: 64, eta: '20–30 min', pickup: '10 min', min: 15000, fee: 2000,
      cats: ['Saludable', 'Jugos'], sub: 'Bowls · Ensaladas · Jugos naturales', address: 'Carrera 11 # 9-07, Barrio La Esperanza', phone: '3100000013', nequi: '310 000 0013',
      horario: [['08:00', '15:00'], ['07:00', '19:00'], ['07:00', '19:00'], ['07:00', '19:00'], ['07:00', '19:00'], ['07:00', '19:00'], ['08:00', '17:00']],
      dishes: [
        { id: 'bowl', sec: 'Platos', name: 'Bowl de pollo', desc: 'Quinua, pollo a la plancha, aguacate, garbanzos y vegetales', price: 24000, img: P(38972076), top: true },
        { id: 'ensalada', sec: 'Platos', name: 'Ensalada César con pollo', desc: 'Lechuga, crutones, parmesano y aderezo César', price: 21000, img: P(4958946) },
        { id: 'wrap', sec: 'Platos', name: 'Wrap de pollo', desc: 'Tortilla integral, pollo, vegetales y salsa de yogur', price: 18000, img: P(29306505) },
        { id: 'acai', sec: 'Postres', name: 'Bowl de frutas con granola', desc: 'Banano, fresa, mango, yogur y miel', price: 15000, img: P(4099231) },
        { id: 'frutas', sec: 'Postres', name: 'Ensalada de frutas', desc: 'Con queso rallado y helado', price: 12000, img: P(38280506) },
        { id: 'verde', sec: 'Bebidas', name: 'Jugo verde', desc: 'Piña, pepino, apio y hierbabuena', price: 8000, img: P(17612823) }
      ] },
    { id: 'cocofrio', kind: 'heladeria', name: 'Heladería Coco Frío', short: 'Coco Frío', img: P(9227980, 900), logo: LG('CF', '#E5487A', '#FFF0F5'), rating: 4.8, count: 155, eta: '15–25 min', pickup: '10 min', min: 10000, fee: 2000,
      cats: ['Postres'], sub: 'Helados · Malteadas · Waffles', address: 'Carrera 9 # 10-40, Parque principal', phone: '3100000014', nequi: '310 000 0014',
      horario: [['10:00', '22:00'], ['10:00', '21:00'], ['10:00', '21:00'], ['10:00', '21:00'], ['10:00', '21:00'], ['10:00', '22:00'], ['10:00', '22:00']],
      dishes: [
        { id: 'copa', sec: 'Postres', name: 'Copa de 3 bolas', desc: 'Sabores a elegir, con salsa y galleta', price: 11000, img: P(9227980), top: true },
        { id: 'waffle', sec: 'Postres', name: 'Waffle con helado y fresas', desc: 'Con arequipe o Nutella', price: 15000, img: P(36999587) },
        { id: 'crepe', sec: 'Postres', name: 'Crepe de Nutella y banano', desc: 'Con helado de vainilla', price: 14000, img: P(39083062) },
        { id: 'brownie', sec: 'Postres', name: 'Brownie con helado', desc: 'Tibio, con salsa de chocolate', price: 12000, img: P(4597835) },
        { id: 'malteada', sec: 'Bebidas', name: 'Malteada de fresa', desc: '16 oz con crema chantilly', price: 10000, img: P(6463660) }
      ] },
    { id: 'esquina', name: 'Arepas La Esquina', short: 'La Esquina', img: P(29465172, 900), logo: LG('AE', '#F2B705', '#3A2A00'), rating: 4.7, count: 189, eta: '20–30 min', pickup: '10 min', min: 10000, fee: 1500,
      cats: ['Arepas', 'Empanadas', 'Comida típica'], sub: 'Arepas rellenas · Empanadas · Desayunos', address: 'Calle 13 # 10-02, Barrio El Progreso', phone: '3100000015', nequi: '310 000 0015',
      horario: [['06:00', '13:00'], ['06:00', '12:00'], ['06:00', '12:00'], ['06:00', '12:00'], ['06:00', '12:00'], ['06:00', '12:00'], ['06:00', '13:00']],
      dishes: [
        { id: 'carne', sec: 'Platos', name: 'Arepa rellena de carne', desc: 'Carne desmechada, queso y hogao', price: 10000, img: P(29465172), top: true },
        { id: 'pollo', sec: 'Platos', name: 'Arepa de pollo y aguacate', desc: 'Pollo desmechado, aguacate y salsa rosada', price: 10000, img: P(29496091) },
        { id: 'queso', sec: 'Platos', name: 'Arepa de queso', desc: 'Doble queso, asada en budare', price: 6000, img: P(37025263) },
        { id: 'emp', sec: 'Entradas', name: 'Empanadas de carne x4', desc: 'Con ají de la casa', price: 8000, img: P(37025262) },
        { id: 'desayuno', sec: 'Combos', name: 'Desayuno llanero', desc: 'Huevos pericos, arepa, queso y chocolate', price: 12000, img: P(37025259) },
        { id: 'jugo', sec: 'Bebidas', name: 'Jugo de naranja', desc: 'Natural, 16 oz', price: 5000, img: P(4958852) }
      ] },
    { id: 'forno', name: 'Pasta & Forno', short: 'Pasta & Forno', img: P(31596394, 900), logo: LG('PF', '#2D4A2B', '#F5E6C8'), rating: 4.6, count: 71, eta: '30–45 min', pickup: '20 min', min: 20000, fee: 3000,
      cats: ['Italiana', 'Pizza'], sub: 'Pizza al horno de leña · Pasta · Lasaña', address: 'Carrera 10 # 8-15, El Centro', phone: '3100000016', nequi: '310 000 0016',
      horario: [['11:30', '22:00'], ['11:30', '21:00'], ['11:30', '22:00'], ['11:30', '22:00'], ['11:30', '22:00'], ['11:30', '23:00'], ['11:30', '23:00']],
      dishes: [
        { id: 'marg', sec: 'Platos', name: 'Pizza margarita mediana', desc: 'Tomate, mozzarella y albahaca, horno de leña', price: 30000, img: P(31596394), top: true },
        { id: 'pepp', sec: 'Platos', name: 'Pizza pepperoni mediana', desc: 'Pepperoni y mozzarella', price: 33000, img: P(30948829) },
        { id: 'lasana', sec: 'Platos', name: 'Lasaña boloñesa', desc: 'Con pan de ajo', price: 24000, img: P(33312938) },
        { id: 'spaghetti', sec: 'Platos', name: 'Spaghetti a la boloñesa', desc: 'Salsa de la casa y parmesano', price: 22000, img: P(31637792) },
        { id: 'calzone', sec: 'Platos', name: 'Calzone de pollo y champiñones', desc: 'Con salsa napolitana', price: 23000, img: P(36642833) },
        { id: 'limonada', sec: 'Bebidas', name: 'Limonada de hierbabuena', desc: '16 oz', price: 6000, img: P(27551844) }
      ] },
    { id: 'corrales', kind: 'asadero', name: 'Parrilla Los Corrales', short: 'Los Corrales', img: P(34495394, 900), logo: LG('LC', '#5B1A0E', '#F2C14E'), rating: 4.8, count: 167, eta: '35–45 min', pickup: '25 min', min: 25000, fee: 0,
      cats: ['Asados'], sub: 'Costillas · Punta de anca · Chorizo', address: 'Vía a Sabanalarga, km 0,5', phone: '3100000017', nequi: '310 000 0017',
      horario: [['11:00', '20:00'], ['11:00', '21:00'], ['11:00', '21:00'], ['11:00', '21:00'], ['11:00', '21:00'], ['11:00', '22:00'], ['11:00', '22:00']],
      dishes: [
        { id: 'punta', sec: 'Platos', name: 'Punta de anca 350 g', desc: 'Con papa criolla, yuca y chimichurri', price: 36000, img: P(37336824), top: true },
        { id: 'costillas', sec: 'Platos', name: 'Costillas BBQ', desc: 'Media costilla de cerdo, papas y ensalada', price: 34000, img: P(34495394) },
        { id: 'cerdo', sec: 'Platos', name: 'Lomo de cerdo a la brasa', desc: 'Con arepa, papa salada y guacamole', price: 28000, img: P(38980161) },
        { id: 'mixta', sec: 'Combos', name: 'Parrillada para dos', desc: 'Res, cerdo, pollo, chorizo, morcilla, papa y yuca', price: 72000, img: P(28308007) },
        { id: 'chorizo', sec: 'Entradas', name: 'Chorizo con arepa', desc: '2 chorizos a la parrilla', price: 10000, img: P(36901783) },
        { id: 'cerveza', sec: 'Bebidas', name: 'Cerveza nacional', desc: 'Botella, bien fría', price: 5000, img: P(12489338) }
      ] },
    // Tiendas: el cliente manda su lista y la tienda pone el precio.
    { id: 'canasta', kind: 'minimercado', name: 'Supermercado La Canasta', short: 'La Canasta', img: P(5498026, 900), logo: LG('LC', '#1D4ED8', '#FFFFFF'), rating: 4.7, count: 142, eta: '30–45 min', pickup: '15 min', min: 0, fee: 2500,
      horario: [['07:00', '20:00'], ['07:00', '21:00'], ['07:00', '21:00'], ['07:00', '21:00'], ['07:00', '21:00'], ['07:00', '21:00'], ['07:00', '21:00']],
      cats: [], sub: 'Mercado · Aseo · Bebidas', address: 'Calle 10 # 10-50, El Centro', phone: '3100000018', nequi: '310 000 0018', dishes: [] },
    { id: 'cosecha', kind: 'fruver', name: 'Fruver La Cosecha', short: 'La Cosecha', img: P(34622401, 900), logo: LG('LC', '#3F8F29', '#FFFFFF'), rating: 4.8, count: 58, eta: '25–35 min', pickup: '15 min', min: 0, fee: 2000,
      horario: [['06:00', '14:00'], ['06:00', '19:00'], ['06:00', '19:00'], ['06:00', '19:00'], ['06:00', '19:00'], ['06:00', '19:00'], ['06:00', '19:00']],
      cats: [], sub: 'Frutas · Verduras · Huevos', address: 'Plaza de mercado, local 12', phone: '3100000019', nequi: '310 000 0019', dishes: [
        PD('aguacate', 'Frutas', 'Aguacate', 'Grande, listo para comer', { und: 3000, ul: 'aguacate grande' }, 10899607),
        PD('banano', 'Frutas', 'Banano', 'Maduro', { kg: 4000, med: ['kg', 'lb'] }, 4399936),
        PD('mango', 'Frutas', 'Mango Tommy', 'Dulce y maduro', { kg: 6000, med: ['kg', 'lb'], und: 2500, ul: 'mango mediano' }, 30893290),
        PD('naranja', 'Frutas', 'Naranja para jugo', 'Jugosa', { kg: 3600, med: ['kg', 'lb'] }, 8639570),
        PD('limon', 'Frutas', 'Limón Tahití', '', { kg: 5000, med: ['kg', 'lb', '250'] }, 38562465),
        PD('tomate', 'Verduras', 'Tomate chonto', 'Maduro, para ensalada o guiso', { kg: 5000, med: ['kg', 'lb', '250'] }, 29479888),
        PD('cebolla', 'Verduras', 'Cebolla cabezona', 'Blanca y roja', { kg: 4000, med: ['kg', 'lb'] }, 38088072),
        PD('papa', 'Verduras', 'Papa pastusa', 'Lavada', { kg: 3000, med: ['kg', 'lb'] }, 144248),
        PD('zanahoria', 'Verduras', 'Zanahoria', '', { kg: 3000, med: ['kg', 'lb'] }, 41499025),
        PD('platano', 'Verduras', 'Plátano verde', 'Para patacón', { kg: 3500, med: ['kg', 'lb'], und: 1200, ul: 'plátano grande' }, 39049842),
        PD('cilantro', 'Hierbas', 'Cilantro', 'Fresco', { und: 1000, ul: 'manojo' }, 3338495),
        PD('huevos-c', 'Huevos', 'Huevos AA', 'Rojos, frescos', { und: 18000, ul: 'cubeta de 30 huevos' }, 7034135)
      ] },
    { id: 'vidasana', kind: 'drogueria', name: 'Farmacia Vida Sana', short: 'Vida Sana', img: P(14797864, 900), logo: LG('VS', '#0E9F8E', '#FFFFFF'), rating: 4.8, count: 47, eta: '20–30 min', pickup: '10 min', min: 0, fee: 2000,
      cats: [], sub: 'Medicamentos · Cuidado del bebé · Belleza', address: 'Carrera 9 # 12-08, Barrio Los Libertadores', phone: '3100000020', nequi: '310 000 0020', dishes: [] },
    { id: 'fiesta', kind: 'licorera', name: 'Licorera La Fiesta', short: 'La Fiesta', img: P(28843270, 900), logo: LG('LF', '#4C1D95', '#FBBF24'), rating: 4.6, count: 121, eta: '20–30 min', pickup: '10 min', min: 0, fee: 2000,
      horario: [['10:00', '23:30'], ['10:00', '22:00'], ['10:00', '22:00'], ['10:00', '22:00'], ['10:00', '23:00'], ['10:00', '23:30'], ['10:00', '23:30']],
      cats: [], sub: 'Cerveza · Aguardiente · Hielo', address: 'Calle 8 # 9-21, Barrio San Agustín', phone: '3100000021', nequi: '310 000 0021', dishes: [] },
    { id: 'vaquera', kind: 'carniceria', name: 'Carnes Finas La Vaquera', short: 'La Vaquera', img: P(40429442, 900), logo: LG('LV', '#9B1C1C', '#FFFFFF'), rating: 4.7, count: 39, eta: '30–40 min', pickup: '15 min', min: 0, fee: 2000,
      horario: [['06:00', '13:00'], ['06:00', '18:00'], ['06:00', '18:00'], ['06:00', '18:00'], ['06:00', '18:00'], ['06:00', '18:00'], ['06:00', '18:00']],
      cats: [], sub: 'Res · Cerdo · Pollo', address: 'Plaza de mercado, local 4', phone: '3100000022', nequi: '310 000 0022', dishes: [
        PD('lomo', 'Res', 'Lomo de res', 'Para asar o en bistec', { kg: 32000, med: ['kg', 'lb', '250'] }, 618775),
        PD('molida', 'Res', 'Carne molida', 'De res, molida dos veces', { kg: 26000, med: ['kg', 'lb', '250'] }, 128401),
        PD('costilla-res', 'Res', 'Costilla de res', 'Para caldo o sudado', { kg: 20000, med: ['kg', 'lb'] }, 28881685),
        PD('costilla-c', 'Cerdo', 'Costilla de cerdo', 'Fresca', { kg: 22000, med: ['kg', 'lb'] }, 7163989),
        PD('chuleta', 'Cerdo', 'Chuleta de cerdo', 'Delgada, para freír', { kg: 24000, med: ['kg', 'lb'] }, 7333266),
        PD('pechuga-v', 'Pollo', 'Pechuga de pollo', 'Sin hueso', { kg: 17500, med: ['kg', 'lb'] }, 6107730),
        PD('chorizo-v', 'Embutidos', 'Chorizo santarrosano', 'Paquete de 5', { und: 9000, ul: 'paquete de 5 chorizos' }, 37682990)
      ] },
    { id: 'granja', kind: 'polleria', name: 'Pollos y Carnes La Granja', short: 'La Granja', img: P(6107725, 900), logo: LG('LG', '#1F4D3A', '#FFD23F'), rating: 4.8, count: 96, eta: '25–35 min', pickup: '10 min', min: 0, fee: 2000,
      horario: [['07:00', '13:00'], ['07:00', '20:00'], ['07:00', '20:00'], ['07:00', '20:00'], ['07:00', '20:00'], ['07:00', '20:00'], ['07:00', '20:00']],
      cats: [], sub: 'Pollo fresco · Carnes · Huevos · Lácteos', address: 'Calle 9 # 11-20, El Centro', phone: '3100000026', nequi: '310 000 0026', dishes: [
        PD('pollo-entero', 'Pollo', 'Pollo entero', 'Unidad o por kilo', { kg: 11000, med: ['kg'], und: 22000, ul: 'pollo entero de 2 kg aprox.' }, 10842246),
        PD('pechuga', 'Pollo', 'Pechuga de pollo', 'Sin hueso, producto fresco', { kg: 18000, med: ['kg', 'lb', '250'] }, 6107730),
        PD('pernil', 'Pollo', 'Pernil de pollo', 'Muslo y contramuslo', { kg: 13000, med: ['kg', 'lb'] }, 7140318),
        PD('despresado', 'Pollo', 'Pollo despresado', 'En 8 presas, listo para cocinar', { kg: 12000, med: ['kg', 'lb'] }, 6107725),
        PD('res-g', 'Carnes', 'Carne de res', 'Corte a elección', { kg: 30000, med: ['kg', 'lb', '250'] }, 36319691),
        PD('costilla-g', 'Carnes', 'Costilla de cerdo', 'Fresca', { kg: 22000, med: ['kg', 'lb'] }, 7163989),
        PD('queso', 'Lácteos', 'Queso campesino', 'Fresco, de la región', { kg: 24000, med: ['kg', 'lb', '250'] }, 5202232),
        PD('huevos', 'Huevos', 'Huevos AA', 'Rojos, frescos', { und: 18000, ul: 'cubeta de 30 huevos' }, 7034135),
        PD('chorizo', 'Embutidos', 'Chorizo', 'Paquete de 5', { und: 9000, ul: 'paquete de 5 chorizos' }, 37682990)
      ] },
    { id: 'mascotas', kind: 'otro', name: 'Mascotas Felices', short: 'Mascotas Felices', img: P(34952074, 900), logo: LG('MF', '#F97316', '#FFFFFF'), rating: 4.9, count: 26, eta: '30–45 min', pickup: '15 min', min: 0, fee: 2500,
      cats: [], sub: 'Concentrado · Arena · Accesorios', address: 'Carrera 11 # 11-30, Barrio El Progreso', phone: '3100000023', nequi: '310 000 0023', dishes: [] },
    { id: 'orquidea', kind: 'floristeria', name: 'Floristería La Orquídea', short: 'La Orquídea', img: P(36739287, 900), logo: LG('LO', '#BE185D', '#FFFFFF'), rating: 4.9, count: 33, eta: '40–60 min', pickup: '30 min', min: 0, fee: 3000,
      cats: [], sub: 'Ramos · Arreglos · Detalles', address: 'Calle 11 # 7-44, El Centro', phone: '3100000024', nequi: '310 000 0024', dishes: [] },
    { id: 'constructor', kind: 'ferreteria', name: 'Ferretería El Constructor', short: 'El Constructor', img: P(29151932, 900), logo: LG('EC', '#374151', '#FACC15'), rating: 4.6, count: 41, eta: '40–60 min', pickup: '20 min', min: 0, fee: 3000,
      horario: [['08:00', '13:00'], ['07:00', '18:00'], ['07:00', '18:00'], ['07:00', '18:00'], ['07:00', '18:00'], ['07:00', '18:00'], ['07:00', '17:00']],
      cats: [], sub: 'Herramientas · Eléctricos · Plomería', address: 'Carrera 12 # 10-15, Barrio La Esperanza', phone: '3100000025', nequi: '310 000 0025', dishes: [] }
  ];
  var CATS = [['Bebidas', IMG.jugo], ['Empanadas', IMG.emp], ['Asados', IMG.carne], ['Pollo', IMG.pollo], ['Arepas', IMG.arepa], ['Almuerzos', IMG.almuerzo], ['Hamburguesas', IMG.burger], ['Pizza', IMG.pizza], ['Pescado', IMG.pescado], ['Comida rápida', IMG.pincho],
    ['Comida típica', IMG.almuerzo], ['Italiana', IMG.pizza], ['China', ''], ['Mexicana', ''], ['Mariscos', IMG.pescado], ['Panadería', ''], ['Saludable', ''], ['Otros', '']];
  // Demo: fotos para las categorías que todavía no tenían, y Postres.
  if (!ONLINE) { var CAT_IMG = { 'China': P(37173662), 'Mexicana': P(28558349), 'Panadería': P(18545412), 'Saludable': P(38972076) };
    CATS.forEach(function (c) { if (CAT_IMG[c[0]]) c[1] = CAT_IMG[c[0]]; }); CATS.splice(CATS.length - 1, 0, ['Postres', P(9227980)]); }
  // Categorías medio automáticas (2026-12-09): lo que se reconoce por el nombre del plato sale del menú;
  // la eigenaar ya no lo marca. Estilos (típica, almuerzos, saludable) los elige el negocio o salen del menú.
  var CAT_AUTO = {
    'Empanadas': /empanad/, 'Asados': /asad|a la llanera|churrasc|costill|parrill|chuzo|mamona|ternera|bistec|punta de anca|sobrebarriga|picanha/,
    'Pollo': /pollo|alitas|broaster|nugget/, 'Arepas': /arepa/, 'Hamburguesas': /hamburgues|burger/, 'Pizza': /pizza/,
    // Bebidas (2026-12-12, antes «Jugos»): también gaseosas, cerveza, café… y todo lo que esté en la sección Bebidas.
    'Bebidas': /jugo|limonada|batido|malteada|smoothie|granizado|gaseosa|cerveza|\bagua\b|bebida|coca[- ]?cola|pony|\bcafe\b|tinto|\bte\b|avena|chicha|refresco|milo|chocolate caliente|kumis|colombiana|postobon|sprite|pepsi/, 'Pescado': /pescad|mojarra|bagre|cachama|tilapia|trucha|salmon|bocachico|robalo/,
    'Mariscos': /camaron|marisc|ceviche|langost|pulpo|calamar|cazuela de mar/, 'Comida rápida': /perro|hot ?dog|salchipapa|pincho|sandwich|picada|papas fritas/,
    'Italiana': /pasta|lasana|spaghetti|espagueti|ravioli|fettucc?in|risotto|canelon/, 'China': /arroz chino|chow|wok|lumpia|chop suey|arroz frito|wantan|wonton/,
    'Mexicana': /taco|burrito|quesadilla|nacho|fajita|enchilada/, 'Panadería': /^pan\b|pandebono|almojabana|bunuelo|croissant|mantecada|roscon|pan de bono/,
    'Postres': /postre|torta|helado|brownie|flan\b|arroz con leche|cheesecake|tres leches|mousse|cupcake|waffle|merengon/
  };
  var CAT_STYLE = { 'Almuerzos': /almuerzo|corrientazo|ejecutivo|del dia/, 'Comida típica': /bandeja (paisa|tipica|llanera|campesina)|ajiaco|sancocho|mute\b|tamal|mondongo|cuchuco|lechona|cocido|hayaca|pepitoria/, 'Saludable': /ensalada|bowl|wrap|vegan|veggie|\bfit\b/ };
  function normTxt(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function catRe(c) { return CAT_AUTO[c] || CAT_STYLE[c] || null; }
  function autoCats(dishes) {
    var names = (dishes || []).filter(function (d) { return d && d.name && d.sec !== 'Adicionales'; }).map(function (d) { return normTxt(d.name); }), out = [];
    [CAT_AUTO, CAT_STYLE].forEach(function (M) { Object.keys(M).forEach(function (c) { if (names.some(function (n) { return M[c].test(n); })) out.push(c); }); });
    if (out.indexOf('Bebidas') < 0 && (dishes || []).some(function (d) { return d && d.name && secOf(d) === 'Bebidas'; })) out.push('Bebidas');
    return out;
  }
  // Categorías con las que se encuentra un negocio: sin platos todavía = lo que marcó; con platos = lo del menú + sus estilos y categorías propias.
  function catsOf(r) {
    var own = (r && r.cats) || [];
    if (!r || isShop(r) || !(r.dishes || []).length) return own;
    var out = autoCats(r.dishes);
    own.forEach(function (c) { if (!CAT_AUTO[c] && c !== 'Jugos' && out.indexOf(c) < 0) out.push(c); });
    return out;
  }
  // Categorías propias que escribió algún negocio visible (además de las fijas). 'Otros' siempre al final.
  function catList() {
    var fixed = CATS.map(function (c) { return c[0]; }), extra = [];
    shown().forEach(function (r) { catsOf(r).forEach(function (c) { if (fixed.indexOf(c) < 0 && extra.indexOf(c) < 0) extra.push(c); }); });
    return CATS.slice(0, -1).concat(extra.slice(0, 8).map(function (c) { return [c, '']; }), [CATS[CATS.length - 1]]);
  }
  var NO_REST = { id: '', name: 'Restaurante', short: 'Restaurante', img: '', rating: 0, count: 0, eta: '30–40 min', pickup: '15 min', min: 0, fee: 0, cats: [], sub: '', address: '', phone: '', nequi: '', dishes: [] };
  function R(id) { for (var i = 0; i < RESTAURANTS.length; i++) if (RESTAURANTS[i].id === id) return RESTAURANTS[i]; return ONLINE ? NO_REST : RESTAURANTS[0]; }
  // restaurants customers can order from (online: only those with a menu)
  // Demo (15 dic): un negocio que tú registras en la demo sigue las mismas reglas que en la app real (revisión, mínimo de platos, abrir).
  function nuevoDemo(r) { return !ONLINE && !!(r && r.demoNew); }
  function real(r) { return ONLINE || nuevoDemo(r); }
  function shown() { return RESTAURANTS.filter(function (r) { return !real(r) || (r.aprobado !== false && (isShop(r) ? hasLoc(r) : (r.lite ? r.nPlatos : r.dishes.length) >= MIN_DISHES)); }); }
  // Un restaurante sale en la app con 3 platos o más.
  var MIN_DISHES = 3;
  // Campos obligatorios: asterisco rojo (feedback 12-12).
  var REQ = '<span class="req" aria-label="obligatorio"> *</span>';
  // ---------- Not on Pido y Ido yet ----------
  // Real Villanueva businesses that have NOT joined. Shown greyed out under "Pronto en Pido y Ido" so customers can
  // ask them to join. Name + type only (no phone, address or photos: they did not sign up). Not orderable.
  // Source: bedrijven-villanueva.xlsx (20 nov 2026), without rows whose town still had to be checked.
  // A business disappears from this list by itself once it signs up with (about) the same name.
  function slug(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'y').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  var PRONTO = [
    ['restaurante', 'Asadero El Gran Ranchón', 'Carne a la llanera', ['Asados']],
    ['restaurante', 'Asadero Rico Pollo', 'Pollo asado', ['Pollo']],
    ['restaurante', 'Surtidora de Aves La Séptima', 'Pollo asado', ['Pollo']],
    ['restaurante', 'Asadero Don Pollo', 'Pollo asado', ['Pollo']],
    ['restaurante', 'Brasa Rojal', 'Asadero', ['Asados', 'Pollo']],
    ['restaurante', 'Pizzería VIP', 'Pizza · Comidas rápidas', ['Pizza']],
    ['restaurante', 'Kyrios Pizza 2', 'Pizza', ['Pizza']],
    ['restaurante', 'Italiamia Pizza', 'Pizza', ['Pizza']],
    ['restaurante', 'Hamburguesa Llanera', 'Hamburguesas', ['Hamburguesas']],
    ['restaurante', 'Restaurante Chino Shanghai', 'Comida china', []],
    ['restaurante', 'Pinchos Gourmet', 'Pinchos · Comidas rápidas', ['Asados']],
    ['restaurante', 'Estrato 6', 'Pizza · Cócteles', ['Pizza']],
    ['restaurante', 'Bragon', 'Restaurante', []],
    ['restaurante', 'El Rancho de Juanse', 'Restaurante', []],
    ['restaurante', 'Lechonería La Séptima', 'Lechona', []],
    ['restaurante', 'Asadero La Llanera', 'Carne a la llanera', ['Asados']],
    ['restaurante', 'Panadería Dallapan', 'Panadería · Tortas', []],
    ['restaurante', 'Los Potrillos', 'Restaurante', []],
    ['restaurante', 'Hotel Marlus Plaza', 'Restaurante del hotel', ['Almuerzos']],
    ['restaurante', 'Hotel Versalles', 'Restaurante del hotel', ['Almuerzos']],
    ['restaurante', 'Club Nicky Beach', 'Club · Restaurante', []],
    ['restaurante', 'El Petaco Bar', 'Bar', []],
    ['restaurante', 'Celestina Bar', 'Bar', []],
    ['drogueria', 'Droguería J&C Farmacias', 'Droguería'],
    ['drogueria', 'Droguería Llanofarma H&A', 'Droguería'],
    ['drogueria', 'Droguería Llano Farma', 'Droguería'],
    ['drogueria', 'Droguería Alemana', 'Droguería'],
    ['drogueria', 'Droguería Farmallanos', 'Droguería'],
    ['drogueria', 'Droguería Medic-Farma', 'Droguería'],
    ['drogueria', 'Droguería FarmaUno', 'Droguería'],
    ['drogueria', 'Droguería Villanueva', 'Droguería'],
    ['floristeria', 'Floristería Florecita Rokera', 'Flores · Arreglos'],
    ['minimercado', 'Surti Mayorista', 'Mercado · Por mayor'],
    ['minimercado', 'Universal Supermercado', 'Supermercado'],
    ['otro', 'Pañalera Universal', 'Pañales · Bebés'],
    ['licorera', 'Licorera La Cava', 'Licores'],
    ['licorera', 'Licorera Mr. Cachirri', 'Licores · Bar']
  ].map(function (x) { return { id: slug(x[1]) + (x[4] && x[4] !== 'Villanueva' ? '-' + slug(x[4]) : ''), kind: x[0], name: x[1], sub: x[2], cats: x[3] || [], town: x[4] || 'Villanueva' }; });
  // Next ten towns (bedrijven-volgende-10-dorpen.xlsx, 20 nov 2026; town confirmed, without the La Rebaja chain)
  var TOWNS2 = ["Acacías", "Aguazul", "Arauca", "Chiquinquirá", "Granada", "Paz de Ariporo", "Puerto López", "Saravena", "Tame", "Tauramena"];
  var PRONTO2 = [
    [0, "restaurante", "Asadero y Restaurante Brasa y Sabor", "Asadero", ["Asados"], "asadero-y-restaurante-brasa-y-sabor-acacias"],
    [0, "restaurante", "Bandido Burger & Grill", "Hamburguesas", ["Hamburguesas"], "bandido-burger-grill-acacias"],
    [0, "drogueria", "Delfos Acacías", "Droguería", [], "delfos-acacias"],
    [0, "drogueria", "Droguería Acacías", "Droguería", [], "drogueria-acacias"],
    [0, "drogueria", "Droguería Camohe Moringa", "Droguería", [], "drogueria-camohe-moringa-acacias"],
    [0, "drogueria", "Droguería Farmanix", "Droguería", [], "drogueria-farmanix-acacias"],
    [0, "drogueria", "Droguería Granfarma", "Droguería", [], "drogueria-granfarma-acacias"],
    [0, "drogueria", "Droguería Haskafarma", "Droguería", [], "drogueria-haskafarma-acacias"],
    [0, "drogueria", "Droguería Llano Verde", "Droguería", [], "drogueria-llano-verde-acacias"],
    [0, "drogueria", "Droguería Magna", "Droguería", [], "drogueria-magna-acacias"],
    [0, "drogueria", "Droguería Sanidad", "Droguería", [], "drogueria-sanidad-acacias"],
    [0, "drogueria", "Droguerías MacroSalud", "Droguería", [], "droguerias-macrosalud-acacias"],
    [0, "restaurante", "El Trío Parrilla del Mono", "Asadero · Parrilla", ["Asados"], "el-trio-parrilla-del-mono-acacias"],
    [0, "drogueria", "Farmacenter Disfarma FB", "Droguería", [], "farmacenter-disfarma-fb-acacias"],
    [0, "minimercado", "Farmacia y Minimarket Los Parrado", "Minimercado", [], "farmacia-y-minimarket-los-parrado-acacias"],
    [0, "drogueria", "Farmared VS", "Droguería", [], "farmared-vs-acacias"],
    [0, "restaurante", "Frambuesa", "Comidas rápidas", [], "frambuesa-acacias"],
    [0, "restaurante", "MIX Comidas Rápidas", "Comidas rápidas", [], "mix-comidas-rapidas-acacias"],
    [0, "restaurante", "Pizza House ENA", "Pizza", ["Pizza"], "pizza-house-ena-acacias"],
    [0, "restaurante", "Restaurante Limón Mandarino", "Comidas rápidas", [], "restaurante-limon-mandarino-acacias"],
    [0, "restaurante", "The Sándwich Shop", "Comidas rápidas", [], "the-sandwich-shop-acacias"],
    [0, "restaurante", "Almalibre", "Restaurante", ["Almuerzos"], "almalibre-acacias"],
    [0, "restaurante", "Azteca Parrilla", "Comidas rápidas", [], "azteca-parrilla-acacias"],
    [0, "restaurante", "Beirut", "Restaurante", ["Almuerzos"], "beirut-acacias"],
    [0, "restaurante", "Casa China", "China", [], "casa-china-acacias"],
    [0, "restaurante", "Celeste Restaurante", "Restaurante", ["Almuerzos"], "celeste-restaurante-acacias"],
    [0, "drogueria", "Drogas Farmacentro La 13", "Droguería", [], "drogas-farmacentro-la-13-acacias"],
    [0, "drogueria", "Drogas La 23", "Droguería", [], "drogas-la-23-acacias"],
    [0, "drogueria", "Drogas La Economía", "Droguería", [], "drogas-la-economia-acacias"],
    [0, "drogueria", "Droguería El Rodeo", "Droguería", [], "drogueria-el-rodeo-acacias"],
    [0, "drogueria", "Droguería Megafarma", "Droguería", [], "drogueria-megafarma-acacias"],
    [0, "drogueria", "Droguería Mundi Farma", "Droguería", [], "drogueria-mundi-farma-acacias"],
    [0, "drogueria", "Droguería Mylenphar", "Droguería", [], "drogueria-mylenphar-acacias"],
    [0, "drogueria", "Droguería Nico y Jhony", "Droguería", [], "drogueria-nico-y-jhony-acacias"],
    [0, "drogueria", "Droguería Pharmax Bachué", "Droguería", [], "drogueria-pharmax-bachue-acacias"],
    [0, "drogueria", "Droguería Santa Mónica", "Droguería", [], "drogueria-santa-monica-acacias"],
    [0, "restaurante", "El Orejano", "Asadero · Parrilla", ["Asados"], "el-orejano-acacias"],
    [0, "drogueria", "Farmacenter Katherine", "Droguería", [], "farmacenter-katherine-acacias"],
    [0, "drogueria", "Farmacenter Videlmédica", "Droguería", [], "farmacenter-videlmedica-acacias"],
    [0, "restaurante", "Gourmet Chepe Restaurante", "Restaurante", ["Almuerzos"], "gourmet-chepe-restaurante-acacias"],
    [0, "drogueria", "Hiperdroguerías Mi Tierra", "Droguería", [], "hiperdroguerias-mi-tierra-acacias"],
    [0, "restaurante", "Los Platos", "Restaurante", ["Almuerzos"], "los-platos-acacias"],
    [0, "restaurante", "Marvel Burger", "Hamburguesas", ["Hamburguesas"], "marvel-burger-acacias"],
    [0, "restaurante", "Mr Wu Express", "China", [], "mr-wu-express-acacias"],
    [0, "restaurante", "New York Acacías", "Pizza", ["Pizza"], "new-york-acacias"],
    [0, "restaurante", "Perú Sazón Acacías", "Restaurante", ["Almuerzos"], "peru-sazon-acacias"],
    [0, "restaurante", "Restaurante Corral de Piedra", "Restaurante", ["Almuerzos"], "restaurante-corral-de-piedra-acacias"],
    [0, "restaurante", "Restaurante Familiar Amparo", "Comida típica", ["Almuerzos"], "restaurante-familiar-amparo-acacias"],
    [0, "restaurante", "Restaurante Tres Palos", "Pizza", ["Pizza"], "restaurante-tres-palos-acacias"],
    [0, "drogueria", "Sikuani Acacías Farmacia", "Droguería", [], "sikuani-acacias-farmacia-acacias"],
    [0, "restaurante", "Vamos a Palenque", "Pescado · Mariscos", [], "vamos-a-palenque-acacias"],
    [0, "restaurante", "Wok Palace", "China", [], "wok-palace-acacias"],
    [0, "restaurante", "Estadero La Cimarronera", "Comida típica", ["Almuerzos"], "estadero-la-cimarronera-acacias"],
    [1, "drogueria", "Droguería Alemana Aguazul", "Droguería", [], "drogueria-alemana-aguazul"],
    [1, "drogueria", "Droguería Central Park", "Droguería", [], "drogueria-central-park-aguazul"],
    [1, "drogueria", "Droguería Colfam (Farmacenter Colfam)", "Droguería", [], "drogueria-colfam-farmacenter-colfam-aguazul"],
    [1, "drogueria", "Farma3A Droguerías", "Droguería", [], "farma3a-droguerias-aguazul"],
    [1, "drogueria", "Farmacenter Cusiana", "Droguería", [], "farmacenter-cusiana-aguazul"],
    [1, "drogueria", "Farmacenter Cusiana San Luis", "Droguería", [], "farmacenter-cusiana-san-luis-aguazul"],
    [1, "drogueria", "Farmacenter La Octava", "Droguería", [], "farmacenter-la-octava-aguazul"],
    [1, "drogueria", "Farmacenter Tua", "Droguería", [], "farmacenter-tua-aguazul"],
    [1, "drogueria", "Farmasalud del Llano", "Droguería", [], "farmasalud-del-llano-aguazul"],
    [1, "drogueria", "Blue-Farma Droguería", "Droguería", [], "blue-farma-drogueria-aguazul"],
    [1, "restaurante", "Café Canella", "Café", [], "cafe-canella-aguazul"],
    [1, "drogueria", "Copidrogas Oriental", "Droguería", [], "copidrogas-oriental-aguazul"],
    [1, "restaurante", "Don Plutarco", "Comida típica", ["Almuerzos"], "don-plutarco-aguazul"],
    [1, "drogueria", "Droguería Familiar Aguazul", "Droguería", [], "drogueria-familiar-aguazul"],
    [1, "drogueria", "Droguería Farma Solución", "Droguería", [], "drogueria-farma-solucion-aguazul"],
    [1, "drogueria", "Droguería Farmaroca", "Droguería", [], "drogueria-farmaroca-aguazul"],
    [1, "drogueria", "Droguería Llano Drogas", "Droguería", [], "drogueria-llano-drogas-aguazul"],
    [1, "drogueria", "Droguería Medi Vital", "Droguería", [], "drogueria-medi-vital-aguazul"],
    [1, "drogueria", "Droguería Multivida", "Droguería", [], "drogueria-multivida-aguazul"],
    [1, "drogueria", "Droguería Nutrifarma", "Droguería", [], "drogueria-nutrifarma-aguazul"],
    [1, "drogueria", "Droguería Nutrisalud", "Droguería", [], "drogueria-nutrisalud-aguazul"],
    [1, "drogueria", "Droguería Su Salud 2", "Droguería", [], "drogueria-su-salud-2-aguazul"],
    [1, "drogueria", "Droguería Super Salud", "Droguería", [], "drogueria-super-salud-aguazul"],
    [1, "drogueria", "Droguería Vida", "Droguería", [], "drogueria-vida-aguazul"],
    [1, "drogueria", "Droguería WR", "Droguería", [], "drogueria-wr-aguazul"],
    [1, "drogueria", "Farmared Plus Droguería #5", "Droguería", [], "farmared-plus-drogueria-5-aguazul"],
    [1, "restaurante", "Hamburguesas del Llano", "Hamburguesas", ["Hamburguesas"], "hamburguesas-del-llano-aguazul"],
    [1, "restaurante", "Stars Pizza", "Pizza", ["Pizza"], "stars-pizza-aguazul"],
    [1, "restaurante", "La Barra Restaurant", "Restaurante · Bar", [], "la-barra-restaurant-aguazul"],
    [2, "drogueria", "Droguería Alemana (Cl. 15 #15)", "Droguería", [], "drogueria-alemana-cl-15-15-arauca"],
    [2, "drogueria", "Droguería Alemana (Córdoba)", "Droguería", [], "drogueria-alemana-cordoba-arauca"],
    [2, "drogueria", "Droguería Farmanueva", "Droguería", [], "drogueria-farmanueva-arauca"],
    [2, "drogueria", "Droguería Único", "Droguería", [], "drogueria-unico-arauca"],
    [2, "drogueria", "Farmacenter Metrodrogas 20-27", "Droguería", [], "farmacenter-metrodrogas-20-27-arauca"],
    [2, "drogueria", "Farmacia JyS", "Droguería", [], "farmacia-jys-arauca"],
    [2, "drogueria", "Farmacia La 23", "Droguería", [], "farmacia-la-23-arauca"],
    [2, "drogueria", "Farmacia Policlínica", "Droguería", [], "farmacia-policlinica-arauca"],
    [2, "restaurante", "Restaurante Muralla China", "China", [], "restaurante-muralla-china-arauca"],
    [2, "restaurante", "Al Toke de Zümo", "Jugos · Comidas rápidas", ["Bebidas"], "al-toke-de-zumo-arauca"],
    [2, "restaurante", "Boxes Burger House", "Hamburguesas", ["Hamburguesas"], "boxes-burger-house-arauca"],
    [2, "restaurante", "Burger Land", "Hamburguesas", ["Hamburguesas"], "burger-land-arauca"],
    [2, "restaurante", "By Love RG", "Restaurante", ["Almuerzos"], "by-love-rg-arauca"],
    [2, "restaurante", "C y P Carbón y Parrilla", "Asadero · Parrilla", ["Asados"], "c-y-p-carbon-y-parrilla-arauca"],
    [2, "restaurante", "Cacao", "Restaurante", ["Almuerzos"], "cacao-arauca"],
    [2, "restaurante", "Canea", "Restaurante", ["Almuerzos"], "canea-arauca"],
    [2, "restaurante", "Delicias Naturales", "Jugos · Saludable", ["Bebidas"], "delicias-naturales-arauca"],
    [2, "drogueria", "Drogas de la 20", "Droguería", [], "drogas-de-la-20-arauca"],
    [2, "drogueria", "Droguería Andrea", "Droguería", [], "drogueria-andrea-arauca"],
    [2, "drogueria", "Droguería Medy-Farma", "Droguería", [], "drogueria-medy-farma-arauca"],
    [2, "drogueria", "Droguería Mi Salud", "Droguería", [], "drogueria-mi-salud-arauca"],
    [2, "drogueria", "Droguería Moderna", "Droguería", [], "drogueria-moderna-arauca"],
    [2, "drogueria", "Droguería Paz", "Droguería", [], "drogueria-paz-arauca"],
    [2, "drogueria", "Droguería San Luis", "Droguería", [], "drogueria-san-luis-arauca"],
    [2, "drogueria", "Droguería Vida Arauca", "Droguería", [], "drogueria-vida-arauca"],
    [2, "restaurante", "El Café de Jeanett", "Café", [], "el-cafe-de-jeanett-arauca"],
    [2, "restaurante", "El Crucero del Arauca", "Restaurante", ["Almuerzos"], "el-crucero-del-arauca"],
    [2, "restaurante", "El Krrito", "Comidas rápidas", [], "el-krrito-arauca"],
    [2, "drogueria", "Farma Silenia", "Droguería", [], "farma-silenia-arauca"],
    [2, "drogueria", "Farmacia C&C", "Droguería", [], "farmacia-c-c-arauca"],
    [2, "drogueria", "Farmadescuentos Beltrán", "Droguería", [], "farmadescuentos-beltran-arauca"],
    [2, "drogueria", "Farmamía Arauca", "Droguería", [], "farmamia-arauca"],
    [2, "restaurante", "Fuente de Soda Avenida 5ª", "Comidas rápidas", [], "fuente-de-soda-avenida-5a-arauca"],
    [2, "minimercado", "La Huerta Mercado Saludable", "Minimercado", [], "la-huerta-mercado-saludable-arauca"],
    [2, "restaurante", "La Juguería", "Jugos · Saludable", ["Bebidas"], "la-jugueria-arauca"],
    [2, "restaurante", "Mariscos y Algo Más Restaurante Bar", "Pescado · Mariscos", [], "mariscos-y-algo-mas-restaurante-bar-arauca"],
    [2, "drogueria", "Metro Drogas Plus", "Droguería", [], "metro-drogas-plus-arauca"],
    [2, "restaurante", "Ochoa Food Company", "Comidas rápidas", [], "ochoa-food-company-arauca"],
    [2, "restaurante", "Pesque y Coma", "Pescado · Mariscos", [], "pesque-y-coma-arauca"],
    [2, "restaurante", "Restaurante Pancita Llena", "Comida típica", ["Almuerzos"], "restaurante-pancita-llena-arauca"],
    [2, "restaurante", "Restaurante Sabor & Sazón", "Comida típica", ["Almuerzos"], "restaurante-sabor-sazon-arauca"],
    [2, "restaurante", "Ricapizza", "Pizza", ["Pizza"], "ricapizza-arauca"],
    [2, "drogueria", "Super Drogas Arauca", "Droguería", [], "super-drogas-arauca"],
    [2, "restaurante", "Terrazas Restaurante", "Restaurante", ["Almuerzos"], "terrazas-restaurante-arauca"],
    [2, "restaurante", "The Bamboo Gourmet", "Restaurante", ["Almuerzos"], "the-bamboo-gourmet-arauca"],
    [2, "restaurante", "Tocc & Coffee", "Café", [], "tocc-coffee-arauca"],
    [2, "drogueria", "Farma Éxito Arauca", "Droguería", [], "farma-exito-arauca"],
    [2, "ferreteria", "Ferretería El Surtidor", "Ferretería", [], "ferreteria-el-surtidor-arauca"],
    [2, "restaurante", "La Granja Food Bar", "Comidas rápidas", [], "la-granja-food-bar-arauca"],
    [2, "restaurante", "Pimienta Rosa Gourmet", "Café · Bar", [], "pimienta-rosa-gourmet-arauca"],
    [2, "restaurante", "Roma39 Café-Bar", "Café · Bar", [], "roma39-cafe-bar-arauca"],
    [3, "restaurante", "Adrianos Pizza", "Pizza", ["Pizza"], "adrianos-pizza-chiquinquira"],
    [3, "minimercado", "Almacén El Vencedor", "Minimercado", [], "almacen-el-vencedor-chiquinquira"],
    [3, "restaurante", "Anros Pizza", "Pizza", ["Pizza"], "anros-pizza-chiquinquira"],
    [3, "minimercado", "Autoservicio Colombia Occidente", "Minimercado", [], "autoservicio-colombia-occidente-chiquinquira"],
    [3, "minimercado", "Autoservicio Donde Hugo", "Minimercado", [], "autoservicio-donde-hugo-chiquinquira"],
    [3, "minimercado", "Autoservicio El Deskuento", "Minimercado", [], "autoservicio-el-deskuento-chiquinquira"],
    [3, "minimercado", "Autoservicio Los Ortidescuentos", "Minimercado", [], "autoservicio-los-ortidescuentos-chiquinquira"],
    [3, "minimercado", "Autoservicio Merca Olímpico", "Minimercado", [], "autoservicio-merca-olimpico-chiquinquira"],
    [3, "minimercado", "Autoservicio Mercaexpress", "Minimercado", [], "autoservicio-mercaexpress-chiquinquira"],
    [3, "minimercado", "Autoservicio Rudavi", "Minimercado", [], "autoservicio-rudavi-chiquinquira"],
    [3, "minimercado", "Autoservicio Todo Menos", "Minimercado", [], "autoservicio-todo-menos-chiquinquira"],
    [3, "minimercado", "Central de Abarrotes DS", "Minimercado", [], "central-de-abarrotes-ds-chiquinquira"],
    [3, "minimercado", "Comercializadora Merka Pasión", "Minimercado", [], "comercializadora-merka-pasion-chiquinquira"],
    [3, "restaurante", "Comidas Rápidas El Rancho", "Comidas rápidas", [], "comidas-rapidas-el-rancho-chiquinquira"],
    [3, "drogueria", "Drogas La Economía Chiquinquirá", "Droguería", [], "drogas-la-economia-chiquinquira"],
    [3, "drogueria", "Drogas Súper Baratas", "Droguería", [], "drogas-super-baratas-chiquinquira"],
    [3, "drogueria", "Droguería Dismed", "Droguería", [], "drogueria-dismed-chiquinquira"],
    [3, "drogueria", "Droguería Family Alejo", "Droguería", [], "drogueria-family-alejo-chiquinquira"],
    [3, "drogueria", "Droguería Francesa", "Droguería", [], "drogueria-francesa-chiquinquira"],
    [3, "drogueria", "Droguería La Magdalena J&J", "Droguería", [], "drogueria-la-magdalena-j-j-chiquinquira"],
    [3, "drogueria", "Droguería Nueva", "Droguería", [], "drogueria-nueva-chiquinquira"],
    [3, "drogueria", "Droguería Vida Samaritana", "Droguería", [], "drogueria-vida-samaritana-chiquinquira"],
    [3, "drogueria", "Droguerías Macc Drogas", "Droguería", [], "droguerias-macc-drogas-chiquinquira"],
    [3, "restaurante", "El Gran Pollo", "Pollo", ["Pollo"], "el-gran-pollo-chiquinquira"],
    [3, "minimercado", "El Mercadiario de Chiquinquirá", "Minimercado", [], "el-mercadiario-de-chiquinquira"],
    [3, "restaurante", "El Taller Hamburguesería", "Hamburguesas", ["Hamburguesas"], "el-taller-hamburgueseria-chiquinquira"],
    [3, "drogueria", "Famidrogas", "Droguería", [], "famidrogas-chiquinquira"],
    [3, "restaurante", "Frisbroaster", "Pollo", ["Pollo"], "frisbroaster-chiquinquira"],
    [3, "restaurante", "Good Comidas", "Hamburguesas", ["Hamburguesas"], "good-comidas-chiquinquira"],
    [3, "drogueria", "Hiperdroguería I (24 horas)", "Droguería", [], "hiperdrogueria-i-24-horas-chiquinquira"],
    [3, "restaurante", "JC Burgwich", "Hamburguesas", ["Hamburguesas"], "jc-burgwich-chiquinquira"],
    [3, "restaurante", "Juan Gourmet Pizza", "Pizza", ["Pizza"], "juan-gourmet-pizza-chiquinquira"],
    [3, "minimercado", "La Klave es Aquí", "Minimercado", [], "la-klave-es-aqui-chiquinquira"],
    [3, "drogueria", "Megafarma Ideal", "Droguería", [], "megafarma-ideal-chiquinquira"],
    [3, "restaurante", "Memos Pizza", "Pizza", ["Pizza"], "memos-pizza-chiquinquira"],
    [3, "minimercado", "Mercadoexpress", "Minimercado", [], "mercadoexpress-chiquinquira"],
    [3, "minimercado", "Mercafamy de la 10", "Minimercado", [], "mercafamy-de-la-10-chiquinquira"],
    [3, "restaurante", "Muérdela", "Comidas rápidas", [], "muerdela-chiquinquira"],
    [3, "restaurante", "Pizzería & Café Maranata", "Pizza", ["Pizza"], "pizzeria-cafe-maranata-chiquinquira"],
    [3, "restaurante", "Pizzería El Taller", "Pizza", ["Pizza"], "pizzeria-el-taller-chiquinquira"],
    [3, "restaurante", "Punto Broaster Express", "Pollo", ["Pollo"], "punto-broaster-express-chiquinquira"],
    [3, "drogueria", "Servidrogas Lucila", "Droguería", [], "servidrogas-lucila-chiquinquira"],
    [3, "minimercado", "Supermercado La Esmeralda", "Minimercado", [], "supermercado-la-esmeralda-chiquinquira"],
    [3, "minimercado", "Supermercado Suyo", "Minimercado", [], "supermercado-suyo-chiquinquira"],
    [3, "restaurante", "Veronas Pizza", "Pizza", ["Pizza"], "veronas-pizza-chiquinquira"],
    [3, "restaurante", "Yolipollo", "Pollo", ["Pollo"], "yolipollo-chiquinquira"],
    [3, "restaurante", "Yonaz Pizza", "Pizza", ["Pizza"], "yonaz-pizza-chiquinquira"],
    [3, "restaurante", "Desayunadero La Novena", "Comida típica", ["Almuerzos"], "desayunadero-la-novena-chiquinquira"],
    [3, "restaurante", "Doménica Lunch & Drink", "Restaurante", ["Almuerzos"], "domenica-lunch-drink-chiquinquira"],
    [3, "restaurante", "El Chanchito Dorado", "Restaurante", ["Almuerzos"], "el-chanchito-dorado-chiquinquira"],
    [3, "restaurante", "El Mundo del Arroz", "Comidas rápidas", [], "el-mundo-del-arroz-chiquinquira"],
    [3, "drogueria", "Farmacenter Hiperdrogas A y P", "Droguería", [], "farmacenter-hiperdrogas-a-y-p-chiquinquira"],
    [3, "restaurante", "Frutería La Cigarra", "Jugos · Saludable", ["Bebidas"], "fruteria-la-cigarra-chiquinquira"],
    [3, "restaurante", "Hojaldre La Reina", "Panadería", [], "hojaldre-la-reina-chiquinquira"],
    [3, "restaurante", "Kokopiko", "Restaurante", ["Almuerzos"], "kokopiko-chiquinquira"],
    [3, "restaurante", "Lechonería El Cerdito Especial", "Comida típica", ["Almuerzos"], "lechoneria-el-cerdito-especial-chiquinquira"],
    [3, "restaurante", "Mundi Delicias", "Panadería", [], "mundi-delicias-chiquinquira"],
    [3, "restaurante", "Panadería Buñuelos Pan", "Panadería", [], "panaderia-bunuelos-pan-chiquinquira"],
    [3, "restaurante", "Panadería La Española", "Panadería", [], "panaderia-la-espanola-chiquinquira"],
    [3, "restaurante", "Panadería Memo Lukas", "Panadería", [], "panaderia-memo-lukas-chiquinquira"],
    [3, "restaurante", "Panadería Milano", "Panadería", [], "panaderia-milano-chiquinquira"],
    [3, "restaurante", "Panadería Pilodelicias", "Panadería", [], "panaderia-pilodelicias-chiquinquira"],
    [3, "restaurante", "Panadería y Bizcochería La Madrileña", "Panadería", [], "panaderia-y-bizcocheria-la-madrilena-chiquinquira"],
    [3, "restaurante", "Panadería y Cafetería Dulce Sabor", "Panadería", [], "panaderia-y-cafeteria-dulce-sabor-chiquinquira"],
    [3, "restaurante", "Panadería y Cafetería El San José", "Panadería", [], "panaderia-y-cafeteria-el-san-jose-chiquinquira"],
    [3, "restaurante", "Panadería y Cafetería La Abundancia", "Panadería", [], "panaderia-y-cafeteria-la-abundancia-chiquinquira"],
    [3, "restaurante", "Panadería y Pastelería La Mariana", "Panadería", [], "panaderia-y-pasteleria-la-mariana-chiquinquira"],
    [3, "restaurante", "Pepper Gourmet", "Restaurante", ["Almuerzos"], "pepper-gourmet-chiquinquira"],
    [3, "restaurante", "Piqueteadero Calipso", "Comida típica", ["Almuerzos"], "piqueteadero-calipso-chiquinquira"],
    [3, "restaurante", "Piqueteadero El Chicharrón", "Comida típica", ["Almuerzos"], "piqueteadero-el-chicharron-chiquinquira"],
    [3, "restaurante", "Restaurante A Pedir de Boca", "Restaurante", ["Almuerzos"], "restaurante-a-pedir-de-boca-chiquinquira"],
    [3, "restaurante", "Restaurante y Cafetería Jireth", "Restaurante", ["Almuerzos"], "restaurante-y-cafeteria-jireth-chiquinquira"],
    [3, "restaurante", "Sabor a Mar", "Pescado · Mariscos", [], "sabor-a-mar-chiquinquira"],
    [3, "restaurante", "Vikingos Panadería", "Panadería", [], "vikingos-panaderia-chiquinquira"],
    [3, "restaurante", "Villa Dorada", "Restaurante", ["Almuerzos"], "villa-dorada-chiquinquira"],
    [3, "floristeria", "Vivero La Reina", "Floristería", [], "vivero-la-reina-chiquinquira"],
    [3, "restaurante", "Bolívar Plaza Café Bar", "Café · Bar", [], "bolivar-plaza-cafe-bar-chiquinquira"],
    [3, "otro", "Carnes Finas Ebenecer", "Carnicería", [], "carnes-finas-ebenecer-chiquinquira"],
    [3, "otro", "Carnes Finas San Mateo", "Carnicería", [], "carnes-finas-san-mateo-chiquinquira"],
    [3, "otro", "Centro Naturista Fuente de Vida", "Tienda naturista", [], "centro-naturista-fuente-de-vida-chiquinquira"],
    [3, "otro", "Centro Naturista San Antonio", "Tienda naturista", [], "centro-naturista-san-antonio-chiquinquira"],
    [3, "otro", "Farmacia Natural El Ángel de tu Salud", "Tienda naturista", [], "farmacia-natural-el-angel-de-tu-salud-chiquinquira"],
    [3, "otro", "Frutas Charpey", "Fruver", [], "frutas-charpey-chiquinquira"],
    [3, "restaurante", "Jalisco Restaurante Bar", "Restaurante · Bar", [], "jalisco-restaurante-bar-chiquinquira"],
    [3, "otro", "La Placita Campesina La Avenida", "Fruver", [], "la-placita-campesina-la-avenida-chiquinquira"],
    [3, "otro", "La Placita Campesina La Pola", "Fruver", [], "la-placita-campesina-la-pola-chiquinquira"],
    [3, "otro", "Maxicarnes El Bosque", "Carnicería", [], "maxicarnes-el-bosque-chiquinquira"],
    [4, "restaurante", "Asadero Brasa Rojal Granada", "Asadero · Pollo", ["Asados", "Pollo"], "asadero-brasa-rojal-granada"],
    [4, "drogueria", "Droguería Dasalud JJ", "Droguería", [], "drogueria-dasalud-jj-granada"],
    [4, "drogueria", "Droguería Farmacomercio", "Droguería", [], "drogueria-farmacomercio-granada"],
    [4, "drogueria", "Droguería Marannata", "Droguería", [], "drogueria-marannata-granada"],
    [4, "drogueria", "Droguería RR DC", "Droguería", [], "drogueria-rr-dc-granada"],
    [4, "drogueria", "Droguería Servi Economía Villa Olímpica", "Droguería", [], "drogueria-servi-economia-villa-olimpica-granada"],
    [4, "drogueria", "Droguerías Proteger", "Droguería", [], "droguerias-proteger-granada"],
    [4, "drogueria", "Farmacenter Farmatreinta", "Droguería", [], "farmacenter-farmatreinta-granada"],
    [4, "drogueria", "Farmacia Cruz Roja", "Droguería", [], "farmacia-cruz-roja-granada"],
    [4, "restaurante", "Mr. Anthony Pizzería", "Pizza", ["Pizza"], "mr-anthony-pizzeria-granada"],
    [4, "drogueria", "Pharma Gama", "Droguería", [], "pharma-gama-granada"],
    [4, "restaurante", "Pizzería Sanremo Express", "Pizza", ["Pizza"], "pizzeria-sanremo-express-granada"],
    [4, "drogueria", "Su Droguería NG", "Droguería", [], "su-drogueria-ng-granada"],
    [4, "restaurante", "Wok Rice Pizza", "China", [], "wok-rice-pizza-granada"],
    [4, "restaurante", "Arroz Paisa de la Abuela", "Comida típica", ["Almuerzos"], "arroz-paisa-de-la-abuela-granada"],
    [4, "restaurante", "Asadero Las Catiras", "Asadero", ["Asados"], "asadero-las-catiras-granada"],
    [4, "restaurante", "Asadero y Restaurante El Colono", "Asadero", ["Asados"], "asadero-y-restaurante-el-colono-granada"],
    [4, "restaurante", "Comidas Chocolo", "Comidas rápidas", [], "comidas-chocolo-granada"],
    [4, "restaurante", "Delicias Internacionales Gato Gourmet", "Restaurante", ["Almuerzos"], "delicias-internacionales-gato-gourmet-granada"],
    [4, "drogueria", "Drogas Copifam 2 Granada", "Droguería", [], "drogas-copifam-2-granada"],
    [4, "drogueria", "Drogas Copifam Granada", "Droguería", [], "drogas-copifam-granada"],
    [4, "drogueria", "Droguería América No. 2", "Droguería", [], "drogueria-america-no-2-granada"],
    [4, "drogueria", "Droguería de la Octava", "Droguería", [], "drogueria-de-la-octava-granada"],
    [4, "drogueria", "Droguería El Terminal", "Droguería", [], "drogueria-el-terminal-granada"],
    [4, "drogueria", "Droguería Farma 15 Centro", "Droguería", [], "drogueria-farma-15-centro-granada"],
    [4, "drogueria", "Droguería Jaksay", "Droguería", [], "drogueria-jaksay-granada"],
    [4, "drogueria", "Droguería JD La 18", "Droguería", [], "drogueria-jd-la-18-granada"],
    [4, "drogueria", "Droguería Montoya", "Droguería", [], "drogueria-montoya-granada"],
    [4, "drogueria", "Droguería Oriental de Granada", "Droguería", [], "drogueria-oriental-de-granada"],
    [4, "drogueria", "Farmacenter Camila La Octava", "Droguería", [], "farmacenter-camila-la-octava-granada"],
    [4, "drogueria", "Farmacenter La Aurora", "Droguería", [], "farmacenter-la-aurora-granada"],
    [4, "restaurante", "Jhon Camarón", "Pescado · Mariscos", [], "jhon-camaron-granada"],
    [4, "restaurante", "La Arrocera Paisa", "Comida típica", ["Almuerzos"], "la-arrocera-paisa-granada"],
    [4, "restaurante", "La Ballenita Comida de Mar", "Pescado · Mariscos", [], "la-ballenita-comida-de-mar-granada"],
    [4, "licorera", "Licorera Estanko P.G.", "Licorera", [], "licorera-estanko-p-g-granada"],
    [4, "restaurante", "Mata de Guadua Restaurante Vivero", "Comida típica", ["Almuerzos"], "mata-de-guadua-restaurante-vivero-granada"],
    [4, "restaurante", "Mesa y Cocina Granada", "Pizza", ["Pizza"], "mesa-y-cocina-granada"],
    [4, "restaurante", "Mi Gente Parrilla Bar", "Asadero · Parrilla", ["Asados"], "mi-gente-parrilla-bar-granada"],
    [4, "restaurante", "Panadería y Pastelería Calimeña", "Panadería", [], "panaderia-y-pasteleria-calimena-granada"],
    [4, "restaurante", "Restaurante Chino Shanghai", "China", [], "restaurante-chino-shanghai-granada"],
    [4, "restaurante", "Restaurante El Buen Sabor", "Comida típica", ["Almuerzos"], "restaurante-el-buen-sabor-granada"],
    [4, "restaurante", "Restaurante HV", "Restaurante", ["Almuerzos"], "restaurante-hv-granada"],
    [4, "restaurante", "Isla Dorada Gastrobar", "Restaurante · Bar", [], "isla-dorada-gastrobar-granada"],
    [4, "restaurante", "La Cabaña Estadero & Restaurante", "Comida típica", ["Almuerzos"], "la-cabana-estadero-restaurante-granada"],
    [5, "drogueria", "Drogas Paz del Llano", "Droguería", [], "drogas-paz-del-llano-paz-de-ariporo"],
    [5, "drogueria", "Droguería del Norte (Farmacenter del Norte)", "Droguería", [], "drogueria-del-norte-farmacenter-del-norte-paz-de-ariporo"],
    [5, "drogueria", "Droguería Famisalud PZA", "Droguería", [], "drogueria-famisalud-pza-paz-de-ariporo"],
    [5, "drogueria", "Droguería Farma 24/7 PZA", "Droguería", [], "drogueria-farma-24-7-pza-paz-de-ariporo"],
    [5, "drogueria", "Droguería Farmajireh", "Droguería", [], "drogueria-farmajireh-paz-de-ariporo"],
    [5, "drogueria", "Droguería La Económica de la Paz", "Droguería", [], "drogueria-la-economica-de-la-paz-paz-de-ariporo"],
    [5, "drogueria", "Droguería Medifarma Paz", "Droguería", [], "drogueria-medifarma-paz-paz-de-ariporo"],
    [5, "drogueria", "Droguería Super Salud Plus La Paz", "Droguería", [], "drogueria-super-salud-plus-la-paz-paz-de-ariporo"],
    [5, "drogueria", "Droguería Surtidrogas La Real", "Droguería", [], "drogueria-surtidrogas-la-real-paz-de-ariporo"],
    [5, "drogueria", "Droguería Vital y Salud", "Droguería", [], "drogueria-vital-y-salud-paz-de-ariporo"],
    [5, "minimercado", "Droguería y Supermarket Don Luis", "Minimercado", [], "drogueria-y-supermarket-don-luis-paz-de-ariporo"],
    [5, "drogueria", "Drogas Junior", "Droguería", [], "drogas-junior-paz-de-ariporo"],
    [5, "drogueria", "Drogas Karolina de la Paz", "Droguería", [], "drogas-karolina-de-la-paz-paz-de-ariporo"],
    [5, "drogueria", "Drogas Unicentro", "Droguería", [], "drogas-unicentro-paz-de-ariporo"],
    [5, "drogueria", "Droguería Don Andrés de la Paz", "Droguería", [], "drogueria-don-andres-de-la-paz-paz-de-ariporo"],
    [5, "drogueria", "Droguería El Descuento", "Droguería", [], "drogueria-el-descuento-paz-de-ariporo"],
    [5, "drogueria", "Droguería El Ángel de tu Salud", "Droguería", [], "drogueria-el-angel-de-tu-salud-paz-de-ariporo"],
    [5, "drogueria", "Droguería Farmanare La Paz", "Droguería", [], "drogueria-farmanare-la-paz-paz-de-ariporo"],
    [5, "drogueria", "Droguería Kamilos", "Droguería", [], "drogueria-kamilos-paz-de-ariporo"],
    [5, "drogueria", "Droguería Multifamiliar", "Droguería", [], "drogueria-multifamiliar-paz-de-ariporo"],
    [5, "drogueria", "Droguería Pazana", "Droguería", [], "drogueria-pazana-paz-de-ariporo"],
    [5, "drogueria", "Droguería Salud y Esperanza", "Droguería", [], "drogueria-salud-y-esperanza-paz-de-ariporo"],
    [5, "drogueria", "Droguería San Alberto", "Droguería", [], "drogueria-san-alberto-paz-de-ariporo"],
    [5, "licorera", "Licorera El Bodegón de la Paz", "Licorera", [], "licorera-el-bodegon-de-la-paz-paz-de-ariporo"],
    [5, "drogueria", "Mifarma Droguería PZA", "Droguería", [], "mifarma-drogueria-pza-paz-de-ariporo"],
    [5, "restaurante", "Pizza y Comidas Rápidas (Cra. 10)", "Pizza", ["Pizza"], "pizza-y-comidas-rapidas-cra-10-paz-de-ariporo"],
    [5, "restaurante", "Restaurante Guarulo", "Comida típica", ["Almuerzos"], "restaurante-guarulo-paz-de-ariporo"],
    [5, "restaurante", "Restaurante L&L El Marinero", "Pescado · Mariscos", [], "restaurante-l-l-el-marinero-paz-de-ariporo"],
    [5, "otro", "Agrolandia Agrícola & Ganadera", "Agropecuaria", [], "agrolandia-agricola-ganadera-paz-de-ariporo"],
    [5, "otro", "Agroveterinaria El Criollo", "Agropecuaria", [], "agroveterinaria-el-criollo-paz-de-ariporo"],
    [5, "ferreteria", "Cerámicas San Roque", "Ferretería", [], "ceramicas-san-roque-paz-de-ariporo"],
    [5, "restaurante", "Coffee Bar San Felipe", "Café · Bar", [], "coffee-bar-san-felipe-paz-de-ariporo"],
    [5, "ferreteria", "Pintumezclas del Llano", "Ferretería", [], "pintumezclas-del-llano-paz-de-ariporo"],
    [5, "ferreteria", "PVC Surti Manare", "Ferretería", [], "pvc-surti-manare-paz-de-ariporo"],
    [6, "drogueria", "Droguería Farmaen1", "Droguería", [], "drogueria-farmaen1-puerto-lopez"],
    [6, "drogueria", "Super Drogas La Quinta", "Droguería", [], "super-drogas-la-quinta-puerto-lopez"],
    [6, "drogueria", "Ana Vital Droguería", "Droguería", [], "ana-vital-drogueria-puerto-lopez"],
    [6, "restaurante", "Asadero Pollito con Papas", "Pollo", ["Pollo"], "asadero-pollito-con-papas-puerto-lopez"],
    [6, "drogueria", "Droguería Castaño", "Droguería", [], "drogueria-castano-puerto-lopez"],
    [6, "drogueria", "Droguería Copidrogas", "Droguería", [], "drogueria-copidrogas-puerto-lopez"],
    [6, "drogueria", "Droguería Copifam", "Droguería", [], "drogueria-copifam-puerto-lopez"],
    [6, "drogueria", "Droguería Jhorman", "Droguería", [], "drogueria-jhorman-puerto-lopez"],
    [6, "drogueria", "Droguería Menegua", "Droguería", [], "drogueria-menegua-puerto-lopez"],
    [6, "drogueria", "Droguería Médica", "Droguería", [], "drogueria-medica-puerto-lopez"],
    [6, "drogueria", "Droguería Pharmawilliam", "Droguería", [], "drogueria-pharmawilliam-puerto-lopez"],
    [6, "restaurante", "El Portal Criollo", "Comida típica", ["Almuerzos"], "el-portal-criollo-puerto-lopez"],
    [6, "restaurante", "El Toro Puerto López", "Asadero · Parrilla", ["Asados"], "el-toro-puerto-lopez"],
    [6, "drogueria", "Farmacia Amiga Divad", "Droguería", [], "farmacia-amiga-divad-puerto-lopez"],
    [6, "floristeria", "Floristería Jessika", "Floristería", [], "floristeria-jessika-puerto-lopez"],
    [6, "floristeria", "Floristería Modelo", "Floristería", [], "floristeria-modelo-puerto-lopez"],
    [6, "drogueria", "Hugo Drogas", "Droguería", [], "hugo-drogas-puerto-lopez"],
    [6, "restaurante", "Janipa Restaurante", "Café · Restaurante", [], "janipa-restaurante-puerto-lopez"],
    [6, "restaurante", "Restaurante Donde Zenaida", "Comida típica", ["Almuerzos"], "restaurante-donde-zenaida-puerto-lopez"],
    [6, "restaurante", "Restaurante La 14 del Pto", "Restaurante", ["Almuerzos"], "restaurante-la-14-del-pto-puerto-lopez"],
    [6, "restaurante", "Restaurante Santandereano", "Comida típica", ["Almuerzos"], "restaurante-santandereano-puerto-lopez"],
    [6, "restaurante", "Restaurante Su Taita", "Comida típica", ["Almuerzos"], "restaurante-su-taita-puerto-lopez"],
    [6, "restaurante", "Texas Burger Puerto López", "Hamburguesas", ["Hamburguesas"], "texas-burger-puerto-lopez"],
    [6, "ferreteria", "Ferrepinturas del Puerto", "Ferretería", [], "ferrepinturas-del-puerto-puerto-lopez"],
    [6, "restaurante", "Rancho Club El Primo (hostal y restaurante)", "Comida típica", ["Almuerzos"], "rancho-club-el-primo-hostal-y-restaurante-puerto-lopez"],
    [7, "restaurante", "Comidas Rápidas Donde Chiras", "Comidas rápidas", [], "comidas-rapidas-donde-chiras-saravena"],
    [7, "restaurante", "Comidas Rápidas YESZ", "Comidas rápidas", [], "comidas-rapidas-yesz-saravena"],
    [7, "drogueria", "Droguería Chaparros", "Droguería", [], "drogueria-chaparros-saravena"],
    [7, "drogueria", "Droguería Farma Ideal del Piedemonte", "Droguería", [], "drogueria-farma-ideal-del-piedemonte-saravena"],
    [7, "drogueria", "Droguería Farmadíaz", "Droguería", [], "drogueria-farmadiaz-saravena"],
    [7, "drogueria", "Droguería Farmaoriente", "Droguería", [], "drogueria-farmaoriente-saravena"],
    [7, "drogueria", "Droguería Salud Total La 16", "Droguería", [], "drogueria-salud-total-la-16-saravena"],
    [7, "drogueria", "Droguería San Antonio", "Droguería", [], "drogueria-san-antonio-saravena"],
    [7, "drogueria", "Droguería Santa Eduviges", "Droguería", [], "drogueria-santa-eduviges-saravena"],
    [7, "drogueria", "Droguería Uniclínica", "Droguería", [], "drogueria-uniclinica-saravena"],
    [7, "drogueria", "Droguería y Perfumería Karen", "Droguería", [], "drogueria-y-perfumeria-karen-saravena"],
    [7, "drogueria", "Droguería Ética", "Droguería", [], "drogueria-etica-saravena"],
    [7, "drogueria", "DROXI Total Farma", "Droguería", [], "droxi-total-farma-saravena"],
    [7, "restaurante", "El Butaco", "Asadero · Parrilla", ["Asados"], "el-butaco-saravena"],
    [7, "drogueria", "Farma G&D Asociados", "Droguería", [], "farma-g-d-asociados-saravena"],
    [7, "drogueria", "Farmacenter Santander III", "Droguería", [], "farmacenter-santander-iii-saravena"],
    [7, "drogueria", "Farmandrés", "Droguería", [], "farmandres-saravena"],
    [7, "drogueria", "Servidrogas", "Droguería", [], "servidrogas-saravena"],
    [7, "drogueria", "Biofarmas", "Droguería", [], "biofarmas-saravena"],
    [7, "drogueria", "Drogas Al Kosto", "Droguería", [], "drogas-al-kosto-saravena"],
    [7, "drogueria", "Droguería del Pueblo", "Droguería", [], "drogueria-del-pueblo-saravena"],
    [7, "drogueria", "Droguería Farmacuba", "Droguería", [], "drogueria-farmacuba-saravena"],
    [7, "drogueria", "Droguería Los Paisasos", "Droguería", [], "drogueria-los-paisasos-saravena"],
    [7, "drogueria", "Droguería Mis Paisas", "Droguería", [], "drogueria-mis-paisas-saravena"],
    [7, "drogueria", "Droguería Monserrate", "Droguería", [], "drogueria-monserrate-saravena"],
    [7, "drogueria", "Droguería Santa Brígida", "Droguería", [], "drogueria-santa-brigida-saravena"],
    [7, "drogueria", "Droguería Santander", "Droguería", [], "drogueria-santander-saravena"],
    [7, "drogueria", "Farmacenter Santander II", "Droguería", [], "farmacenter-santander-ii-saravena"],
    [7, "drogueria", "Farmacia La 13", "Droguería", [], "farmacia-la-13-saravena"],
    [7, "restaurante", "K-repa Saravena", "Comidas rápidas", [], "k-repa-saravena"],
    [7, "restaurante", "La Fontana", "Restaurante", ["Almuerzos"], "la-fontana-saravena"],
    [7, "restaurante", "Pecos Bill", "Restaurante", ["Almuerzos"], "pecos-bill-saravena"],
    [7, "restaurante", "Restaurante Wanú Comidas Rápidas", "Comidas rápidas", [], "restaurante-wanu-comidas-rapidas-saravena"],
    [7, "restaurante", "Ñaños", "Restaurante", ["Almuerzos"], "nanos-saravena"],
    [7, "restaurante", "B&liss Coffee Pub", "Café · Bar", [], "b-liss-coffee-pub-saravena"],
    [7, "otro", "Distribuidora Marcoagro", "Agropecuaria", [], "distribuidora-marcoagro-saravena"],
    [7, "drogueria", "Farmacenter Alkosto", "Droguería", [], "farmacenter-alkosto-saravena"],
    [7, "ferreteria", "Ferretería Delgadillo", "Ferretería", [], "ferreteria-delgadillo-saravena"],
    [7, "ferreteria", "Ferretería La Campana", "Ferretería", [], "ferreteria-la-campana-saravena"],
    [8, "restaurante", "Asadero La Jaula", "Asadero", ["Asados"], "asadero-la-jaula-tame"],
    [8, "drogueria", "Droguería Flor Amarillo", "Droguería", [], "drogueria-flor-amarillo-tame"],
    [8, "drogueria", "Droguería Santa Ana", "Droguería", [], "drogueria-santa-ana-tame"],
    [8, "drogueria", "Farmacastill", "Droguería", [], "farmacastill-tame"],
    [8, "drogueria", "Farmavicena", "Droguería", [], "farmavicena-tame"],
    [8, "drogueria", "Servifarma S&J", "Droguería", [], "servifarma-s-j-tame"],
    [8, "restaurante", "Arroces y Pastas", "Comidas rápidas", [], "arroces-y-pastas-tame"],
    [8, "restaurante", "Artesian", "Restaurante", ["Almuerzos"], "artesian-tame"],
    [8, "restaurante", "Asadero Los Halcones", "Asadero", ["Asados"], "asadero-los-halcones-tame"],
    [8, "drogueria", "Droguería Cristal", "Droguería", [], "drogueria-cristal-tame"],
    [8, "drogueria", "Droguería El Paisa", "Droguería", [], "drogueria-el-paisa-tame"],
    [8, "restaurante", "El Flautista", "Comidas rápidas", [], "el-flautista-tame"],
    [8, "restaurante", "Empanaditas.com", "Comidas rápidas", [], "empanaditas-com-tame"],
    [8, "drogueria", "Farmacia Farmafull San Pablo", "Droguería", [], "farmacia-farmafull-san-pablo-tame"],
    [8, "restaurante", "Génovas Llanero Emprendedor", "Comida típica", ["Almuerzos"], "genovas-llanero-emprendedor-tame"],
    [8, "restaurante", "Hallaca Llanera", "Comida típica", ["Almuerzos"], "hallaca-llanera-tame"],
    [8, "restaurante", "Hamburguesas de mi Pueblo", "Hamburguesas", ["Hamburguesas"], "hamburguesas-de-mi-pueblo-tame"],
    [8, "restaurante", "La Cachama del Palmar", "Pescado · Comida típica", [], "la-cachama-del-palmar-tame"],
    [8, "restaurante", "La Parrilla de Elvis", "Hamburguesas", ["Hamburguesas"], "la-parrilla-de-elvis-tame"],
    [8, "restaurante", "Longanizas Donde Lady", "Comida típica", ["Almuerzos"], "longanizas-donde-lady-tame"],
    [8, "restaurante", "Madurados Carbón y Parrilla", "Asadero · Parrilla", ["Asados"], "madurados-carbon-y-parrilla-tame"],
    [8, "restaurante", "Matecandela Punto Criollo", "Comida típica", ["Almuerzos"], "matecandela-punto-criollo-tame"],
    [8, "restaurante", "Nandez", "Restaurante", ["Almuerzos"], "nandez-tame"],
    [8, "restaurante", "Nova Fábrica de Sabores", "Restaurante", ["Almuerzos"], "nova-fabrica-de-sabores-tame"],
    [8, "restaurante", "Nómada Mercado Gastronómico", "Restaurante", ["Almuerzos"], "nomada-mercado-gastronomico-tame"],
    [8, "restaurante", "Rapyk Broaster", "Pollo", ["Pollo"], "rapyk-broaster-tame"],
    [8, "restaurante", "Restaurante Como en Casa", "Comida típica", ["Almuerzos"], "restaurante-como-en-casa-tame"],
    [8, "restaurante", "Restaurante Doña Juana", "Comida típica", ["Almuerzos"], "restaurante-dona-juana-tame"],
    [8, "restaurante", "Restaurante Madera y Tierra", "Comida típica", ["Almuerzos"], "restaurante-madera-y-tierra-tame"],
    [8, "restaurante", "Sanabria Café-Bistró", "Café · Restaurante", [], "sanabria-cafe-bistro-tame"],
    [8, "restaurante", "TAM Cafeinados", "Café", [], "tam-cafeinados-tame"],
    [8, "restaurante", "Tati Comidas Rápidas", "Comidas rápidas", [], "tati-comidas-rapidas-tame"],
    [8, "minimercado", "Tienda Maná del Oriente", "Minimercado", [], "tienda-mana-del-oriente-tame"],
    [8, "restaurante", "Tolúa Cocina Local", "Restaurante", ["Almuerzos"], "tolua-cocina-local-tame"],
    [8, "restaurante", "Toretos Parrilla Bar", "Asadero · Parrilla", ["Asados"], "toretos-parrilla-bar-tame"],
    [8, "restaurante", "Tungos Chivon", "Comida típica", ["Almuerzos"], "tungos-chivon-tame"],
    [8, "restaurante", "Balneario y Restaurante La Chamiza", "Restaurante", ["Almuerzos"], "balneario-y-restaurante-la-chamiza-tame"],
    [8, "restaurante", "Casa de Banquetes Shaddai", "Comidas rápidas", [], "casa-de-banquetes-shaddai-tame"],
    [8, "restaurante", "Casabe Beer & Food", "Restaurante · Bar", [], "casabe-beer-food-tame"],
    [8, "ferreteria", "Ferreléctricos Tame", "Ferretería", [], "ferrelectricos-tame"],
    [8, "restaurante", "Holistic Season Restaurante Bar", "Restaurante · Bar", [], "holistic-season-restaurante-bar-tame"],
    [8, "restaurante", "Pietra Gastropub", "Bar · Mariscos", [], "pietra-gastropub-tame"],
    [8, "otro", "Punto & Coma", "Carnicería", [], "punto-coma-tame"],
    [8, "restaurante", "Sabor Local & Moe's Bar", "Restaurante · Bar", [], "sabor-local-moe-s-bar-tame"],
    [9, "drogueria", "Droguería Alemana Tauramena", "Droguería", [], "drogueria-alemana-tauramena"],
    [9, "drogueria", "Droguería La Salud Store", "Droguería", [], "drogueria-la-salud-store-tauramena"],
    [9, "drogueria", "Droguería Megadescuentos", "Droguería", [], "drogueria-megadescuentos-tauramena"],
    [9, "drogueria", "Droguería Mejorana", "Droguería", [], "drogueria-mejorana-tauramena"],
    [9, "drogueria", "Droguería Santillana", "Droguería", [], "drogueria-santillana-tauramena"],
    [9, "drogueria", "Droguería Servidescuento", "Droguería", [], "drogueria-servidescuento-tauramena"],
    [9, "drogueria", "Droguería Tauramena", "Droguería", [], "drogueria-tauramena"],
    [9, "restaurante", "Container Bikers", "Comidas rápidas", [], "container-bikers-tauramena"],
    [9, "drogueria", "Droguería Economidrogas", "Droguería", [], "drogueria-economidrogas-tauramena"],
    [9, "drogueria", "Droguería La Primavera", "Droguería", [], "drogueria-la-primavera-tauramena"],
    [9, "drogueria", "Droguería Mastranto", "Droguería", [], "drogueria-mastranto-tauramena"],
    [9, "drogueria", "Droguería Palmarito", "Droguería", [], "drogueria-palmarito-tauramena"],
    [9, "drogueria", "Droguería Parkway", "Droguería", [], "drogueria-parkway-tauramena"],
    [9, "drogueria", "Droguería San Juan", "Droguería", [], "drogueria-san-juan-tauramena"],
    [9, "drogueria", "Droguería Tierradentro", "Droguería", [], "drogueria-tierradentro-tauramena"],
    [9, "licorera", "Licorera La 19", "Licorera", [], "licorera-la-19-tauramena"],
    [9, "restaurante", "UTTAMU Restaurante Bar", "Restaurante · Bar", [], "uttamu-restaurante-bar-tauramena"]
  ];
  PRONTO = PRONTO.concat(PRONTO2.map(function (x) { return { id: x[5], kind: x[1], name: x[2], sub: x[3] || kindOf({ kind: x[1] }).t, cats: x[4], town: TOWNS2[x[0]] }; }));
  // Businesses customers suggested (online: approved ones from Supabase; demo: the ones you suggested on this phone)
  var EXTRA = [], SK = 'pyi-sug';
  function extraFrom(r) { return { id: r.slug, kind: r.kind, tipo: r.tipo || '', name: r.name, sub: kindOf(r).t, cats: [], town: r.town || 'Villanueva', extra: true }; }
  if (!ONLINE) try { EXTRA = (JSON.parse(localStorage.getItem(SK) || '[]') || []).map(extraFrom); } catch (e) { EXTRA = []; }
  // Kind corrected by the admin («Cambiar» in Lo piden), stored per slug in Supabase (pronto_kinds, via pronto_meta).
  function fixKind(p) {
    var k = META && META.kinds && META.kinds[p.id], n = META && META.names && META.names[p.id];
    if ((!k || k === p.kind) && (!n || n === p.name)) return p;
    var o = {}; for (var x in p) o[x] = p[x];
    if (k && k !== p.kind) { o.kind = k; o.sub = kindOf({ kind: k }).t; if (!kindOf({ kind: k }).food) o.cats = []; }
    if (n) o.name = n;
    return o;
  }
  function allPronto() { var have = {}; PRONTO.forEach(function (p) { have[p.id] = 1; }); return PRONTO.concat(EXTRA.filter(function (p) { return !have[p.id]; })).map(fixKind); }
  function myTown() { if (ui.ptown == null) { try { ui.ptown = localStorage.getItem('pyi-town') || ''; } catch (e) { ui.ptown = ''; } } return ui.ptown || 'Villanueva'; }
  function townsOf(list) { var t = []; list.forEach(function (p) { if (t.indexOf(p.town) < 0) t.push(p.town); }); return t; }
  function normName(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ')
      .replace(/\b(asadero|restaurante|y|el|la|los|las|de|del|drogueria|pizzeria|panaderia|floristeria|licorera|hotel|villanueva)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // the ones not (yet) in the app as a real business
  function sameBiz(a, b) { var n = normName(a), h = normName(b); return !!n && !!h && (h === n || (n.length > 4 && h.indexOf(n) >= 0) || (h.length > 4 && n.indexOf(h) >= 0)); }
  // the real business in the app that matches a "pronto" entry (once it joined)
  function joinedAs(p) { var lk = META.links[p.id] && R(META.links[p.id]); if (lk && lk.id) return lk; for (var i = 0; i < RESTAURANTS.length; i++) if (townOf(RESTAURANTS[i]) === p.town && sameBiz(p.name, RESTAURANTS[i].name)) return RESTAURANTS[i]; return null; }
  function pronto() { return allPronto().filter(function (p) { return !joinedAs(p); }); }
  function prontoHere() { var t = myTown(); return pronto().filter(function (p) { return p.town === t; }); }
  // ---------- "X personas lo piden" ----------
  // One request per person per business. Online: counted in Supabase (pronto_votes, one per anonymous account).
  // Demo: a made-up starting number per business plus your own click, all on this phone.
  var VK = 'pyi-votes', myV = {};
  try { myV = JSON.parse(localStorage.getItem(VK) || '{}') || {}; } catch (e) { myV = {}; }
  var votes = { n: {}, at: 0, busy: false, ok: !ONLINE };
  function demoBase(p) { var h = 0; for (var i = 0; i < p.id.length; i++) h = (h * 31 + p.id.charCodeAt(i)) % 997; return 3 + h % 38; }
  function voteN(p) { return ONLINE ? (votes.n[p.id] || 0) : (p.extra ? 0 : demoBase(p)) + (myV[p.id] ? 1 : 0); }
  function loadVotes() {
    loadMeta();
    if (!ONLINE || votes.busy || now() - votes.at < 60000) return;
    votes.busy = true; votes.at = now();
    CLOUD.bizExtra().then(function (rows) { EXTRA = rows.map(extraFrom); safeRender(); }, function () {});
    CLOUD.bizCounts().then(function (rows) {
      votes.busy = false; votes.ok = true; votes.n = {};
      rows.forEach(function (r) { votes.n[r.slug] = r.n; if (r.mine) myV[r.slug] = 1; });
      safeRender();
    }, function () { votes.busy = false; });
  }
  function vote(id) {
    var p = prontoById(id); if (!p || myV[id]) return;
    myV[id] = 1; try { localStorage.setItem(VK, JSON.stringify(myV)); } catch (e) {}
    if (ONLINE) {
      votes.n[id] = (votes.n[id] || 0) + 1;
      CLOUD.voteBiz(id).then(function (n) { votes.ok = true; votes.n[id] = n; safeRender(); }, function () {});
    }
  }
  function personas(n) { return n === 1 ? '1 persona' : n + ' personas'; }
  function prontoById(id) { var a = allPronto(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function joinLink(p) { return (WEB || BASE) + 'live/#/rest/registro' + (p && p.id ? '?n=' + encodeURIComponent(p.id) : ''); }
  function pageLink(p) { return (WEB || BASE) + 'live/#/negocio/' + p.id; }
  function inviteText(p) {
    var n = voteN(p) + (myV[p.id] ? 0 : 1);
    return '¡Hola! Me gustaría pedirles a domicilio por Pido y Ido, la app de domicilios de ' + p.town + '.' +
      (votes.ok && n > 1 ? ' Ya somos ' + n + ' personas que lo pedimos, miren: ' + pageLink(p) + ' .' : '') +
      ' ¿Se animan a inscribirse? Es gratis y les llegan pedidos de todo el municipio: ' + joinLink(p);
  }
  function inviteHref(p) { return 'https://wa.me/?text=' + encodeURIComponent(inviteText(p)); }
  function prontoRow(p) {
    return '<div class="pr-row"><a class="pr-main" href="#/negocio/' + p.id + '">' + cover({ kind: p.kind }, 'thumb s44 pr-ph') +
      '<div class="grow"><div class="b ellipsis">' + esc(p.name) + '</div><div class="small muted ellipsis">' + esc(p.sub) + (p.town !== myTown() ? ' · ' + esc(p.town) : '') + (votes.ok && voteN(p) ? ' · <span class="pr-n">' + voteN(p) + ' lo piden</span>' : '') + '</div></div></a>' +
      '<button class="pr-inv' + (myV[p.id] ? '' : ' hot') + '" data-a="pidelo" data-v="' + p.id + '" aria-label="Pedir que ' + esc(p.name) + ' se una">' + (myV[p.id] ? ic('send', 15, { sw: 2.2 }) + 'Invitar' : ic('heart', 15, { sw: 2.4 }) + '¡Pídelo!') + '</button></div>';
  }
  function sugLink(q) { return '<a class="pr-suggest mt16" href="#/sugerir?n=' + encodeURIComponent(String(q || '').trim()) + '">' + ic('plus', 18, { sw: 2.4 }) + '<span><b>¿No encuentras un negocio?</b> Sugiérelo y lo agregamos a “Pronto en Pido y Ido”.</span></a>'; }
  // Customer suggests a business that is not in the list yet. Online it appears after approval (or 3 different people).
  function scrSugerir(query) {
    if (!ui.sug || (query && query.n && ui.sug.from !== query.n)) ui.sug = { name: (query && query.n) || '', kind: 'restaurante', town: myTown(), note: '', from: query && query.n };
    var f = ui.sug, err = ui.sugErr || '';
    if (ui.sugDone) return '<div class="screen">' + topbar('¡Gracias!', '/inicio') + '<div class="card center" style="padding:28px 18px"><div class="pr-owner-ic" style="margin:0 auto">' + ic('check', 26, { sw: 2.6 }) + '</div>' +
      '<div class="t-h2 mt12">Recibimos tu sugerencia</div><div class="muted mt8" style="line-height:1.45">Revisamos <b>' + esc(ui.sugDone) + '</b> y, si está bien, aparece en “Pronto en Pido y Ido” para que más vecinos lo pidan. Tu voto ya cuenta.</div>' +
      '<a class="btn btn-primary btn-block mt16" href="#/inicio">Volver al inicio</a><button class="btn btn-ghost btn-block mt8" data-a="sugAgain">Sugerir otro</button></div></div>';
    var towns = townsOf(allPronto()); if (towns.indexOf(f.town) < 0 && f.town) towns.push(f.town);
    return '<div class="screen has-cta">' + topbar('Sugerir un negocio', '/inicio', 'Restaurante o tienda que te gustaría ver aquí') +
      '<div class="card"><div class="field"><label class="label" for="sg1">Nombre del negocio</label><input class="input' + (err === 'name' ? ' err' : '') + '" id="sg1" data-m="ui.sug.name" value="' + esc(f.name) + '" maxlength="80" placeholder="Ej.: Asadero Los Compadres" autocomplete="off"></div>' +
      '<div class="label mt12">¿Qué es?</div>' + kindGroups(f.kind, 'sugKind', { tipo: { path: 'ui.sug.tipo', val: f.tipo, err: err === 'tipo' } }) +
      '<div class="field mt12"><label class="label" for="sg2">Municipio</label><input class="input' + (err === 'town' ? ' err' : '') + '" id="sg2" data-m="ui.sug.town" value="' + esc(f.town) + '" maxlength="40" list="sgTowns" autocomplete="off"><datalist id="sgTowns">' + towns.map(function (t) { return '<option value="' + esc(t) + '">'; }).join('') + '</datalist></div>' +
      '<div class="field"><label class="label" for="sg3">Algo más (opcional)</label><textarea class="input" id="sg3" data-m="ui.sug.note" rows="2" maxlength="300" placeholder="Dónde queda, qué venden…">' + esc(f.note) + '</textarea></div></div>' +
      '<div class="small muted mt12">No pongas teléfonos ni datos personales. Revisamos cada sugerencia antes de mostrarla.</div>' +
      '<div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="sugSend"' + (ui.sugBusy ? ' disabled' : '') + '>' + (ui.sugBusy ? 'Enviando…' : 'Enviar sugerencia') + '</button></div></div>';
  }
  // Own page for a business that has not joined yet: #/negocio/<slug>. Shareable. Not orderable.
  function scrNegocio(id) {
    var p = prontoById(id);
    if (!p) return '<div class="screen">' + topbar('Negocio', '/inicio') + '<div class="empty">No encontramos este negocio.</div></div>';
    var j = joinedAs(p);
    if (j && shown().indexOf(j) >= 0) { setTimeout(function () { location.replace('#/r/' + j.id); }, 0); return scrLoading(j.name); }
    loadVotes();
    var k = kindOf(p), shop = isShop(p), word = shop ? 'negocio' : 'restaurante', n = voteN(p), me = !!myV[p.id];
    var alt = shown().filter(function (r) { return isShop(r) ? r.kind === p.kind : !shop && (!p.cats.length || catsOf(r).some(function (c) { return p.cats.indexOf(c) >= 0; })); }).slice(0, 3);
    var share = 'https://wa.me/?text=' + encodeURIComponent(friendsText(p));
    var h = '<div class="screen flush"><div class="hero pr-hero">' + cover({ kind: p.kind }, '', 'height:200px;width:100%') +
      '<a class="icon-btn back" href="#/inicio" aria-label="Volver">' + ic('back', 22) + '</a>' +
      '<a class="icon-btn fav" data-inv="' + p.id + '" data-via="wa" target="_blank" rel="noopener" href="' + share + '" aria-label="Compartir esta página">' + ic('share', 20) + '</a></div>' +
      '<div class="card raised info-card"><span class="pr-tag">' + ic('clock', 13, { sw: 2.4 }) + 'Aún no está en Pido y Ido</span>' +
      '<h1 class="t-title mt8" style="font-size:24px">' + esc(p.name) + '</h1><div class="small muted mt4">' + ic(k.icon, 14) + ' ' + esc(p.sub) + ' · ' + esc(p.town) + '</div>' +
      '<div class="note grey mt12">Por ahora no le puedes pedir aquí. Cuando se una, vas a ver su ' + (shop ? 'catálogo' : 'menú') + ' en esta misma página.</div></div>' +
      '<div class="pad">' +
      '<div class="card mt20 pr-demand">' + (votes.ok ? (n ? '<div class="pr-big">' + n + '</div><div class="b mt4" style="font-size:16px">' + (n === 1 ? 'persona ya pidió' : 'personas ya pidieron') + ' que ' + esc(p.name) + ' se una a Pido y Ido</div>' :
        '<div class="b" style="font-size:16px">Sé la primera persona en pedir que ' + esc(p.name) + ' se una</div>') : '<div class="b" style="font-size:16px">¿Quieres pedirle a domicilio a ' + esc(p.name) + '?</div>') +
        (me ? '<div class="pr-done mt12">' + ic('check', 18, { sw: 2.6 }) + (n > 1 ? 'Tú y ' + personas(n - 1) + ' más lo están pidiendo' : 'Ya lo pediste') + '</div>' :
          '<button class="btn btn-primary btn-block btn-xl mt12" data-a="pidelo" data-v="' + p.id + '">' + ic('heart', 18, { sw: 2.4 }) + ' ¡Pídelo!</button>') +
        '<div class="xs muted mt8">Se cuenta una vez por celular. ' + (shop ? 'El negocio' : 'El restaurante') + ' ve este número cuando abre esta página.</div></div>' +
      '<div class="pr-ask mt16"><span class="pr-ask-ic">' + ic('heart', 20, { sw: 2.2 }) + '</span><span><b>¿Te gusta este ' + word + '?</b> Pídele que se una a Pido y Ido. Así le puedes pedir a domicilio desde tu celular, y pagas al recibir.</span></div>' +
      '<div class="t-h2 mt24">¿Cómo puedes ayudar?</div>' +
      '<div class="card mt12 pr-help">' +
        '<div class="pr-step"><span class="n">1</span><div class="grow"><div class="b">Invítalo por WhatsApp</div><div class="small muted">Le mandas un mensaje listo con el enlace para inscribirse gratis.</div></div></div>' +
        '<a class="btn btn-' + (me ? 'primary' : 'outline') + ' btn-block mt8" data-inv="' + p.id + '" data-via="wa_negocio" target="_blank" rel="noopener" href="' + inviteHref(p) + '">' + ic('send', 18) + ' Invitar por WhatsApp</a>' +
        '<div class="pr-step mt16"><span class="n">2</span><div class="grow"><div class="b">Díselo cuando vayas</div><div class="small muted">“¿Ya están en Pido y Ido? Me gustaría pedirles a domicilio.”</div></div></div>' +
        '<div class="pr-step mt16"><span class="n">3</span><div class="grow"><div class="b">Comparte esta página</div><div class="small muted">Entre más vecinos lo pidan, más rápido se une.</div></div></div>' +
        '<button class="btn btn-outline btn-block mt8" data-a="pidelo" data-v="' + p.id + '">' + ic('share', 18) + ' Compartir en WhatsApp, Facebook o Instagram</button>' +
      '</div>' +
      (alt.length ? '<div class="t-h2 mt24">Mientras tanto, pide en</div><div class="card mt12" style="padding:4px 14px">' + alt.map(function (r) {
        return '<a class="list-row" href="#/r/' + r.id + '">' + cover(r, 'thumb') + '<div class="grow"><div class="b">' + esc(r.name) + '</div><div class="small muted">' + esc(r.sub || kindOf(r).t) + ' · ' + r.eta + '</div>' + estadoLinea(r) + '</div>' + ic('right', 18) + '</a>';
      }).join('') + '</div>' : '') +
      '<div class="card mt24 pr-owner"><div class="row" style="gap:12px"><span class="pr-owner-ic">' + ic('store', 22) + '</span><div class="grow"><div class="b">¿Eres el dueño de ' + esc(p.name) + '?</div><div class="small muted mt4">' + (votes.ok && n ? '<b style="color:var(--text)">' + personas(n) + ' ya te quieren pedir por Pido y Ido.</b> ' : '') + 'Inscríbete gratis en 10 minutos y recibe pedidos de todo Villanueva por WhatsApp. Sin contrato.</div></div></div>' +
      '<button class="btn btn-soft btn-block mt12" data-a="claim" data-v="' + p.id + '">Inscribir mi ' + word + ' gratis</button></div>' +
      '<div class="xs muted center mt16" style="padding-bottom:24px">Este ' + word + ' no tiene relación con Pido y Ido. Mostramos solo su nombre para que los vecinos lo puedan invitar.</div>' +
      '</div></div>';
    return h;
  }
  // ---------- ¡Pídelo!, invitaciones, Reto y Alcalde (030-pidelo-alcalde.sql) ----------
  // META: ajustes del admin (meta del Reto, premio, desde cuántos votos se invita) + negocios «Pronto» que ya se unieron.
  var META = { invite_at: 25, reto_meta: 30, reto_premio: '', links: {}, kinds: {}, names: {}, at: 0, busy: false };
  function loadMeta() {
    if (!ONLINE || META.busy || now() - META.at < 120000) return;
    META.busy = true; META.at = now();
    CLOUD.prontoMeta().then(function (m) { META.busy = false; if (m) { Object.assign(META, m); META.links = m.links || {}; META.kinds = m.kinds || {}; META.names = m.names || {}; safeRender(); } }, function () { META.busy = false; });
  }
  // Invitaciones que hice desde este celular: { slug: { via: [...], at, town } }
  var IK = 'pyi-inv', myInv = {};
  try { myInv = JSON.parse(localStorage.getItem(IK) || '{}') || {}; } catch (e) { myInv = {}; }
  function logInvite(id, via) {
    var p = prontoById(id); if (!p) return;
    vote(id);
    var x = myInv[id] || (myInv[id] = { via: [], at: now(), town: p.town });
    if (x.via.indexOf(via) < 0) x.via.push(via);
    try { localStorage.setItem(IK, JSON.stringify(myInv)); } catch (e) {}
    if (ONLINE) CLOUD.logInvite(id, p.town, via).catch(function () {});
    if (!S.vecino || !S.vecino.set) setVecino(S.user.name ? nombreCorto(S.user.name) : '', false, true);
  }
  function invN() { return Object.keys(myInv).length; }
  function invHere(t) { return Object.keys(myInv).filter(function (k) { return (myInv[k].town || 'Villanueva') === t; }).length; }
  // «Luz Marina Rojas» → «Luz R.»
  function nombreCorto(n) { var w = String(n || '').trim().split(/\s+/).filter(Boolean); if (!w.length) return ''; return w[0].slice(0, 20) + (w.length > 1 ? ' ' + w[w.length - 1][0].toUpperCase() + '.' : ''); }
  function setVecino(nombre, oculto, quiet) {
    S.vecino = { nombre: String(nombre || '').trim().slice(0, 30), oculto: !!oculto, set: !quiet || (S.vecino && S.vecino.set) }; save();
    if (ONLINE) CLOUD.setVecino(S.vecino.nombre, S.vecino.oculto).catch(function () {});
  }
  function shareLink(p) { return (WEB || BASE) + 'live/?negocio=' + encodeURIComponent(p.id); }
  function friendsText(p) {
    var n = voteN(p);
    return '¿Te gusta ' + p.name + '? Todavía no está en Pido y Ido.' + (n > 1 ? ' Ya somos ' + n + ' vecinos pidiéndolo.' : '') + ' Entra y pídelo tú también, así se une más rápido: ' + shareLink(p);
  }
  // Botón «¡Pídelo!»: cuenta el voto y abre las formas de contarlo.
  function pideloSheet(id) {
    var p = prontoById(id); if (!p) return;
    var was = !!myV[id]; vote(id);
    var n = voteN(p) + (ONLINE && !was && !votes.n[id] ? 1 : 0);
    var ig = 'linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)';
    function row(href, via, bg, icon, t, s, act) {
      return (act ? '<button class="sh-row" data-a="' + act + '" data-v="' + p.id + '">' : '<a class="sh-row" target="_blank" rel="noopener" href="' + href + '" data-inv="' + p.id + '" data-via="' + via + '">') +
        '<span class="sh-ic" style="background:' + bg + '">' + icon + '</span><span class="grow"><span class="b" style="display:block">' + t + '</span><span class="small muted">' + s + '</span></span>' + ic('right', 18) + (act ? '</button>' : '</a>');
    }
    sheet('<div class="center"><div class="ok-big">' + ic('check', 28, { sw: 2.8 }) + '</div><div class="t-h2 mt8">' + (was ? 'Ya lo estás pidiendo' : '¡Listo, tu voto cuenta!') + '</div>' +
      '<div class="muted mt4">' + (votes.ok && n > 1 ? 'Ya son <b style="color:var(--text)">' + n + ' vecinos</b> pidiendo ' + esc(p.name) + '.' : 'Eres de los primeros en pedir ' + esc(p.name) + '.') + '</div></div>' +
      '<div class="t-h3 mt16">Ahora díselo al negocio</div>' +
      '<div class="wa-wrap mt8"><div class="bubble2">' + esc(inviteText(p)) + '</div></div>' +
      '<div class="card mt12 sh-list">' +
        row(inviteHref(p), 'wa_negocio', '#25D366', ic('wa', 22), 'Mandar al negocio por WhatsApp', 'Eliges el chat del negocio y el mensaje va listo') +
        row('https://wa.me/?text=' + encodeURIComponent(friendsText(p)), 'wa', 'var(--green)', ic('users', 21), 'Contarle a tus amigos', 'Por WhatsApp o en tu estado') +
        row('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(shareLink(p)), 'fb', '#1877F2', ic('fb', 21), 'Publicar en Facebook', 'En tu muro o en el grupo del municipio') +
        row('', 'ig', ig, ic('ig', 21), 'Historia de Instagram', 'Te damos la imagen lista, solo la subes', 'igStory') +
        row('', 'link', 'var(--input);color:var(--text)', ic('link', 20), 'Copiar enlace', esc(shareLink(p).replace(/^https?:\/\//, '')), 'copyPronto') +
      '</div>' +
      '<div class="pts mt12"><span class="cr">' + ic('crown', 18, { sw: 2.4 }) + '</span><span>Si ' + esc(p.name) + ' se une con tu invitación, sumas <b>1 punto</b> para ser <b>Alcalde de ' + esc(p.town) + '</b>. <button class="link b" data-a="goSheet" data-v="/alcalde">Ver ranking</button></span></div>');
  }
  // Imagen para la historia de Instagram (1080×1920), hecha en el celular.
  function storyImage(p, cb) {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
    var g = c.getContext('2d'), n = voteN(p);
    function wrap(txt, x, y, maxW, lh, parts) {
      // parts: [[texto, color]] en una sola línea lógica, con salto de línea por palabras
      var words = []; parts.forEach(function (q) { q[0].split(' ').forEach(function (w) { if (w) words.push([w, q[1]]); }); });
      var line = [], lw = 0, sp = g.measureText(' ').width;
      function flush() { var cx = x; line.forEach(function (w) { g.fillStyle = w[1]; g.fillText(w[0], cx, y); cx += g.measureText(w[0]).width + sp; }); y += lh; line = []; lw = 0; }
      words.forEach(function (w) { var ww = g.measureText(w[0]).width; if (line.length && lw + ww > maxW) flush(); line.push(w); lw += ww + sp; });
      if (line.length) flush(); return y;
    }
    function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function draw(img) {
      g.fillStyle = '#FF6B2C'; g.fillRect(0, 0, 1080, 1920);
      g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.arc(980, 150, 350, 0, 7); g.fill(); g.beginPath(); g.arc(50, 1450, 250, 0, 7); g.fill();
      g.font = '700 34px Inter, sans-serif'; var kt = p.town + ' · Pido y Ido', kw = g.measureText(kt).width + 60;
      g.fillStyle = '#1F4D3A'; rr(90, 150, kw, 68, 34); g.fill(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(kt, 120, 185); g.textBaseline = 'alphabetic';
      g.font = '800 92px Poppins, sans-serif';
      var y = wrap('', 90, 360, 900, 104, [['Yo quiero pedirle a', '#fff'], [p.name, '#1F4D3A'], ['a domicilio', '#fff']]);
      var cy = Math.max(y + 60, 700);
      g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 50; g.shadowOffsetY = 20; rr(90, cy, 900, 440, 48); g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = '#FF6B2C'; g.font = '800 200px Poppins, sans-serif'; g.fillText(String(n > 0 ? n : 1), 150, cy + 220);
      g.fillStyle = '#1A1A1A'; g.font = '700 52px Poppins, sans-serif'; g.fillText(n > 1 ? 'vecinos ya lo piden' : 'vecino ya lo pide', 150, cy + 310);
      g.fillStyle = '#6B6B6B'; g.font = '400 34px Inter, sans-serif'; g.fillText('¿Tú también? Entra y pídelo en un toque.', 150, cy + 380);
      if (img) { g.fillStyle = '#FFE9DE'; g.beginPath(); g.arc(800, 1460, 200, 0, 7); g.fill(); g.drawImage(img, 610, 1260, 400, 351); }
      g.save(); g.translate(130, 1400); g.rotate(-0.08); g.fillStyle = '#FFC83D'; rr(0, 0, 480, 96, 24); g.fill(); g.fillStyle = '#1F4D3A'; g.font = '800 42px Poppins, sans-serif'; g.fillText('¡Únete, ' + (p.name.length > 14 ? 'por favor' : p.name) + '!', 30, 64); g.restore();
      g.fillStyle = '#1F4D3A'; rr(90, 1580, 900, 190, 40); g.fill();
      g.fillStyle = '#fff'; rr(138, 1620, 110, 110, 28); g.fill();
      g.strokeStyle = '#1F4D3A'; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(172, 1705); g.lineTo(172, 1645); g.lineTo(195, 1645); g.arc(195, 1664, 19, -Math.PI / 2, Math.PI / 2); g.lineTo(172, 1683); g.stroke();
      g.fillStyle = '#FF6B2C'; g.beginPath(); g.arc(214, 1700, 9, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = '700 44px Poppins, sans-serif'; g.fillText((WEB || BASE).replace(/^https?:\/\//, '').replace(/\/$/, '') || 'pidoyido.co', 280, 1668);
      g.fillStyle = '#CFE6DA'; g.font = '400 34px Inter, sans-serif'; g.fillText('Búscalo en la app y pídelo tú también', 280, 1720);
      c.toBlob(function (b) { cb(b); }, 'image/png');
    }
    var go2 = function () { var img = new Image(); img.onload = function () { draw(img); }; img.onerror = function () { draw(null); }; img.src = BASE + 'img/pido.svg'; };
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('800 92px Poppins'), document.fonts.load('400 34px Inter')]).then(go2, go2); else go2();
  }
  function shareStory(p) {
    toast('Preparando tu imagen…');
    storyImage(p, function (blob) {
      if (!blob) { toast('No se pudo hacer la imagen.'); return; }
      var name = 'pido-y-ido-' + p.id + '.png', file = null;
      try { file = new File([blob], name, { type: 'image/png' }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: p.name }).catch(function () {}); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      toast('Imagen guardada. Súbela a tu historia de Instagram.');
    });
  }

  // ---------- Reto del municipio (tarjeta en Inicio) ----------
  // Sin premio que paguen los restaurantes (2026-12-12): el texto viejo «domicilio gratis una semana» ya no se muestra.
  function retoPremio() { var t = String(META.reto_premio || '').trim(); return /domicilio gratis una semana/i.test(t) ? '' : t; }
  function retoCard(t) {
    loadMeta(); loadRank(t, mesKey());
    var n = shownHere().filter(function (r) { return !isShop(r); }).length, meta = +META.reto_meta || 30;
    if (n >= meta) return '';
    var al = alcaldeDe(t), pct = Math.max(4, Math.round(n / meta * 100));
    return '<div class="rt mt16"><div class="k">' + ic('trophy', 14, { sw: 2.4 }) + ' Reto ' + esc(t) + '</div>' +
      '<h3>' + esc(t) + ' tiene ' + n + ' restaurante' + (n === 1 ? '' : 's') + ' en Pido y Ido. ¡Llevémoslo a ' + meta + '!</h3>' +
      '<div class="tr"><i style="width:' + pct + '%"></i></div><div class="lb"><span><b style="color:#fff">' + n + '</b> de ' + meta + '</span><span>Faltan ' + (meta - n) + '</span></div>' +
      (retoPremio() ? '<div class="small mt8" style="color:rgba(255,255,255,.85);line-height:1.4">Premio al llegar a ' + meta + ': <b style="color:#fff">' + esc(retoPremio()) + '</b></div>' : '') +
      '<div class="act"><a class="b1" href="#/buscar?pide=1">' + ic('heart', 17, { sw: 2.4 }) + ' Pide tu restaurante</a><a class="b2" href="#/alcalde">' + ic('crown', 16) + ' Ranking</a></div>' +
      (al ? '<a class="mayor" href="#/alcalde"><span class="cr">' + ic('crown', 16, { sw: 2.4 }) + '</span><span class="grow">Alcalde: <b>' + esc(al.nombre || 'Tú') + '</b> · trajo ' + al.pts + ' negocio' + (al.pts === 1 ? '' : 's') + '</span>' + ic('right', 16) + '</a>' : '') + '</div>';
  }

  // ---------- Alcalde ----------
  var RANK = {};
  function mesKey() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function demoRank(t, mes) {
    var base = [['Carlos P.', 6, 14], ['Luz M.', 5, 11], ['Yeison R.', 3, 9], ['Daniela G.', 2, 5], ['Wilmer T.', 1, 6], ['Karen S.', 0, 4], ['Jhon F.', 0, 3]];
    if (!mes) base = base.map(function (x) { return [x[0], x[1] + 3, x[2] + 7]; });
    if (t !== 'Villanueva') base = base.slice(0, 3).map(function (x) { return [x[0], Math.max(0, x[1] - 4), x[2] - 6]; });
    var rows = base.map(function (x) { return { nombre: x[0], pts: x[1], invites: x[2], mine: false }; });
    var me = { nombre: S.vecino && S.vecino.nombre || nombreCorto(S.user.name) || null, pts: 0, invites: invHere(t), mine: true, oculto: S.vecino && S.vecino.oculto };
    if (me.invites) rows.push(me);
    rows.sort(function (a, b) { return b.pts - a.pts || b.invites - a.invites; });
    rows.forEach(function (r, i) { r.pos = i + 1; });
    return rows;
  }
  function loadRank(t, mes) {
    var k = t + '|' + (mes || ''), R0 = RANK[k];
    if (!ONLINE) { RANK[k] = { rows: demoRank(t, mes), at: now() }; return; }
    if (R0 && (R0.busy || now() - R0.at < 60000)) return;
    RANK[k] = { rows: R0 ? R0.rows : null, at: now(), busy: true };
    CLOUD.alcaldeRanking(t, mes || null).then(function (rows) { RANK[k] = { rows: rows || [], at: now() }; safeRender(); }, function () { RANK[k] = { rows: (R0 && R0.rows) || [], at: now(), err: true }; safeRender(); });
  }
  function alcaldeDe(t) { var r = RANK[t + '|' + mesKey()]; r = r && r.rows && r.rows[0]; return r && r.pts > 0 ? r : null; }
  function scrAlcalde() {
    var t = myTown(), mes = ui.rankAll ? null : mesKey();
    loadRank(t, mes); loadRank(t, mesKey());
    var R1 = RANK[t + '|' + (mes || '')], rows = R1 && R1.rows, al = alcaldeDe(t), me = rows && rows.filter(function (r) { return r.mine; })[0];
    var mesTxt = new Date().toLocaleDateString('es-CO', { month: 'long' }), COLS = ['#FF6B2C', '#1F4D3A', '#16B394', '#C9521F', '#7A5AF8', '#E0A100'];
    var fin = new Date(); fin = new Date(fin.getFullYear(), fin.getMonth() + 1, 0).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
    var h = '<div class="screen has-tabs">' + topbar('Alcalde de ' + esc(t), '/perfil', 'Pido y Ido');
    h += al ? '<div class="al-hero"><div class="small" style="color:#BFE3D2;font-weight:600">Alcalde de ' + mesTxt + '</div>' +
        '<div class="al-av"><span class="c">' + ic('crown', 30, { fill: 1, sw: 1.5 }) + '</span>' + esc(initials(al.nombre || S.user.name || '?')) + '</div>' +
        '<div class="t-h2 mt8" style="color:#fff">' + esc(al.mine ? (al.nombre || 'Tú') + ' (tú)' : al.nombre) + '</div><div class="al-sash">' + ic('crown', 11, { sw: 2.6 }) + ' Alcalde de ' + esc(t) + '</div>' +
        '<div class="small mt12" style="color:rgba(255,255,255,.88)">Trajo <b style="color:#fff">' + al.pts + ' negocio' + (al.pts === 1 ? '' : 's') + '</b> a Pido y Ido este mes</div></div>'
      : '<div class="al-hero"><div class="al-av" style="background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35)"><span class="c">' + ic('crown', 30, { fill: 1, sw: 1.5 }) + '</span>?</div>' +
        '<div class="t-h2 mt12" style="color:#fff">' + esc(t) + ' todavía no tiene Alcalde este mes</div><div class="small mt8" style="color:rgba(255,255,255,.88)">El primero que traiga un negocio a Pido y Ido se lleva la corona.</div>' +
        '<a class="btn btn-primary btn-block mt16" href="#/buscar?pide=1">' + ic('heart', 17, { sw: 2.4 }) + ' Pide tu restaurante</a></div>';
    h += '<div class="tabs2 mt16"><button class="' + (ui.rankAll ? '' : 'on') + '" data-a="rankAll" data-v="">Este mes</button><button class="' + (ui.rankAll ? 'on' : '') + '" data-a="rankAll" data-v="1">Siempre</button></div>';
    if (!rows) h += '<div class="empty">Cargando…</div>';
    else if (!rows.length) h += '<div class="card mt12 center" style="padding:20px"><div class="b">Todavía nadie ha invitado negocios' + (ui.rankAll ? '' : ' este mes') + '.</div><div class="small muted mt4">¡Sé el primero en el ranking!</div></div>';
    else h += '<div class="card mt12" style="padding:2px 14px">' + rows.map(function (r, i) {
      var nm = r.mine ? 'Tú' + (r.nombre ? ' · ' + r.nombre : '') : r.nombre || 'Vecino';
      return '<div class="rk' + (r.mine ? ' me' : '') + '"><span class="p">' + (r.pos === 1 && r.pts > 0 ? '<span style="color:#E0A100">' + ic('crown', 18, { sw: 2.4 }) + '</span>' : r.pos) + '</span><span class="av" style="background:' + COLS[i % COLS.length] + '">' + esc(initials(r.nombre || (r.mine ? S.user.name : '') || 'V')) + '</span>' +
        '<div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(nm) + '</div><div class="xs muted">' + r.invites + ' negocio' + (r.invites === 1 ? '' : 's') + ' invitado' + (r.invites === 1 ? '' : 's') + '</div></div><div><div class="sc2">' + r.pts + '</div><div class="xs muted" style="text-align:right">se unieron</div></div></div>';
    }).join('') + '</div>';
    if (rows && rows.length && !ui.rankAll) {
      var top = rows[0];
      h += '<div class="note grey mt8" style="font-size:12px">' + (me && me.pos === 1 && me.pts > 0 ? '¡Vas de primero! El mes cierra el ' + fin + '.' : me ? 'Te ' + (top.pts - me.pts + 1 === 1 ? 'falta 1 negocio' : 'faltan ' + (top.pts - me.pts + 1) + ' negocios') + ' para pasar al primer puesto. El mes cierra el ' + fin + '.' : 'Invita un negocio para entrar al ranking. El mes cierra el ' + fin + '.') + '</div>';
    }
    var vn = S.vecino || {};
    h += '<div class="card mt16"><div class="b">Así sales en el ranking</div><div class="row mt8" style="gap:8px"><input class="input grow" data-m="ui.vecNombre" value="' + esc(ui.vecNombre != null ? ui.vecNombre : (vn.nombre || nombreCorto(S.user.name))) + '" maxlength="30" placeholder="Ej.: Luz R."><button class="btn btn-green btn-sm" data-a="vecSave">Guardar</button></div>' +
      '<button class="row mt12" style="gap:10px;width:100%;text-align:left" data-a="vecHide"><span class="grow small">No mostrar mi nombre en el ranking</span><span class="tg' + (vn.oculto ? ' on' : '') + '"><i></i></span></button>' +
      '<div class="xs muted mt8">Solo tu nombre y la inicial del apellido. Nunca tu número.</div></div>';
    h += '<div class="t-h2 mt24">Cómo ser Alcalde</div><div class="card mt12 how3">' +
      '<div class="s" style="margin-top:0"><span class="n">1</span><div><div class="b">Pide e invita negocios</div><div class="small muted">Con «¡Pídelo!» los invitas por WhatsApp, Facebook o Instagram.</div></div></div>' +
      '<div class="s"><span class="n">2</span><div><div class="b">Se une y recibe su primer pedido</div><div class="small muted">Ahí sumas 1 punto. Es para quien lo invitó primero.</div></div></div>' +
      '<div class="s"><span class="n">3</span><div><div class="b">El que más sume en el mes, gana</div><div class="small muted">Cada mes hay Alcalde nuevo en cada municipio.</div></div></div></div>';
    h += '<div class="t-h2 mt24">Lo que gana el Alcalde</div><div class="card mt12" style="padding:4px 14px">' +
      '<div class="prize"><span class="pi2">' + ic('crown', 20) + '</span><div><div class="b">Corona de Alcalde en la app</div><div class="small muted">En el ranking y en el Reto de tu municipio, todo el mes</div></div></div>' +
      '<div class="prize"><span class="pi2">' + ic('ig', 20) + '</span><div><div class="b">Mención en @pidoyido</div><div class="small muted">Si quieres, con foto</div></div></div>' +
      '<div class="prize"><span class="pi2">' + ic('gift', 20) + '</span><div><div class="b">Un almuerzo invitado</div><div class="small muted">Lo regala un restaurante aliado del municipio</div></div></div></div>' +
      '<div class="xs muted mt12 center" style="line-height:1.5;padding:0 8px">Los premios no son dinero. Te escribimos por WhatsApp si ganas.</div>';
    return h + '</div>' + tabs('cliente', 'perfil');
  }

  // ---------- Hoja para llevar al negocio (A5, para imprimir) ----------
  function scrHoja(id) {
    var p = prontoById(id), q = parse().query; loadVotes();
    if (!p && q.n) p = { id: id, name: q.n, town: q.t || 'Villanueva', kind: 'restaurante', sub: '', cats: [], extra: true };
    if (!p) return '<div class="screen">' + topbar('Hoja', '/inicio') + '<div class="empty">No encontramos este negocio.</div></div>';
    var n = voteN(p), hoy = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
    setTimeout(function () { var q = document.getElementById('hojaQr'); if (q && !q.firstChild && window.qrcode) try { var qr = qrcode(0, 'M'); qr.addData(joinLink(p)); qr.make(); q.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0 }); } catch (e) {} }, 0);
    return '<div class="hoja-wrap"><div class="hoja-bar no-print"><a class="icon-btn" href="javascript:history.back()" aria-label="Volver">' + ic('back', 22) + '</a><span class="grow b ellipsis">Hoja para ' + esc(p.name) + '</span><button class="btn btn-primary btn-sm" data-a="printHoja">' + ic('printer', 16) + ' Imprimir o PDF</button></div>' +
      '<div class="hoja"><div class="hd"><div class="k">Para: ' + esc(p.name) + '</div><h1>Tus clientes de ' + esc(p.town) + ' te quieren en Pido y Ido</h1></div>' +
      '<div class="big"><div class="n">' + n + '</div><div><div class="t">' + (n === 1 ? 'vecino ya pidió' : 'vecinos ya pidieron') + ' en la app que te unas</div><div class="s">Contados en Pido y Ido hasta el ' + hoy + '. Una vez por celular.</div></div></div>' +
      '<div class="ben"><h2>¿Por qué unirte?</h2>' + ['<b>3 meses sin comisión.</b> Sin contrato.', 'Pedidos de todo el municipio, directo a tu celular.', 'Trabajas con <b>tus propios domiciliarios</b>.', 'Efectivo al recibir, o Nequi y Daviplata al pedir.', 'Te inscribes en 10 minutos.'].map(function (x) { return '<div><i>' + ic('check', 12, { sw: 3 }) + '</i><span>' + x + '</span></div>'; }).join('') + '</div>' +
      '<div class="qr"><div id="hojaQr"></div><b>Inscríbete gratis</b><span>Escanea con la cámara</span></div>' +
      '<img class="masc" src="' + BASE + 'img/pido-y-ido-rug.svg" alt="">' +
      '<div class="ft"><b>pidoyido.co</b><span>Pido y Ido · domicilios de ' + esc(p.town) + '</span></div><div class="bar"></div></div></div>';
  }

  // ---------- «¡Ya se unió!»: aviso a quien lo pidió (una vez por negocio) ----------
  function joinedCheck() {
    if (document.querySelector('.sheet-bg') || document.querySelector('.celebrate')) return;
    S.unidos = S.unidos || {};
    var ids = Object.keys(myV).filter(function (id) { return myV[id] && !S.unidos[id]; });
    for (var i = 0; i < ids.length; i++) {
      var p = prontoById(ids[i]), r = p && joinedAs(p);
      if (!r || shown().indexOf(r) < 0) continue;
      S.unidos[ids[i]] = now(); save();
      var n = voteN(p), mine = !!myInv[ids[i]];
      sheet('<div class="cel2"><div class="logo-c">' + (r.logo ? photo(r.logo, '', 'width:100%;height:100%;border-radius:22px', 200) : ic(kindOf(r).icon || 'store', 40, { sw: 1.8 })) + '</div>' +
        '<div class="t-h2 mt12">¡' + esc(r.name) + ' ya está en Pido y Ido!</div>' +
        '<div class="muted mt8" style="line-height:1.45">Se unió gracias a ti' + (n > 1 ? ' y a ' + (n - 1) + ' vecino' + (n === 2 ? '' : 's') + ' más' : '') + '. Ya le puedes pedir a domicilio.</div>' +
        (mine ? '<div class="plus1">' + ic('crown', 18, { sw: 2.4 }) + ' Si lo invitaste primero, sumas 1 punto con su primer pedido</div>' : '') +
        '<button class="btn btn-primary btn-block btn-xl mt16" data-a="goSheet" data-v="/r/' + r.id + '">Ver el menú</button>' +
        '<button class="btn btn-ghost btn-block mt8" data-a="shareRest" data-r="' + r.id + '">' + ic('share', 17) + ' Contarlo a mis amigos</button></div>');
      setTimeout(confetti, 150);
      return;
    }
  }

  // ---------- Admin › Pagos: negocios en su periodo gratis. Lo que pagarían con el PLAN_PCT_LUEGO % y, abajo, el total a pagar: $0.
  function admGratis(A2) {
    if (!A2.pagOp && !A2.pagOpLoading) {
      A2.pagOpLoading = true;
      CLOUD.adminOperacion(A2.key, 130).then(function (d) { A2.pagOpLoading = false; A2.pagOp = d || {}; render(); }, function () { A2.pagOpLoading = false; A2.pagOp = {}; render(); });
    }
    var h = '<div class="t-h3 mt24">En periodo gratis</div><div class="xs muted mt4">Lo que pagarían con ' + PLAN_PCT_LUEGO + ' % de comisión sobre los pedidos entregados (sin domicilio). Los primeros 3 meses no pagan nada.</div>';
    if (!A2.pagOp) return h + '<div class="empty">Cargando…</div>';
    var t = now(), ymCo = function (x) { return new Date(new Date(x).getTime() - 5 * 3600000).toISOString().slice(0, 7); }, nowYm = ymCo(t);
    var fin = function (r) { if (r.gratis_hasta) return new Date(r.gratis_hasta + 'T23:59:59-05:00').getTime(); if (!r.created_at) return 0; var d = new Date(r.created_at); d.setMonth(d.getMonth() + 3); return d.getTime(); };
    var rs = (A2.pagOp.negocios || []).filter(function (r) { return fin(r) > t; }).sort(function (a, b) { return String(a.name).localeCompare(b.name); });
    if (!rs.length) return h + '<div class="empty">Ya no hay negocios en periodo gratis.</div>';
    var totW = 0, totB = 0, totN = 0;
    h += rs.map(function (r) {
      var by = {};
      (A2.pagOp.pedidos || []).forEach(function (o) { if (o.rest_id !== r.id || o.status !== 'entregado') return; var k = ymCo(o.created_at); by[k] = by[k] || { n: 0, b: 0 }; by[k].n++; by[k].b += Math.max(0, (o.subtotal || 0) - (o.discount || 0)); });
      if (!by[nowYm]) by[nowYm] = { n: 0, b: 0 };
      return '<div class="card mt12"><div class="row between"><div class="b">' + esc(r.name) + '</div><span class="st g">Gratis hasta ' + new Date(fin(r)).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'America/Bogota' }) + '</span></div>' +
        Object.keys(by).sort().reverse().map(function (k) {
          var x = by[k], w = x.b * PLAN_PCT_LUEGO / 100; totW += w; totB += x.b; totN += x.n;
          return '<div class="row between mt8 small"><span>' + capi(ymTxt(k)) + ' · ' + x.n + ' entregado' + (x.n === 1 ? '' : 's') + ' · ' + fmt(x.b) + '</span><span><span class="muted">sería ' + fmt(w) + '</span> · <b>$0</b></span></div>';
        }).join('') + '</div>';
    }).join('');
    return h + '<div class="card mt12" style="border:2px solid var(--green)"><div class="row between"><span class="b">Total</span><span class="muted small">' + totN + ' entregados · ' + fmt(totB) + '</span></div>' +
      '<div class="row between mt8"><span class="small">Sería con ' + PLAN_PCT_LUEGO + ' %</span><span class="muted">' + fmt(totW) + '</span></div>' +
      '<div class="row between mt4"><span class="b">A pagar ahora</span><b style="font-size:18px">$0</b></div></div>';
  }

  // ---------- Admin: domiciliarios (043-admin-domiciliarios.sql). Solo información:
  // cada negocio guarda y escoge los suyos; Pido y Ido no asigna, no paga ni califica.
  function admDomis(A2) {
    if (!A2.domis && !A2.domLoading) {
      A2.domLoading = true;
      CLOUD.adminDomis(A2.key).then(function (d) { A2.domLoading = false; A2.domis = d || []; A2.domErr = ''; render(); },
        function (e) { A2.domLoading = false; A2.domis = []; A2.domErr = /admin_domiciliarios/.test(String(e && e.message)) ? 'Falta correr el paso 043 en Supabase.' : errTxt(e); render(); });
    }
    if (!A2.domis) return '<div class="empty">Cargando…</div>';
    var L = A2.domis, f = A2.domF || '', q = String(A2.domQ || '').toLowerCase().trim(), qd = q.replace(/\D/g, '');
    var conNeg = L.filter(function (d) { return (d.negocios || []).length; });
    var rows = L.filter(function (d) { return !q || String(d.name || '').toLowerCase().indexOf(q) >= 0 || String(d.barrio || '').toLowerCase().indexOf(q) >= 0 || (qd.length >= 3 && String(d.phone || '').indexOf(qd) >= 0); });
    if (f === 'bolsa') rows = rows.filter(function (d) { return d.bolsa; });
    if (f === 'zaak') rows = rows.filter(function (d) { return (d.negocios || []).length; });
    if (f === 'geen') rows = rows.filter(function (d) { return !(d.negocios || []).length; });
    var h = (A2.domErr ? '<div class="note red mt12">' + esc(A2.domErr) + '</div>' : '') +
      '<div class="kpi mt12"><div><b>' + L.length + '</b><span>registrados</span></div><div><b>' + L.filter(function (d) { return d.bolsa; }).length + '</b><span>en la bolsa</span></div><div><b>' + conNeg.length + '</b><span>con un negocio</span></div></div>' +
      '<input class="input mt12" data-m="ui.admin.domQ" data-enter="adminFind" value="' + esc(A2.domQ || '') + '" placeholder="Buscar por nombre, número o barrio">' +
      '<div class="fch mt12">' + [['', 'Todos'], ['bolsa', 'En la bolsa'], ['zaak', 'Con negocio'], ['geen', 'Sin negocio']].map(function (c) { return '<button class="' + (f === c[0] ? 'on' : '') + '" data-a="admDomF" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>';
    if (!rows.length) return h + '<div class="empty">' + (L.length ? 'Nadie con este filtro.' : 'Todavía no hay domiciliarios registrados.') + '</div>';
    h += rows.map(function (d) {
      var ns = d.negocios || [], ph = String(d.phone || '').replace(/\D/g, '').slice(-10);
      var ini = String(d.name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
      return '<div class="card mt12"><div class="row" style="gap:12px;align-items:flex-start"><span class="logo-circle" style="width:44px;height:44px;flex:none;font-weight:700">' + esc(ini) + '</span><div class="grow" style="min-width:0">' +
        '<div class="b">' + esc(d.name || 'Sin nombre') + '</div>' +
        '<div class="xs muted mt4">' + esc([d.vehicle, d.modalidad === 'completo' ? 'Tiempo completo' : d.modalidad === 'horas' ? 'Por horas' : '', d.barrio].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="row mt8" style="gap:6px;flex-wrap:wrap">' + (d.bolsa ? '<span class="st g">En la bolsa</span>' : '<span class="st y">No está en la bolsa</span>') + (d.foto ? '<span class="st g">Con foto</span>' : '<span class="st y">Sin foto</span>') + (d.docs ? '<span class="st g">' + d.docs + ' documento' + (d.docs === 1 ? '' : 's') + '</span>' : '') + '</div>' +
        '<div class="xs mt8"><b>Negocios:</b> ' + (ns.length ? ns.map(function (n) { return esc(n.name) + (n.verificado ? ' ' + ic('check', 11, { sw: 3 }) : ''); }).join(', ') : '<span class="muted">ninguno todavía</span>') + '</div>' +
        ((d.interes || []).length ? '<div class="xs mt4"><b>Le interesa:</b> ' + d.interes.map(esc).join(', ') + '</div>' : '') +
        '<div class="xs muted mt4">' + (d.entregas || 0) + ' entrega' + (d.entregas === 1 ? '' : 's') + (d.ultima ? ' · última ' + new Date(d.ultima).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : '') + ' · desde ' + new Date(d.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + '</div>' +
        '<button class="link xs mt8" style="color:#C0392B" data-a="admBorrar" data-t="rider" data-v="' + esc(d.id) + '" data-n="' + esc(d.name || '') + '">' + ic('trash', 12) + ' Eliminar</button></div>' +
        (ph.length === 10 ? '<a class="sq" style="color:#1a9e52" target="_blank" rel="noopener" href="https://wa.me/57' + ph + '" title="WhatsApp">' + ic('wa', 18) + '</a>' : '') + '</div></div>';
    }).join('');
    return h + '<div class="xs muted mt12 center">Solo información. Cada negocio guarda y escoge sus domiciliarios; Pido y Ido no asigna, no paga ni califica. La foto y los documentos los ven solo los negocios.</div>';
  }

  // ---------- Admin: «Lo piden los vecinos» ----------
  function admPiden(A2) {
    if (!A2.pid && !A2.pidLoading) {
      A2.pidLoading = true;
      CLOUD.adminPronto(A2.key).then(function (d) { A2.pidLoading = false; A2.pid = d || { rows: [] }; A2.pidErr = ''; render(); },
        function (e) { A2.pidLoading = false; A2.pid = { rows: [] }; A2.pidErr = /function|schema|does not exist/i.test(String(e && e.message)) ? 'Falta correr el paso 030 en Supabase.' : errTxt(e); render(); });
    }
    if (!A2.pid) return '<div class="empty">Cargando…</div>';
    var st = A2.pid.settings || META, at = +st.invite_at || 25, f = A2.pidF || 'mas';
    var rows = (A2.pid.rows || []).map(function (x) {
      var p = prontoById(x.slug), s = x.sug || {}, sk = (META.kinds || {})[x.slug] || s.kind, linked = x.rest_id && R(x.rest_id);
      var name = (META.names || {})[x.slug] || (p && p.name) || s.name || x.slug, town = (p && p.town) || s.town || x.town || 'Villanueva';
      var match = !x.rest_id && RESTAURANTS.filter(function (r) { return townOf(r) === town && sameBiz(name, r.name); })[0];
      var stt = x.rest_id ? 'unido' : s.status === 'nuevo' && !p ? 'nueva' : x.invitado_at ? 'inv' : x.votes >= at ? 'listo' : 'falta';
      return { x: x, p: p, s: s, name: name, town: town, sub: (p && p.sub) || (sk ? kindOf({ kind: sk, tipo: s.tipo }).t : ''), kind: (p && p.kind) || sk || 'restaurante', linked: linked, match: match, st: stt };
    }).sort(function (a, b) { return b.x.votes - a.x.votes; });
    var listos = rows.filter(function (r) { return r.st === 'listo'; }), nuevas = rows.filter(function (r) { return r.st === 'nueva'; }), unidos = rows.filter(function (r) { return r.st === 'unido'; });
    var tot = rows.reduce(function (s, r) { return s + (+r.x.votes || 0); }, 0);
    var show = f === 'inv' ? rows.filter(function (r) { return r.st === 'listo' || r.st === 'falta'; }) : f === 'new' ? nuevas : f === 'uni' ? unidos : rows;
    var h = (A2.pidErr ? '<div class="note red mt12">' + esc(A2.pidErr) + '</div>' : '') +
      '<div class="kpi mt12"><div><b>' + tot + '</b><span>votos en total</span></div><div><b>' + rows.length + '</b><span>negocios pedidos</span></div><div><b>' + unidos.length + '</b><span>ya se unieron</span></div></div>' +
      (listos.length ? '<div class="note amber mt12"><b>' + listos.length + ' negocio' + (listos.length === 1 ? '' : 's') + ' ya ' + (listos.length === 1 ? 'tiene' : 'tienen') + ' ' + at + ' votos o más.</b> Mándales la invitación con el botón de WhatsApp o llévales la hoja.</div>' : '') +
      '<div class="card mt12"><div class="b">Invitar al llegar a</div><div class="row mt8" style="gap:8px"><input class="input" style="width:90px" inputmode="numeric" data-m="ui.admin.pidAt" value="' + esc(A2.pidAt != null ? A2.pidAt : at) + '"><span class="small muted grow">votos. Cuando WhatsApp Business esté listo, la invitación sale sola; por ahora te avisamos aquí.</span></div>' +
      '<div class="b mt12">Reto del municipio</div><div class="row mt8" style="gap:8px"><span class="small muted">Meta</span><input class="input" style="width:80px" inputmode="numeric" data-m="ui.admin.pidMeta" value="' + esc(A2.pidMeta != null ? A2.pidMeta : (st.reto_meta || 30)) + '"><span class="small muted">restaurantes</span></div>' +
      '<label class="label mt8" for="rp">Premio al llegar a la meta</label><input class="input" id="rp" maxlength="80" data-m="ui.admin.pidPremio" value="' + esc(A2.pidPremio != null ? A2.pidPremio : (st.reto_premio || '')) + '" placeholder="Opcional. Ej.: un almuerzo para el Alcalde">' +
      '<button class="btn btn-green btn-sm btn-block mt12" data-a="admRetoSave">Guardar</button></div>' +
      '<div class="fch mt16">' + [['mas', 'Más pedidos'], ['inv', 'Por invitar'], ['new', 'Nuevas · ' + nuevas.length], ['uni', 'Se unieron']].map(function (c) { return '<button class="' + (f === c[0] ? 'on' : '') + '" data-a="admPidF" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>';
    if (!show.length) return h + '<div class="empty">' + (f === 'new' ? 'No hay sugerencias nuevas.' : 'Todavía nada aquí.') + '</div>';
    var max = Math.max.apply(null, show.map(function (r) { return +r.x.votes || 0; }).concat([1]));
    return h + '<div class="card mt12" style="padding:2px 14px">' + show.map(function (r) {
      var x = r.x, badge = { unido: ['g', ic('check', 11, { sw: 3 }) + ' Se unió' + (r.linked ? ': ' + esc(r.linked.name) : '')], nueva: ['o', 'Sugerencia nueva' + (r.s.n > 1 ? ' · ' + r.s.n + ' personas' : '')], inv: ['g', 'Invitación enviada · ' + new Date(x.invitado_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })], listo: ['o', '¡Listo para invitar!'], falta: ['y', 'Faltan ' + (at - x.votes) + ' para invitar'] }[r.st];
      var p = r.p || { id: x.slug, name: r.name, town: r.town, kind: r.kind, sub: r.sub, cats: [] };
      return '<div class="adm-row"><div class="vn">' + x.votes + '</div><div class="grow" style="min-width:0"><div class="b ellipsis"><button class="link b" style="font-size:inherit;color:inherit;text-align:left" data-a="adminName" data-t="pid" data-v="' + esc(x.slug) + '" data-n="' + esc(r.name) + '">' + esc(r.name) + ' ' + ic('edit', 12) + '</button></div><div class="xs muted" style="margin-top:2px">' + esc([r.sub, r.town].filter(Boolean).join(' · ')) + (x.invites ? ' · ' + x.invites + ' invitaciones' : '') + ' · <button class="link" style="font-size:inherit" data-a="admPidKind" data-v="' + esc(x.slug) + '" data-n="' + esc(r.name) + '" data-k="' + esc(r.kind) + '">Cambiar</button></div>' +
        '<div style="margin-top:5px"><span class="st ' + badge[0] + '">' + badge[1] + '</span></div>' +
        (r.s.note && r.st === 'nueva' ? '<div class="xs muted mt4">«' + esc(r.s.note) + '»</div>' : '') +
        '<div class="mbar"><i style="width:' + Math.round((+x.votes || 0) / max * 100) + '%"></i></div>' +
        (r.st === 'nueva' ? '<div class="row mt8" style="gap:8px"><button class="btn btn-green btn-xs" data-a="admPidSet" data-v="' + esc(x.slug) + '" data-k="sug" data-x="aprobado">Mostrar en la app</button><button class="btn btn-ghost btn-xs" data-a="admPidSet" data-v="' + esc(x.slug) + '" data-k="sug" data-x="rechazado">Rechazar</button></div>' : '') +
        (r.match ? '<div class="row mt8" style="gap:8px"><span class="xs grow">¿Es <b>' + esc(r.match.name) + '</b>?</span><button class="btn btn-outline btn-xs" data-a="admPidSet" data-v="' + esc(x.slug) + '" data-k="rest" data-x="' + esc(r.match.id) + '">Sí, se unió</button></div>' : '') +
        (r.st === 'unido' ? '<button class="link xs mt4" data-a="admPidSet" data-v="' + esc(x.slug) + '" data-k="rest" data-x="">Quitar unión</button>' : '') +
        '</div>' + (r.st === 'unido' || r.st === 'nueva' ? '' : '<a class="sq" target="_blank" rel="noopener" href="#/hoja/' + esc(x.slug) + '?n=' + encodeURIComponent(r.name) + '&t=' + encodeURIComponent(r.town) + '" title="Hoja para imprimir">' + ic('printer', 17) + '</a>' +
        '<a class="sq" style="color:#1a9e52" target="_blank" rel="noopener" href="' + 'https://wa.me/?text=' + encodeURIComponent(inviteText(p)) + '" data-adminv="' + esc(x.slug) + '" title="Invitar por WhatsApp">' + ic('wa', 18) + '</a>') + '</div>';
    }).join('') + '</div><div class="xs muted mt12 center">' + ic('printer', 12) + ' Hoja para llevar al negocio · ' + ic('wa', 12) + ' Invitación lista (al tocarla queda marcada como enviada)</div>';
  }

  // ---------- Towns ----------
  // A town is "Activo" as soon as it has one business customers can order from (menu, or shop on the map);
  // until then it shows "Pronto" businesses only (invite + suggest). Businesses without a town are in Villanueva.
  var LIVE_TOWN = 'Villanueva';
  function townOf(r) { return (r && r.town) || LIVE_TOWN; }
  function isLive(t) { return shown().some(function (r) { return townOf(r) === t; }); }
  function shownHere() { var t = myTown(); return shown().filter(function (r) { return townOf(r) === t; }); }
  var TOWN_GEO = { 'Villanueva': [4.6075, -72.9289], 'Acacías': [3.987, -73.758], 'Aguazul': [5.172, -72.547], 'Arauca': [7.084, -70.759], 'Chiquinquirá': [5.617, -73.818],
    'Granada': [3.546, -73.707], 'Paz de Ariporo': [5.88, -71.892], 'Puerto López': [4.084, -72.957], 'Saravena': [6.953, -71.873], 'Tame': [6.461, -71.73], 'Tauramena': [5.017, -72.748] };
  var TOWN_DEP = { 'Villanueva': 'Casanare', 'Acacías': 'Meta', 'Aguazul': 'Casanare', 'Arauca': 'Arauca', 'Chiquinquirá': 'Boyacá', 'Granada': 'Meta', 'Paz de Ariporo': 'Casanare', 'Puerto López': 'Meta', 'Saravena': 'Arauca', 'Tame': 'Arauca', 'Tauramena': 'Casanare' };
  function hasTown() { myTown(); return !!ui.ptown; }
  function setTown(t) { ui.ptown = t; ui.prontoAll = false; ui.cat = null; ui.kind = null; saveFiltros(); try { localStorage.setItem('pyi-town', t); } catch (e) {} if (ONLINE) setTimeout(function () { sync(); }, 0); }
  function allTowns() {
    var t = [];
    shown().forEach(function (r) { if (t.indexOf(townOf(r)) < 0) t.push(townOf(r)); });
    if (t.indexOf(LIVE_TOWN) < 0) t.push(LIVE_TOWN);
    townsOf(pronto()).forEach(function (x) { if (t.indexOf(x) < 0) t.push(x); });
    return t;
  }
  function townCount(t) { return pronto().filter(function (p) { return p.town === t; }).length; }
  function scrPueblo(first) {
    var cur = hasTown() ? myTown() : '';
    var rows = allTowns().map(function (t) {
      var live = isLive(t), n = townCount(t);
      return '<button class="town-row' + (t === cur ? ' on' : '') + '" data-a="pickTown" data-v="' + esc(t) + '"><span class="town-ic' + (live ? ' live' : '') + '">' + ic('pin', 20, { sw: 2.2 }) + '</span>' +
        '<span class="grow"><span class="b" style="display:block">' + esc(t) + '</span><span class="small muted">' + esc(TOWN_DEP[t] || '') + ' · ' + (live ? 'Ya puedes pedir a domicilio' : n + ' negocios por invitar') + '</span></span>' +
        (live ? '<span class="town-live">Activo</span>' : '<span class="town-soon">Pronto</span>') + '</button>';
    }).join('');
    return '<div class="screen">' + (first ? '<div class="row" style="gap:10px">' + logo(40, 'mark') + '<span class="b" style="font-size:17px">Pido y Ido</span></div>' : topbar('Elige tu municipio', '/inicio')) +
      (first ? '<h1 class="t-title mt16" style="font-size:28px">¿Dónde estás?</h1><div class="muted mt4">Elige tu municipio para ver los restaurantes y tiendas de allí.</div>' : '') +
      '<button class="btn btn-soft btn-block mt16" data-a="townGeo">' + ic('pin', 18) + ' Usar mi ubicación</button>' +
      '<div class="card mt16 town-list">' + rows + '</div>' +
      '<div class="small muted mt12 center">¿Tu municipio no está? <a class="link" href="#/sugerir">Sugiere un negocio</a> y lo tenemos en cuenta.</div></div>';
  }
  // Home for a town where Pido y Ido does not take orders yet
  function scrInicioPronto() {
    var t = myTown(), pr = prontoHere(), prShops = pr.filter(enTiendas), tiendas = prShops.length && ui.home === 'tiendas';
    var h = '<div class="screen has-tabs"><div class="row">' + logo(40, 'mark') + '<button class="grow" style="text-align:left" data-a="goPueblo"><div class="xs muted">Tu municipio</div><div class="b row" style="gap:4px;font-size:15px"><span class="ellipsis">' + esc(t) + '</span><span class="town-soon sm">Pronto</span>' + ic('down', 16) + '</div></button></div>' +
      '<div class="card mt16 town-soon-card"><div class="t-h2">Pido y Ido llega pronto a ' + esc(t) + '</div><div class="muted mt8" style="line-height:1.45">Todavía no puedes pedir aquí. Mira qué negocios de ' + esc(t) + ' queremos sumar, y pídeles que se unan: entre más vecinos lo pidan, más rápido llegamos.</div>' +
      '<a class="btn btn-outline btn-block mt12" href="#/rest/registro">¿Tienes un negocio en ' + esc(t) + '? Inscríbete gratis</a></div>' + retoCard(t) +
      (prShops.length && prShops.length < pr.length ? '<div class="seg home-seg mt16"><button class="' + (tiendas ? '' : 'on') + '" data-a="homeTab" data-v="comida">' + ic('utensils', 17) + 'Comida</button><button class="' + (tiendas ? 'on' : '') + '" data-a="homeTab" data-v="tiendas">' + ic('basket', 17) + 'Tiendas</button></div>' : '');
    var list = prShops.length && prShops.length < pr.length ? pr.filter(function (p) { return enTiendas(p) === !!tiendas; }) : pr;
    return h + prontoSection(list, tiendas) + '</div>' + tabs('cliente', 'inicio');
  }
  function prontoSection(list, tiendas) {
    loadVotes();
    var towns = townsOf(pronto()), sug = '<a class="pr-suggest mt12" href="#/sugerir">' + ic('plus', 18, { sw: 2.4 }) + '<span><b>¿Falta tu ' + (tiendas ? 'tienda' : 'lugar') + ' favorito?</b> Sugiérelo y lo agregamos a la lista.</span></a>';
    var chips = '' && towns.length > 1 ? '<div class="chips scroll mt12">' + towns.map(function (t) { return '<button class="chip sm' + (t === myTown() ? ' on' : '') + '" data-a="ptown" data-v="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' : '';
    if (!list.length) return '<div class="pronto mt24"><div class="t-h2">Pronto en Pido y Ido</div>' + chips + sug + '</div>';
    list = list.map(function (p, i) { return [p, i]; }).sort(function (a, b) { return voteN(b[0]) - voteN(a[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
    var all = ui.prontoAll || list.length <= 6, vis = all ? list : list.slice(0, 5);
    return '<div class="pronto mt24"><div class="row between"><div class="t-h2">Pronto en Pido y Ido</div><span class="pr-tag">Aún no están</span></div>' + chips +
      '<div class="pr-ask mt12"><span class="pr-ask-ic">' + ic('heart', 18, { sw: 2.2 }) + '</span><span><b>¿Te gusta alguno de estos ' + (tiendas ? 'negocios' : 'lugares') + '?</b> Pídele que se una a Pido y Ido. Así también le podrás pedir a domicilio desde aquí.</span></div>' +
      '<div class="card mt12 pr-list">' + vis.map(prontoRow).join('') + '</div>' +
      (all ? '' : '<button class="btn btn-outline btn-block mt12" data-a="prontoAll">Ver los ' + list.length + '</button>') + sug + '</div>';
  }

  function seed() {
    var t = now();
    var mk = function (o) { o.subtotal = o.items.reduce(function (a, i) { return a + i.price * i.qty; }, 0); o.total = o.subtotal + (o.fee || 0); return o; };
    return {
      v: 2,
      user: { name: 'Luz Marina', address: 'Barrio El Centro, dos casas después de la iglesia, puerta azul' },
      open: { llanero: true, plaza: true, rosa: true, salud: true },
      ratings: {},
      cart: { restId: null, items: {}, mode: 'dom' },
      co: { pay: 'ef', cash: 'exact', note: '', geo: null },
      nextId: 146,
      restId: 'llanero',
      riders: {
        jairo: { id: 'jairo', name: 'Don Jairo', phone: '3120000000', vehicle: 'Moto', barrio: 'El Centro', color: 'moto roja' },
        yesid: { id: 'yesid', name: 'Yesid Rojas', phone: '3130000000', vehicle: 'Moto', barrio: 'Los Libertadores' },
        andrea: { id: 'andrea', name: 'Andrea Martínez', phone: '3140000000', vehicle: 'Moto', barrio: 'El Centro', hours: ['Noche', 'Fines de semana'], docs: ['Licencia', 'SOAT'], board: true, modalidad: 'horas', horario: { vi: ['noche'], sa: ['tarde', 'noche'], 'do': ['tarde', 'noche'] } },
        camilo: { id: 'camilo', name: 'Camilo Pérez', phone: '3150000000', vehicle: 'Bicicleta', barrio: 'San Agustín', hours: ['Mediodía', 'Noche'], docs: [], board: true },
        wilmer: { id: 'wilmer', name: 'Wilmer Rincón', phone: '3160000000', vehicle: 'Moto', barrio: 'La Esperanza', hours: ['Mañana', 'Mediodía', 'Noche', 'Fines de semana'], docs: ['Licencia', 'SOAT'], board: true, modalidad: 'completo', horario: { lu: ['manana', 'mediodia', 'tarde'], ma: ['manana', 'mediodia', 'tarde'], mi: ['manana', 'mediodia', 'tarde'], ju: ['manana', 'mediodia', 'tarde'], vi: ['manana', 'mediodia', 'tarde'], sa: ['manana', 'mediodia'] } },
        yurani: { id: 'yurani', name: 'Yurani Castro', phone: '3170000000', vehicle: 'Moto', barrio: 'Villa del Prado', hours: ['Noche', 'Fines de semana'], docs: ['Licencia', 'SOAT'], board: true }
      },
      myRiders: { llanero: ['jairo', 'yesid', 'andrea'], plaza: ['yesid', 'wilmer'], rosa: [] },
      rmeta: { llanero: { andrea: { verificado: true } }, plaza: { wilmer: { verificado: true } } },
      demoInteres: { yurani: ['llanero'] },
      myProfile: null,
      promo: { restId: 'llanero', slug: 'marta', pct: 5 },
      ref: null,
      chats: {},
      orders: [
        mk({ id: '0145', restId: 'salud', mine: false, customer: { name: 'Marleny Ruiz', phone: '3120000001', address: 'Barrio San Agustín, casa esquinera verde' },
          items: [], wish: 'Acetaminofén 500 mg x 10\nSuero oral x 2\nCuritas', fee: 2000, mode: 'dom', note: '', pay: 'ef', cashGiven: 50000, pin: '3381', status: 'recibido', createdAt: t - 2 * 60000 }),
        mk({ id: '0144', restId: 'llanero', mine: false, customer: { name: 'Carlos Gómez', phone: '3110000000', address: 'Los Libertadores, frente a la tienda' },
          items: [{ id: 'pollo', name: 'Medio pollo asado', price: 22000, qty: 2 }, { id: 'emp', name: 'Empanadas llaneras x3', price: 9000, qty: 1 }],
          fee: 0, mode: 'dom', note: 'Una sin ají, por favor', pay: 'ef', cashGiven: 60000, pin: '5173', status: 'recibido', createdAt: t - 60000 }),
        mk({ id: '0143', restId: 'llanero', mine: false, customer: { name: 'Diana Morales', phone: '3180000000', address: 'Villa del Prado, casa 12' },
          items: [{ id: 'carne', name: 'Carne a la llanera', price: 28000, qty: 1 }], fee: 0, mode: 'dom', note: '', pay: 'nequi', cashGiven: 0, pin: '9032',
          status: 'en_camino', riderId: 'yesid', etaMin: 30, createdAt: t - 31 * 60000, acceptedAt: t - 30 * 60000, sentAt: t - 6 * 60000 }),
        mk({ id: '0142', restId: 'llanero', mine: false, customer: { name: 'Andrés Pérez', phone: '3190000000', address: 'El Centro, Calle 12 # 9-30' },
          items: [{ id: 'carne', name: 'Carne a la llanera', price: 28000, qty: 1 }, { id: 'jugo', name: 'Jugo de maracuyá', price: 5000, qty: 1 }], fee: 0, mode: 'dom', note: '', pay: 'ef', cashGiven: 50000, pin: '4827',
          status: 'preparando', etaMin: 30, createdAt: t - 13 * 60000, acceptedAt: t - 12 * 60000 }),
        mk({ id: '0141', restId: 'llanero', mine: true, customer: { name: 'Luz Marina', phone: '3100000000', address: 'Barrio El Centro, dos casas después de la iglesia, puerta azul' },
          items: [{ id: 'carne~0.0', name: 'Carne a la llanera (Término medio, Yuca)', price: 28000, qty: 1 }, { id: 'jugo', name: 'Jugo de maracuyá', price: 5000, qty: 1 }], fee: 0, mode: 'dom', note: 'Sin ají, por favor', pay: 'ef', cashGiven: 50000, pin: '2210',
          status: 'entregado', riderId: 'jairo', createdAt: t - 26 * 3600000, deliveredAt: t - 25.5 * 3600000, rating: 5, tags: ['Llegó caliente'] }),
        mk({ id: '0139', restId: 'crispy', mine: true, customer: { name: 'Luz Marina', phone: '3100000000', address: 'Barrio El Centro, dos casas después de la iglesia, puerta azul' },
          items: [{ id: 'combo4', name: 'Combo familiar', price: 54000, qty: 1 }], fee: 0, mode: 'dom', note: '', pay: 'nequi', cashGiven: 0, pin: '6614',
          status: 'entregado', createdAt: t - 3 * 86400000, deliveredAt: t - 3 * 86400000 + 35 * 60000, rating: 5, tags: ['Llegó rápido'] }),
        mk({ id: '0137', restId: 'trigo', mine: true, customer: { name: 'Luz Marina', phone: '3100000000', address: 'Barrio El Centro, dos casas después de la iglesia, puerta azul' },
          items: [{ id: 'pandebono', name: 'Pandebonos x6', price: 7200, qty: 1 }, { id: 'chocolate', name: 'Chocolate caliente', price: 4500, qty: 2 }], fee: 1500, mode: 'dom', note: '', pay: 'ef', cashGiven: 20000, pin: '1290',
          status: 'entregado', createdAt: t - 5 * 86400000, deliveredAt: t - 5 * 86400000 + 25 * 60000, rating: 5, tags: ['Llegó caliente'] })
      ]
    };
  }

  // ---------- State ----------
  var KEY = ONLINE ? 'pidoyido_live_v1' : 'pidoyido_demo_v2';
  var S;
  function seedLive() {
    return { v: 2, live: true, user: { name: '', phone: '', address: '' }, open: {}, ratings: {}, cart: { restId: null, items: {}, mode: 'dom' },
      co: { pay: 'ef', cash: 'exact', note: '', geo: null }, restId: null, riders: {}, myRiders: {}, myProfile: null,
      promo: { restId: null, slug: '', pct: 5 }, ref: null, chats: {}, orders: [], restCache: [] };
  }
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) { var s = JSON.parse(raw); if (s && s.v === 2) return s; } } catch (e) {}
    return ONLINE ? seedLive() : seed();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  S = load();
  // Demo: negocios nuevos en el código salen abiertos también en celulares que ya tenían la demo guardada.
  if (!ONLINE && S.demoNew) S.demoNew.forEach(function (r) { if (!RESTAURANTS.some(function (x) { return x.id === r.id; })) RESTAURANTS.unshift(r); });
  if (!ONLINE && S.open) RESTAURANTS.forEach(function (r) { if (S.open[r.id] === undefined) S.open[r.id] = true; });
  if (ONLINE && S.restCache && S.restCache.length) Array.prototype.splice.apply(RESTAURANTS, [0, RESTAURANTS.length].concat(S.restCache));
  else if (ONLINE) RESTAURANTS.length = 0;
  // Demo: cambios del negocio en «Menú» (platos, datos) guardados en este celular.
  if (!ONLINE && S.demoRest) Object.keys(S.demoRest).forEach(function (id) { RESTAURANTS.forEach(function (r) { if (r.id === id) { Object.assign(r, S.demoRest[id]); if (S.demoRest[id].radius_km != null) r.radius = S.demoRest[id].radius_km; } }); });
  // Guardar cambios del negocio: en línea en la base de datos, en la demo en este celular.
  function restUpdate(fl) {
    if (ONLINE) return CLOUD.updateRest(fl);
    var id = S.restId || 'llanero'; S.demoRest = S.demoRest || {}; S.demoRest[id] = Object.assign(S.demoRest[id] || {}, fl); save();
    return Promise.resolve();
  }
  var ui = { cat: null, q: '', rtab: 'nuevos', bf: {}, rate: null, signup: null, choose: {}, lastRoute: '', installEvt: null };
  // Filtros del cliente se quedan puestos (también al cerrar la app) hasta que los vuelva a tocar (2026-12-13).
  try { var _fs = JSON.parse(localStorage.getItem('pyi-filtros') || '{}') || {}; ui.fk = _fs.fk || null; ui.cat = _fs.cat || null; ui._lastCat = ui.cat; ui.filt = _fs.filt || {}; } catch (e) {}
  function saveFiltros() { try { localStorage.setItem('pyi-filtros', JSON.stringify({ fk: ui.fk || null, cat: ui.cat || null, filt: ui.filt || {} })); } catch (e) {} }

  function order(id) { for (var i = 0; i < S.orders.length; i++) if (S.orders[i].id === id) return S.orders[i]; return null; }
  function rider(id) { return S.riders[id] || null; }
  function riderOf(o) { return o && o.riderId && o.riderId !== 'yo' ? (S.riders[o.riderId] || (o.rider ? { id: o.riderId, name: o.rider.name, phone: o.rider.phone, vehicle: o.rider.vehicle } : null)) : null; }
  function restRating(r) { var x = S.ratings[r.id]; return x ? x : { rating: r.rating, count: r.count }; }
  function ratingTxt(r) { var x = restRating(r); return x.count ? x.rating.toFixed(1).replace('.', ',') + ' (' + x.count + ')' : 'Nuevo'; }
  function riderBusy(id) { return S.orders.some(function (o) { return o.riderId === id && o.status === 'en_camino'; }); }
  // When is a rider on a delivery expected back? Sent time + ride there and back (~20 km/h in town) + 5 min at the door.
  function riderBack(id) {
    var os = S.orders.filter(function (o) { return o.riderId === id && o.status === 'en_camino'; });
    if (!os.length) return null;
    var best = 0;
    os.forEach(function (o) {
      var r = R(o.restId), d = hasLoc(r) && o.geo ? km(r, o.geo) * 1.3 : 1.5;
      var mins = Math.max(8, Math.round(d / 20 * 60 * 2 + 5));
      best = Math.max(best, (o.sentAt || o.acceptedAt || o.createdAt || now()) + mins * 60000);
    });
    return best;
  }
  function riderStatus(id, compact) {
    var back = riderBack(id);
    if (!back) return '<span class="rstat free"><span class="glow"></span>Libre</span>';
    var m = Math.round((back - now()) / 60000);
    if (compact) return '<span class="rstat busy" title="Vuelve ~' + hora(back) + '">' + ic('bike', 14) + '<span><b>En ruta</b><br>' + (m > 0 ? '~' + m + ' min' : 'ya casi') + '</span></span>';
    return '<span class="rstat busy">' + ic('bike', 14) + '<span><b>En ruta' + (m > 0 ? ' · ' + m + ' min' : '') + '</b><br>' + (m > 0 ? 'libre ~' + hora(back) : 'debería volver ya') + '</span></span>';
  }
  // Shops: the "cart" is a free order (typed list and/or photo) instead of dishes.
  function cartShop() { return !!S.cart.restId && isShop(R(S.cart.restId)); }
  function wishHas() { return cartShop() && (String(S.cart.wish || '').trim().length >= 2 || !!S.cart.wishImg); }
  function cartLines() {
    if (!S.cart.restId || cartShop()) return [];
    var r = R(S.cart.restId);
    return Object.keys(S.cart.items).filter(function (k) { return S.cart.items[k] > 0; }).map(function (k) { var l = lineOf(r, k); return l && { id: k, dishId: l.id, sel: l.sel, b: l.b, x: l.x, n: l.n, name: l.name, price: l.price, qty: S.cart.items[k], img: l.d.img, off: agotado(l.d) || l.off }; }).filter(Boolean);
  }
  function cartCount() { if (cartShop()) return wishHas() ? 1 : 0; var r = R(S.cart.restId); return cartLines().reduce(function (a, l) { return a + (g5Key(r, l.id) ? 1 : l.qty); }, 0); }
  function cartSubtotal() { return cartLines().reduce(function (a, l) { return a + l.qty * l.price; }, 0); }
  function cartFee() { if (!S.cart.restId || S.cart.mode !== 'dom') return 0; var r = R(S.cart.restId), z = zonaFee(r); return z == null ? r.fee : z; }
  // «Costos adicionales» del negocio (icopor, bolsa, vaso…), 050-gastos.sql: r.gastos = [{n, p, a, on}], a = 'plato' | 'bebida' | 'pedido'.
  // Los paga el cliente, salen aparte en la cuenta y el recibo y NO cuentan para la comisión (orders.empaque, no el subtotal).
  // La sección del plato se decide igual que en el servidor (pyi_gasto_sec): sec guardada o, si no hay, por el nombre.
  var GASTO_A = [['plato', 'Por cada plato'], ['bebida', 'Por cada bebida'], ['pedido', 'Una vez por pedido']];
  function gastoSec(d) {
    if (d && d.sec) return d.sec;
    var n = String((d && d.name) || '').toLowerCase();
    return /jugo|gaseosa|limonada|cerveza|agua|bebida|coca|pony|malteada|caf[eé]|tinto|avena|chicha|refresco|batido|milo/.test(n) ? 'Bebidas' : /adicional|porci[oó]n de|extra |salsa/.test(n) ? 'Adicionales' : 'Platos';
  }
  function gastosOf(r) { return r && !isShop(r) && Array.isArray(r.gastos) ? r.gastos.filter(function (g) { return g && g.on !== false && +g.p > 0; }) : []; }
  function dishById(r, id) { var k = String(id || '').split('~')[0]; return ((r && r.dishes) || []).filter(function (x) { return x.id === k; })[0]; }
  function gastoCuenta(r, its, a) {
    if (a === 'pedido') return 1;
    return (its || []).reduce(function (t, i) { var d = dishById(r, i.dishId || i.id), sc = gastoSec(d); return t + (!d || pvOf(d) || sc === 'Adicionales' ? 0 : (a === 'bebida') === (sc === 'Bebidas') ? +i.qty || 0 : 0); }, 0);
  }
  // Líneas de costos para unos items: [{n, q, p}] (q = cuántas veces, p = valor unitario).
  function gastosLines(r, its) { return gastosOf(r).map(function (g) { return { n: g.n, q: gastoCuenta(r, its, g.a), p: Math.min(+g.p, 20000) }; }).filter(function (l) { return l.q > 0; }); }
  function gastosSum(ls) { return (ls || []).reduce(function (a, l) { return a + l.q * l.p; }, 0); }
  function itemsEmp(r, its) { return gastosSum(gastosLines(r, its)); }
  function cartEmp() { return S.cart.restId && !cartShop() ? itemsEmp(R(S.cart.restId), cartLines()) : 0; }
  function gastoRowsHtml(ls, cls) { return (ls || []).map(function (l) { return '<div class="row between small' + (cls ? ' ' + cls : '') + '" style="padding:3px 0"><span>' + esc(l.n) + (l.q > 1 ? ' <span class="xs muted">' + l.q + ' × ' + fmt(l.p) + '</span>' : '') + '</span><span>' + fmt(l.q * l.p) + '</span></div>'; }).join(''); }
  // Lo que sale en el plato para el cliente: «+ $500 de icopor».
  function gastosDishTxt(r, d) { var sc = gastoSec(d); if (sc === 'Adicionales') return ''; var gs = gastosOf(r).filter(function (g) { return g.a === (sc === 'Bebidas' ? 'bebida' : 'plato'); }); return gs.length ? '+ ' + gs.map(function (g) { return fmt(g.p) + ' de ' + esc(String(g.n).toLowerCase()); }).join(' y ') : ''; }
  function cartPromo() { return S.cart.restId && !cartShop() ? promoDesc(R(S.cart.restId), cartSubtotal(), cartFee()) : 0; }
  // ---------- Map: pin + delivery zone ----------
  var TOWN = { lat: 4.6075, lng: -72.9289 }; // Villanueva, Casanare
  function km(a, b) {
    var rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 6371 * 2 * Math.asin(Math.sqrt(h));
  }
  function hasLoc(r) { return r && typeof r.lat === 'number' && typeof r.lng === 'number'; }
  // null = fine (or unknown), otherwise distance in km beyond the restaurant's zone
  function tooFar(r, g) { if (!hasLoc(r) || !g) return null; var d = km(r, g); return d > (r.radius || 3) ? d : null; }
  function kmTxt(d) { return (Math.round(d * 10) / 10).toString().replace('.', ',') + ' km'; }
  function mapsLink(g) { return 'https://www.google.com/maps/search/?api=1&query=' + g.lat + ',' + g.lng; }
  function loadLeaflet(cb) {
    if (window.L) return cb();
    var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = BASE + 'vendor/leaflet/leaflet.css'; document.head.appendChild(c);
    var sc = document.createElement('script'); sc.src = BASE + 'vendor/leaflet/leaflet.js'; sc.onload = cb; sc.onerror = function () { toast('No se pudo abrir el mapa. Revisa tu internet.'); }; document.head.appendChild(sc);
  }
  // Dirección -> punto en el mapa (OpenStreetMap Nominatim). Las direcciones colombianas («Calle 10 # 8-24») casi nunca
  // salen exactas: probamos la dirección, luego solo la calle y al final el municipio. Devuelve { lat, lng, level }.
  function geocode(addr, town) {
    addr = String(addr || '').replace(/\s+/g, ' ').trim(); town = String(town || '').trim();
    var street = addr.replace(/\s*(#|No\.?|N°|nro\.?)\s*.*$/i, '').trim();
    var tries = [[addr, 'exact'], [addr.replace(/#/g, ' ').replace(/-/g, ' '), 'exact'], [street, 'street'], ['', 'town']].filter(function (t, i, a) { return i === a.length - 1 || (t[0].length >= 4 && a.findIndex(function (x) { return x[0] === t[0]; }) === i); });
    var i = 0;
    function next() {
      if (i >= tries.length) return Promise.resolve(null);
      var t = tries[i++], dep = TOWN_DEP[town], q = (t[0] ? t[0] + ', ' : '') + (town ? town + ', ' : '') + (dep ? dep + ', ' : '') + 'Colombia';
      return fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=co&accept-language=es&q=' + encodeURIComponent(q))
        .then(function (r) { return r.ok ? r.json() : []; }, function () { return []; })
        .then(function (j) { return j && j[0] ? { lat: +(+j[0].lat).toFixed(5), lng: +(+j[0].lon).toFixed(5), level: t[1] } : next(); });
    }
    return next();
  }
  // opts: { title, sub, start, zone: {lat,lng,radius}, addr: {value, town}, confirm, okTxt, onPick(pos, address) }
  function openMap(opts) {
    sheet('<div class="t-h2">' + opts.title + '</div><div class="small muted mt4">' + (opts.sub || 'Mueve el mapa hasta que el pin quede encima.') + '</div>' +
      '<div class="map-wrap mt12"><div id="pmap"></div><div class="map-pin">' + ic('pin', 40, { fill: true, sw: 1.5 }) + '</div></div>' +
      '<div id="mapMsg" class="small mt8 center muted"></div>' +
      (opts.addr ? '<div class="field mt12" style="margin-bottom:0"><label class="label" for="mapAddr">Dirección</label><div class="row" style="gap:8px"><input class="input grow" id="mapAddr" data-enter="mapFind" value="' + esc(opts.addr.value || '') + '" placeholder="Calle 10 # 8-24, El Centro" autocomplete="street-address">' +
        '<button class="btn btn-green btn-sm" style="height:48px" data-a="mapFind">' + ic('search', 16) + 'Buscar</button></div><div class="xs muted mt4">Escribe la dirección y te llevamos al sitio. Después mueve el mapa si el pin no quedó justo encima.</div></div>' : '') +
      '<button class="btn btn-outline btn-block mt8" data-a="mapGps">' + ic('map', 18) + ' Usar mi ubicación (GPS)</button>' +
      (opts.confirm ? '<div class="map-confirm mt12">' + ic('pin', 16) + '<span>' + opts.confirm + '</span></div>' : '') +
      '<button class="btn btn-primary btn-block mt8" data-a="mapOk">' + (opts.okTxt || 'Confirmar aquí') + '</button>');
    ui.mapPick = opts;
    loadLeaflet(function () {
      var el = document.getElementById('pmap'); if (!el || !window.L) return;
      var st = opts.start || TOWN;
      var m = L.map(el, { zoomControl: true, attributionControl: true }).setView([st.lat, st.lng], opts.start ? 17 : 15);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      if (opts.zone && hasLoc(opts.zone)) L.circle([opts.zone.lat, opts.zone.lng], { radius: (opts.zone.radius || 3) * 1000, color: '#1F4D3A', weight: 2, fillOpacity: 0.06 }).addTo(m);
      var upd = function () {
        var msg = document.getElementById('mapMsg'); if (!msg || !opts.zone) return;
        var c = m.getCenter(), d = tooFar(opts.zone, { lat: c.lat, lng: c.lng });
        msg.innerHTML = d ? '<b style="color:#B02E1D">Fuera de la zona de entrega (' + kmTxt(d) + ')</b>' : '';
      };
      m.on('moveend', upd); upd();
      ui.map = m;
      setTimeout(function () { m.invalidateSize(); }, 200);
      // Sin ubicación todavía pero con dirección escrita: buscarla de una vez.
      if (opts.addr && !opts.start && String(opts.addr.value || '').trim().length >= 5) setTimeout(function () { A.mapFind(); }, 300);
    });
  }

  // ---------- UI helpers ----------
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  function go(path) { if (location.hash === '#' + path) render(); else location.hash = path; }
  function sheet(html) {
    var root = document.getElementById('sheet-root');
    if (!html) { var had = root.innerHTML; root.innerHTML = ''; if (had && ui.pendingRender) setTimeout(render, 0); return; }
    root.innerHTML = '<div class="sheet-bg" data-a="closeSheet"><div class="sheet" data-stop="1"><div class="grab"></div>' + html + '</div></div>';
    var f = root.querySelector('input:not([data-nofocus]),textarea'); if (f && !('ontouchstart' in window)) f.focus();
  }
  // Igual que sheet(), pero sin saltar arriba: para marcar opciones y adicionales dentro de la hoja.
  function sheetKeep(html) {
    var o = document.querySelector('#sheet-root .sheet'), y = o ? o.scrollTop : 0;
    sheet(html);
    var n = document.querySelector('#sheet-root .sheet'); if (n) n.scrollTop = y;
  }
  function topbar(title, back, sub, right) {
    return '<div class="topbar">' + (back ? '<a class="icon-btn" href="#' + back + '" aria-label="Volver">' + ic('back', 22) + '</a>' : '') +
      '<div class="grow">' + (sub ? '<div class="small muted">' + sub + '</div>' : '') + '<h1 class="t-title">' + title + '</h1></div>' + (right || '') + '</div>';
  }
  function tabs(kind, active) {
    var T = {
      cliente: [['inicio', 'home', 'Inicio', '/inicio'], ['buscar', 'search', 'Buscar', '/buscar'], ['pedidos', 'receipt', 'Pedidos', '/pedidos'], ['perfil', 'user', 'Perfil', '/perfil']],
      rest: esStaff() ? [['pedidos', 'receipt', 'Pedidos', '/rest'], ['riders', 'bike', 'Domiciliarios', '/rest/domiciliarios'], ['cifras', 'chart', 'Cifras', '/rest/cifras']] : [['pedidos', 'receipt', 'Pedidos', '/rest']].concat(!madeRest(R(S.restId)) ? [['menu', 'store', isShop(R(S.restId)) ? 'Mi tienda' : isCatalog(R(S.restId)) ? 'Productos' : 'Menú', '/rest/menu']] : isShop(R(S.restId)) ? [['negocio', 'store', 'Mi tienda', '/rest/negocio']] : [['menu', isCatalog(R(S.restId)) ? 'basket' : 'utensils', isCatalog(R(S.restId)) ? 'Productos' : 'Menú', '/rest/menu'], ['negocio', 'store', isCatalog(R(S.restId)) ? 'Mi tienda' : 'Mi negocio', '/rest/negocio']], [['riders', 'bike', 'Domiciliarios', '/rest/domiciliarios'], ['fact', 'wallet', 'Facturación', '/rest/facturacion']]),
      dom: [['msgs', 'msg', 'Mensajes', '/dom'], ['perfil', 'user', 'Mi perfil', '/dom/perfil'], ['salir', 'swap', 'Cambiar rol', '/']],
      promo: [['enlace', 'qr', 'Mi enlace', '/promo'], ['ganancias', 'chart', 'Ganancias', '/promo/ganancias'], ['salir', 'swap', 'Cambiar rol', '/']]
    }[kind];
    var dot = '';
    // Computador (pantalla ancha): la barra de abajo se vuelve menú lateral (negocio) o barra de arriba (cliente); tb-brand/tb-foot solo se ven ahí.
    var rr = kind === 'rest' && S.restId && R(S.restId);
    var brand = '<a class="tb-brand" href="#' + T[0][3] + '">' + logo(30, 'icon') + '<span><b>Pido y Ido</b>' + (rr ? '<small>' + esc(rr.name) + '</small>' : '') + '</span></a>';
    var foot = kind === 'rest' ? '<div class="tb-foot">' + ic('phone', 14) + ' También funciona en tu celular</div>' : '';
    return (kind === 'rest' ? newOrderBanner() : '') + '<nav class="tabbar tb-' + kind + '">' + brand + T.map(function (t) {
      var on = t[0] === active;
      var badge = '';
      if (kind === 'cliente' && t[0] === 'pedidos') { var n = S.orders.filter(function (o) { return o.mine && ['recibido', 'preparando', 'listo', 'en_camino'].indexOf(o.status) >= 0; }).length; if (n) badge = '<span class="dot">' + n + '</span>'; }
      if (kind === 'dom' && t[0] === 'msgs') { var k = riderNewCount(); if (k) badge = '<span class="dot">' + k + '</span>'; }
      if (kind === 'rest' && t[0] === 'pedidos') { var m = S.orders.filter(function (o) { return o.restId === S.restId && o.status === 'recibido'; }).length; if (m) badge = '<span class="dot">' + m + '</span>'; }
      return '<a href="#' + t[3] + '" class="' + (on ? 'on' : '') + '">' + ic(t[1], 24, { fill: false, sw: on ? 2.4 : 2 }) + badge + '<span>' + t[2] + '</span></a>';
    }).join('') + dot + foot + '</nav>';
  }
  // Cerrados sin venta: no cuentan comisión ni gastan el premio.
  var CLOSED_BAD = ['rechazado', 'cancelado', 'no_entregado', 'sin_respuesta'];
  // Sin respuesta en 15 min (o 20 min antes de la hora programada) se cierra solo; abierto 3 h después de aceptado cuenta como entregado (015-cierre.sql).
  var NO_RESP_MIN = 15, AUTO_H = 3;
  function noRespAt(o) { return o.scheduledFor ? o.scheduledFor - 20 * 60000 : (o.createdAt || now()) + NO_RESP_MIN * 60000; }
  function autoAt(o) { return (o.scheduledFor || o.acceptedAt || o.createdAt || now()) + AUTO_H * 3600000; }
  var STATUS_TXT = { recibido: 'Recibido', preparando: 'Preparando', listo: 'Listo', en_camino: 'En camino', entregado: 'Entregado', rechazado: 'Rechazado', cancelado: 'Cancelado', no_entregado: 'No entregado', sin_respuesta: 'Sin respuesta' };
  function statusBadge(o) {
    var cls = { recibido: 'orange', preparando: 'amber', listo: 'amber', en_camino: 'route', entregado: 'green', rechazado: 'red', cancelado: 'grey', no_entregado: 'red', sin_respuesta: 'grey' }[o.status];
    var txt = o.status === 'listo' ? (o.mode === 'rec' ? 'Listo para recoger' : 'Listo') : STATUS_TXT[o.status];
    return '<span class="badge ' + cls + '">' + txt + '</span>';
  }
  function unpriced(o) { return !!o.wish && o.status === 'recibido'; }
  function payTxt(o) {
    if (unpriced(o)) return o.pay === 'ef' ? 'Efectivo' + (o.cashGiven ? ' · paga con billete de ' + fmt(o.cashGiven) : '') : (o.pay === 'nequi' ? 'Nequi' : 'Daviplata') + ' · transferencia';
    if (o.pay === 'ef') return 'Efectivo ' + fmt(o.total) + (o.cashGiven > o.total ? ' · paga con ' + fmt(o.cashGiven) + ' · cambio ' + fmt(o.cashGiven - o.total) : ' · exacto');
    return (o.pay === 'nequi' ? 'Nequi ' : 'Daviplata ') + fmt(o.total) + ' · transferencia';
  }
  // ---------- Premio: cada 5º pedido por la app, $2.000 menos (lo paga Pido y Ido) ----------
  // Online lo calcula el servidor (supabase/006-clientes-fieles.sql); sin ese paso, el premio no se muestra.
  // En pausa durante los 3 meses sin comisión (decisión 1-dic-2026): el servidor manda paused (supabase/024-sin-comision.sql)
  // y la demo usa PREMIOS_ON. En pausa no hay tarjeta de sellos ni descuento.
  var PREMIOS_ON = false;
  function reward() {
    if (ONLINE) return S.reward && !S.reward.paused ? S.reward : null;
    if (!PREMIOS_ON) return null;
    var mine = S.orders.filter(function (o) { return o.mine; });
    var normal = mine.filter(function (o) { return o.status === 'entregado' && !o.discount; }).length;
    var used = mine.filter(function (o) { return o.discount > 0 && CLOSED_BAD.indexOf(o.status) < 0; }).length;
    var st = Math.max(normal - used * 4, 0);
    return { every: 5, amount: 2000, min: 10000, stamps: st, ready: st >= 4 };
  }
  function cartDiscount() { var rw = reward(); return rw && rw.ready && !cartShop() && cartSubtotal() >= rw.min ? rw.amount : 0; }
  function stampCard(cls) {
    var rw = reward(); if (!rw) return '';
    var n = Math.min(rw.stamps, 4), dots = '';
    for (var i = 0; i < 4; i++) dots += '<i class="' + (i < n ? 'on' : '') + '">' + (i < n ? ic('check', 16, { sw: 3 }) : i + 1) + '</i>';
    dots += '<i class="gift' + (rw.ready ? ' on' : '') + '">' + ic('gift', 18) + '</i>';
    return '<div class="card stamp-card ' + (cls || '') + '"><div class="row between"><div class="b">' + (rw.ready ? '¡Tu próximo pedido tiene ' + fmt(rw.amount) + ' de descuento!' : 'Tu 5º pedido: ' + fmt(rw.amount) + ' menos') + '</div></div>' +
      '<div class="stamps mt8">' + dots + '</div>' +
      '<div class="xs muted mt8">' + (rw.ready ? 'Se aplica solo al pagar, en pedidos desde ' + fmt(rw.min) + '.' : 'Llevas ' + n + ' de 4 sellos. Cada pedido entregado por la app suma uno.') + ' Solo pidiendo por Pido y Ido.</div>' +
      (needLogin() ? '<a class="xs link mt8" style="display:inline-block" href="#/cuenta">' + ic('lock', 12) + ' Confirma tu número para no perder tus sellos</a>' : '') + '</div>';
  }
  // WhatsApp avisos desde el número de Pido y Ido (cuando esté activado en config.js).
  // ---------- Pedir de nuevo y favoritos ----------
  // Pedidos entregados de este cliente, sin repetir el mismo pedido (mismo negocio y mismos platos), del más reciente al más viejo.
  function orderSig(o) { return o.restId + '|' + (o.wish ? 'w:' + o.wish : o.items.map(function (i) { return (i.name || i.id) + 'x' + i.qty; }).sort().join(',')); }
  function againList(max) {
    var seen = {}, out = [];
    S.orders.forEach(function (o) {
      if (!o.mine || o.status !== 'entregado' || out.length >= (max || 6)) return;
      var r = R(o.restId); if (!r.id || shown().indexOf(r) < 0) return;
      var k = orderSig(o); if (seen[k]) return; seen[k] = 1; out.push(o);
    });
    return out;
  }
  // Lo que cuesta hoy repetir ese pedido (precios del menú actual) y qué ya no está en el menú.
  function againCheck(o) {
    var r = R(o.restId), ok = [], gone = [], sub = 0;
    if (o.wish) return { ok: [], gone: [], sub: 0, total: 0, changed: false };
    o.items.forEach(function (i) {
      var l = lineOf(r, lineKey(i.id, i.o, (i.x || []).map(function (x) { return x.id; }), i.n));
      if (l && !agotado(l.d)) { ok.push({ id: l.key, qty: i.qty, name: l.name, img: l.d.img }); sub += l.price * i.qty; } else gone.push(i.name + (l ? ' (agotado hoy)' : ''));
    });
    var fee = o.mode === 'dom' ? r.fee || 0 : 0, old = o.items.reduce(function (a, i) { return a + i.price * i.qty; }, 0);
    return { ok: ok, gone: gone, sub: sub, total: sub + fee + itemsEmp(r, ok), changed: !gone.length && sub !== old };
  }
  function againCard(o) {
    var r = R(o.restId), c = againCheck(o), d = c.ok[0];
    var pic = o.wish ? cover(r, 'again-ph') : photo(d && d.img ? d.img : r.img, 'again-ph');
    var what = o.wish ? (o.wish === '(Ver la foto)' ? 'Tu lista en foto' : String(o.wish).replace(/\s*\n+\s*/g, ', ')) : o.items.map(function (i) { return i.qty + '× ' + i.name; }).join(', ');
    var off = !o.wish && !c.ok.length;
    return '<div class="again">' + pic + '<div class="again-b"><div class="b ellipsis">' + esc(r.short || r.name) + '</div><div class="xs muted again-what">' + esc(what) + '</div>' +
      '<div class="row between mt8" style="gap:6px"><span class="small b">' + (o.wish ? 'Precio al confirmar' : fmt(c.total)) + '</span>' +
      '<button class="btn btn-primary btn-xs" data-a="reorder" data-id="' + o.id + '"' + (off ? ' disabled' : '') + '>' + ic('refresh', 15, { sw: 2.4 }) + 'Pedir</button></div></div></div>';
  }
  function isFav(id) { return !!(S.favs && S.favs[id]); }
  // «Seguir» (056-seguir.sql) reemplaza el corazón de favoritos: lo que ya tenía corazón queda como «Siguiendo».
  function favBtn(r) { var on = isFav(r.id); return '<button class="seguir-btn' + (on ? ' on' : '') + '" data-a="fav" data-id="' + esc(r.id) + '" aria-pressed="' + on + '">' + (on ? ic('check', 16, { sw: 3 }) + 'Siguiendo' : ic('plus', 16, { sw: 3 }) + 'Seguir') + '</button>'; }
  function segMudo(id) { return (S.segMudos || []).indexOf(id) >= 0; }
  function custAvisosOn() { if (!ONLINE || !('Notification' in window) || Notification.permission !== 'granted') return false; return NATIVE ? !!S.custPushTok : !!S.cliPush; }
  // Avisos al cliente con la app cerrada: app de la tienda (Firebase) o página instalada (web push, push_cli).
  function custWebPush() {
    if (NATIVE) { custPush(true); return Promise.resolve(true); }
    if (!pushOk()) return Promise.reject(new Error('no_push'));
    return Promise.resolve(Notification.permission === 'granted' ? 'granted' : Notification.requestPermission()).then(function (p) {
      if (p !== 'granted') throw new Error('denied');
      return vapidKey() ? vapidKey() : CLOUD.pushKey().then(function (k) { if (!k) throw new Error('no_key'); S.vapid = k; save(); return k; });
    }).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(vapidKey()) }); });
    }).then(function (sub) { return CLOUD.pushCliSave(sub.toJSON()); }).then(function () { S.cliPush = now(); save(); return true; });
  }
  function seguirSheet(r, nuevo) {
    var on = custAvisosOn() || !ONLINE && S.demoAvisos, mudo = segMudo(r.id);
    sheet('<div class="seg-sheet">' + cover(r, 'seg-ph') + '<div class="t-h2 mt12">' + (nuevo ? 'Sigues a ' : '') + esc(r.short || r.name) + '</div>' +
      '<div class="small muted mt4">' + (nuevo ? 'Lo ves arriba en tu Inicio, en «Negocios que sigues».' : 'Está en tu Inicio, en «Negocios que sigues».') + '</div></div>' +
      (on ? '<div class="seg-row mt16"><span class="pi">' + ic('bell', 18) + '</span><span class="grow"><span class="b" style="display:block">Avisos de ' + esc(r.short || r.name) + '</span><span class="xs muted">Cuando publique una oferta o un estado. Máximo 1 al día.</span></span>' +
          '<button class="toggle" data-a="segMudo" data-id="' + esc(r.id) + '" role="switch" aria-checked="' + !mudo + '" style="background:' + (mudo ? 'var(--track)' : 'var(--gtint)') + ';color:' + (mudo ? 'var(--muted)' : 'var(--green)') + '">' + (mudo ? 'No' : 'Sí') + '<span class="tr" style="background:' + (mudo ? '#C9C4BD' : 'var(--green)') + ';--k:' + (mudo ? '3px' : '19px') + '"></span></button></div>'
        : '<div class="seg-ask mt16"><div class="row" style="gap:10px;align-items:flex-start"><span class="pi">' + ic('bell', 18) + '</span><div class="grow"><div class="b">¿Te avisamos de sus ofertas?</div><div class="xs muted mt4">Cuando ' + esc(r.short || r.name) + ' publique una oferta o un estado nuevo. Máximo 1 aviso al día por negocio, nunca de noche.</div></div></div>' +
          '<button class="btn btn-primary btn-block mt12" data-a="segAvisos" data-id="' + esc(r.id) + '">' + ic('bell', 16) + ' Sí, avísame</button></div>') +
      (nuevo ? '<button class="btn btn-ghost btn-block mt8" data-a="closeSheet">' + (on ? 'Listo' : 'Ahora no') + '</button>'
        : '<button class="btn btn-ghost btn-block mt12 red-txt" data-a="segDejar" data-id="' + esc(r.id) + '">Dejar de seguir</button>'));
  }
  function segSync() {
    if (!ONLINE || ui.segSynced || !CLOUD.seguirSync) return;
    var ids = Object.keys(S.favs || {});
    if (!ids.length && !S.segUid) return;
    ui.segSynced = true;
    CLOUD.seguirSync(ids).then(function (x) { S.segUid = x.uid || 1; S.segMudos = x.mudos; save(); }, function () { ui.segSynced = false; });
  }
  function waOn() { return !ONLINE || !!(window.PYI_CONFIG || {}).whatsappAvisos; }
  // 035-daviplata.sql: medios por transferencia que acepta el negocio (sin dato = Nequi y Daviplata, mismo número, como antes).
  function payOpts(r) { return Array.isArray(r.pagos) ? ['nequi', 'davi'].filter(function (m) { return r.pagos.indexOf(m) >= 0; }) : ['nequi', 'davi']; }
  function payNum(r, m) { return m === 'davi' ? (Array.isArray(r.pagos) ? r.davi || r.nequi : r.nequi) : r.nequi; }
  // Nequi del negocio para este pedido (online: solo después de que aceptan) y su teléfono si lo lleva el mismo negocio.
  function contactFor(o) {
    var r = R(o.restId);
    if (!ONLINE) return { nequi: o.pay === 'davi' ? payNum(r, 'davi') : r.nequi, phone: r.phone };
    ui.ct = ui.ct || {};
    var k = o.dbId + ':' + o.status + ':' + (o.riderId || '');
    if (!(k in ui.ct)) {
      ui.ct[k] = null;
      if (['preparando', 'listo', 'en_camino'].indexOf(o.status) >= 0 && CLOUD.orderContact) {
        CLOUD.orderContact(o.dbId).then(function (c) { ui.ct[k] = c || {}; safeRender(); }, function () { ui.ct[k] = {}; safeRender(); });
      } else ui.ct[k] = {};
    }
    var c = ui.ct[k] || {};
    return { nequi: c.nequi || (o.pay === 'davi' ? payNum(r, 'davi') : r.nequi) || '', phone: c.phone || r.phone || '', loading: ui.ct[k] === null };
  }
  function itemsTxt(o) { if (o.wish) return o.wish === '(Ver la foto)' ? 'Lista en foto' : String(o.wish).replace(/\s*\n+\s*/g, ', ') + (o.wishImg ? ' + foto' : ''); return o.items.map(function (i) { return i.qty + '× ' + i.name; }).join(', '); }

  // ---------- Screens: start ----------
  // "Instálala como app": every phone/browser gets the steps that work there.
  function installEnv() {
    var ua = navigator.userAgent || '';
    var ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var inapp = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|musical_ly|Bytedance|TikTok|Snapchat|Twitter|; wv\)/i.test(ua);
    return { ios: ios, android: /android/i.test(ua), inapp: inapp, iosSafari: ios && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua),
      samsung: /SamsungBrowser/i.test(ua), firefox: /Firefox|FxiOS/i.test(ua) };
  }
  function installCard() {
    var standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (standalone || NATIVE) return '';
    var env = installEnv(), body;
    var installed = false; try { installed = localStorage.getItem('pyi-installed') === '1'; } catch (e) {}
    if (ui.installEvt) body = '<div class="small muted mt4">Queda en tu pantalla de inicio, como cualquier app.</div><button class="btn btn-green btn-sm mt8" data-a="install">Instalar Pido y Ido</button>';
    else if (installed && !env.ios) body = '<div class="small muted mt4">Ya la instalaste: búscala en tu pantalla de inicio como <b>Pido y Ido</b>.</div>';
    else if (env.inapp) body = '<div class="small muted mt4">Estás dentro de WhatsApp, Facebook o Instagram, y ahí no se puede instalar. Ábrela en ' + (env.ios ? '<b>Safari</b>' : '<b>Chrome</b>') + ':</div>' +
      '<div class="row mt8" style="gap:8px;flex-wrap:wrap">' + (env.android ? '<button class="btn btn-green btn-sm" data-a="installOpen">Abrir en Chrome</button>' : '') +
      '<button class="btn btn-outline btn-sm" data-a="installCopy">Copiar enlace</button></div>' +
      (env.ios ? '<div class="xs muted mt8">Copia el enlace, abre Safari y pégalo arriba.</div>' : '<div class="xs muted mt8">O toca los <b>⋮</b> arriba a la derecha y elige <b>Abrir en Chrome</b>.</div>');
    else if (env.ios) body = '<div class="small muted mt4">' + (env.iosSafari ? '1. Toca <b>Compartir</b> (el cuadro con la flecha ⬆, abajo).'
        : '1. Toca <b>Compartir</b> (el cuadro con la flecha ⬆, arriba a la derecha, al lado de la dirección). Si no lo ves, toca <b>⋯</b> y luego <b>Compartir</b>.') +
      '<br>2. Baja y toca <b>Agregar a inicio</b>' + (env.iosSafari ? '' : ' (si no aparece, toca <b>Más</b> o <b>Editar acciones</b>)') + '.<br>3. Toca <b>Agregar</b>.' +
      (env.iosSafari ? '' : '<div class="xs mt8">¿No sale? Abre pidoyido.co en <b>Safari</b> y hazlo ahí.</div>') + '</div>';
    else if (env.samsung) body = '<div class="small muted mt4">1. Toca el menú <b>≡</b> (abajo a la derecha).<br>2. Toca <b>Agregar página a</b> y luego <b>Pantalla de inicio</b>.</div>';
    else if (env.firefox) body = '<div class="small muted mt4">1. Toca el menú <b>⋮</b>.<br>2. Toca <b>Instalar</b> o <b>Agregar a pantalla de inicio</b>.</div>';
    else body = '<div class="small muted mt4">1. Toca el menú <b>⋮</b> (arriba a la derecha).<br>2. Toca <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.<br>3. Toca <b>Instalar</b>.</div>';
    return '<div class="card mt12" id="pyi-install"><div class="row top"><div class="icon-btn green">' + ic('install', 20) + '</div><div class="grow"><div class="b">Instálala como app</div>' + body + '</div></div></div>';
  }
  var ROLES = [
    { id: 'cliente', icon: 'bag', title: 'Quiero pedir', sub: 'Comida y tiendas de tu lugar favorito, a domicilio', cta: 'Empezar a pedir', home: '/inicio' },
    { id: 'rest', icon: 'store', title: 'Tengo un negocio', sub: 'Vende a domicilio: restaurante, droguería, tienda…', cta: 'Registrar mi negocio', home: '/rest', first: '/rest/registro' },
    { id: 'rider', icon: 'bike', title: 'Soy domiciliario', sub: 'Ofrece tus servicios a los negocios de tu municipio', cta: 'Crear mi perfil', home: '/dom', first: '/dom/perfil' }
  ];
  function roleById(id) { for (var i = 0; i < ROLES.length; i++) if (ROLES[i].id === id) return ROLES[i]; return ROLES[0]; }
  // Subtítulo corto de cada opción en la portada (diseño «Minimalismo sofisticado», 2026-12-11).
  var ROLE_SUB = { cliente: 'Comida, tiendas, droguerías y más, a domicilio.', rest: 'Registra tu negocio y llega a más clientes.', rider: 'Ofrece tus servicios a los negocios de tu municipio.' };
  // Iconos llenos de la portada (como en el diseño): bolsa, tienda con toldo, moto.
  var ST_ICO = {
    cliente: '<svg width="50" height="50" viewBox="0 0 48 48" aria-hidden="true"><path d="M16 17v-3a8 8 0 0 1 16 0v3" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><path d="M9 17h30l-1.8 21.3A4 4 0 0 1 33.2 42H14.8a4 4 0 0 1-4-3.7z" fill="#fff"/><path d="M18 25a6 6 0 0 0 12 0" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>',
    rest: '<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 9h32l3 9a5 5 0 0 1-9.5 2 5 5 0 0 1-9.5 0 5 5 0 0 1-9.5 0A5 5 0 0 1 5 18z" fill="#fff"/><path d="M17 9l-2 11M31 9l2 11M24 9v11" stroke="currentColor" stroke-width="2.4"/><path d="M9 24v14a2 2 0 0 0 2 2h26a2 2 0 0 0 2-2V24" fill="none" stroke="#fff" stroke-width="3.6" stroke-linejoin="round"/><rect x="19" y="29" width="10" height="11" rx="1.5" fill="#fff"/></svg>',
    rider: '<svg width="50" height="50" viewBox="0 0 48 48" aria-hidden="true"><circle cx="12" cy="33" r="5.5" fill="none" stroke="#fff" stroke-width="3.4"/><circle cx="36" cy="33" r="5.5" fill="none" stroke="#fff" stroke-width="3.4"/><path d="M17.5 33H29l3-10h-6l-3 5h-9a4 4 0 0 0-4 4" fill="#fff"/><path d="M29 14h4l3.5 13" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 22h10" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>'
  };
  function scrStart() {
    // Portada: logo, titular con Pido e Ido sobre una foto de comida, buscador y las tres opciones (un toque y entras).
    var cta = ONLINE ? '<a class="st-login" href="#/rest/login">¿Tienes negocio? <b>Iniciar sesión</b></a>' +
      '<div class="xs muted center"><a class="link" href="#/legal/terminos">Términos</a> · <a class="link" href="#/legal/privacidad">Privacidad</a></div>'
      : '<button class="st-login" data-a="login">¿Ya tienes cuenta? <b>Iniciar sesión</b></button>' +
      '<div class="xs muted center">Prototipo de demostración: los datos quedan solo en este celular.</div>';
    return '<div class="start">' +
      '<div class="st-top"><span class="st-brand">' + logo(40) + '<span>Pido <i>y</i> Ido</span></span>' +
      (ONLINE ? '<a class="st-round" href="#/rest/login" aria-label="Iniciar sesión">' + ic('user', 22) + '</a>' : '<button class="st-round" data-a="login" aria-label="Iniciar sesión">' + ic('user', 22) + '</button>') + '</div>' +
      '<div class="st-hero"><img class="st-art" src="' + BASE + 'img/portada.jpg?v=1" alt="" aria-hidden="true">' +
      '<h1>Tu comunidad,<br>más cerca<br>que nunca</h1><p>Pide, vende y recibe lo que necesitas en tu municipio.</p></div>' +
      '<div class="st-roles">' + ROLES.map(function (r) {
        return '<button class="st-card sc-' + r.id + '" data-a="startGo" data-v="' + r.id + '"><span class="ic">' + ST_ICO[r.id] + '</span><span class="st-tx"><span class="st-t">' + r.title + '</span><span class="st-s">' + ROLE_SUB[r.id] + '</span></span><span class="go">' + ic('arrow', 24, { sw: 2.4 }) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="st-foot">' + cta + '</div>' +
      '</div>';
  }
  function scrRestRegistro() {
    return scrRestRegistroLive();
    var f = ui.reg || (ui.reg = { name: '', phone: '', addr: '' });
    return '<div class="screen has-cta" style="padding-bottom:calc(170px + var(--safe-b))">' + topbar('Registra tu restaurante', '/', '0% de comisión los primeros 3 meses') +
      '<div class="muted small" style="margin-top:-6px">En 10 minutos recibes pedidos. Nosotros pasamos tu menú a la app con una foto de la carta.</div>' +
      '<div class="card mt16"><div class="field"><label class="label" for="rg1">Nombre del restaurante</label><input class="input" id="rg1" enterkeyhint="next" data-m="ui.reg.name" value="' + esc(f.name) + '" placeholder="Asadero El Llanero"></div>' +
      '<div class="field"><label class="label" for="rg2">WhatsApp del negocio</label><input class="input" id="rg2" enterkeyhint="next" data-m="ui.reg.phone" inputmode="tel" value="' + esc(f.phone) + '" placeholder="310 000 0000"></div>' +
      '<div class="field"><label class="label" for="rg3">Dirección</label><input class="input" id="rg3" enterkeyhint="next" data-m="ui.reg.addr" value="' + esc(f.addr) + '" placeholder="Calle 10 # 8-24, El Centro"></div>' +
      '<label class="photo-up mt12' + (f.menu ? ' done' : '') + '" style="width:100%">' + ic(f.menu ? 'check' : 'camera', 18) + (f.menu ? 'Foto de la carta agregada' : 'Foto de tu carta (opcional)') + '<input type="file" accept="image/*" data-file="menu"></label></div>' +
      '<div class="note amber mt12">En la demo te mostramos el panel de <b>Asadero El Llanero</b> con pedidos de ejemplo, para que veas cómo funciona.</div></div>' +
      '<div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="regDo">Ver mi panel</button><a class="btn btn-ghost btn-block" style="height:44px" href="#/rest">Saltar</a></div>';
  }

  // ---------- Restaurant account (online): branded header, steps, inputs with icons ----------
  function authHero(kicker, title, back, tag, img) {
    return '<div class="auth-hero">' + photo(img || IMG.asado, '', 'position:absolute;inset:0;height:100%;width:100%') + '<div class="auth-fade"></div>' +
      '<div class="auth-top">' + (back ? '<a class="icon-btn glass" href="#' + back + '" aria-label="Volver">' + ic('back', 22) + '</a>' : '') +
      '<span class="auth-brand">' + logo(30, 'icon') + 'Pido y Ido <span class="auth-tag">' + (tag || 'Restaurantes') + '</span></span></div>' +
      '<div class="auth-title">' + (kicker ? '<div class="auth-kicker">' + kicker + '</div>' : '') + '<h1>' + title + '</h1></div></div>';
  }
  function steps(list, at) {
    return '<div class="steps">' + list.map(function (t, i) {
      return '<div class="step' + (i < at ? ' done' : i === at ? ' on' : '') + '"><span class="n">' + (i < at ? ic('check', 12, { sw: 3.2 }) : i + 1) + '</span><span class="t">' + t + '</span></div>';
    }).join('<span class="step-line"></span>') + '</div>';
  }
  function fieldIc(id, label, icon, input, hint, prefix) {
    return '<div class="field"><label class="label" for="' + id + '">' + label + '</label><div class="input-ic">' + ic(icon, 18) + (prefix ? '<span class="pre">' + prefix + '</span>' : '') + input + '</div>' + (hint ? '<div class="xs muted mt4">' + hint + '</div>' : '') + '</div>';
  }
  var SETUP_STEPS = ['Cuenta', 'Menú', 'Ubicación', 'Abrir'], SHOP_STEPS = ['Cuenta', 'Tu tienda', 'Ubicación', 'Abrir'];
  function scrRestRegistroLive() {
    var f = ui.reg || (ui.reg = { kind: 'restaurante', name: '', phone: '', addr: '', pass: '' });
    if (!ONLINE && !f.demoFill) demoFill(f);
    var logged = ONLINE && !!CLOUD.restUid(), err = ui.regErr || {}, k = kindOf(f), shop = isShop(f), noCats = shop || isCatalog(f);
    var perks = [['gift', '<span><b>0% de comisión</b> los primeros 3 meses. Sin mensualidad ni contrato</span>'], ['bell', 'Cada pedido nuevo te llega como notificación al celular'], ['bike', 'Despachas con tus propios domiciliarios'], shop ? ['list', 'Sin menú: el cliente escribe su lista y tú pones el precio'] : isCatalog(f) ? ['basket', 'Subes tus productos con precio por kilo, libra o unidad'] : ['clock', 'Listo en 10 minutos, sin papeleo']];
    return '<div class="screen flush has-cta auth" style="padding-bottom:calc(150px + var(--safe-b))">' + authHero('', logged ? 'Completa tu negocio' : 'Vende a domicilio en ' + (String(f.town || '').trim().length >= 3 ? esc(f.town.trim()) : 'tu municipio'), '/', 'Negocios', IMG.fresh) +
      '<div class="auth-body">' + steps(shop ? SHOP_STEPS : SETUP_STEPS, 0) +
      '<div class="reg-hint mt12">' + ic('down', 14) + 'Paso 1 de 4: tu cuenta. Responde estas ' + (noCats ? '2' : '3') + ' preguntas y desliza hacia abajo.</div>' +
      '<div class="label mt16">1. ¿Qué tipo de negocio tienes?' + REQ + '</div>' + kindGroups(k.id, 'regKind', { tipo: { path: 'ui.reg.tipo', val: f.tipo, err: err.tipo } }) +
      // Restaurantes y pollerías: qué tipo de comida (los clientes filtran por esto).
      (noCats ? '' : '<div id="rgCats" class="mt16' + (err.cats ? ' cats-err' : '') + '"><div class="label">2. ¿Tu cocina es de algún estilo? <span class="muted" style="font-weight:500">(opcional)</span></div><div class="xs muted mt4">Empanadas, pizza, pollo, jugos y lo demás salen solos de los platos de tu menú.</div><div class="chips mt8">' +
        Object.keys(CAT_STYLE).map(function (c) { return [c]; }).map(function (c) { var on = (f.cats || []).indexOf(c[0]) >= 0; return '<button class="chip sm' + (on ? ' on' : '') + '" data-a="regCat" data-v="' + esc(c[0]) + '">' + (on ? ic('check', 12, { sw: 3 }) : '') + esc(c[0]) + '</button>'; }).join('') + '</div>' +
        ownCats(f).map(function (c) { return '<button class="chip sm on" data-a="regCat" data-v="' + esc(c) + '" aria-label="Quitar ' + esc(c) + '">' + esc(c) + ' ' + ic('x', 12) + '</button>'; }).join('') + '</div>' +
        '<div class="label mt12" style="font-size:13px">¿No está el tuyo? Escríbelo</div><div class="row mt4" style="gap:8px"><input class="input grow" id="rgCatNew" data-m="ui.reg.catNew" data-enter="regCatAdd" maxlength="20" value="' + esc(f.catNew || '') + '" placeholder="Ej.: Mariscos, Sushi"><button class="btn btn-ghost btn-sm" data-a="regCatAdd">Agregar</button></div></div>') +
      (logged ? '' : '<div class="perks mt16">' + perks.map(function (p) { return '<div class="perk"><span class="pi">' + ic(p[0], 18) + '</span>' + p[1] + '</div>'; }).join('') + '</div>') +
      '<div class="label mt16">' + (noCats ? '2' : '3') + '. Tus datos</div><div class="xs muted">Los campos con <span class="req">*</span> son obligatorios.</div><div class="card mt8">' +
      fieldIc('rg1', 'Nombre del negocio' + REQ, k.icon, '<input class="input' + (err.name ? ' err' : '') + '" id="rg1" enterkeyhint="next" data-m="ui.reg.name" value="' + esc(f.name) + '" placeholder="' + esc(k.ex) + '" autocomplete="organization">') +
      (logged ? '' : fieldIc('rg2', 'WhatsApp del negocio' + REQ, 'msg', '<input class="input' + (err.phone ? ' err' : '') + '" id="rg2" enterkeyhint="next" data-m="ui.reg.phone" inputmode="tel" value="' + esc(f.phone) + '" placeholder="310 000 0000" autocomplete="tel-national">', 'Con este número entras a tu panel.', '+57')) +
      fieldIc('rgT', 'Municipio' + REQ, 'map', '<input class="input' + (err.town ? ' err' : '') + '" id="rgT" enterkeyhint="next" data-m="ui.reg.town" value="' + esc(f.town) + '" list="rgTowns" autocomplete="off"><datalist id="rgTowns">' + allTowns().map(function (t) { return '<option value="' + esc(t) + '">'; }).join('') + '</datalist>') +
      fieldIc('rg3', 'Dirección' + REQ, 'pin', '<input class="input' + (err.addr ? ' err' : '') + '" id="rg3" enterkeyhint="next" data-m="ui.reg.addr" value="' + esc(f.addr) + '" placeholder="Calle 10 # 8-24, El Centro" autocomplete="street-address">') +
      (logged ? '' : fieldIc('rg4', 'Crea una clave' + REQ, 'lock', '<input class="input' + (err.pass ? ' err' : '') + '" id="rg4" data-m="ui.reg.pass" type="password" autocomplete="new-password" value="' + esc(f.pass) + '" placeholder="Mínimo 6 letras o números">')) +
      (ui.regMsg ? '<div class="err-msg">' + esc(ui.regMsg) + '</div>' : '') +
      (ui.regExists ? '<div class="row mt8" style="gap:8px;flex-wrap:wrap"><a class="btn btn-green btn-sm" href="#/rest/login">Iniciar sesión</a><a class="btn btn-outline btn-sm" href="#/rest/clave">Recuperar mi clave</a></div>' : '') + '</div>' +
      '<div id="rgLegal">' + legalCheck(!!f.legal, 'regLegal', 'Acepto los <a class="link" href="#/legal/negocios">términos para negocios</a> y la <a class="link" href="#/legal/privacidad">política de datos</a>.', err.legal) + '</div>' +
      (logged ? '' : ONLINE ? '<div class="small muted center mt16">¿Ya tienes cuenta? <a class="link" href="#/rest/login">Inicia sesión</a></div>' :
        '<div class="demo-bar mt16"><b>Modo demo</b>Tu negocio queda solo en este celular. Después de registrarte armas tu menú, Pido y Ido lo aprueba (en la demo lo apruebas tú) y puedes pedirle como cliente.<button class="btn btn-ghost btn-sm mt8" data-a="demoEjemplo">O mira un negocio de ejemplo</button></div>') + '</div></div>' +
      '<div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="regDo"' + (ui.busy ? ' disabled' : '') + '>' + (ui.busy ? 'Un momento…' : logged ? 'Crear mi negocio' : 'Crear mi cuenta') + (ui.busy ? '' : ic('right', 20)) + '</button></div>';
  }
  function scrRestLogin() {
    // Recordar usuario: el WhatsApp del último inicio de sesión queda escrito (feedback 12-12).
    var f = ui.login || (ui.login = { phone: S.lastRestPhone || '', pass: '' });
    return '<div class="screen flush has-cta auth">' + authHero('Panel de tu negocio', 'Hola de nuevo', '/', 'Negocios') +
      '<div class="auth-body"><div class="card">' +
      fieldIc('lg1', 'WhatsApp del negocio' + REQ, 'msg', '<input class="input" id="lg1" data-m="ui.login.phone" inputmode="tel" autocomplete="username" value="' + esc(f.phone) + '" placeholder="310 000 0000">', '', '+57') +
      fieldIc('lg2', 'Clave' + REQ, 'lock', '<input class="input" id="lg2" data-m="ui.login.pass" type="password" autocomplete="current-password" data-enter="restLoginDo" value="' + esc(f.pass) + '" placeholder="Tu clave">') +
      (ui.loginMsg ? '<div class="err-msg">' + esc(ui.loginMsg) + '</div>' : '') + '</div>' +
      '<div class="card flat mt16 row"><span class="pi">' + ic('store', 18) + '</span><div class="grow small">¿Aún no estás en Pido y Ido?<br><a class="link" href="#/rest/registro">Registra tu negocio gratis</a></div></div>' +
      '<div class="card flat mt8 row"><span class="pi">' + ic('users', 18) + '</span><div class="grow small">¿Trabajas en un negocio de Pido y Ido?<br><a class="link" href="#/empleado">Soy empleado: entrar con el código del dueño</a></div></div>' +
      '<div class="small center mt16"><a class="link" href="#/rest/clave">¿Olvidaste tu clave?</a></div></div></div>' +
      '<div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="restLoginDo"' + (ui.busy ? ' disabled' : '') + '>' + (ui.busy ? 'Entrando…' : 'Entrar') + '</button></div>';
  }
  // ---------- #/admin, pestaña «En vivo»: la operación real (038-operacion.sql) ----------
  // Pedidos, negocios y domiciliarios en una vista. Se actualiza sola cada 30 s mientras está abierta.
  // Domiciliarios solo como información: cada negocio usa los suyos; Pido y Ido no asigna, no paga ni califica.
  var VIVO_ACT = ['recibido', 'preparando', 'listo', 'en_camino'];
  var VIVO_MAL = ['sin_respuesta', 'rechazado', 'cancelado', 'no_entregado'];
  function vt(x) { return x ? new Date(x).getTime() : 0; }
  function vMin(ms) { var m = Math.round(ms / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : ''); }
  function vMed(a) { a = a.filter(function (x) { return x > 0 && x < 6 * 3600000; }).sort(function (x, y) { return x - y; }); return a.length ? a[Math.floor(a.length / 2)] : 0; }
  // Por qué un pedido necesita atención ahora (mismas reglas que el demo del 22-11). '' = va bien.
  function vAtasco(o, t) {
    var c = vt(o.created_at), prog = vt(o.scheduled_for);
    if (o.status === 'recibido') { var base = prog && prog - 60 * 60000 > c ? prog - 60 * 60000 : c; if (t - base >= 10 * 60000) return 'Sin aceptar hace ' + vMin(t - base) + (o.visto_at ? ' (ya lo vieron)' : ' (no lo han visto)'); }
    if (o.status === 'preparando') { var a = vt(o.accepted_at) || c, lim = a + ((o.eta_min || 30) + 10) * 60000; if (t > lim) return 'Preparando ' + vMin(t - a) + ' (prometido ' + (o.eta_min || 30) + ' min)'; }
    if (o.status === 'listo' && o.mode === 'dom') { var r = vt(o.ready_at) || vt(o.accepted_at) || c; if (t - r >= 15 * 60000) return 'Listo y nadie lo recoge hace ' + vMin(t - r); }
    if (o.status === 'en_camino') { var s = vt(o.picked_at) || vt(o.sent_at) || c; if (t - s >= 45 * 60000) return 'En camino hace ' + vMin(t - s); }
    if (o.pay_ok === false) return 'Pago ' + ({ nequi: 'Nequi', davi: 'Daviplata' }[o.pay] || '') + ' no llegó';
    if (o.issue && !o.issue_done) return 'Reclamo sin resolver: ' + o.issue;
    return '';
  }
  function vEstado(r, t) {
    if (!r.visible) return ['grey', 'Oculto'];
    var rr = { kind: r.kind, horario: r.horario, abre: r.abre, cierra: r.cierra, cerradoDias: r.cerrado_dias || [] };
    if (r.pausa_hasta && vt(r.pausa_hasta) > t) return ['amber', 'En pausa'];
    if (!r.open) return ['grey', 'Cerrado'];
    return enHorario(rr, t) ? ['green', 'Abierto'] : ['grey', 'Fuera de horario'];
  }
  function admVivo(A2) {
    var t = now();
    if ((!A2.op || t - (A2.opAt || 0) > 30000) && !A2.opLoading) {
      A2.opLoading = true;
      CLOUD.adminOperacion(A2.key, 30).then(function (d) { A2.opLoading = false; A2.op = d; A2.opAt = Date.now(); A2.opErr = ''; if ((ui.admin || {}).tab === 'vivo' || !(ui.admin || {}).tab) safeRender(); },
        function (e) { A2.opLoading = false; A2.opAt = Date.now(); A2.opErr = /admin_operacion/.test(String(e && e.message)) ? 'Falta aplicar 038-operacion.sql en Supabase.' : errTxt(e); safeRender(); });
    }
    if (!A2.op) return A2.opErr ? '<div class="note red mt12">' + esc(A2.opErr) + '</div>' : '<div class="empty">Cargando la operación…</div>';
    var D = A2.op, per = A2.opPer || 'hoy', hoy = coDay(t), desde = per === 'hoy' ? hoy : per === '7' ? hoy - 6 : hoy - 29;
    var NEG = {}; (D.negocios || []).forEach(function (r) { NEG[r.id] = r; });
    var avisoAdm = S.adminPush ? '' : '<div class="card mt12 row" style="gap:12px;align-items:flex-start"><span class="pi">' + ic('bell', 18) + '</span><div class="grow"><div class="b">Avísame si un negocio no responde</div><div class="xs muted mt4">Si un pedido lleva 5 minutos sin respuesta, te suena este celular para que llames al negocio.</div><button class="btn btn-green btn-sm mt8" data-a="adminPushOn">Activar en este celular</button></div></div>';
    var todos = D.pedidos || [];
    var act = todos.filter(function (o) { return VIVO_ACT.indexOf(o.status) >= 0; });
    var ps = todos.filter(function (o) { return coDay(vt(o.created_at)) >= desde; });
    var ent = ps.filter(function (o) { return o.status === 'entregado'; });
    var mal = ps.filter(function (o) { return VIVO_MAL.indexOf(o.status) >= 0; });
    var ventas = ent.reduce(function (s, o) { return s + (o.total || 0); }, 0);
    var aten = todos.map(function (o) { return { o: o, w: vAtasco(o, t) }; }).filter(function (x) { return x.w && (VIVO_ACT.indexOf(x.o.status) >= 0 || coDay(vt(x.o.created_at)) >= hoy - 6); });
    var h = '<div class="row between mt12" style="gap:8px;flex-wrap:nowrap"><div class="chips" style="flex-wrap:nowrap">' + [['hoy', 'Hoy'], ['7', '7 días'], ['30', '30 días']].map(function (x) {
      return '<button class="chip' + (per === x[0] ? ' on' : '') + '" data-a="admVivoPer" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<button class="link xs" style="white-space:nowrap" data-a="admVivoAct">' + (A2.opLoading ? 'Actualizando…' : horaCo(A2.opAt || t)) + ' ↻</button></div>';
    h += avisoAdm;
    // Versión grande para el computador (beheer/): misma clave, más detalle (13-12).
    h += '<a class="btn btn-outline btn-sm btn-block mt12" target="_blank" rel="noopener" href="' + (location.pathname.indexOf('/live/') >= 0 ? '../' : '') + 'beheer/#k=' + encodeURIComponent(A2.key || '') + '">' + ic('right', 15) + ' Abrir en el computador (versión completa)</a>';
    // Números grandes
    h += '<div class="adm-stats mt12">' + [
      [act.length, 'en curso ahora'], [ps.length, 'pedidos'], [ent.length + (ps.length ? ' <small>(' + Math.round(ent.length * 100 / ps.length) + '%)</small>' : ''), 'entregados'],
      [fmt(ventas), 'vendido (entregado)'], [ent.length ? fmt(ventas / ent.length) : '–', 'pedido promedio'], [mal.length, 'no salieron']].map(function (x) {
      return '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div>';
    // Necesitan atención
    h += '<div class="t-h3 mt16">Necesitan atención' + (aten.length ? ' · ' + aten.length : '') + '</div>';
    h += aten.length ? aten.map(function (x) { return vPedido(x.o, NEG, t, x.w); }).join('') : '<div class="note green mt8">Todo en orden. Ningún pedido atascado.</div>';
    // Ahora en curso, por etapa
    h += '<div class="t-h3 mt16">Ahora en curso</div><div class="adm-stats mt8" style="grid-template-columns:repeat(4,1fr)">' + VIVO_ACT.map(function (s) {
      return '<div><b>' + act.filter(function (o) { return o.status === s; }).length + '</b><span>' + STATUS_TXT[s] + '</span></div>'; }).join('') + '</div>';
    h += act.length ? act.slice().sort(function (a, b) { return VIVO_ACT.indexOf(a.status) - VIVO_ACT.indexOf(b.status) || vt(a.created_at) - vt(b.created_at); }).map(function (o) { return vPedido(o, NEG, t, vAtasco(o, t)); }).join('') : '<div class="xs muted mt8">No hay pedidos en curso en este momento.</div>';
    // Gráfica: pedidos por día (o por hora si es hoy)
    var cubos = [], lab;
    if (per === 'hoy') { for (var hh = 6; hh <= 23; hh++) cubos.push({ k: hh, l: hh + 'h', n: 0, e: 0 }); lab = function (o) { return Math.floor(minCo(vt(o.created_at)) / 60); }; }
    else { for (var d = desde; d <= hoy; d++) { var dt = new Date(d * 86400000); cubos.push({ k: d, l: dt.getUTCDate() + '/' + (dt.getUTCMonth() + 1), n: 0, e: 0 }); } lab = function (o) { return coDay(vt(o.created_at)); }; }
    ps.forEach(function (o) { var k = lab(o); cubos.forEach(function (c) { if (c.k === k) { c.n++; if (o.status === 'entregado') c.e++; } }); });
    var mx = Math.max.apply(null, cubos.map(function (c) { return c.n; }).concat([1]));
    h += '<div class="t-h3 mt16">Pedidos ' + (per === 'hoy' ? 'por hora (hoy)' : 'por día') + '</div><div class="card mt8"><div class="vivo-bars">' + cubos.map(function (c, i) {
      var tip = c.l + ': ' + c.n + ' pedido' + (c.n === 1 ? '' : 's') + ', ' + c.e + ' entregado' + (c.e === 1 ? '' : 's');
      var show = cubos.length <= 10 || i % Math.ceil(cubos.length / 8) === 0 || i === cubos.length - 1;
      return '<div class="vb" title="' + esc(tip) + '" data-a="admVivoTip" data-v="' + esc(tip) + '"><i style="height:' + (c.n ? Math.max(4, Math.round(c.n * 100 / mx)) : 0) + '%"></i><em>' + (show ? c.l : '') + '</em></div>'; }).join('') + '</div>' +
      '<div class="xs muted mt8">Más alto: ' + mx + ' pedido' + (mx === 1 ? '' : 's') + '. Toca una barra para ver el número.</div></div>';
    // Tiempos (mediana)
    var tAcep = vMed(ps.map(function (o) { return vt(o.accepted_at) - vt(o.created_at); }));
    var tPrep = vMed(ps.map(function (o) { return vt(o.ready_at) - vt(o.accepted_at); }));
    var tTot = vMed(ent.filter(function (o) { return !o.scheduled_for; }).map(function (o) { return vt(o.delivered_at) - vt(o.created_at); }));
    h += '<div class="t-h3 mt16">Tiempos normales</div><div class="adm-stats mt8">' + [[tAcep, 'en aceptar'], [tPrep, 'en preparar'], [tTot, 'pedido → entregado']].map(function (x) {
      return '<div><b>' + (x[0] ? vMin(x[0]) : '–') + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div>';
    // Negocios
    var filas = (D.negocios || []).map(function (r) {
      var mine = ps.filter(function (o) { return o.rest_id === r.id; }), e = mine.filter(function (o) { return o.status === 'entregado'; });
      return { r: r, n: mine.length, e: e.length, v: e.reduce(function (s, o) { return s + (o.total || 0); }, 0), sr: mine.filter(function (o) { return o.status === 'sin_respuesta'; }).length,
        rec: mine.filter(function (o) { return o.issue; }).length, st: vEstado(r, t) };
    }).sort(function (a, b) { return b.n - a.n || b.r.visible - a.r.visible || String(a.r.name).localeCompare(b.r.name); });
    var abiertos = filas.filter(function (f) { return f.st[1] === 'Abierto'; }).length;
    h += '<div class="t-h3 mt16">Negocios · ' + abiertos + ' abiertos ahora de ' + filas.length + '</div>';
    h += filas.map(function (f) {
      var r = f.r, avisos = [];
      if (r.visible && !r.push) avisos.push('no recibe avisos en el celular');
      if (r.visible && !r.riders && !isShop(r)) avisos.push('sin domiciliarios guardados');
      if (r.visible && !r.platos && !isShop(r)) avisos.push('menú vacío');
      if (r.visible && (!r.ultimo || t - vt(r.ultimo) > 7 * 86400000)) avisos.push(r.ultimo ? 'último pedido ' + ago(vt(r.ultimo)) : 'todavía sin pedidos');
      if (f.sr) avisos.push(f.sr + ' sin respuesta');
      var rat = r.rating_count ? (r.rating_sum / r.rating_count).toFixed(1) + '★ (' + r.rating_count + ')' : '';
      return '<div class="card mt8' + (r.visible ? '' : ' adm-off') + '"><div class="row between" style="gap:10px"><div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(r.name) + '</div>' +
        '<div class="xs muted mt4">' + esc(kindOf(r).t) + ' · ' + esc(r.town || '') + (rat ? ' · ' + rat : '') + ' · ' + (r.riders || 0) + ' domiciliario' + (r.riders === 1 ? '' : 's') + ' propio' + (r.riders === 1 ? '' : 's') + '</div></div>' +
        '<span class="badge ' + f.st[0] + '">' + f.st[1] + '</span></div>' +
        '<div class="row mt8 small" style="gap:14px"><span><b>' + f.n + '</b> pedido' + (f.n === 1 ? '' : 's') + '</span><span><b>' + f.e + '</b> entregado' + (f.e === 1 ? '' : 's') + '</span><span><b>' + fmt(f.v) + '</b></span>' + (f.rec ? '<span style="color:#A1291B"><b>' + f.rec + '</b> reclamo' + (f.rec === 1 ? '' : 's') + '</span>' : '') + '</div>' +
        (avisos.length ? '<div class="xs mt4" style="color:var(--amber-t)">' + esc(capi(avisos.join(' · '))) + '</div>' : '') + '</div>';
    }).join('');
    // Domiciliarios (solo información)
    var dm = D.domiciliarios || {};
    h += '<div class="t-h3 mt16">Domiciliarios</div><div class="adm-stats mt8">' + [[dm.total || 0, 'registrados'], [dm.bolsa || 0, 'en la bolsa'], [dm.nuevos_7d || 0, 'nuevos esta semana']].map(function (x) {
      return '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div>' +
      '<div class="xs muted mt8">Solo para información. Cada negocio guarda y escoge sus propios domiciliarios; Pido y Ido no los asigna, no les paga ni los califica.</div>' +
      '<button class="btn btn-outline btn-sm btn-block mt8" data-a="adminTab" data-v="dom">' + ic('bike', 15) + ' Ver todos los domiciliarios</button>';
    return h;
  }
  function vPedido(o, NEG, t, warn) {
    var r = NEG[o.rest_id] || {}, c = vt(o.created_at);
    return '<button class="card mt8" style="width:100%;text-align:left' + (warn ? ';box-shadow:inset 3px 0 0 #A1291B' : '') + '" data-a="admVivoPed" data-v="' + esc(o.id) + '">' +
      '<div class="row between" style="gap:8px"><div class="b ellipsis grow" style="min-width:0">#' + String(o.id).padStart(4, '0') + ' · ' + esc(r.name || o.rest_id) + '</div>' + statusBadge(o) + '</div>' +
      '<div class="xs muted mt4">' + capi(cuandoCo(c)) + ' · ' + ago(c) + ' · ' + fmt(o.total) + ' · ' + ({ ef: 'Efectivo', nequi: 'Nequi', davi: 'Daviplata' }[o.pay] || esc(o.pay || '')) + ' · ' + (o.mode === 'rec' ? 'recoge' : 'domicilio') + (o.scheduled_for ? ' · programado ' + cuandoCo(vt(o.scheduled_for)) : '') + '</div>' +
      (warn ? '<div class="small mt4" style="color:#A1291B"><b>' + esc(warn) + '</b></div>' : '') + '</button>';
  }
  function vSheetPedido(o) {
    var r = ((ui.admin.op || {}).negocios || []).filter(function (x) { return x.id === o.rest_id; })[0] || {}, c = vt(o.created_at);
    var pasos = [['Pedido hecho', o.created_at], ['El negocio lo vio', o.visto_at], ['Aceptado', o.accepted_at], ['Listo', o.ready_at], ['Enviado', o.sent_at], ['Recogido por el domiciliario', o.picked_at], ['Entregado', o.delivered_at], ['Cerrado', o.closed_at]]
      .filter(function (x) { return x[1]; }).sort(function (a, b) { return vt(a[1]) - vt(b[1]); });
    sheet('<div class="t-h2">#' + String(o.id).padStart(4, '0') + ' · ' + esc(r.name || o.rest_id) + '</div><div class="mt8">' + statusBadge(o) + '</div>' +
      (vAtasco(o, now()) ? '<div class="note red mt12">' + esc(vAtasco(o, now())) + '</div>' : '') +
      '<div class="small mt12">' + esc(o.cliente || 'Cliente') + ' · ' + (o.wish ? 'lista de compras' : o.items + ' producto' + (o.items === 1 ? '' : 's')) + ' · ' + fmt(o.total) + (o.discount ? ' (descuento ' + fmt(o.discount) + ')' : '') + '</div>' +
      '<div class="xs muted mt4">' + ({ ef: 'Efectivo', nequi: 'Nequi', davi: 'Daviplata' }[o.pay] || esc(o.pay || '')) + (o.pay_ok === true ? ' · pago confirmado' : o.pay_ok === false ? ' · pago NO llegó' : '') + ' · ' + (o.mode === 'rec' ? 'recoge en el local' : 'domicilio') + (o.zona ? ' · ' + esc(o.zona) : '') + (o.rider ? ' · lo lleva ' + esc(o.rider) : '') + '</div>' +
      (o.scheduled_for ? '<div class="xs mt4"><b>Programado</b> para ' + cuandoCo(vt(o.scheduled_for)) + '</div>' : '') +
      '<div class="t-h3 mt16">Paso a paso</div>' + pasos.map(function (x) { var m = Math.round((vt(x[1]) - c) / 60000); return '<div class="adm-row small"><div class="grow">' + x[0] + '</div><div class="muted">' + horaCo(vt(x[1])) + (m > 0 ? ' · +' + m + ' min' : '') + '</div></div>'; }).join('') +
      (o.reject_reason ? '<div class="xs muted mt8">Motivo: ' + esc(o.reject_reason) + '</div>' : '') +
      (o.issue ? '<div class="small mt8"><b>Reclamo:</b> ' + esc(o.issue) + (o.issue_done ? ' · resuelto' : '') + '</div>' : '') +
      (o.rating ? '<div class="small mt8" style="color:var(--orange)">' + '★★★★★'.slice(0, o.rating) + '</div>' : '') +
      '<button class="btn btn-ghost btn-block mt16" data-a="closeSheet">Cerrar</button>');
  }
  // Página de Pido y Ido (#/admin/<clave>): ver todos los negocios y ocultar uno falso. 018-sin-revision.sql.
  function scrAdmin(key) {
    var A2 = ui.admin && ui.admin.key === key ? ui.admin : (ui.admin = { key: key, list: null, q: '', err: '' });
    if (!A2.list && !A2.loading && !A2.err) {
      A2.loading = true;
      CLOUD.adminSettings(key).then(function (st) { st = st || {}; A2.auto = !!st.auto_visible; if ('need_phone' in st) { A2.need = !!st.need_phone; A2.wa = !!st.whatsapp_listo; A2.cods = st.codigos_30d; A2.codsBad = st.codigos_fallidos_30d; } render(); }, function () {});
      CLOUD.adminList(key).then(function (l) { A2.loading = false; A2.list = l || []; render(); },
        function (e) { A2.loading = false; A2.err = /not_admin/.test(String(e && e.message)) ? 'Este enlace no es válido.' : errTxt(e); render(); });
    }
    var tab = A2.tab || 'vivo';
    var h = '<div class="screen">' + topbar(tab === 'vivo' ? 'Operación en vivo' : tab === 'cli' ? 'Clientes' : tab === 'pag' ? 'Pagos de facturas' : tab === 'men' ? 'Cartas por montar' : tab === 'pid' ? 'Lo piden los vecinos' : tab === 'est' ? 'Estados de los negocios' : tab === 'dom' ? 'Domiciliarios' : 'Negocios', '/', 'Pido y Ido · solo para ti');
    if (A2.err) return h + '<div class="empty">' + esc(A2.err) + '</div></div>';
    h += '<div class="chips mt4"><button class="chip' + (tab === 'vivo' ? ' on' : '') + '" data-a="adminTab" data-v="vivo">En vivo</button><button class="chip' + (tab === 'neg' ? ' on' : '') + '" data-a="adminTab" data-v="neg">Negocios</button><button class="chip' + (tab === 'cli' ? ' on' : '') + '" data-a="adminTab" data-v="cli">Clientes</button><button class="chip' + (tab === 'pag' ? ' on' : '') + '" data-a="adminTab" data-v="pag">Pagos</button><button class="chip' + (tab === 'men' ? ' on' : '') + '" data-a="adminTab" data-v="men">Cartas</button><button class="chip' + (tab === 'pid' ? ' on' : '') + '" data-a="adminTab" data-v="pid">Lo piden</button><button class="chip' + (tab === 'est' ? ' on' : '') + '" data-a="adminTab" data-v="est">Estados</button><button class="chip' + (tab === 'dom' ? ' on' : '') + '" data-a="adminTab" data-v="dom">Domiciliarios</button></div>';
    if (tab === 'vivo') return h + admVivo(A2) + '</div>';
    if (tab === 'men') return h + admMenus(A2) + '</div>';
    if (tab === 'pid') return h + admPiden(A2) + '</div>';
    if (tab === 'est') return h + admEstados(A2) + '</div>';
    if (tab === 'dom') return h + admDomis(A2) + '</div>';
    if (tab === 'pag') {
      if (!A2.pagos && !A2.pagLoading) { A2.pagLoading = true; CLOUD.adminFacturas(key).then(function (l) { A2.pagLoading = false; A2.pagos = l || []; render(); }, function (e) { A2.pagLoading = false; A2.pagos = []; A2.pagErr = errTxt(e); render(); }); }
      if (!A2.pagos) return h + '<div class="empty">Cargando…</div></div>';
      if (A2.pagErr) h += '<div class="note red mt12">' + esc(A2.pagErr) + '</div>';
      var MT = { nequi: 'Nequi', banco: 'Transferencia', breb: 'Bre-B', otro: 'Otro' };
      return h + (A2.pagos.length ? A2.pagos.map(function (x) {
        var e = { enviado: ['amber', 'Por revisar'], pagado: ['green', 'Pagado'], no_llego: ['red', 'No llegó'] }[x.estado] || ['grey', x.estado];
        return '<div class="card mt12"><div class="row between" style="gap:10px;align-items:flex-start"><div class="grow"><div class="b">' + esc(x.name) + '</div><div class="xs muted mt4">' + capi(ymTxt(x.mes)) + ' ' + x.mes.slice(0, 4) + ' · ' + fmt(x.monto) + ' · ' + (MT[x.metodo] || x.metodo) + (x.referencia ? ' · ' + esc(x.referencia) : '') + '</div></div><span class="badge ' + e[0] + '">' + e[1] + '</span></div>' +
          (x.estado === 'enviado' ? '<div class="row mt12" style="gap:8px"><button class="btn btn-green btn-sm grow" data-a="adminPago" data-r="' + esc(x.rest_id) + '" data-ym="' + esc(x.mes) + '" data-v="pagado">Sí llegó</button><button class="btn btn-ghost btn-sm grow" data-a="adminPago" data-r="' + esc(x.rest_id) + '" data-ym="' + esc(x.mes) + '" data-v="no_llego">No llegó</button></div>' : '') + '</div>';
      }).join('') : '<div class="empty">Todavía nadie ha avisado un pago.</div>') + admGratis(A2) + '</div>';
    }
    if (tab === 'cli') {
      if (A2.need != null) h += '<div class="card mt12 row" style="gap:12px"><div class="grow"><div class="b">Pedir número confirmado</div><div class="xs muted mt4">' +
        (A2.need ? 'Solo piden clientes que confirmaron su número con código por ' + canalTxt() + '.' : 'Cualquiera puede pedir. Actívalo cuando el código por ' + canalTxt() + ' funcione.') +
        (A2.wa != null ? '<br>WhatsApp: ' + (A2.wa ? 'listo' : '<b>falta configurar</b>') + ' · ' + (A2.cods || 0) + ' códigos en 30 días' + (A2.codsBad ? ' · ' + A2.codsBad + ' fallidos' : '') : '') + '</div></div>' +
        '<button class="toggle" data-a="adminNeed" style="background:' + (A2.need ? 'var(--gtint)' : 'var(--track)') + ';color:' + (A2.need ? 'var(--green)' : 'var(--muted)') + '">' + (A2.need ? 'Sí' : 'No') +
        '<span class="tr" style="background:' + (A2.need ? 'var(--green)' : '#C9C1B7') + ';--k:' + (A2.need ? '19px' : '3px') + '"></span></button></div>';
      return h + (A2.cli ? admCliente(A2, A2.cli) : admClientes(A2)) + '</div>';
    }
    if (!A2.list) return h + '<div class="empty">Cargando…</div></div>';
    var q = A2.q.toLowerCase(), list = A2.list.filter(function (r) { return !q || (r.name + ' ' + (r.town || '') + ' ' + (r.phone || '')).toLowerCase().indexOf(q) >= 0; });
    var hid = A2.list.filter(function (r) { return !r.visible; }).length;
    h += (A2.auto == null ? '' : '<div class="card row" style="gap:12px"><div class="grow"><div class="b">Negocios nuevos</div><div class="xs muted mt4">' +
        (A2.auto ? 'Salen de una vez, sin verificación. Tú puedes ocultar uno después.' : 'Verificación a mano: esperan «En revisión» hasta que tú toques «Aprobar». El negocio lo ve en su panel.') + '</div></div>' +
        '<button class="toggle" data-a="adminAuto" style="background:' + (A2.auto ? 'var(--gtint)' : 'var(--track)') + ';color:' + (A2.auto ? 'var(--green)' : 'var(--muted)') + '">' + (A2.auto ? 'Automático' : 'A mano') +
        '<span class="tr" style="background:' + (A2.auto ? 'var(--green)' : '#C9C1B7') + ';--k:' + (A2.auto ? '19px' : '3px') + '"></span></button></div>') +
      '<div class="card mt12 row" style="gap:12px"><div class="grow"><div class="b">Periodo sin comisión</div><div class="xs muted mt4">Cada negocio: 3 meses desde que se registró. Puedes ampliarlo a uno o a todos.</div></div><button class="btn btn-outline btn-sm" data-a="adminGratis" data-v="">Ampliar a todos</button></div>' +
      '<div class="small muted mt12">' + A2.list.length + ' negocios' + (hid ? ' · ' + hid + ' sin mostrar' : '') + '</div>' +
      '<input class="input mt12" data-m="ui.admin.q" data-enter="adminFind" value="' + esc(A2.q) + '" placeholder="Buscar por nombre, municipio o número">';
    h += list.map(function (r) {
      var k = KINDS.filter(function (x) { return x.id === r.kind; })[0] || KINDS[0];
      return '<div class="card mt12' + (r.visible ? '' : ' adm-off') + '"><div class="row between" style="gap:10px;align-items:flex-start"><div class="grow"><div class="b"><button class="link b" style="font-size:inherit;color:inherit;text-align:left" data-a="adminName" data-t="neg" data-v="' + esc(r.id) + '" data-n="' + esc(r.name) + '">' + esc(r.name) + ' ' + ic('edit', 12) + '</button></div>' +
        '<div class="xs muted mt4"><button class="link xs b" data-a="adminKind" data-v="' + esc(r.id) + '">' + esc(k.t) + ' ' + ic('edit', 11) + '</button> · ' + esc(r.town || '') + ' · desde ' + new Date(r.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + '</div>' +
        (r.kind === 'drogueria' ? '<div class="xs mt4 ' + (r.licencia ? '' : 'amber-t ') + 'b">' + (r.licencia ? 'Inscripción Secretaría de Salud: ' + esc(r.licencia) : 'Sin inscripción de la Secretaría de Salud todavía') + '</div>' : '') +
        '<div class="xs muted">' + r.dishes + ' platos · ' + r.pedidos + ' pedidos · ' + r.entregados + ' entregados' + (r.open ? ' · abierto' : '') + '</div>' +
        '<button class="link xs mt4" style="color:#C0392B" data-a="admBorrar" data-t="negocio" data-v="' + esc(r.id) + '" data-n="' + esc(r.name) + '" data-p="' + (r.pedidos || 0) + '">' + ic('trash', 12) + ' Eliminar negocio</button>' +
        (r.gratis_hasta ? '<div class="xs mt4"><b class="' + (gratisDias({ gratisHasta: r.gratis_hasta }) ? 'green' : 'orange') + '">' + (gratisDias({ gratisHasta: r.gratis_hasta }) ? 'Sin comisión hasta el ' + fechaLarga(String(r.gratis_hasta).slice(0, 10)) + ' · ' + gratisDias({ gratisHasta: r.gratis_hasta }) + ' días' : 'Periodo sin comisión terminado') + '</b> · <button class="link xs b" data-a="adminGratis" data-v="' + esc(r.id) + '">Ampliar</button></div>' : '') + '</div>' +
        '<button class="btn btn-sm ' + (r.visible ? 'btn-ghost' : 'btn-green') + '" data-a="adminToggle" data-v="' + esc(r.id) + '">' + (r.visible ? 'Ocultar' : 'Aprobar') + '</button></div>' +
        (r.visible ? '' : '<div class="xs amber-t b mt4">En revisión: los clientes no lo ven.</div>') +
        (r.phone ? '<a class="link small mt8" style="display:inline-block" target="_blank" rel="noopener" href="' + waLink(r.phone) + '">' + ic('msg', 14) + ' ' + phoneFmt(r.phone) + '</a>' : '') +
        (r.phone && r.visible && A2.recien && A2.recien[r.id] ? '<a class="btn btn-green btn-sm btn-block mt8" target="_blank" rel="noopener" href="' + waLink(r.phone, activoTxt(r)) + '">' + ic('msg', 15) + ' Avisarle por WhatsApp que ya está activo</a>' : '') +
        (r.visible ? '<a class="link xs mt8" style="display:inline-block;margin-left:12px" href="#/kit/' + esc(r.id) + '">' + ic('megaphone', 13) + ' Kit para redes</a>' : '') + '</div>';
    }).join('');
    return h + '</div>';
  }
  // Mensaje «ya estás activo» para el negocio, con lo que todavía le falta llenar (036-aviso-activo.sql trae r.falta).
  function activoTxt(r) {
    var f = r.falta, shop = isShop(r), k = KINDS.filter(function (x) { return x.id === r.kind; })[0] || KINDS[0];
    var t = 'Hola, te escribimos de Pido y Ido 👋\n¡Tu negocio *' + r.name + '* ya está verificado! 🎉\n\n';
    if (!f) return t + 'Entra a tu panel y toca «Abierto» para empezar a recibir pedidos: https://pidoyido.co/#/rest\n\n📣 Imágenes para tus redes y un póster: https://pidoyido.co/#/kit/' + r.id;
    var need = [], rec = [];
    if (shop) { if (!f.loc) need.push('Poner tu negocio en el mapa (Mi negocio › Domicilios). Sin esto no sales en la app.'); }
    else if (r.dishes < MIN_DISHES) need.push('Subir al menos ' + MIN_DISHES + ' platos con su precio (Menú). Hoy tienes ' + r.dishes + '. Sin esto no sales en la app.');
    if (!r.open) need.push('Tocar «Abierto» en tu panel cuando estés atendiendo.');
    var foto = f.img && !PHOTOS.some(function (p) { return p[1] === f.img; });
    if (!f.logo && !foto) rec.push('Subir tu logo y una foto de tu negocio (Mi negocio › Fotos y logo).');
    else if (!f.logo) { rec.push('Subir tu logo (Mi negocio › Fotos y logo).'); }
    else if (!foto) { rec.push('Cambiar la foto de ejemplo por una foto tuya (Mi negocio › Fotos y logo).'); }
    if (!f.horario) rec.push('Poner tu horario de cada día (Mi negocio › Horarios).');
    if (!shop) { if (!f.loc) rec.push('Marcar tu negocio en el mapa y hasta dónde llevas (Mi negocio › Domicilios).'); }
    var pg = f.pagos, nq = f.nequi && (!pg || pg.indexOf('nequi') >= 0), dv = f.davi && (!pg || pg.indexOf('davi') >= 0);
    if (!nq && !dv) rec.push('Poner tu número de Nequi o Daviplata (Mi negocio › Datos). Sin número, solo te pagan en efectivo.');
    if (!f.push) rec.push('Activar los avisos de pedidos en tu panel, así te suena el celular con cada pedido.');
    if (!f.riders) rec.push('Guardar a tu domiciliario (Domiciliarios), así le mandas cada pedido con un toque.');
    if (need.length) t += '*Para que los clientes te vean y te pidan, te falta:*\n' + need.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') + '\n\n';
    if (rec.length) t += '*Te recomendamos también:*\n' + rec.map(function (x) { return '• ' + x; }).join('\n') + '\n\n';
    if (!need.length && !rec.length) t += 'Ya tienes todo listo. ¡Que lleguen muchos pedidos! 🛵\n\n';
    var cats = (f.cats || []).join(', ');
    t += 'Revisa que tu tipo de negocio esté bien: *' + k.t + (cats ? ' · ' + cats : '') + '*. Si no, cámbialo en Mi negocio › Datos.\n\n';
    t += '📣 *Cuéntale a tus clientes:* aquí tienes imágenes listas para tu Instagram, tu Facebook y tu estado, y un póster para imprimir: https://pidoyido.co/#/kit/' + r.id + '\n\n';
    return t + 'Entra a tu panel: https://pidoyido.co/#/rest\n¿Dudas? Respóndenos por aquí.';
  }
  // ---------- Cuenta del cliente: número confirmado con código por WhatsApp (019-cuenta-whatsapp.sql) ----------
  // Se activa con loginWhatsapp: true en config.js, cuando el número de Pido y Ido en WhatsApp esté listo.
  // Cuenta obligatoria con código (2026-12-12): codigoCliente 'sms' (Twilio, en Supabase Auth) o 'whatsapp' (Meta). Vacío = apagado.
  // Prueba en un solo celular antes de encenderlo para todos: abrir la app con ?probarcodigo=sms (y ?probarcodigo=no para quitarlo).
  try { var _pc = (location.search.match(/[?&]probarcodigo=(\w+)/) || [])[1]; if (_pc) { if (_pc === 'no') localStorage.removeItem('pyi-probar-codigo'); else localStorage.setItem('pyi-probar-codigo', _pc); } } catch (e) {}
  function codCanal() { var c = window.PYI_CONFIG || {}, t = ''; try { t = localStorage.getItem('pyi-probar-codigo') || ''; } catch (e) {} if (t === 'sms' || t === 'whatsapp') return t; return c.codigoCliente === 'sms' ? 'sms' : c.codigoCliente === 'whatsapp' || c.loginWhatsapp ? 'whatsapp' : ''; }
  function canalTxt() { return codCanal() === 'sms' ? 'SMS' : 'WhatsApp'; }
  function loginOn() { return ONLINE && !!codCanal(); }
  function needLogin() { return loginOn() && !S.custPhone; }
  function scrCuenta(query) {
    var next = (query && query.next) || '/perfil';
    var f = ui.cuenta || (ui.cuenta = { phone: String(S.user.phone || '').replace(/\D/g, '').slice(-10), code: '', step: 1, msg: '' });
    var h = '<div class="screen flush has-cta auth">' + authHero('Tu cuenta', S.custPhone ? 'Tu número está confirmado' : 'Confirma tu número', next, 'Clientes') + '<div class="auth-body">';
    if (S.custPhone) {
      return h + '<div class="card row" style="gap:12px;align-items:flex-start"><span class="pi" style="background:var(--gtint);color:var(--green)">' + ic('check', 18, { sw: 3 }) + '</span><div class="grow"><div class="b">' + phoneFmt(S.custPhone) + '</div>' +
        '<div class="xs muted mt4">Tus pedidos quedan guardados en este número. Si cambias de celular, entra con el mismo número y los recuperas.</div></div></div>' +
        '<button class="btn btn-ghost btn-block mt16" data-a="cuentaSalir">Salir de esta cuenta</button>' +
        '<div class="xs muted center mt8">Solo si este celular lo usa otra persona.</div></div></div>' +
        '<div class="cta-wrap"><a class="btn btn-primary btn-xl btn-block" href="#' + esc(next) + '">Listo</a></div>';
    }
    h += '<div class="card">';
    if (f.step === 1) {
      h += '<div class="small">Te mandamos un código por <b>' + canalTxt() + '</b>. Así tus pedidos quedan en tu número y no los pierdes si cambias de celular.</div>' +
        fieldIc('cu1', 'Tu celular', 'msg', '<input class="input" id="cu1" data-m="ui.cuenta.phone" inputmode="tel" autocomplete="tel" data-enter="cuentaEnviar" value="' + esc(f.phone) + '" placeholder="310 000 0000">', '', '+57');
    } else {
      h += '<div class="small">Escribe el código de 6 números que te llegó por ' + canalTxt() + ' al <b>' + phoneFmt(f.phone) + '</b>.</div>' +
        fieldIc('cu2', 'Código', 'lock', '<input class="input" id="cu2" data-m="ui.cuenta.code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" data-enter="cuentaVerificar" value="' + esc(f.code) + '" placeholder="000000" style="letter-spacing:6px;font-size:20px">') +
        '<div class="row between mt8 small"><button class="link" data-a="cuentaCambiar">Cambiar número</button>' +
        (f.sentAt && now() - f.sentAt < 60000 ? '<span class="muted">Reenviar en ' + Math.ceil((60000 - (now() - f.sentAt)) / 1000) + ' s</span>' : '<button class="link" data-a="cuentaEnviar">Reenviar código</button>') + '</div>';
    }
    if (f.msg) h += '<div class="err-msg">' + esc(f.msg) + '</div>';
    h += '</div><div class="xs muted center mt16">Usamos tu número solo para tus pedidos. <a class="link" href="#/legal/privacidad">Tus datos y privacidad</a></div></div></div>';
    var btn = f.step === 1 ? ['cuentaEnviar', ui.busy ? 'Enviando…' : 'Enviar código por ' + canalTxt()] : ['cuentaVerificar', ui.busy ? 'Revisando…' : 'Confirmar'];
    return h + '<div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="' + btn[0] + '" data-next="' + esc(next) + '"' + (ui.busy ? ' disabled' : '') + '>' + btn[1] + '</button></div>';
  }
  function cuentaCard() {
    if (!loginOn()) return '';
    if (S.custPhone) return '<a class="card mt12 row" href="#/cuenta" style="gap:12px"><span class="pi" style="background:var(--gtint);color:var(--green)">' + ic('check', 18, { sw: 3 }) + '</span><div class="grow"><div class="b">Número confirmado</div><div class="xs muted mt4">Tus pedidos están guardados en ' + phoneFmt(S.custPhone) + '.</div></div>' + ic('right', 18) + '</a>';
    return '<a class="card mt12 row" href="#/cuenta" style="gap:12px;align-items:flex-start"><span class="pi">' + ic('lock', 18) + '</span><div class="grow"><div class="b">Guarda tus pedidos en tu número</div><div class="xs muted mt4">Confírmalo una vez con un código por ' + canalTxt() + '. Si cambias de celular, no pierdes nada.</div><span class="btn btn-green btn-sm mt8">Confirmar mi número</span></div></a>';
  }
  // Pido y Ido: historia de cada cliente por número (pedidos, cancelados, no pagó, reclamos).
  function admClientes(A2) {
    if (!A2.cl && !A2.clLoading && !A2.clErr) {
      A2.clLoading = true;
      CLOUD.adminClientes(A2.key).then(function (l) { A2.clLoading = false; A2.cl = l || []; render(); },
        function (e) { A2.clLoading = false; A2.clErr = /admin_clientes/.test(String(e && e.message)) ? 'Falta pegar 019-cuenta-whatsapp.sql en Supabase.' : errTxt(e); render(); });
    }
    if (A2.clErr) return '<div class="empty">' + esc(A2.clErr) + '</div>';
    if (!A2.cl) return '<div class="empty">Cargando…</div>';
    var q = (A2.cq || '').toLowerCase(), qd = q.replace(/\D/g, '');
    var list = A2.cl.filter(function (c) { return !q || (qd && c.phone.indexOf(qd) >= 0) || String(c.name || '').toLowerCase().indexOf(q) >= 0; });
    var h = '<div class="small muted mt12">' + A2.cl.length + ' clientes · primero los que tienen más problemas</div>' +
      '<input class="input mt12" data-m="ui.admin.cq" data-enter="adminFind" value="' + esc(A2.cq || '') + '" placeholder="Buscar por número o nombre">';
    if (qd.length === 10 && !list.length) h += '<button class="card mt12 row" style="width:100%;text-align:left" data-a="adminCli" data-v="' + qd + '"><div class="grow b">Ver ' + phoneFmt(qd) + '</div>' + ic('right', 18) + '</button>';
    return h + list.slice(0, 100).map(function (c) {
      var bad = [c.cancelados ? c.cancelados + ' cancelado' + (c.cancelados > 1 ? 's' : '') : '', c.no_entregados ? c.no_entregados + ' sin entregar' : '', c.no_pago ? c.no_pago + ' no pagó' : '', c.reclamos ? c.reclamos + ' reclamo' + (c.reclamos > 1 ? 's' : '') : ''].filter(Boolean).join(' · ');
      return '<button class="card mt12' + (c.bloqueado ? ' adm-off' : '') + '" style="width:100%;text-align:left" data-a="adminCli" data-v="' + esc(c.phone) + '"><div class="row between" style="gap:10px"><div class="grow"><div class="b">' + esc(c.name || 'Sin nombre') + (c.bloqueado ? ' · <span style="color:#A1291B">bloqueado</span>' : '') + '</div>' +
        '<div class="xs muted mt4">' + phoneFmt(c.phone) + ' · ' + (c.confirmado ? '✓ confirmado' : 'sin confirmar') + ' · último ' + new Date(c.ultimo).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + '</div>' +
        '<div class="xs mt4">' + c.pedidos + ' pedidos · ' + c.entregados + ' entregados' + (bad ? ' · <b style="color:#A1291B">' + bad + '</b>' : '') + '</div></div>' + ic('right', 18) + '</div></button>';
    }).join('');
  }
  function admCliente(A2, phone) {
    var d = A2.det && A2.det.phone === phone ? A2.det : null;
    if (!d && !A2.detLoading) {
      A2.detLoading = true;
      CLOUD.adminCliente(A2.key, phone).then(function (x) { A2.detLoading = false; A2.det = x; render(); }, function (e) { A2.detLoading = false; toast(errTxt(e)); });
    }
    var h = '<button class="link small" data-a="adminCliBack">' + ic('back', 14) + ' Todos los clientes</button>';
    if (!d) return h + '<div class="empty">Cargando…</div>';
    var ps = d.pedidos || [], cnt = function (f) { return ps.filter(f).length; };
    var nombres = ps.map(function (o) { return o.name; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; });
    h += '<div class="card mt12"><div class="t-h3">' + esc(nombres[0] || 'Cliente') + '</div>' +
      '<div class="small mt4"><a class="link" target="_blank" rel="noopener" href="' + waLink(d.phone) + '">' + ic('msg', 14) + ' ' + phoneFmt(d.phone) + '</a></div>' +
      '<div class="xs muted mt4">' + (d.cuenta && d.cuenta.desde ? '✓ Número confirmado con código desde ' + new Date(d.cuenta.desde).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Número sin confirmar (lo escribió el cliente)') + '</div>' +
      (nombres.length > 1 ? '<div class="xs muted mt4">Otros nombres usados: ' + esc(nombres.slice(1).join(', ')) + '</div>' : '') +
      '<div class="adm-stats mt12">' + [[ps.length, 'pedidos'], [cnt(function (o) { return o.status === 'entregado'; }), 'entregados'], [cnt(function (o) { return o.status === 'cancelado'; }), 'cancelados'],
        [cnt(function (o) { return o.status === 'no_entregado' && !/^Tuvimos que cancelarlo/.test(o.reason || ''); }), 'sin entregar'], [cnt(function (o) { return o.no_pago; }), 'no pagó'], [cnt(function (o) { return o.issue; }), 'reclamos']].map(function (x) {
        return '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div>' +
      (d.bloqueo ? '<div class="note amber mt12"><b>Bloqueado</b> desde ' + new Date(d.bloqueo.at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + (d.bloqueo.reason ? ': ' + esc(d.bloqueo.reason) : '') + '. No puede hacer pedidos.</div>' : '') +
      '<button class="btn btn-sm btn-block mt12 ' + (d.bloqueo ? 'btn-green' : 'btn-outline') + '" data-a="adminBlock">' + (d.bloqueo ? 'Desbloquear' : 'Bloquear este número') + '</button></div>';
    h += '<div class="t-h3 mt16">Pedidos</div>' + ps.map(function (o) {
      var bad = o.status !== 'entregado' && o.status !== 'recibido' && o.status !== 'preparando' && o.status !== 'listo' && o.status !== 'en_camino';
      return '<div class="card mt8"><div class="row between"><div class="b">#' + String(o.id).padStart(4, '0') + ' · ' + esc(o.rest || '') + '</div><div class="b">' + fmt(o.total) + '</div></div>' +
        '<div class="xs muted mt4">' + new Date(o.at).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + ' · ' + ({ ef: 'Efectivo', nequi: 'Nequi', davi: 'Daviplata' }[o.pay] || o.pay) + (o.phone_ok ? ' · ✓ número' : '') + '</div>' +
        '<div class="small mt4" style="color:' + (bad || o.no_pago ? '#A1291B' : 'var(--green)') + '"><b>' + esc(STATUS_TXT[o.status] || o.status) + '</b>' + (o.no_pago ? ' · no pagó' : '') + (o.reason ? ' · ' + esc(o.reason) : '') + '</div>' +
        (o.issue ? '<div class="xs mt4"><b>Reclamo:</b> ' + esc(o.issue) + (o.issue_note ? ' · ' + esc(o.issue_note) : '') + '</div>' : '') +
        (o.rating ? '<div class="xs mt4" style="color:var(--orange)">' + '★★★★★'.slice(0, o.rating) + '</div>' : '') +
        (o.address ? '<div class="xs muted mt4">' + esc(o.address) + '</div>' : '') + '</div>';
    }).join('');
    return h;
  }
  function supportWa() { return String((window.PYI_CONFIG || {}).soporteWhatsapp || '').replace(/\D/g, ''); }
  // Clave olvidada: WhatsApp + código de recuperación + clave nueva (017-lanzamiento.sql).
  function scrRestClave() {
    var f = ui.clave || (ui.clave = { phone: (ui.login && ui.login.phone) || '', code: '', pass: '' }), sup = supportWa();
    return '<div class="screen flush has-cta auth">' + authHero('Panel de tu negocio', 'Crea una clave nueva', '/rest/login', 'Negocios') +
      '<div class="auth-body"><div class="card">' +
      fieldIc('cl1', 'WhatsApp del negocio', 'msg', '<input class="input" id="cl1" data-m="ui.clave.phone" inputmode="tel" autocomplete="username" value="' + esc(f.phone) + '" placeholder="310 000 0000">', '', '+57') +
      fieldIc('cl2', 'Código de recuperación', 'lock', '<input class="input" id="cl2" data-m="ui.clave.code" autocapitalize="characters" autocomplete="one-time-code" value="' + esc(f.code) + '" placeholder="Ej.: K7PQ2MXA">', 'Te lo mostramos cuando creaste tu cuenta.') +
      fieldIc('cl3', 'Clave nueva', 'lock', '<input class="input" id="cl3" data-m="ui.clave.pass" type="password" autocomplete="new-password" data-enter="claveDo" value="' + esc(f.pass) + '" placeholder="Mínimo 6 letras o números">') +
      (ui.claveMsg ? '<div class="err-msg">' + esc(ui.claveMsg) + '</div>' : '') + '</div>' +
      '<div class="xs muted center mt16">¿No tienes el código? ' + (sup ? '<a class="link" target="_blank" rel="noopener" href="' + waLink(sup, 'Hola, olvidé la clave de mi negocio en Pido y Ido.') + '">Escríbele a Pido y Ido</a> y te ayudamos.' : 'Escríbele a Pido y Ido y te ayudamos.') + '</div></div></div>' +
      '<div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="claveDo"' + (ui.busy ? ' disabled' : '') + '>' + (ui.busy ? 'Un momento…' : 'Guardar clave nueva') + '</button></div>';
  }
  // Política de datos (Ley 1581 de 2012) y términos para clientes, negocios y la bolsa de domiciliarios.
  // Los datos del responsable vienen de config.js (legal). Textos revisados el 10-dic-2026, pendientes de revisión de abogado.
  function scrLegal(which) {
    var L = (window.PYI_CONFIG || {}).legal || {}, sup = supportWa();
    var quien = (L.responsable ? esc(L.responsable) : 'Pido y Ido') + (L.documento ? ', ' + esc(L.documento) : '') + (L.direccion ? ', ' + esc(L.direccion) : '');
    var contacto = [L.correo ? 'correo <b>' + esc(L.correo) + '</b>' : '', sup ? 'WhatsApp <b>' + phoneFmt(sup.slice(-10)) + '</b>' : ''].filter(Boolean).join(' o ') || 'los canales de contacto de Pido y Ido';
    var sec = function (t, body) { return '<div class="card mt12"><div class="t-h3">' + t + '</div><div class="small mt8 legal-txt">' + body + '</div></div>'; };
    var tabsL = [['privacidad', 'Privacidad'], ['terminos', 'Clientes'], ['negocios', 'Negocios'], ['domiciliarios', 'Domiciliarios']];
    if (!tabsL.some(function (t) { return t[0] === which; })) which = 'privacidad';
    var titles = { privacidad: 'Tus datos y privacidad', terminos: 'Términos de uso', negocios: 'Términos para negocios', domiciliarios: 'Términos de la bolsa' };
    var vigente = function (d) { return '<div class="xs muted center mt16">Vigente desde el ' + d + '.</div>'; };
    var cierre = sec('Ley, cambios y contacto', 'Estos términos se rigen por las leyes de Colombia. Nada de lo que dicen te quita los derechos que te da la ley. Si los cambiamos, lo avisamos en la app antes de que empiecen a regir. Contacto: ' + contacto + '.');
    var h = '<div class="screen">' + topbar(titles[which], '/', 'Pido y Ido') +
      '<div class="chips scroll mt4">' + tabsL.map(function (t) { return '<a class="chip' + (t[0] === which ? ' on' : '') + '" href="#/legal/' + t[0] + '">' + t[1] + '</a>'; }).join('') + '</div>';
    if (which === 'privacidad') {
      h += sec('Quién trata tus datos', 'Responsable: ' + quien + '. Contacto para todo lo relacionado con tus datos: ' + contacto + '. Esta política cumple la Ley 1581 de 2012 y el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015).') +
        sec('Qué datos guardamos', '<b>Clientes:</b> nombre, celular, dirección de entrega, el punto que marcas en el mapa, tus pedidos, calificaciones, reseñas y reclamos. Si confirmas tu número, guardamos que lo confirmaste y cuándo (el código por SMS vence en minutos y no lo guardamos). No pedimos cédula ni correo. No guardamos datos de tarjetas: el pago es en efectivo o por transferencia directa al negocio.<br><b>Negocios:</b> nombre, WhatsApp, dirección, ubicación, menú, fotos, horario, números de Nequi y Daviplata y sus domiciliarios (nombre y celular).<br><b>Domiciliarios:</b> lo que tú publicas (nombre, celular, barrio, vehículo, si trabajas tiempo completo o por horas, tu horario, tu foto y, si decides subirla, la foto de tus documentos: licencia y SOAT, o cédula), los negocios que te guardaron o que marcaron que vieron tus documentos, y los avisos a los que dijiste «Me interesa». Tu foto y tus documentos están en una carpeta privada: solo los ven los negocios, nunca otros domiciliarios ni clientes. Si borras tu perfil, borramos también las fotos.') +
        sec('Para qué los usamos', 'Solo para: (1) que el negocio reciba, prepare y entregue tu pedido; (2) mostrarte el estado del pedido y tu historial; (3) el premio de cliente fiel, cuando esté activo; (4) atender reclamos; (5) calcular la comisión de los negocios, si la hay; (6) evitar fraudes y pedidos falsos: Pido y Ido revisa el historial de pedidos de cada número (entregados, cancelados, sin pagar y reclamos) y puede bloquear un número que abusa; (7) mandarte por SMS el código para confirmar tu número; (8) mandarte avisos del estado de tu pedido en la app. No vendemos tus datos ni te enviamos publicidad sin tu permiso.') +
        sec('Quién más los ve', 'El negocio al que le pides ve tu nombre, celular, dirección y pedido. Para cuidarse de pedidos falsos, el negocio también ve si tu número tiene pedidos sin pagar o sin recibir en Pido y Ido (solo cuántos, no en qué negocio). El domiciliario que el negocio elige ve tu nombre, dirección y el valor a cobrar. Tu reseña sale en la app con tu primer nombre. Solo los negocios ven el perfil de la bolsa; otros domiciliarios y los clientes no. Cada negocio responde por usar los datos que recibe solo para tu pedido.<br>Los datos se guardan con proveedores de tecnología (Supabase, servidores en la Unión Europea; Meta/WhatsApp, que recibe tu número para mandarte el código; Google Firebase, que entrega los avisos de la app de iPhone y Android; y GitHub para la página), que solo los guardan por encargo nuestro. Al aceptar, autorizas esa transmisión internacional.') +
        sec('En tu celular', 'La app guarda en tu celular tu carrito, tu sesión y tus preferencias, para que no tengas que escribirlas otra vez. No usamos cookies de publicidad ni de rastreo. Si nos das permiso de <b>ubicación</b>, la usamos solo para marcar tu dirección en el mapa. Si activas los <b>avisos</b>, guardamos un código de tu celular para mandarte avisos de tus pedidos; los apagas cuando quieras en la configuración del celular.') +
        sec('Tus derechos', 'Puedes eliminar tu cuenta tú mismo en <b>Perfil &gt; Eliminar mi cuenta</b> (negocios: menú de la cuenta &gt; Eliminar mi cuenta). También puedes conocer, actualizar, corregir y pedir que borremos tus datos o tu cuenta, saber cómo los usamos, revocar tu autorización y quejarte ante la Superintendencia de Industria y Comercio (SIC). Escríbenos por ' + contacto + '. Respondemos consultas en máximo 10 días hábiles y reclamos en máximo 15 días hábiles. Si pides borrar tu cuenta, la borramos en ese plazo, salvo lo que la ley nos obliga a guardar (por ejemplo, registros contables).') +
        sec('Seguridad', 'Cuidamos tus datos con acceso con clave, conexión cifrada y permisos para que cada quien vea solo lo suyo. Si algo falla y afecta tus datos, te avisamos y le avisamos a la SIC como pide la ley.') +
        sec('Cuánto tiempo', 'Mientras uses la app y hasta 5 años después del último pedido, por obligaciones contables y para atender reclamos. Después los borramos. La app no está dirigida a menores de 18 años.') +
        vigente('12 de diciembre de 2026');
    } else if (which === 'terminos') {
      h += sec('Qué es Pido y Ido', 'Pido y Ido es una herramienta tecnológica que conecta a clientes con negocios de su municipio. ' + quien + ' opera la app. <b>Pido y Ido no vende los productos, no fija precios y no contrata, no asigna ni le paga a domiciliarios.</b> Al usar la app aceptas estos términos y la política de datos. Debes ser mayor de 18 años y usar tu propio número.') +
        sec('El negocio responde por', 'Sus productos, precios, calidad, la garantía, la factura cuando aplique, los tiempos y la entrega. El negocio elige y paga a sus propios domiciliarios y responde por ellos. Si un producto sale malo o no es lo que pediste, el negocio debe responder según el Estatuto del Consumidor (Ley 1480 de 2011).') +
        sec('Precios, productos y tiempos', 'Antes de pedir ves el precio de cada producto, el domicilio y el total. Pido y Ido no le cobra nada al cliente: no hay tarifa de servicio. Si un producto se acabó o el precio tiene un error, el negocio te avisa antes de preparar y tú decides si sigues o cancelas, sin pagar nada. El tiempo de entrega es un cálculo del negocio.') +
        sec('Pagos y devoluciones', 'Pagas directo al negocio: en efectivo al recibir, o por Nequi o Daviplata al pedir. Pido y Ido no recibe tu dinero. Revisa el total antes de pagar. Si hay que devolverte dinero (por ejemplo, pagaste y el pedido no llegó o el negocio lo canceló), te lo devuelve el negocio por el mismo medio, en máximo 15 días calendario.') +
        sec('Cancelaciones y retracto', 'Puedes cancelar mientras el negocio no haya aceptado el pedido. Las tiendas te muestran el precio antes de preparar y puedes cancelar si no estás de acuerdo. Si el negocio no responde en 15 minutos, el pedido se cierra solo. La comida y los productos que se dañan rápido no tienen derecho de retracto (artículo 47 de la Ley 1480). Para otros productos de tiendas puedes retractarte dentro de 5 días hábiles después de recibirlos, si los devuelves sin usar y como llegaron; el negocio te devuelve el dinero en máximo 15 días calendario.') +
        sec('Reclamos', 'Usa «¿Algo salió mal?» en tu pedido (hasta 24 horas después de la entrega). Tu reclamo queda guardado con fecha y hora, y el número de tu pedido es el número de tu reclamo: así lo puedes seguir en la app. El negocio te responde por WhatsApp. Si no te responde o pasaron más de 24 horas, escríbenos por ' + contacto + ' con el número del pedido y te respondemos en máximo 15 días hábiles. También puedes acudir a la Superintendencia de Industria y Comercio (SIC).') +
        sec('Alergias', 'Los ingredientes y alérgenos los escribe cada negocio; Pido y Ido no los revisa. Si tienes una alergia, confírmala con el negocio antes de pedir.') +
        sec('Licor y cigarrillos', 'Solo para mayores de 18 años. El negocio o su domiciliario te pueden pedir la cédula y no entregar si no la muestras.') +
        sec('Reseñas y fotos', 'Puedes calificar y escribir una reseña de un pedido que recibiste. Escribe la verdad, con respeto: sin groserías, sin datos de otras personas y sin publicidad. El negocio puede contestar. Pido y Ido puede ocultar una reseña que no cumpla estas reglas. Tu reseña sale en la app con tu primer nombre.') +
        sec('Premio de cliente fiel', 'Cuando está activo, cada 5.º pedido entregado por la app te sale $2.000 más barato; ese descuento lo paga Pido y Ido. No se cambia por dinero, es solo para tu número y no cuenta en pedidos falsos o cancelados. Ahora está en pausa. Si lo cambiamos o lo terminamos, lo avisamos antes en la app.') +
        sec('Uso correcto', 'No hagas pedidos falsos ni dejes de pagar pedidos entregados. Para evitar abusos hay un límite de pedidos abiertos por persona, y los negocios ven si un número tuvo pedidos sin pagar o sin recibir. Te podemos pedir que confirmes tu celular con un código por SMS. Tu cuenta es tu número: no compartas el código con nadie. Podemos bloquear el número de quien abuse.') +
        sec('Si la app falla', 'Hacemos todo lo posible para que la app funcione siempre, pero puede fallar o estar en mantenimiento. Pido y Ido responde por el buen funcionamiento de la app; por los productos y la entrega responde el negocio.') +
        cierre + vigente('12 de diciembre de 2026');
    } else if (which === 'negocios') {
      h += sec('Qué es Pido y Ido para tu negocio', 'Pido y Ido es una herramienta tecnológica para que los clientes de tu municipio te hagan pedidos. ' + quien + ' opera la app. Tu negocio es el vendedor: tú pones los productos y los precios, preparas, entregas y cobras. Al registrarte aceptas estos términos.') +
        sec('Tu cuenta', 'Registrarse es gratis. Usa datos reales: nombre, WhatsApp, dirección y tipo de negocio. Cuida tu clave y tu código de recuperación; respondes por lo que se haga con tu cuenta, también por tu personal. Pido y Ido puede revisar los negocios nuevos antes de mostrarlos.') +
        sec('Menú, precios y fotos', 'Mantén al día tu menú, precios, horario y lo que tienes disponible. Si pones ingredientes o alérgenos, deben ser correctos. Usa fotos tuyas o que tengas permiso de usar; nos das permiso para mostrarlas en la app y en la publicidad de Pido y Ido mientras estés en la app. Licor y cigarrillos solo se venden a mayores de 18 años: pide la cédula si hay duda.') +
        sec('Pedidos y clientes', 'Acepta o rechaza cada pedido lo antes posible. Si algo se acabó o un precio cambió, avísale al cliente antes de preparar. Cobra solo el total que el cliente vio. Tú respondes ante el cliente por tus productos, la garantía, la factura cuando aplique, la entrega y los reclamos, según la Ley 1480 de 2011. Si hay que devolverle dinero a un cliente, devuélvelo por el mismo medio en máximo 15 días calendario. Contesta los reclamos de «¿Algo salió mal?» por WhatsApp.') +
        sec('Tus domiciliarios', '<b>Tú eliges, contratas y le pagas a tus propios domiciliarios, y respondes por ellos.</b> Pido y Ido no los asigna, no les paga, no los califica y no fija sus tarifas, horarios ni zonas. La bolsa de domiciliarios es solo un tablero de anuncios para que los encuentres; lo que acuerdes con cada uno (pago, horario, seguridad social) es entre ustedes y debe cumplir la ley.') +
        sec('Pagos', 'El cliente te paga directo a ti: en efectivo, por Nequi o por Daviplata. Pido y Ido nunca recibe el dinero de tus ventas.') +
        sec('Comisión', 'Los primeros 3 meses Pido y Ido no cobra comisión: recibes el 100 % de tus ventas. Desde el cuarto mes la comisión es del ' + PLAN_PCT_LUEGO + ' % por cada pedido entregado a través de la plataforma, sin mensualidades ni cuotas de afiliación. Te avisamos con al menos 30 días antes del primer cobro. La comisión nunca se cobra sobre el domicilio, se paga fuera de la app y lleva IVA cuando la ley lo pide; te mandamos la factura. Puedes ver tus cifras en la pestaña Facturación.') +
        sec('Datos de tus clientes', 'Recibes el nombre, el celular y la dirección de tus clientes solo para preparar y entregar sus pedidos y atender sus reclamos. No los uses para publicidad sin su permiso (Ley 1581 de 2012 y Ley 2300 de 2023), no los vendas ni se los pases a otros, y cuídalos. Tú respondes por el uso que les des.') +
        sec('Reseñas', 'Los clientes pueden calificar tus pedidos. Puedes contestar con respeto. No puedes borrar reseñas; si una es falsa u ofensiva, escríbenos y la revisamos.') +
        sec('Salir o pausar', 'Puedes pausar tu negocio en la app cuando quieras, o sacarlo de Pido y Ido tú mismo en el menú de la cuenta &gt; <b>Eliminar mi cuenta</b>. Pido y Ido puede ocultar un negocio con datos falsos, quejas repetidas, fraude o que no cumpla estos términos; salvo en casos graves, te avisamos antes y te escuchamos.') +
        sec('Responsabilidad', 'Hacemos todo lo posible para que la app funcione bien, pero no garantizamos un número de pedidos ni que nunca falle. Si un cliente o una autoridad le reclama a Pido y Ido por tus productos o tu servicio, tú respondes por ello.') +
        cierre + vigente('12 de diciembre de 2026');
    } else {
      h += sec('Qué es la bolsa', 'La bolsa de domiciliarios es un tablero de anuncios gratis: publicas tu perfil y los negocios de tu municipio te escriben por WhatsApp. ' + quien + ' opera la app. <b>Pido y Ido no es tu empleador ni tu contratante: no te asigna pedidos, no te paga, no te califica y no fija tus tarifas, horarios ni zonas.</b> Al publicar tu perfil aceptas estos términos.') +
        sec('Tu acuerdo con cada negocio', 'El pago, el horario y la forma de trabajar los acuerdas directamente con cada negocio. Lo que pide la ley (por ejemplo, seguridad social) también es entre tú y el negocio. Puedes trabajar con los negocios que quieras, también fuera de Pido y Ido.') +
        sec('Tu perfil', 'Debes ser mayor de 18 años y publicar datos reales. Para completar tu perfil subes tu foto. Subir la foto de tus documentos (licencia y SOAT si manejas moto, cédula si vas en bici) es opcional: Pido y Ido no los pide ni los revisa. Cada negocio decide qué documentos quiere ver y los revisa contigo en persona; si manejas moto, la ley exige licencia y SOAT vigentes. Solo los negocios ven tu perfil y tus documentos. Puedes cambiar o borrar tu perfil cuando quieras desde Mi perfil.') +
        sec('«Verificado por» un negocio', 'Pido y Ido no revisa documentos ni recomienda a nadie. Cada negocio que vio tus documentos originales en persona lo puede marcar, y otros negocios ven «Verificado por» ese negocio. No es una calificación ni una aprobación de Pido y Ido.') +
        sec('Negocios que buscan domiciliarios', 'Los negocios pueden publicar un aviso. Si marcas «Me interesa», ese negocio ve tu perfil y decide si te escribe. Pido y Ido no elige a nadie ni promete trabajo.') +
        sec('Cuando un negocio te manda un pedido', 'El negocio te puede mandar un enlace con el pedido. Tú decides libremente: «Acepto» o «No puedo», sin ninguna consecuencia. Los botones Recogido y Entregado y el código del cliente solo sirven para que el cliente sepa dónde va su pedido y para confirmar la entrega; Pido y Ido no los usa para evaluarte.') +
        sec('Cuida al cliente', 'Entrega con cuidado y con respeto, cobra solo el valor que dice el pedido y devuelve el cambio exacto. Usa los datos del cliente solo para esa entrega.') +
        sec('Perfiles falsos', 'Pido y Ido puede quitar un perfil con datos falsos o con quejas de abuso o maltrato.') +
        sec('Tus datos', 'Lo que publicas lo tratamos según la política de datos (pestaña Privacidad).') +
        cierre + vigente('12 de diciembre de 2026');
    }
    return h + '</div>';
  }
  function scrLoading(title) {
    return '<div class="screen">' + topbar(title || 'Pido y Ido', '/') + '<div class="skel" style="height:150px"></div><div class="skel mt12" style="height:18px;width:60%"></div><div class="skel mt8" style="height:14px;width:40%"></div><div class="skel mt20" style="height:150px"></div><div class="skel mt12" style="height:18px;width:55%"></div><div class="sr-only">Cargando…</div></div>';
  }

  // ---------- Customer ----------
  function restCard(r) {
    var open = abierto(r);
    return '<a class="rest-card' + (open ? '' : ' closed') + '" href="#/r/' + r.id + (ui.cat && !enTiendas(r) && catRe(ui.cat) ? '?cat=' + encodeURIComponent(ui.cat) : '') + '"><div style="position:relative">' + cover(r, '', 'height:168px;width:100%') +
      (enTiendas(r) ? '<span class="over kind-over">' + ic(kindOf(r).icon, 14, { sw: 2.2 }) + kindOf(r).t + '</span>' : '') +
      (r.fee === 0 ? '<span class="over" style="left:12px;top:12px;background:var(--green);color:#fff">Domicilio gratis</span>' : '') +
      (promoOn(r) ? '<span class="over promo-over" style="left:12px;' + (r.fee === 0 ? 'top:44px' : 'top:12px') + '">' + ic('gift', 13, { sw: 2.4 }) + esc(promoTxt(r, true)) + '</span>' : '') +
      '<span class="over open-over" style="right:12px;bottom:12px;background:#fff">' + (open ? '<i class="dot-on"></i>Abierto' : etaDe(r)) + '</span>'  /* «Abierto» en la foto (persona 15-12) */ + histOver(r) +
      (open ? '' : '<div class="closed-veil"><span>' + (estadoTxt(r).indexOf('abre ') > 0 ? capi(estadoTxt(r).replace('Cerrado · ', '')) : progOn() ? 'Cerrado · puedes programar' : 'Cerrado ahora') + '</span></div>') +
      '</div><div style="padding:12px 14px"><div class="row between"><div class="t-h3 ellipsis">' + r.name + '</div><div class="small b" style="flex:none"><span style="color:var(--orange)">★</span> ' + ratingTxt(r) + '</div></div>' +
      '<div class="small muted mt4">' + (enTiendas(r) ? '' : '<span class="kp">' + esc(kindOf(r).t) + '</span>') + esc(r.sub || kindOf(r).t) + (r.min && !enTiendas(r) ? ' · Mín. ' + fmt(r.min) : '') + (r.fee ? ' · Domicilio ' + fmt(r.fee) : '') + '</div>' +
      (open && etaDe(r) ? '<div class="xs mt4 row eta-line" style="gap:5px">' + ic('bike', 13) + 'Llega en ' + esc(String(etaDe(r)).replace(/\s*min$/, ' minutos')) + '</div>' : '') +  /* tiempo de entrega, aparte de «Abierto» (persona 15-12) */
      (r.horario && open ? '<div class="xs mt4 row open-line" style="gap:5px">' + ic('clock', 12) + estadoTxt(r) + '</div>' : '') + '</div></a>';
  }
  function cartBar(above) {
    var n = cartCount(); if (!n) return '';
    if (cartShop()) return '<div class="cta-wrap' + (above ? ' above-tabs' : '') + '"><a class="cart-bar" href="#/confirmar"><span class="c">' + ic('list', 16, { sw: 2.4 }) + '</span><span class="grow">Continuar · ' + esc(R(S.cart.restId).short) + '</span>' + ic('right', 20) + '</a></div>';
    return '<div class="cta-wrap' + (above ? ' above-tabs' : '') + '"><a class="cart-bar" href="#/confirmar"><span class="c">' + n + '</span><span class="grow">' + (S.cart.addTo ? 'Agregar al pedido #' + esc(S.cart.addTo) : 'Ver carrito · ' + R(S.cart.restId).short) + '</span><span>' + fmt(cartSubtotal()) + '</span></a></div>';
  }
  // Pedidos en curso del cliente (pueden ser de varios restaurantes a la vez; cada uno lo lleva su propio domiciliario).
  function myActive() { return S.orders.filter(function (o) { return o.mine && ['recibido', 'preparando', 'listo', 'en_camino'].indexOf(o.status) >= 0; }).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }); }
  function stageDot(o) { return '<span class="st-dot ' + stageOf(o) + '"></span>'; }
  function actRow(o) {
    var r = R(o.restId), e = etaInfo(o), short = String(e[0]).length <= 9;
    return '<a class="act-row" href="#/pedido/' + o.id + '">' + cover(r, 'thumb s44') + '<div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(r.short) + '</div><div class="small muted ellipsis">' + stageDot(o) + statusLine(o) + '</div></div>' +
      (short ? '<span class="act-eta ' + stageOf(o) + '">' + e[0] + '</span>' : '') + ic('right', 18) + '</a>';
  }
  function scrInicio() {
    if (!hasTown()) return scrPueblo(true);
    if (ONLINE && !ui.synced) return scrLoading('Pido y Ido');
    if (!isLive(myTown())) return scrInicioPronto();
    setTimeout(joinedCheck, 700);
    var acts = myActive(), active = acts.length === 1 ? acts[0] : null;
    var here = shownHere(), shops = here.filter(enTiendas), pr = prontoHere(), prShops = pr.filter(enTiendas), tiendas = (shops.length || prShops.length) && ui.home === 'tiendas';
    var base = here.filter(function (r) { return enTiendas(r) === !!tiendas; });
    // Tipos de comida (2026-12-13): restaurante, comida rápida, heladería… El cliente filtra con las fotos redondas.
    // Siempre todos los tipos, también con 0 (pedido de Fecleron 2026-12-13).
    var fkinds = tiendas ? [] : KINDS.filter(function (k) { return k.food && !k.nofk; });
    if (ui.fk && (tiendas || !fkinds.some(function (k) { return k.id === ui.fk; }))) ui.fk = null;
    var fk = !tiendas && ui.fk ? kindOf({ kind: ui.fk }) : null;
    var list = base.filter(function (r) { return tiendas ? (!ui.kind || r.kind === ui.kind) : (!ui.cat || catsOf(r).indexOf(ui.cat) >= 0) && (!fk || (r.kind || 'restaurante') === fk.id); });
    var openN = (fk ? base.filter(function (r) { return (r.kind || 'restaurante') === fk.id; }) : base).filter(abierto).length;
    list.sort(function (a, b) { return (abierto(b) ? 1 : 0) - (abierto(a) ? 1 : 0); });
    var nAll = list.length; if (!tiendas) list = filtrar(list);
    var h = '<div class="screen has-tabs' + (cartCount() ? ' has-cta' : '') + '">' +
      '<div class="row">' + logo(40, 'mark') + '<button class="grow" style="text-align:left" data-a="editAddress"><div class="xs muted">Entregar en</div><div class="b row" style="gap:4px;font-size:15px"><span class="ellipsis">' + (S.user.address ? esc(S.user.address.split(',')[0]) + ', ' + esc(myTown()) : esc(myTown()) + ' · Agrega tu dirección') + '</span>' + ic('down', 16) + '</div></button>' +
      '<a class="icon-btn" href="#/confirmar" aria-label="Carrito" style="position:relative">' + ic('bag', 20) + (cartCount() ? '<span style="position:absolute;top:-2px;right:-2px;background:var(--cta);color:#fff;border-radius:999px;min-width:18px;height:18px;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center">' + cartCount() + '</span>' : '') + '</a></div>' +
      '<h1 class="t-title mt16" style="font-size:25px">' + (S.user.name ? esc(first(S.user.name)) + ', ' + (tiendas ? '¿qué necesitas hoy?' : '¿qué se te antoja hoy?') : (tiendas ? '¿Qué necesitas hoy?' : '¿Qué se te antoja hoy?')) + '</h1>' +
      '<a class="search mt16" href="#/buscar">' + ic('search', 20) + '<span class="muted">' + (tiendas ? 'Busca droguerías, minimercados…' : 'Busca empanadas, pizza, arepas…') + '</span></a>' + (ui.cat || fk ? '' : histRow()) + (tiendas || ui.cat || fk ? '' : retoCard(myTown())) +
      (shops.length || prShops.length ? '<div class="seg home-seg mt16"><button class="' + (tiendas ? '' : 'on') + '" data-a="homeTab" data-v="comida">' + ic('utensils', 17) + 'Comida</button><button class="' + (tiendas ? 'on' : '') + '" data-a="homeTab" data-v="tiendas">' + ic('basket', 17) + 'Tiendas</button></div>' : '');
    if (active) {
      h += '<a class="card mt16 row" href="#/pedido/' + active.id + '" style="border:2px solid var(--green)"><span class="pulse"></span><div class="grow"><div class="b">Pedido #' + active.id + ' · ' + R(active.restId).short + '</div><div class="small muted">' + statusLine(active) + '</div></div>' + ic('right', 20) + '</a>';    } else if (acts.length > 1) {
      h += '<div class="card mt16 act-card"><div class="row between act-top"><div class="b row" style="gap:8px"><span class="pulse"></span>' + acts.length + ' pedidos en curso</div><a class="small muted" href="#/pedidos">Ver todos</a></div>' + acts.map(actRow).join('') + '</div>';
    }
    if (!ui.cat && !tiendas && !fk) h += stampCard('mt16');
    if (fkinds.length) {
      var nOf = function (id) { return base.filter(function (r) { return (r.kind || 'restaurante') === id; }).length; };
      if (fk) h += '<div class="fk-bar"><div class="row between" style="align-items:baseline"><div class="t-h2" style="font-size:20px">' + esc(fk.pl || fk.t) + '</div><div class="small muted">' + nOf(fk.id) + (nOf(fk.id) === 1 ? ' lugar' : ' lugares') + ' · ' + openN + ' abiertos</div></div>' +
        '<div class="chips scroll mt8"><button class="chip" data-a="fkPick" data-v="">Todos</button>' + [fk].concat(fkinds.filter(function (k) { return k.id !== fk.id; })).map(function (k) {
          var on = k.id === fk.id;
          return '<button class="chip fk-chip' + (on ? ' on' : '') + '" data-a="fkPick" data-v="' + k.id + '"><img src="' + kindFoto(k.id, 120) + '" alt="">' + esc(k.pl || k.t) + (on ? ' ' + ic('x', 14, { sw: 2.6 }) : '') + '</button>';
        }).join('') + '</div></div>';
      else h += '<div class="t-h2 mt20">¿Qué tipo de lugar?</div><div class="types mt8"><button class="ty on" data-a="fkPick" data-v=""><span class="c c-all">' + ic('bag', 26, { sw: 2.2 }) + '</span>Todos<small>' + base.length + '</small></button>' +
        fkinds.map(function (k) { return '<button class="ty' + (nOf(k.id) ? '' : ' cero') + '" data-a="fkPick" data-v="' + k.id + '"><span class="c"><img src="' + kindFoto(k.id, 160) + '" alt="" loading="lazy"></span>' + esc(k.pl || k.t) + '<small>' + nOf(k.id) + '</small></button>'; }).join('') + '</div>';
    }
    if (tiendas) {
      var kinds = KINDS.filter(function (k) { return shops.concat(prShops).some(function (r) { return r.kind === k.id; }); });
      if (kinds.length > 1) h += '<div class="chips scroll mt16">' + kinds.map(function (k) { return '<button class="chip' + (ui.kind === k.id ? ' on' : '') + '" data-a="kindPick" data-v="' + k.id + '">' + ic(k.icon, 16) + k.t + '</button>'; }).join('') + '</div>';
    } else if (!fk) h += (ui.cat ? '' : '<div class="t-h2 mt20">¿Antojo?</div><div class="xs muted">Toca una foto y te mostramos dónde lo hay</div>') + '<div class="cats ' + (ui.cat ? 'mt16' : 'mt12') + '">' + catList().map(function (c) {
      return '<button class="cat' + (ui.cat === c[0] ? ' on' : '') + '" data-a="cat" data-v="' + esc(c[0]) + '">' + photo(c[1]) + '<span>' + esc(c[0]) + '</span></button>';
    }).join('') + '</div>';
    if (!ui.cat && !ui.kind && !fk) {
      var again = againList(6).filter(function (o) { return enTiendas(R(o.restId)) === !!tiendas; });
      if (again.length) h += '<div class="row between mt20"><div class="t-h2">Pedir de nuevo</div><a class="small muted" href="#/pedidos">Ver todos</a></div><div class="again-row mt12">' + again.map(againCard).join('') + '</div>';
      var pt = tiendas ? [] : paraTi(here);
      if (pt.length) h += '<div class="t-h2 mt20">Para ti</div><div class="xs muted">Según lo que te gusta pedir</div><div class="chips scroll mt12">' + pt.map(function (r) { return '<a class="chip fav-chip" href="#/r/' + r.id + '">' + cover(r, 'fav-ph') + esc(r.short || r.name) + (promoOn(r) ? ' <span class="xs orange b">· ' + esc(promoTxt(r, true)) + '</span>' : abierto(r) ? '' : ' <span class="xs muted">· cerrado</span>') + '</a>'; }).join('') + '</div>';
      var favs = here.filter(function (r) { return isFav(r.id) && enTiendas(r) === !!tiendas; });
      if (favs.length) h += '<div class="t-h2 mt20">Negocios que sigues</div><div class="chips scroll mt12">' + favs.map(function (r) { return '<a class="chip fav-chip" href="#/r/' + r.id + '">' + cover(r, 'fav-ph') + esc(r.short || r.name) + (abierto(r) ? '' : ' <span class="xs muted">· cerrado</span>') + '</a>'; }).join('') + '</div>';
    }
    var filt = tiendas ? ui.kind && kindOf({ kind: ui.kind }).t : fk && ui.cat ? (fk.pl || fk.t) + ' · ' + ui.cat : fk ? 'Todos los lugares' : ui.cat;
    if (!filt && !fk) h += '<div class="pido-tip mt20"><span class="pt-ic">' + ic('wallet', 20) + '</span><div><div class="b">Pides directo a los negocios de ' + esc(myTown()) + '</div><div class="small">Efectivo al recibir, o Nequi y Daviplata al pedir.</div></div></div>';
    h += (fk && !ui.cat ? '<div class="mt8">' : '<div class="row between mt24"><div class="t-h2">' + (filt || (tiendas ? 'Tiendas cerca' : 'Sugerencias')) + '</div><div class="small muted">' + (filt && !(fk && !ui.cat) ? '<button class="link" data-a="' + (tiendas ? 'kindPick' : 'cat') + '" data-v="">Ver todos</button>' : openN + ' abiertos') + '</div></div><div class="mt12">') +
      (tiendas ? '<div class="note green row" style="gap:10px;margin-bottom:12px">' + ic('list', 18) + '<span>Escribe tu lista o mándale una foto. La tienda te confirma el precio.</span></div>' : nAll > 1 ? filtrosBar().replace('mt12', '') + '<div style="height:12px"></div>' : '') +
      (!list.length && nAll ? '<div class="empty">Ningún restaurante cumple esos filtros. <button class="link b" data-a="filtClear">Quitar filtros</button></div>' : '') +
      (list.length ? '<div class="rest-grid">' + list.map(restCard).join('') + '</div>' : nAll ? '' : '<div class="empty">' + (fk && !ui.cat ? 'Todavía no hay ' + (fk.pl || fk.t).toLowerCase() + ' en ' + esc(myTown()) + ' en Pido y Ido. ¿Conoces una? Invítala: inscribirse es gratis.' : ui.cat && !tiendas ? 'Todavía no hay ' + (fk ? (fk.pl || fk.t).toLowerCase() : 'restaurantes') + ' con ' + ui.cat + '.' : ONLINE && !ui.synced ? 'Cargando restaurantes…' : tiendas ? 'Todavía no hay tiendas en Pido y Ido.' : 'Pronto vas a ver aquí los restaurantes de Villanueva.') + '</div>') + '</div>' +
      prontoSection(pr.filter(function (p) { return tiendas ? enTiendas(p) && (!ui.kind || p.kind === ui.kind) : !enTiendas(p) && (!ui.cat || p.cats.indexOf(ui.cat) >= 0) && (!fk || (p.kind || 'restaurante') === fk.id); }), tiendas) + '</div>';
    return h + cartBar(true) + tabs('cliente', 'inicio');
  }
  // Abierto / cerrado al lado de la foto en las listas (búsqueda), persona 15-12.
  function estadoLinea(r) {
    var on = abierto(r);
    return '<div class="xs mt4 row ' + (on ? 'open-line' : 'closed-line') + '" style="gap:5px">' + ic('clock', 12) + esc(estadoTxt(r)) + '</div>';
  }
  function searchResults() {
    var q = ui.q.trim().toLowerCase();
    if (!q) return '<div class="small muted mt16">Prueba: carne, pizza, empanadas, jugo…</div>' + '<div class="chips mt12">' + ['Carne', 'Pizza', 'Empanadas', 'Hamburguesa', 'Jugo'].map(function (s) { return '<button class="chip" data-a="qset" data-v="' + s + '">' + s + '</button>'; }).join('') + '</div>';
    var out = [];
    shownHere().forEach(function (r) {
      if (r.name.toLowerCase().indexOf(q) >= 0 || r.sub.toLowerCase().indexOf(q) >= 0 || (enTiendas(r) && kindOf(r).t.toLowerCase().indexOf(q) >= 0)) out.push('<a class="list-row" href="#/r/' + r.id + '">' + cover(r, 'thumb') + '<div class="grow"><div class="b">' + r.name + '</div><div class="small muted">' + kindOf(r).t + ' · ' + r.eta + '</div>' + estadoLinea(r) + '</div>' + ic('right', 18) + '</a>');
      r.dishes.forEach(function (d) {
        if ((d.name + ' ' + d.desc + ' ' + (d.ing || '')).toLowerCase().indexOf(q) >= 0) out.push('<a class="list-row" href="#/r/' + r.id + '">' + photo(d.img, 'thumb') + '<div class="grow"><div class="b">' + d.name + '</div><div class="small muted">' + r.short + ' · ' + priceTxt(d.price) + '</div>' + estadoLinea(r) + '</div>' + ic('right', 18) + '</a>');
      });
    });
    var later = pronto().filter(function (p) { return (p.name + ' ' + p.sub + ' ' + p.cats.join(' ')).toLowerCase().indexOf(q) >= 0; });
    later.sort(function (a, b) { return (a.town === myTown() ? 0 : 1) - (b.town === myTown() ? 0 : 1) || voteN(b) - voteN(a); });
    if (later.length && !out.length) return '<div class="small muted mt16">No encontramos “' + esc(ui.q) + '” en Pido y Ido todavía.</div>' + pideCard(later[0]) +
      (later.length > 1 ? '<div class="label" style="margin-top:20px">Otros que aún no están</div><div class="card mt8 pr-list">' + later.slice(1, 8).map(prontoRow).join('') + '</div>' : '') + sugLink(ui.q);
    if (later.length) return (out.length ? '<div class="card mt16" style="padding:4px 14px">' + out.join('') + '</div>' : '<div class="small muted mt16">No encontramos “' + esc(ui.q) + '” en Pido y Ido todavía.</div>') +
      '<div class="label" style="margin-top:20px">Aún no están en Pido y Ido</div><div class="card mt8 pr-list">' + later.slice(0, 8).map(prontoRow).join('') + '</div>' +
      '<div class="small muted mt8">¿Te gusta alguno? Invítalo por WhatsApp: inscribirse es gratis.</div>' + sugLink(ui.q);
    return (out.length ? '<div class="card mt16" style="padding:4px 14px">' + out.join('') + '</div>' : '<div class="empty">No encontramos “' + esc(ui.q) + '”.</div>') + sugLink(ui.q);
  }
  // Tarjeta grande de un negocio que aún no está: «¡Pídelo!»
  function pideCard(p) {
    var n = voteN(p), me = !!myV[p.id], COLS = ['#FF6B2C', '#1F4D3A', '#16B394', '#C9521F'];
    return '<div class="pide-card mt12"><a class="row" style="gap:12px" href="#/negocio/' + p.id + '">' + cover({ kind: p.kind }, 'thumb s44 pr-ph') +
      '<div class="grow" style="min-width:0"><div class="b ellipsis" style="font-size:16px">' + esc(p.name) + '</div><div class="small muted ellipsis">' + esc(p.sub) + ' · ' + esc(p.town) + '</div></div><span class="st gr" style="flex:none">Aún no está</span></a>' +
      (votes.ok && n ? '<div class="row mt12" style="gap:6px"><span class="faces">' + COLS.slice(0, Math.min(4, n)).map(function (c, i) { return '<span style="background:' + c + '">' + 'MJDA'[i] + '</span>'; }).join('') + '</span><span class="small"><b>' + n + ' vecino' + (n === 1 ? '' : 's') + '</b> ya lo ' + (n === 1 ? 'pide' : 'piden') + '</span></div>' : '') +
      '<button class="btn btn-primary btn-block btn-xl mt12" data-a="pidelo" data-v="' + p.id + '">' + ic(me ? 'send' : 'heart', 18, { sw: 2.4 }) + (me ? ' Invitarlo otra vez' : ' ¡Pídelo!') + '</button>' +
      '<div class="xs muted center mt8">' + (me ? 'Ya lo pediste. Entre más lo compartas, más rápido se une.' : 'Tu voto cuenta y le contamos al negocio que lo quieren aquí.') + '</div></div>';
  }
  function scrBuscar() {
    var qq = parse().query;
    if (qq.pide && !ui.q) {
      var top = prontoHere().slice().sort(function (a, b) { return voteN(b) - voteN(a); }), shops = ui.home === 'tiendas';
      top = top.filter(function (p) { return enTiendas(p) === shops; }); loadVotes();
      return '<div class="screen has-tabs">' + topbar('Pide tu ' + (shops ? 'tienda' : 'restaurante'), '/inicio', 'Reto ' + esc(myTown())) + '<label class="search">' + ic('search', 20) + '<input id="q" type="search" placeholder="Busca el negocio que quieres aquí" value="" data-live="q" autocomplete="off"></label><div id="results">' +
        '<div class="small muted mt12">Los más pedidos en ' + esc(myTown()) + '. Tócalo, pídelo y compártelo: cuando se une, sumas para Alcalde.</div>' +
        (top.length ? '<div class="card mt12 pr-list">' + top.slice(0, 15).map(prontoRow).join('') + '</div>' : '') + sugLink('') + '</div></div>' + tabs('cliente', 'buscar');
    }
    return '<div class="screen has-tabs">' + topbar('Buscar') + '<label class="search">' + ic('search', 20) + '<input id="q" type="search" placeholder="Busca empanadas, pizza, arepas…" value="' + esc(ui.q) + '" data-live="q" autocomplete="off"></label><div id="results">' + searchResults() + '</div></div>' + cartBar(true) + tabs('cliente', 'buscar');
  }
  function dishQty(r, d) { if (S.cart.restId !== r.id) return 0; var n = 0; Object.keys(S.cart.items).forEach(function (k) { if (k === d.id || k.indexOf(d.id + '~') === 0) n += g5Key(r, k) ? (S.cart.items[k] ? 1 : 0) : S.cart.items[k] || 0; }); return n; }
  // Línea de «Gramos» (de 5 en 5 g): cuenta como 1 producto, no como 150.
  function g5Key(r, key) { var k = String(key).split('~'), d = pvOf(dishById(r, k[0])) && dishById(r, k[0]); if (!d || k[1] == null || k[1] === '') return false; var c = prodChoices(d)[+k[1]]; return !!c && c.k === '5'; }
  function qtyCtl(r, d) {
    var q = dishQty(r, d);
    if (agotado(d)) return '<div class="qty off"><span class="xs b">Agotado</span></div>';
    if (optsOf(d).length || extrasOf(r, d).length) return '<div class="qty' + (q ? ' has' : '') + '">' + (q ? '<span class="n" style="padding:0 8px">' + q + '</span>' : '') + '<button data-a="dishView" data-r="' + r.id + '" data-d="' + d.id + '" aria-label="Elegir ' + esc(d.name) + '">' + ic('plus', q ? 18 : 20) + '</button></div>';
    return q ? '<div class="qty has"><button data-a="dec" data-r="' + r.id + '" data-d="' + d.id + '" aria-label="Quitar">' + ic('minus', 18) + '</button><span class="n">' + q + '</span><button data-a="add" data-r="' + r.id + '" data-d="' + d.id + '" aria-label="Agregar">' + ic('plus', 18) + '</button></div>'
      : '<div class="qty"><button data-a="add" data-r="' + r.id + '" data-d="' + d.id + '" aria-label="Agregar ' + esc(d.name) + '">' + ic('plus', 20) + '</button></div>';
  }
  function dishAlgLine(d) {
    if (!(S.avoid || []).length) return '';
    var hit = algHit(d);
    if (hit.length) return '<div class="alg-warn mt8">' + ic('alert', 13, { sw: 2.4 }) + ' Contiene ' + esc(listTxt(hit.map(algName)).toLowerCase()) + '</div>';
    return algKnown(d) ? '<div class="alg-ok mt8">' + ic('check', 13, { sw: 2.6 }) + ' Sin tus alérgenos</div>' : '<div class="xs muted mt8">Sin información de alérgenos</div>';
  }
  function dishRow(r, d) {
    return '<div class="dish' + (algHit(d).length ? ' alg-hit' : '') + (agotado(d) ? ' dish-off' : '') + '" id="dish-' + esc(d.id) + '"><button class="grow dish-txt" data-a="dishView" data-r="' + r.id + '" data-d="' + d.id + '">' + (d.top ? '<span class="badge orange" style="margin-bottom:6px">Más pedido</span>' : '') + '<div class="b" style="font-size:15px">' + esc(d.name) + '</div><div class="small muted mt4">' + esc(d.desc || '') + '</div><div class="b mt8">' + priceTxt(d.price) + (optsOf(d).length ? ' <span class="xs muted" style="font-weight:500">· eliges ' + esc(optsOf(d).map(function (g) { return g.t.toLowerCase(); }).join(' y ')) + '</span>' : '') + (agotado(d) ? ' <span class="badge grey">Agotado hoy</span>' : '') + '</div>' + dishAlgLine(d) + '</button>' +
      '<div class="ph" style="width:96px;height:96px"><button class="imgwrap" data-a="dishView" data-r="' + r.id + '" data-d="' + d.id + '" aria-label="Ver foto de ' + esc(d.name) + '">' + (d.img ? '<img src="' + esc(imgSrc(d.img, 240)) + '" alt="" loading="lazy" decoding="async" onerror="this.classList.add(\'broken\')" style="width:100%;height:100%;object-fit:cover">' : '') + (d.img && d.ilus ? '<span class="ilus-mini">Ilustrativa</span>' : '') + '</button>' +
      qtyCtl(r, d) + '</div></div>';
  }
  // Hoja con la foto grande del plato.
  // «¿Le agregas algo?»: los Adicionales del restaurante (queso extra, salsas…) salen al abrir cada plato.
  // Desde 2026-12-15 van DENTRO del plato que estás armando: 3 perros = 3 líneas, cada una con sus adicionales y su nota.
  function extrasOf(r, d) { if (!d || secOf(d) === 'Adicionales') return []; return r.dishes.filter(function (x) { return secOf(x) === 'Adicionales' && !optsOf(x).length; }); }
  function cfgOn(r, d) { return !!d && secOf(d) !== 'Adicionales'; }
  // Lo que estás armando en la hoja: cuántos (qty) y, por cada uno, sus adicionales (x), nota (n) o «Sin adicionales» (none).
  function cfgOf(d) {
    if (!ui.opt || ui.opt.d !== d.id) ui.opt = { d: d.id, sel: optsOf(d).map(function () { return -1; }), qty: 1, u: [] };
    var c = ui.opt; c.qty = Math.max(1, Math.min(10, +c.qty || 1)); c.u = c.u || [];
    while (c.u.length < c.qty) c.u.push({ x: [], n: '', none: false });
    c.u.length = c.qty;
    return c;
  }
  function unitOk(u) { return !!u && (u.none || u.x.length > 0); }
  // Un bloque por cada plato: con 3 perros salen Perro #1, #2 y #3, cada uno con sus adicionales (obligatorio elegir o «Sin adicionales»).
  function unitBlock(r, d, i) {
    var xs = extrasOf(r, d), c = cfgOf(d), u = c.u[i], many = c.qty > 1, ok = unitOk(u);
    var h = many ? '<div class="unit-h"><span class="unit-n">#' + (i + 1) + '</span>' + esc(d.name) + '</div>' : '';
    if (xs.length) {
      h += '<div class="row between" style="gap:8px;align-items:flex-end"><div><div class="t-h3' + (many ? ' mt8' : ' mt16') + '">¿Le agregas algo?</div><div class="xs ' + (ok ? 'muted' : ui.optTry === d.id ? 'req-miss b' : 'orange b') + '">' + (ok ? ic('check', 12) + ' Listo' : 'Obligatorio · elige o marca «Sin adicionales»') + '</div></div>' +
        (many && i > 0 ? '<button class="link small b" style="white-space:nowrap" data-a="xSame" data-r="' + r.id + '" data-p="' + d.id + '" data-i="' + i + '">Igual que el #1</button>' : '') + '</div>';
      if (many) {
        h += '<div class="xchips mt8"><button class="xchip' + (u.none ? ' on' : '') + '" data-a="xNone" data-r="' + r.id + '" data-p="' + d.id + '" data-i="' + i + '">' + (u.none ? ic('check', 13, { sw: 3 }) : '') + 'Sin adicionales</button>' + xs.map(function (x) {
          var on = u.x.indexOf(x.id) >= 0;
          return '<button class="xchip' + (on ? ' on' : '') + '" data-a="xTog" data-r="' + r.id + '" data-d="' + x.id + '" data-p="' + d.id + '" data-i="' + i + '"' + (agotado(x) ? ' disabled' : '') + '>' + (on ? ic('check', 13, { sw: 3 }) : '') + esc(x.name) + (x.price ? ' <span style="font-weight:500;opacity:.75">+' + fmt(x.price) + '</span>' : '') + '</button>';
        }).join('') + '</div>';
      } else {
        h += '<div class="extras mt8"><button class="extra-row xpick' + (u.none ? ' on' : '') + '" data-a="xNone" data-r="' + r.id + '" data-p="' + d.id + '" data-i="0"><span class="grow b">Sin adicionales</span><span class="xchk">' + (u.none ? ic('check', 15, { sw: 3 }) : '') + '</span></button>' + xs.map(function (x) {
          var on = u.x.indexOf(x.id) >= 0, off = agotado(x);
          return '<button class="extra-row xpick' + (on ? ' on' : '') + '" data-a="xTog" data-r="' + r.id + '" data-d="' + x.id + '" data-p="' + d.id + '" data-i="0"' + (off ? ' disabled' : '') + '>' +
            (x.img ? '<img class="extra-ph" src="' + esc(imgSrc(x.img, 120)) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">' : '') +
            '<span class="grow"><span class="b" style="display:block">' + esc(x.name) + '</span><span class="xs muted">' + (off ? 'Agotado hoy' : x.price ? '+ ' + fmt(x.price) : 'Gratis') + '</span></span>' +
            '<span class="xchk">' + (on ? ic('check', 15, { sw: 3 }) : '') + '</span></button>';
        }).join('') + '</div>';
      }
    }
    h += (many ? '' : '<div class="t-h3 mt16">¿Algo especial?</div>') + '<input class="input mt8" maxlength="120" data-nofocus="1" data-m="ui.opt.u.' + i + '.n" value="' + esc(u.n) + '" placeholder="' + (many ? 'Nota para el #' + (i + 1) + ' (opcional): sin cebolla…' : 'Opcional. Ej.: sin cebolla, la salsa aparte') + '">';
    return many ? '<div class="unit-box">' + h + '</div>' : h;
  }
  // Lo que el restaurante contó del plato: ingredientes y alérgenos.
  function dishInfo(d) {
    var h = '', hit = algHit(d);
    if (d.ing) h += '<div class="t-h3 mt16">Ingredientes</div><div class="small mt4" style="line-height:1.5">' + esc(d.ing) + '</div>';
    if (algKnown(d)) {
      h += '<div class="t-h3 mt16">Alérgenos</div>' + (d.alg.length
        ? '<div class="chips mt8">' + d.alg.map(function (k) { return '<span class="alg-chip' + (hit.indexOf(k) >= 0 ? ' hit' : '') + '">' + esc(algName(k)) + '</span>'; }).join('') + '</div>'
        : '<div class="small mt4 alg-ok" style="display:flex">' + ic('check', 14, { sw: 2.6 }) + ' No contiene los alérgenos más comunes</div>');
      if (hit.length) h += '<div class="note red mt8">' + ic('alert', 15) + ' <b>Ojo:</b> contiene ' + esc(listTxt(hit.map(algName)).toLowerCase()) + ', que marcaste en tus alergias.</div>';
    }
    if (h) h += '<div class="xs muted mt8">Información dada por el restaurante. Si tienes una alergia fuerte, confírmalo con ellos antes de pedir.</div>';
    return h;
  }
  function dishSheet(r, d) {
    var q = dishQty(r, d);
    var fts = d.img ? [d.img].concat(Array.isArray(d.fotos) ? d.fotos : []).slice(0, 5) : [];
    return '<div class="dish-big">' + (fts.length > 1 ? '<div class="dish-gal" onscroll="var i=Math.round(this.scrollLeft/this.clientWidth),p=this.parentNode.querySelectorAll(\'.dg-dots i\');for(var k=0;k<p.length;k++)p[k].className=k===i?\'on\':\'\'">' + fts.map(function (u, i) { return '<img src="' + esc(imgSrc(u, 900)) + '" alt="' + esc(d.name) + ' ' + (i + 1) + '" decoding="async"' + (i ? ' loading="lazy"' : '') + ' onerror="this.classList.add(\'broken\')">'; }).join('') + '</div><div class="dg-dots">' + fts.map(function (u, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</div>'
      : d.img ? '<img src="' + esc(imgSrc(d.img, 900)) + '" alt="' + esc(d.name) + '" decoding="async" onerror="this.classList.add(\'broken\')">' : '') + (d.img && d.ilus ? '<span class="ilus-tag">Imagen ilustrativa</span>' : '') + '<button class="icon-btn dish-x" data-a="closeSheet" aria-label="Cerrar">' + ic('x', 20) + '</button></div>' +
      '<div class="mt16">' + (d.top ? '<span class="badge orange" style="margin-bottom:6px">Más pedido</span>' : '') + '<div class="t-h2">' + esc(d.name) + '</div>' + (d.desc ? '<div class="muted mt4">' + esc(d.desc) + '</div>' : '') + '<div class="num mt8" style="font-size:20px">' + priceTxt(d.price) + '</div>' + (gastosDishTxt(r, d) ? '<div class="xs muted mt4">' + gastosDishTxt(r, d) + '</div>' : '') + '</div>' + dishInfo(d) +
      (agotado(d) ? '<div class="note amber mt12">Se acabó por hoy. Mañana vuelve a estar.</div>' : '') +
      (q && !(ui.opt && ui.opt.edit && ui.opt.d === d.id) ? '<div class="note green mt12 row between"><span>Ya tienes <b>' + q + '</b> en tu carrito' + (cfgOn(r, d) && extrasOf(r, d).length ? '. Este va aparte, con lo que elijas aquí.' : '') + '</span>' + (cfgOn(r, d) ? '<a class="link b" href="#/confirmar">Ver carrito</a>' : '<button class="link b" data-a="dishSheetDec" data-r="' + r.id + '" data-d="' + d.id + '">Quitar 1</button>') + '</div>' : '') +
      (cfgOn(r, d) ? optSheet(r, d) :
      '<button class="btn btn-primary btn-block btn-xl mt16" data-a="dishSheetAdd" data-r="' + r.id + '" data-d="' + d.id + '"' + (agotado(d) ? ' disabled' : '') + '>' + ic('plus', 18) + (agotado(d) ? ' Agotado hoy' : (q ? ' Agregar otro · ' : ' Agregar · ') + priceTxt(d.price)) + '</button>');
  }
  function scrMenu(id, query) {
    var r = R(id);
    if (ONLINE && !r.id) return ui.synced ? '<div class="screen">' + topbar('Restaurante', '/inicio') + '<div class="empty">No encontramos este restaurante.</div></div>' : scrLoading('Restaurante');
    if (query && query.p) { S.ref = { slug: query.p, restId: id, at: now() }; save(); }
    // Negocio de otro municipio: su menú se trae al abrirlo.
    if (ONLINE && r.lite) { if (ui.liteAsk !== id) { ui.liteAsk = id; setTimeout(function () { sync(true); }, 0); } return scrLoading(r.short || r.name || 'Restaurante'); }
    if (isShop(r)) return scrShop(r);
    if (isCatalog(r)) return scrTienda(r);
    var open = abierto(r);
    var mode = S.cart.restId === r.id ? S.cart.mode : 'dom';
    var h = '<div class="screen flush' + (cartCount() ? ' has-cta' : '') + '"><div class="hero">' + photo(r.img, '', 'height:232px;width:100%') +
      '<a class="icon-btn back" href="#/inicio" aria-label="Volver">' + ic('back', 22) + '</a>' + favBtn(r) + '<button class="icon-btn share-btn" data-a="shareRest" data-r="' + r.id + '" aria-label="Compartir">' + ic('share', 19) + '</button></div>' +
      '<div class="card raised info-card">' + (r.logo ? '<div class="info-logo">' + photo(r.logo, '', 'width:100%;height:100%', 200) + '</div>' : '') + '<h1 class="t-title" style="font-size:24px">' + r.name + '</h1><div class="small muted mt4"><span style="color:var(--orange)">★</span> ' + ratingTxt(r) + ' · ' + etaDe(r) + ' · Mín. ' + fmt(r.min) + '</div>' +
      (promoOn(r) ? '<div class="promo-note mt12">' + ic('gift', 16, { sw: 2.2 }) + '<span><b>' + esc(promoTxt(r, true)) + '</b> ' + esc(promoTxt(r).slice(promoTxt(r, true).length)) + '</span></div>' : '') +
      histPill(r) +
      (extraMin(r) && abierto(r) ? '<div class="xs muted mt8">' + ic('clock', 12) + ' Hoy tienen mucho trabajo: tardan un poco más de lo normal.</div>' : '') +
      (S.cart.addTo && S.cart.restId === r.id ? '<div class="add-banner mt12">' + ic('plus', 18, { sw: 2.6 }) + '<span class="grow"><b>Agregando a tu pedido #' + esc(S.cart.addTo) + '</b><span class="xs" style="display:block">Lo que elijas se suma al mismo pedido.</span></span><button class="link b small" data-a="addQuit">Cancelar</button></div>' : '<div class="seg mt12"><button class="' + (mode === 'dom' ? 'on' : '') + '" data-a="mode" data-v="dom" data-r="' + r.id + '">Domicilio · ' + (r.fee ? fmt(r.fee) : 'gratis') + '</button><button class="' + (mode === 'rec' ? 'on' : '') + '" data-a="mode" data-v="rec" data-r="' + r.id + '">Recoger · ' + pickupDe(r) + '</button></div>') +
      horarioLine(r) +
      (open ? '' : '<div class="note amber mt12"><b>' + punto(estadoTxt(r)) + '</b> ' + (progOn() ? 'Puedes pedir y programarlo para más tarde.' : 'Puedes mirar el menú, pero no recibe pedidos.') + '</div>') +
      (S.ref && S.ref.restId === r.id ? '<div class="note green mt12">Llegaste con el enlace de un vecino que recomienda este restaurante.</div>' : '') +
      '</div>';
    var secs = menuSecs(r.dishes), av = S.avoid || [];
    if (av.length || r.dishes.some(algKnown)) h += '<div class="pad"><button class="alg-btn mt12' + (av.length ? ' on' : '') + '" data-a="avoidForm">' + ic('alert', 16) + '<span class="grow">' + (av.length ? 'Tus alergias: <b>' + esc(listTxt(av.map(algName)).toLowerCase()) + '</b>' : '¿Tienes alguna alergia? Márcala y te avisamos') + '</span>' + ic('right', 16) + '</button></div>';
    // Bebidas siempre a la vista (2026-12-12): botón fijo a la izquierda, aunque la sección quede al final de la fila.
    var bevK = -1; secs.forEach(function (x, k) { if (x.t === secTxt('Bebidas')) bevK = k; });
    if (secs.length > 1) h += '<div class="sec-tabs row" id="secTabs" style="gap:8px">' + (bevK > 0 ? '<button class="bev-pin" data-a="secGo" data-v="' + bevK + '">' + ic('cup', 16, { sw: 2.2 }) + 'Bebidas</button>' : '') + '<div class="chips scroll grow" style="min-width:0">' + secs.map(function (x, k) { return k === bevK && bevK > 0 ? '' : '<button class="chip sm' + (k === 0 ? ' on' : '') + '" data-a="secGo" data-v="' + k + '">' + esc(x.t) + ' <span class="sec-n">' + x.list.length + '</span></button>'; }).join('') + '</div></div>';
    h += '<div class="pad">';
    h += secs.map(function (x, k) {
      return '<div class="sec-block" id="sec' + k + '"><div class="t-h2 mt20">' + (secs.length > 1 ? esc(x.t) : 'Menú') + '</div><div class="mt12">' + x.list.map(function (d) { return dishRow(r, d); }).join('') + '</div></div>';
    }).join('');
    h += '<div>';
    if (!r.dishes.length) h += '<div class="empty">Este restaurante aún no tiene menú.</div>';
    h += '</div>' + reviewsBlock(r) + '<div class="small muted mt16 center">' + esc(r.address) + '</div></div></div>';
    return h + cartBar(false);
  }
  // Shop page: no menu, the customer writes a list and/or adds a photo. The shop sets the price when it accepts.
  function wishUrl(path, asRest) {
    if (!path) return '';
    if (/^data:/.test(path)) return path;
    if (ui.wishPrev && ui.wishPrev.path === path) return ui.wishPrev.url;
    if (!ONLINE || !CLOUD.listUrl) return '';
    var c = (ui.signed = ui.signed || {})[path];
    if (c && c.exp > now()) return c.url;
    if (!c || !c.busy) {
      ui.signed[path] = { busy: true, exp: 0 };
      CLOUD.listUrl(path, asRest).then(function (u) { ui.signed[path] = { url: u, exp: now() + 50 * 60000 }; safeRender(); },
        function () { ui.signed[path] = { url: '', exp: now() + 60000 }; });
    }
    return '';
  }
  function wishPic(o, asRest) {
    var u = wishUrl(o.wishImg, asRest), link = u && !/^data:/.test(u);
    return '<a class="wish-pic"' + (link ? ' href="' + esc(u) + '" target="_blank" rel="noopener"' : '') + ' aria-label="Foto de la lista">' + (u ? '<img src="' + esc(u) + '" alt="">' : ic('camera', 22)) + '</a>';
  }
  function scrShop(r) {
    var open = abierto(r), k = kindOf(r), mine = S.cart.restId === r.id;
    var mode = mine ? S.cart.mode : 'dom';
    var other = S.cart.restId && !mine && cartCount() ? R(S.cart.restId) : null;
    var wish = mine ? (S.cart.wish || '') : '', img = mine ? S.cart.wishImg : '';
    var prev = img ? wishUrl(img, false) : '';
    var h = '<div class="screen flush has-cta"><div class="hero">' + cover(r, '', 'height:232px;width:100%') +
      '<a class="icon-btn back" href="#/inicio" aria-label="Volver">' + ic('back', 22) + '</a>' + favBtn(r) + '<button class="icon-btn share-btn" data-a="shareRest" data-r="' + r.id + '" aria-label="Compartir">' + ic('share', 19) + '</button></div>' +
      '<div class="card raised info-card"><span class="badge green">' + ic(k.icon, 13, { sw: 2.4 }) + ' ' + k.t + '</span><h1 class="t-title mt8" style="font-size:24px">' + esc(r.name) + '</h1><div class="small muted mt4"><span style="color:var(--orange)">★</span> ' + ratingTxt(r) + ' · ' + r.eta + (r.sub ? ' · ' + esc(r.sub) : '') + '</div>' +
      '<div class="seg mt12"><button class="' + (mode === 'dom' ? 'on' : '') + '" data-a="mode" data-v="dom" data-r="' + r.id + '">Domicilio · ' + (r.fee ? fmt(r.fee) : 'gratis') + '</button><button class="' + (mode === 'rec' ? 'on' : '') + '" data-a="mode" data-v="rec" data-r="' + r.id + '">Recoger · ' + pickupDe(r) + '</button></div>' +
      horarioLine(r) +
      (open ? '' : '<div class="note amber mt12"><b>' + punto(estadoTxt(r)) + '</b> ' + (progOn() ? 'Puedes enviar tu lista y programarla para más tarde.' : 'No recibe pedidos en este momento.') + '</div>') +
      (S.ref && S.ref.restId === r.id ? '<div class="note green mt12">Llegaste con el enlace de un vecino que recomienda esta tienda.</div>' : '') +
      '</div><div class="pad"><div class="card mt20"><div class="row" style="gap:12px"><span class="pi">' + ic('list', 18) + '</span><div class="grow"><div class="t-h3">¿Qué necesitas?</div><div class="small muted">Escribe tu pedido, una cosa por línea.</div></div></div>' +
      (other ? '<div class="note amber mt12">Tienes un carrito de <b>' + esc(other.short) + '</b>. Si escribes aquí, ese carrito se vacía.</div>' : '') +
      '<textarea class="input wish-in mt12" id="wish" rows="6" data-wish="' + r.id + '" placeholder="' + esc(k.ph || '') + '">' + esc(wish) + '</textarea>' +
      (img ? '<div class="wish-att mt12">' + (prev ? '<img src="' + esc(prev) + '" alt="">' : '<span class="pi">' + ic('check', 18) + '</span>') + '<div class="grow"><div class="b">Foto adjunta</div><div class="xs muted">' + esc(r.short) + ' la ve con tu pedido.</div></div><button class="icon-btn" style="width:40px;height:40px;box-shadow:none;background:var(--track)" data-a="wishImgDel" aria-label="Quitar foto">' + ic('x', 18) + '</button></div>'
        : '<label class="photo-up mt12" style="width:100%">' + ic(ui.upBusy ? 'refresh' : 'camera', 18) + (ui.upBusy ? 'Subiendo foto…' : k.id === 'drogueria' ? 'Foto de tu lista o fórmula' : 'Agregar una foto (opcional)') + '<input type="file" accept="image/*" data-file="wish" data-r="' + r.id + '"></label>') +
      (k.hint ? '<div class="note soft mt12">' + k.hint + '</div>' : '') + '</div>' +
      '<div class="how mt16">' + [['list', 'Escribes tu lista'], ['check', esc(r.short) + ' te confirma el precio'], ['wallet', 'Pagas al recibir']].map(function (x, i) {
        return '<div class="how-step"><span class="how-n">' + ic(x[0], 16, { sw: 2.2 }) + '</span><span class="small">' + x[1] + '</span></div>';
      }).join('') + '</div>' +
      '<div class="small muted mt16 center">' + esc(r.address) + '</div></div><div id="cbar">' + cartBar(false) + '</div></div>';
    return h;
  }
  // ---------- Productos por peso o por unidad (2026-12-15): pollería, carnicería, fruver ----------
  // Estos negocios venden PRODUCTOS, no un menú. Cada producto es un plato de r.dishes con d.pv:
  //   d.pv = {kg: precio por kilo, med: ['kg', 'lb', '250'] (lo que ofrece por peso), und: precio por unidad, ul: qué es una unidad}
  // Al guardar se arma d.opts = [{t: 'Cantidad', ch: [{n: '1 kg', p}, {n: '1 libra', p}, …]}] y d.price = el más barato,
  // así el servidor (place_order) calcula el precio como siempre: precio + opción × cantidad. Ver supabase/052-productos.sql.
  function isCatalog(r) { return !!r && CAT_KINDS.indexOf(r.kind) >= 0; }
  // En Inicio van con las tiendas (no con la comida).
  function enTiendas(r) { return isShop(r) || isCatalog(r); }
  function pvOf(d) { return d && d.pv && typeof d.pv === 'object' ? d.pv : null; }
  function red50(n) { return Math.max(50, Math.round(n / 50) * 50); }
  function medPrecio(kg, m) { return m === 'kg' ? kg : m === '5' ? Math.max(1, Math.round(kg / 200)) : red50(kg * (m === 'lb' ? 500 : 250) / 1000); }
  // Las cantidades que el cliente puede elegir, en orden: [{k, n, g (gramos o 0), p (precio)}].
  function prodChoices(d) {
    var pv = pvOf(d) || {}, out = [];
    if (+pv.kg) MED.forEach(function (m) { if ((pv.med || ['kg', 'lb']).indexOf(m[0]) >= 0) out.push({ k: m[0], n: m[1], g: m[2], p: medPrecio(+pv.kg, m[0]) }); });
    if (+pv.und) out.push({ k: 'und', n: '1 unidad', g: 0, p: +pv.und });
    // El precio de verdad es el guardado en d.opts / d.price (el mismo que usa el servidor).
    var g = optsOf(d)[0];
    if (g && g.ch.length === out.length) out.forEach(function (c, i) { c.p = (+d.price || 0) + (+g.ch[i].p || 0); });
    else if (out.length === 1) out[0].p = +d.price || out[0].p;
    return out;
  }
  function prodBuild(pv) {
    var ch = prodChoices({ pv: pv });
    if (!ch.length) return null;
    var min = Math.min.apply(null, ch.map(function (c) { return c.p; }));
    return { price: min, opts: ch.length > 1 ? [{ t: 'Cantidad', ch: ch.map(function (c) { return { n: c.n, p: c.p - min }; }) }] : [] };
  }
  function kgTxt(g) { return g >= 1000 ? String(Math.round(g / 100) / 10).replace('.', ',') + ' kg' : g + ' g'; }
  function cantTxt(c, q) {
    if (!c) return String(q);
    if (c.k === '5') return kgTxt(q * 5);
    if (c.k === 'und') return q + (q === 1 ? ' unidad' : ' unidades');
    if (c.k === 'lb') return q + (q === 1 ? ' libra' : ' libras') + (q > 1 ? ' (' + kgTxt(q * 500) + ')' : '');
    return kgTxt(q * c.g);
  }
  // Precio grande de la tarjeta: «$18.000 / kg» y abajo «$9.000 / libra» (o la unidad).
  function prodPrecio(d) {
    var ch = prodChoices(d), kg = ch.filter(function (c) { return c.k === 'kg'; })[0], lb = ch.filter(function (c) { return c.k === 'lb'; })[0], u = ch.filter(function (c) { return c.k === 'und'; })[0], q = ch.filter(function (c) { return c.k === '250'; })[0];
    var big = kg ? [kg.p, 'kg'] : lb ? [lb.p, 'libra'] : u ? [u.p, 'und.'] : q ? [q.p, '250 g'] : [+d.price || 0, ''];
    var small = kg && lb ? fmt(lb.p) + ' / libra' : (kg || lb) && u ? 'o ' + fmt(u.p) + ' la unidad' : '';
    return { big: big, small: small };
  }
  function prodSecs(r) {
    var base = (PROD_SECS[r.kind] || []).map(function (x) { return x[0]; }), out = [];
    (r.dishes || []).forEach(function (d) { var s = String(d.sec || '').trim() || 'Otros'; if (out.indexOf(s) < 0) out.push(s); });
    out.sort(function (a, b) { var ia = base.indexOf(a), ib = base.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    return out.map(function (s) { return { t: s, e: PROD_EMO[s] || '🛒', list: r.dishes.filter(function (d) { return (String(d.sec || '').trim() || 'Otros') === s; }) }; });
  }
  function prodCard(r, d) {
    var q = dishQty(r, d), pr = prodPrecio(d), off = agotado(d);
    return '<div class="pcard' + (off ? ' off' : '') + '" data-n="' + esc(normTxt(d.name + ' ' + (d.desc || ''))) + '"><button class="pc-img" data-a="dishView" data-r="' + r.id + '" data-d="' + esc(d.id) + '" aria-label="Ver ' + esc(d.name) + '">' +
      (d.img ? '<img src="' + esc(imgSrc(d.img, 360)) + '" alt="" loading="lazy" decoding="async" onerror="this.classList.add(\'broken\')"><span class="pc-emo pc-fb">' + (PROD_EMO[d.sec] || '🛒') + '</span>' : '<span class="pc-emo">' + (PROD_EMO[d.sec] || '🛒') + '</span>') +
      (q ? '<span class="pc-n">' + q + '</span>' : '') + (off ? '<span class="pc-off">Agotado hoy</span>' : '') + '</button>' +
      '<button class="pc-txt" data-a="dishView" data-r="' + r.id + '" data-d="' + esc(d.id) + '"><span class="pc-name">' + esc(d.name) + '</span>' + (d.desc ? '<span class="pc-desc">' + esc(d.desc) + '</span>' : '') +
      '<span class="pc-price"><b>' + fmt(pr.big[0]) + '</b>' + (pr.big[1] ? ' / ' + pr.big[1] : '') + '</span>' + (pr.small ? '<span class="pc-sub">' + pr.small + '</span>' : '') + '</button>' +
      '<button class="pc-add" data-a="dishView" data-r="' + r.id + '" data-d="' + esc(d.id) + '" aria-label="Agregar ' + esc(d.name) + '"' + (off ? ' disabled' : '') + '>' + ic('cart', 18, { sw: 2.2 }) + '</button></div>';
  }
  // Página del negocio con productos: foto, buscador, categorías con emoji y tarjetas en 2 columnas.
  function scrTienda(r) {
    var open = abierto(r), k = kindOf(r), mine = S.cart.restId === r.id, mode = mine ? S.cart.mode : 'dom', secs = prodSecs(r);
    var h = '<div class="screen flush' + (cartCount() ? ' has-cta' : '') + '"><div class="hero">' + cover(r, '', 'height:200px;width:100%') +
      '<a class="icon-btn back" href="#/inicio" aria-label="Volver">' + ic('back', 22) + '</a>' + favBtn(r) + '<button class="icon-btn share-btn" data-a="shareRest" data-r="' + r.id + '" aria-label="Compartir">' + ic('share', 19) + '</button></div>' +
      '<div class="card raised info-card">' + (r.logo ? '<div class="info-logo">' + photo(r.logo, '', 'width:100%;height:100%', 200) + '</div>' : '') +
      '<span class="badge green">' + ic(k.icon, 13, { sw: 2.4 }) + ' ' + esc(k.t) + '</span><h1 class="t-title mt8" style="font-size:24px">' + esc(r.name) + '</h1>' +
      '<div class="tienda-st mt8"><span class="st-pill ' + (open ? 'on' : 'off') + '">' + (open ? 'Abierto' : 'Cerrado') + '</span><span class="small muted"><span style="color:var(--orange)">★</span> ' + ratingTxt(r) + ' · ' + etaDe(r) + '</span></div>' +
      (r.sub ? '<div class="small muted mt8">' + esc(r.sub) + '</div>' : '') +
      '<div class="seg mt12"><button class="' + (mode === 'dom' ? 'on' : '') + '" data-a="mode" data-v="dom" data-r="' + r.id + '">Domicilio · ' + (r.fee ? fmt(r.fee) : 'gratis') + '</button><button class="' + (mode === 'rec' ? 'on' : '') + '" data-a="mode" data-v="rec" data-r="' + r.id + '">Recoger · ' + pickupDe(r) + '</button></div>' +
      horarioLine(r) +
      (open ? '' : '<div class="note amber mt12"><b>' + punto(estadoTxt(r)) + '</b> ' + (progOn() ? 'Puedes pedir y programarlo para más tarde.' : 'Puedes mirar los productos, pero no recibe pedidos.') + '</div>') +
      (S.ref && S.ref.restId === r.id ? '<div class="note green mt12">Llegaste con el enlace de un vecino que recomienda esta tienda.</div>' : '') + '</div>';
    if (r.dishes.length) {
      h += '<div class="pad"><label class="t-search mt16">' + ic('search', 18) + '<input type="search" placeholder="Buscar productos…" aria-label="Buscar productos" oninput="PYI_tq(this.value)"></label></div>';
      if (secs.length > 1) h += '<div class="sec-tabs" id="secTabs"><div class="chips scroll emo-chips">' + secs.map(function (x, i) { return '<button class="chip' + (i === 0 ? ' on' : '') + '" data-a="secGo" data-v="' + i + '"><em>' + x.e + '</em>' + esc(x.t) + '</button>'; }).join('') + '</div></div>';
      h += '<div class="pad">' + secs.map(function (x, i) {
        return '<div class="sec-block" id="sec' + i + '"><div class="t-h2 mt20">' + esc(x.t) + '</div><div class="pgrid mt12">' + x.list.map(function (d) { return prodCard(r, d); }).join('') + '</div></div>';
      }).join('') + '<div class="empty t-none" hidden>No encontramos ese producto. Escríbelo en la nota de tu pedido y ' + esc(r.short) + ' te dice si lo tiene.</div>' +
        '<div class="note soft mt16 row" style="gap:8px">' + ic('edit', 16) + '<span>¿Buscas algo que no está? Escríbelo en la nota del pedido.</span></div>';
    } else h += '<div class="pad"><div class="empty">' + esc(r.short) + ' todavía no subió sus productos.</div>';
    h += reviewsBlock(r) + '<div class="small muted mt16 center">' + esc(r.address || '') + '</div></div></div>';
    return h + cartBar(false);
  }
  // Buscador de la página de productos: solo esconde tarjetas (no vuelve a dibujar, así el teclado no se cierra).
  window.PYI_tq = function (v) {
    var q = normTxt(v).trim(), any = false;
    document.querySelectorAll('.sec-block').forEach(function (b) {
      var vis = 0; b.querySelectorAll('.pcard').forEach(function (c) { var on = !q || c.getAttribute('data-n').indexOf(q) >= 0; c.hidden = !on; if (on) vis++; });
      b.hidden = !vis; if (vis) any = true;
    });
    var t = document.getElementById('secTabs'); if (t) t.hidden = !!q;
    var e = document.querySelector('.t-none'); if (e) e.hidden = any;
  };
  window.PYI_g = function (v) {
    var s = ui.pq; if (!s) return;
    var r = R(S.cart.restId && dishById(R(S.cart.restId), s.d) ? S.cart.restId : ui.pqR), d = r && dishById(r, s.d); if (!d) return;
    s.q = Math.round((+String(v).replace(/\D/g, '') || 0) / 5); pqOf(d); setTimeout(function () { sheetKeep(prodSheet(r, d)); }, 0);
  };
  // Hoja del producto: foto grande, precio por kg, «Selecciona la cantidad», − y +, total y «Agregar al carrito».
  function pqOf(d) {
    var ch = prodChoices(d);
    if (!ui.pq || ui.pq.d !== d.id) ui.pq = { d: d.id, c: 0, q: 1 };
    ui.pq.c = Math.min(Math.max(0, ui.pq.c), Math.max(0, ch.length - 1));
    var g5 = ch[ui.pq.c] && ch[ui.pq.c].k === '5';
    ui.pq.q = Math.max(g5 ? 2 : 1, Math.min(g5 ? G_MAX : 50, Math.round(ui.pq.q)));
    return ui.pq;
  }
  function prodSheet(r, d) {
    var ch = prodChoices(d), s = pqOf(d), c = ch[s.c], pr = prodPrecio(d), inCart = dishQty(r, d), off = agotado(d), pv = pvOf(d) || {};
    var total = (c ? c.p : +d.price || 0) * s.q;
    return '<div class="dish-big">' + (d.img ? '<span class="pc-emo big">' + (PROD_EMO[d.sec] || '🛒') + '</span><img src="' + esc(imgSrc(d.img, 900)) + '" alt="' + esc(d.name) + '" decoding="async" style="position:relative" onerror="this.classList.add(\'broken\')">' : '<span class="pc-emo big">' + (PROD_EMO[d.sec] || '🛒') + '</span>') + (d.img && d.ilus ? '<span class="ilus-tag">Imagen ilustrativa</span>' : '') + '<button class="icon-btn dish-x" data-a="closeSheet" aria-label="Cerrar">' + ic('x', 20) + '</button></div>' +
      '<div class="mt16"><div class="t-h2">' + esc(d.name) + '</div>' + (d.desc ? '<div class="muted mt4">' + esc(d.desc) + '</div>' : '') +
      '<div class="p-big mt8"><b>' + fmt(pr.big[0]) + '</b>' + (pr.big[1] ? ' / ' + pr.big[1] : '') + '</div>' + (pr.small ? '<div class="muted">' + pr.small + '</div>' : '') +
      (pv.und && pv.ul ? '<div class="xs muted mt4">1 unidad = ' + esc(pv.ul) + '</div>' : '') + '</div>' +
      (off ? '<div class="note amber mt12">Se acabó por hoy. Mañana vuelve a estar.</div>' :
      (ch.length > 1 ? '<div class="t-h3 mt16">Selecciona la cantidad</div><div class="cant-chips mt8">' + ch.map(function (x, i) {
        return '<button class="' + (i === s.c ? 'on' : '') + '" data-a="pqPick" data-r="' + r.id + '" data-d="' + esc(d.id) + '" data-v="' + i + '">' + (x.k === 'lb' ? 'Libra<small>500 g</small>' : x.k === 'und' ? 'Unidad' : x.k === 'kg' ? 'Kg' : x.k === '5' ? 'Gramos<small>tú eliges</small>' : '250 g') + '</button>';
      }).join('') + '</div>' : '') +
      (c && c.k === '5' ? '<div class="p-step mt16"><button data-a="pqQty" data-r="' + r.id + '" data-d="' + esc(d.id) + '" data-v="-10" aria-label="50 g menos"' + (s.q <= 10 ? ' disabled' : '') + '>' + ic('minus', 20) + '</button><label class="g-in"><input inputmode="numeric" value="' + s.q * 5 + '" aria-label="Gramos" onchange="PYI_g(this.value)"><span>g</span></label><button data-a="pqQty" data-r="' + r.id + '" data-d="' + esc(d.id) + '" data-v="10" aria-label="50 g más">' + ic('plus', 20) + '</button></div>' +
        '<div class="chips mt8" style="justify-content:center">' + [100, 200, 300, 750].map(function (g) { return '<button class="chip sm' + (s.q * 5 === g ? ' on' : '') + '" data-a="pqG" data-r="' + r.id + '" data-d="' + esc(d.id) + '" data-v="' + g + '">' + g + ' g</button>'; }).join('') + '</div>' +
        '<div class="xs muted center mt8">Escribe los gramos que quieras (de 5 en 5) o usa − y +.</div>' :
      '<div class="p-step mt16"><button data-a="pqQty" data-r="' + r.id + '" data-d="' + esc(d.id) + '" data-v="-1" aria-label="Menos"' + (s.q < 2 ? ' disabled' : '') + '>' + ic('minus', 20) + '</button><span>' + esc(cantTxt(c, s.q)) + '</span><button data-a="pqQty" data-r="' + r.id + '" data-d="' + esc(d.id) + '" data-v="1" aria-label="Más">' + ic('plus', 20) + '</button></div>') +
      (c && c.k !== 'und' && c.k !== '5' ? '<div class="xs muted center mt8">' + fmt(c.p) + ' cada ' + (c.k === 'kg' ? 'kilo' : c.k === 'lb' ? 'libra' : '250 g') + '</div>' : '') +
      '<div class="p-total mt16">' + ic('basket', 20) + '<span class="grow">Total</span><b>' + fmt(total) + '</b></div>' +
      (inCart ? '<div class="note green mt12 row between"><span>Ya tienes <b>' + inCart + '</b> de este producto en tu carrito.</span><a class="link b" href="#/confirmar">Ver carrito</a></div>' : '') +
      '<button class="btn btn-primary btn-block btn-xl mt16" data-a="pqAdd" data-r="' + r.id + '" data-d="' + esc(d.id) + '">' + ic('cart', 18) + ' Agregar al carrito</button>' +
      '<div class="xs muted center mt8">Pagas el precio que ves aquí. El peso puede variar un poco.</div>');
  }
  // ---------- Dueño: sus productos (pollería, carnicería, fruver) ----------
  var PROD_PH = { polleria: ['Pechuga de pollo', 'Sin hueso, fresca'], carniceria: ['Carne molida', 'De res, molida dos veces'], fruver: ['Tomate chonto', 'Maduro, para ensalada'] };
  function prodAdmin(r) {
    var n = r.dishes.length, secs = prodSecs(r);
    return '<div class="row between mt24" id="rmMenu"><h2 class="t-h2">Tus productos</h2><span class="small muted">' + n + (n === 1 ? ' producto' : ' productos') + '</span></div>' +
      (n < MIN_DISHES ? '<div class="note amber mt8 small">Agrega mínimo ' + MIN_DISHES + ' productos para salir en la app.</div>' : '') +
      '<div class="xs muted mt4">Pones el precio por kilo y la app calcula la libra y los 250 g. También puedes vender por unidad (un pollo entero, una cubeta de huevos).</div>' +
      bpBtn(r) +
      (n ? secs.map(function (x) {
        return '<div class="menu-sec-h">' + x.e + ' ' + esc(x.t) + ' <span class="muted">' + x.list.length + '</span></div><div class="card" style="padding:4px 14px">' + x.list.map(function (d) {
          var pr = prodPrecio(d);
          return '<div class="list-row">' + photo(d.img, 'thumb') + '<div class="grow"><div class="b ellipsis">' + esc(d.name) + '</div><div class="small ellipsis"><b>' + fmt(pr.big[0]) + '</b>' + (pr.big[1] ? ' / ' + pr.big[1] : '') + (pr.small ? ' <span class="muted">· ' + pr.small + '</span>' : '') + '</div>' +
            '<div class="row mt4" style="gap:8px"><button class="sec-pill' + (agotado(d) ? ' off' : '') + '" data-a="agotadoSet" data-v="' + esc(d.id) + '">' + (agotado(d) ? 'Agotado hoy' : 'Hay hoy') + '</button></div></div>' +
            '<button class="icon-btn" style="width:40px;height:40px;box-shadow:none;background:var(--track);margin-right:6px" data-a="dishForm" data-v="' + esc(d.id) + '" aria-label="Editar ' + esc(d.name) + '">' + ic('edit', 17) + '</button>' +
            '<button class="icon-btn" style="width:40px;height:40px;box-shadow:none;background:var(--track)" data-a="dishDel" data-v="' + esc(d.id) + '" aria-label="Quitar">' + ic('x', 18) + '</button></div>';
        }).join('') + '</div>';
      }).join('') : '<div class="card mt12"><div class="empty" style="padding:22px 8px"><div class="ic">' + ic('basket', 24) + '</div>Aún no hay productos. Agrega el primero: con foto y precio se vende más.</div></div>') +
      '<button class="dashed-btn mt12" data-a="dishForm">' + ic('plus', 18) + ' Agregar un producto</button>';
  }
  function prodSecChips() {
    var r = R(S.restId), p = ui.prod, list = (PROD_SECS[r.kind] || []).map(function (x) { return x[0]; });
    (r.dishes || []).concat([{ sec: p.sec }]).forEach(function (d) { var s = String(d.sec || '').trim(); if (s && list.indexOf(s) < 0) list.push(s); });
    return list.map(function (s) { return '<button class="chip sm' + (s === p.sec ? ' on' : '') + '" data-a="prodSec" data-v="' + esc(s) + '">' + (PROD_EMO[s] || '🛒') + ' ' + esc(s) + '</button>'; }).join('') +
      '<button class="chip sm chip-new" data-a="prodSecNew">' + ic('plus', 12, { sw: 3 }) + 'Otra</button>';
  }
  function prodHow() {
    var p = ui.prod, peso = p.how !== 'und', und = p.how !== 'peso', kg = +String(p.kg || '').replace(/\D/g, '');
    return '<div class="seg mt8">' + [['peso', 'Por peso'], ['und', 'Por unidad'], ['dos', 'Peso y unidad']].map(function (x) { return '<button class="' + (p.how === x[0] ? 'on' : '') + '" data-a="prodHowSet" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (peso ? '<label class="label mt12" for="pkg">Precio por kilo' + REQ + '</label><input class="input" id="pkg" inputmode="numeric" placeholder="18000" value="' + esc(p.kg || '') + '" oninput="PYI_pkg(this.value)">' +
        '<div class="xs muted mt4" id="pkgHint">' + pkgHint(kg) + '</div>' +
        '<div class="label mt12">El cliente puede pedir</div><div class="chips">' + MED.map(function (m) { var on = p.med.indexOf(m[0]) >= 0; return '<button class="chip sm' + (on ? ' on' : '') + '" data-a="prodMed" data-v="' + m[0] + '">' + (on ? ic('check', 12, { sw: 3 }) : '') + (m[0] === 'kg' ? 'Kilo' : m[0] === 'lb' ? 'Libra (500 g)' : m[0] === '5' ? 'Gramos (el cliente elige)' : '250 g') + '</button>'; }).join('') + '</div>' : '') +
      (und ? '<label class="label mt12" for="pund">Precio por unidad' + REQ + '</label><input class="input" id="pund" inputmode="numeric" placeholder="25000" value="' + esc(p.und || '') + '">' +
        '<label class="label mt12" for="pul">¿Qué es 1 unidad? (opcional)</label><input class="input" id="pul" maxlength="40" placeholder="Ej.: pollo entero de 2 kg aprox." value="' + esc(p.ul || '') + '">' : '');
  }
  function pkgHint(kg) { return kg >= 500 ? 'Libra (500 g): <b>' + fmt(medPrecio(kg, 'lb')) + '</b> · 250 g: <b>' + fmt(medPrecio(kg, '250')) + '</b> · 100 g: <b>' + fmt(medPrecio(kg, '5') * 20) + '</b>' : 'La libra y los 250 g se calculan solos.'; }
  window.PYI_pkg = function (v) { if (ui.prod) ui.prod.kg = v; var e = document.getElementById('pkgHint'); if (e) e.innerHTML = pkgHint(+String(v).replace(/\D/g, '')); };
  function prodSync() { var p = ui.prod; if (!p) return; ['pkg', 'pund', 'pul', 'dn', 'dd'].forEach(function (id) { var e = document.getElementById(id); if (e) p[{ pkg: 'kg', pund: 'und', pul: 'ul', dn: 'name', dd: 'desc' }[id]] = e.value; }); }
  function prodForm(d) {
    var r = R(S.restId), pv = pvOf(d) || {}, ph = PROD_PH[r.kind] || PROD_PH.polleria;
    ui.prod = { id: d.id || '', sec: d.sec || ((PROD_SECS[r.kind] || [])[0] || ['Otros'])[0], how: pv.kg && pv.und ? 'dos' : pv.und ? 'und' : 'peso', kg: pv.kg ? String(pv.kg) : '', und: pv.und ? String(pv.und) : '', ul: pv.ul || '', med: (pv.med || ['kg', 'lb', '5']).slice(), name: d.name || '', desc: d.desc || '' };
    ui.dish = { id: d.id || '', img: d.img || '', fotos: Array.isArray(d.fotos) ? d.fotos.slice(0, FOTOS_MAS) : [], ilus: !!d.ilus, sec: ui.prod.sec, alg: [], opts: [] };
    sheet(prodFormHtml(ph));
  }
  function prodFormHtml(ph) {
    var p = ui.prod; ph = ph || PROD_PH[R(S.restId).kind] || PROD_PH.polleria;
    return '<div class="t-h2">' + (p.id ? 'Editar producto' : 'Agregar un producto') + '</div>' +
      '<div class="label mt12">1. Categoría' + REQ + '</div><div class="chips" id="pSec">' + prodSecChips() + '</div>' +
      '<label class="label mt12" for="dn">2. Nombre' + REQ + '</label><input class="input" id="dn" placeholder="' + esc(ph[0]) + '" autocomplete="off" value="' + esc(p.name) + '">' +
      '<label class="label mt12" for="dd">3. Descripción (opcional)</label><input class="input" id="dd" placeholder="' + esc(ph[1]) + '" autocomplete="off" value="' + esc(p.desc) + '">' +
      '<div class="label mt12">4. ¿Cómo lo vendes?' + REQ + '</div><div id="pHow">' + prodHow() + '</div>' +
      '<div class="label mt12">5. Foto del producto</div><div id="dishPh">' + dishPick() + '</div><div class="xs muted mt4">Una foto propia, de cerca y con buena luz, vende más.</div>' +
      '<div id="dErr" class="err-msg"></div><button class="btn btn-primary btn-block mt16" data-a="prodSave">' + (p.id ? 'Guardar cambios' : 'Agregar producto') + '</button>';
  }
  // ---------- Actualizar precios de muchos productos a la vez (2026-12-15) ----------
  // Tres formas: «Por producto» (todos los precios en una lista, un solo Guardar), «Por %» (subir o bajar
  // varios con un porcentaje) y «Pegar lista» (nombre + precio por línea, también copiado de Excel).
  // Solo cambia el precio base: d.pv.kg / d.pv.und en productos (la libra, 250 g y gramos se recalculan
  // con prodBuild) o d.price en platos. Lo demás del plato (fotos, descuento, opciones) queda igual.
  function bpFields(d) {
    var pv = pvOf(d);
    if (!pv) return [{ f: 'price', t: '', v: +d.price || 0 }];
    var out = [];
    if (+pv.kg) out.push({ f: 'kg', t: 'kg', v: +pv.kg });
    if (+pv.und) out.push({ f: 'und', t: 'unidad', v: +pv.und });
    return out;
  }
  function bpMin(f, old) { return f === 'kg' ? 500 : f === 'und' ? 100 : old ? 100 : 0; }
  function bpNum(v) { return +String(v == null ? '' : v).replace(/\D/g, ''); }
  function bpSecs(r) {
    if (isCatalog(r)) return prodSecs(r).map(function (x) { return { t: x.t, e: x.e, list: x.list }; });
    return allSecs(r.dishes).map(function (s) { return { t: secTxt(s), e: '', list: r.dishes.filter(function (d) { return secOf(d) === s; }) }; }).filter(function (x) { return x.list.length; });
  }
  // Cambios pendientes de la pestaña abierta: [{d, f, old, nu}]
  function bpPend(r) {
    var b = ui.bp, out = [];
    if (b.tab === 'prod') r.dishes.forEach(function (d) { bpFields(d).forEach(function (x) { var k = d.id + '|' + x.f; if (b.v[k] != null && b.v[k] !== '' && bpNum(b.v[k]) !== x.v) out.push({ d: d, f: x.f, old: x.v, nu: bpNum(b.v[k]) }); }); });
    else if (b.tab === 'pct') {
      var p = Math.min(90, bpNum(b.pct)) * (b.dir === '-' ? -1 : 1); if (!p) return out;
      bpSecs(r).forEach(function (s) {
        if (b.secs.length && b.secs.indexOf(s.t) < 0) return;
        s.list.forEach(function (d) { if (b.no[d.id]) return; bpFields(d).forEach(function (x) { if (!x.v) return; var nu = red50(x.v * (100 + p) / 100); if (nu !== x.v) out.push({ d: d, f: x.f, old: x.v, nu: nu }); }); });
      });
    } else (b.lst ? b.lst.ok : []).forEach(function (m) { out.push(m); });
    return out;
  }
  function bpBad(list) { return list.filter(function (m) { return m.nu < bpMin(m.f, m.old); }); }
  function bpUnit(f) { return f === 'kg' ? ' / kg' : f === 'und' ? ' / unidad' : ''; }
  function bpFoot(r) {
    var n = bpPend(r), bad = bpBad(n), ids = {};
    n.forEach(function (m) { ids[m.d.id] = 1; });
    var k = Object.keys(ids).length;
    var big = n.filter(function (m) { return m.nu > m.old * 1.5 || m.nu < m.old * 0.5; })[0];
    return (big || bad.length ? '' : '<div class="note soft row small" style="gap:8px">' + ic('zap', 16) + '<span>Los cambios se ven de inmediato en tu ' + (isCatalog(r) ? 'tienda' : 'menú') + ' y para tus clientes.</span></div>') +
      (bad.length ? '<div class="err-msg">Revisa ' + esc(bad[0].d.name) + ': el precio es muy bajo.</div>' : '') +
      (!bad.length && big ? '<div class="note amber mt8 small">¿Seguro? <b>' + esc(big.d.name) + '</b> pasa de ' + fmt(big.old) + ' a ' + fmt(big.nu) + bpUnit(big.f) + '.</div>' : '') +
      '<button class="btn btn-primary btn-block btn-xl mt8" data-a="bpSave"' + (k && !bad.length ? '' : ' disabled') + '>' + ic('check', 18) + (k ? ' Guardar ' + k + (k === 1 ? ' precio' : ' precios') : ' Actualizar precios') + '</button>';
  }
  function bpHtml() {
    var r = R(S.restId), b = ui.bp, cat = isCatalog(r), secs = bpSecs(r), h;
    h = '<div class="row" style="gap:10px"><span class="bp-ic">' + ic('tag', 20) + '</span><div class="grow"><div class="t-h2">Actualizar precios</div><div class="small muted">Cambia muchos precios en una sola vez.</div></div></div>' +
      '<div class="seg mt12 bp-tabs">' + [['prod', 'Por producto'], ['pct', 'Por %'], ['lista', 'Pegar lista']].map(function (x) { return '<button class="' + (b.tab === x[0] ? 'on' : '') + '" data-a="bpTab" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (b.tab === 'prod') {
      h += '<div class="xs muted mt8">Escribe el precio nuevo donde cambió y toca Guardar al final.' + (cat ? ' Por peso pones el precio del kilo: la libra, los 250 g y los gramos se calculan solos.' : '') + '</div>' +
        secs.map(function (s) {
          return '<div class="menu-sec-h">' + (s.e ? s.e + ' ' : '') + esc(s.t) + '</div><div class="card" style="padding:2px 12px">' + s.list.map(function (d) {
            return bpFields(d).map(function (x, i) {
              var k = d.id + '|' + x.f, cur = b.v[k] != null ? b.v[k] : String(x.v), ch = bpNum(cur) !== x.v;
              return '<div class="list-row bp-row' + (ch ? ' ch' : '') + '" id="bpr-' + esc(k.replace('|', '-')) + '">' + (i ? '<span class="thumb bp-blank"></span>' : photo(d.img, 'thumb')) + '<div class="grow" style="min-width:0"><div class="b ellipsis">' + (i ? '<span class="muted">' + esc(d.name) + '</span>' : esc(d.name)) + '</div><div class="xs muted">' + (x.t ? 'por ' + x.t : 'precio') + (ch ? ' · antes ' + fmt(x.v) : '') + '</div></div>' +
                '<label class="bp-in"><span>$</span><input inputmode="numeric" value="' + esc(fmtN(cur)) + '" aria-label="Precio de ' + esc(d.name) + (x.t ? ' por ' + x.t : '') + '" data-nofocus="1" oninput="PYI_bp(\'' + esc(k) + '\',this)"></label></div>';
            }).join('');
          }).join('') + '</div>';
        }).join('');
    } else if (b.tab === 'pct') {
      var pend = bpPend(r), byId = {};
      pend.forEach(function (m) { (byId[m.d.id] = byId[m.d.id] || []).push(m); });
      h += '<div class="seg mt16"><button class="' + (b.dir !== '-' ? 'on' : '') + '" data-a="bpDir" data-v="+">' + ic('up', 15) + ' Subir</button><button class="' + (b.dir === '-' ? 'on' : '') + '" data-a="bpDir" data-v="-">' + ic('down', 15) + ' Bajar</button></div>' +
        '<div class="row mt12" style="gap:10px;align-items:center"><label class="bp-in big"><input inputmode="numeric" id="bpPct" value="' + esc(b.pct) + '" placeholder="0" aria-label="Porcentaje" data-nofocus="1" onchange="PYI_bpPct(this.value)"><span>%</span></label>' +
        '<div class="chips grow">' + [5, 10, 15, 20].map(function (p) { return '<button class="chip sm' + (bpNum(b.pct) === p ? ' on' : '') + '" data-a="bpPctSet" data-v="' + p + '">' + p + '%</button>'; }).join('') + '</div></div>' +
        '<div class="label mt16">¿A cuáles?</div><div class="chips"><button class="chip sm' + (b.secs.length ? '' : ' on') + '" data-a="bpSec" data-v="">Todos</button>' + secs.map(function (s) { var on = b.secs.indexOf(s.t) >= 0; return '<button class="chip sm' + (on ? ' on' : '') + '" data-a="bpSec" data-v="' + esc(s.t) + '">' + (s.e ? s.e + ' ' : '') + esc(s.t) + '</button>'; }).join('') + '</div>' +
        '<div class="xs muted mt8">Los precios se redondean a $50. Quita la marca de los que no quieres cambiar.</div>' +
        '<div class="card mt12" style="padding:2px 12px">' + secs.filter(function (s) { return !b.secs.length || b.secs.indexOf(s.t) >= 0; }).map(function (s) {
          return s.list.map(function (d) {
            var on = !b.no[d.id], ms = byId[d.id] || [];
            return '<button class="list-row bp-row' + (on ? '' : ' no') + '" data-a="bpNo" data-v="' + esc(d.id) + '"><span class="bp-ck' + (on ? ' on' : '') + '">' + (on ? ic('check', 13, { sw: 3 }) : '') + '</span><div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(d.name) + '</div>' +
              '<div class="xs">' + (ms.length ? ms.map(function (m) { return '<span class="muted"><s>' + fmt(m.old) + '</s></span> <b class="orange">' + fmt(m.nu) + '</b>' + bpUnit(m.f); }).join(' · ') : bpFields(d).map(function (x) { return '<span class="muted">' + priceTxt(x.v) + bpUnit(x.f) + '</span>'; }).join(' · ')) + '</div></div></button>';
          }).join('');
        }).join('') + '</div>';
    } else {
      var L = b.lst;
      h += '<div class="small mt12">Un producto por línea: <b>nombre y precio</b>.' + (cat ? ' Por peso, el precio del <b>kilo</b>; si escribes «libra», lo pasamos a kilo. Para la unidad escribe «unidad».' : '') + '</div>' +
        '<div class="xs muted mt4">Desde Excel: selecciona las columnas de nombre y precio, copia y pega aquí. También sirve un archivo .csv o .txt.</div>' +
        '<textarea class="input mt8 bp-txt" id="bpTxt" rows="7" data-nofocus="1" placeholder="' + (cat ? 'Carne de res 20000\nPechuga de pollo 17.000\nChorizo libra 7000\nHuevos unidad 600' : 'Hamburguesa sencilla 15000\nPerro caliente 9.000') + '">' + esc(b.txt || '') + '</textarea>' +
        '<div class="row mt8" style="gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-a="bpLeer">' + ic('check', 15) + ' Revisar lista</button><label class="btn btn-ghost btn-sm">' + ic('upload', 15) + ' Subir archivo<input type="file" accept=".csv,.txt,text/csv,text/plain" hidden onchange="PYI_bpFile(this)"></label><button class="btn btn-ghost btn-sm" data-a="bpCopiar">' + ic('copy', 15) + ' Copiar mi lista</button></div>';
      if (L) {
        h += '<div class="card mt12" style="padding:2px 12px">' + (L.ok.length ? L.ok.map(function (m) {
          return '<div class="list-row bp-row ch">' + photo(m.d.img, 'thumb') + '<div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(m.d.name) + '</div><div class="xs"><span class="muted"><s>' + fmt(m.old) + '</s></span> <b class="orange">' + fmt(m.nu) + '</b>' + bpUnit(m.f) + (m.nu > m.old * 1.5 || m.nu < m.old * 0.5 ? ' <span style="color:#A1291B;font-weight:700">¿seguro?</span>' : '') + '</div></div></div>';
        }).join('') : '<div class="empty small" style="padding:14px 4px">No hay precios para cambiar.</div>') + '</div>' +
          (L.same ? '<div class="xs muted mt8">' + L.same + (L.same === 1 ? ' producto ya tenía' : ' productos ya tenían') + ' ese precio.</div>' : '') +
          (L.miss.length ? '<div class="note amber mt8 small"><b>No encontramos:</b> ' + L.miss.map(esc).join(', ') + '. Revisa que el nombre sea igual al de tu ' + (cat ? 'tienda' : 'menú') + '.</div>' : '');
      }
    }
    return h + '<div id="bpFoot" class="bp-foot">' + bpFoot(r) + '</div>';
  }
  function fmtN(v) { var n = bpNum(v); return n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''; }
  window.PYI_bp = function (k, el) {
    var b = ui.bp, r = R(S.restId); if (!b || !r) return;
    b.v[k] = el.value;
    var p = k.split('|'), d = dishById(r, p[0]), x = d && bpFields(d).filter(function (y) { return y.f === p[1]; })[0];
    var row = document.getElementById('bpr-' + p[0] + '-' + p[1]); if (row && x) { var ch = bpNum(el.value) !== x.v; row.classList.toggle('ch', ch); var t = row.querySelector('.xs'); if (t) t.textContent = (x.t ? 'por ' + x.t : 'precio') + (ch ? ' · antes ' + fmt(x.v) : ''); }
    var f = document.getElementById('bpFoot'); if (f) f.innerHTML = bpFoot(r);
  };
  window.PYI_bpPct = function (v) { if (!ui.bp) return; ui.bp.pct = String(bpNum(v) || ''); sheetKeep(bpHtml()); };
  window.PYI_bpFile = function (inp) {
    var f = inp.files && inp.files[0]; if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) { toast('Abre el Excel, copia las columnas y pégalas aquí.'); return; }
    var fr = new FileReader();
    fr.onload = function () { ui.bp.txt = String(fr.result || '').slice(0, 20000); bpLeer(); sheetKeep(bpHtml()); };
    fr.readAsText(f);
  };
  // «Chorizo libra 7.000» -> {name:'chorizo', p:7000, u:'lb'}
  function bpLinea(t) {
    t = String(t || '').replace(/["']/g, ' ').trim(); if (!t) return null;
    var m = t.match(/^(.*?)[\s;,\t:=$-]*\$?\s*(\d{1,3}(?:[.,\s]\d{3})+|\d+)(?:[.,]\d{1,2})?\s*(?:pesos|cop)?\s*([a-zA-Z/ .]*)$/i);
    if (!m || !m[1].trim()) return null;
    var name = m[1] + ' ' + (m[3] || ''), p = +m[2].replace(/\D/g, ''), n = normTxt(name);
    var u = /\b(libras?|lbs?)\b/.test(n) ? 'lb' : /\b(unidad(es)?|und|un|c\/u|cu)\b/.test(n) ? 'und' : /\b(kilos?|kgs?)\b/.test(n) ? 'kg' : '';
    n = n.replace(/\((.*?)\)/g, ' $1 ').replace(/\b(por|el|la|x|precio|libras?|lbs?|unidad(es)?|und|un|c\/u|kilos?|kgs?|al)\b/g, ' ').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
    return n ? { raw: m[1].trim(), n: n, p: p, u: u } : null;
  }
  function bpLeer() {
    var r = R(S.restId), b = ui.bp, ok = [], miss = [], same = 0, seen = {};
    var names = r.dishes.map(function (d) { return { d: d, n: normTxt(d.name).replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim() }; });
    String(b.txt || '').split(/\r?\n/).forEach(function (line) {
      var l = bpLinea(line); if (!l) return;
      var hit = names.filter(function (x) { return x.n === l.n; });
      if (!hit.length) hit = names.filter(function (x) { return x.n.indexOf(l.n) >= 0 || l.n.indexOf(x.n) >= 0; });
      if (hit.length !== 1) { if (/[a-z]/i.test(l.raw)) miss.push(l.raw.slice(0, 40)); return; }
      var d = hit[0].d, fs = bpFields(d), want = l.u === 'und' ? 'und' : l.u ? 'kg' : '', x = fs.filter(function (y) { return y.f === want; })[0] || (want === 'und' ? null : fs.filter(function (y) { return y.f !== 'und'; })[0]) || (!want ? fs[0] : null);
      if (!x) { miss.push(l.raw.slice(0, 40)); return; }
      var nu = x.f === 'kg' && l.u === 'lb' ? l.p * 2 : l.p, k = d.id + '|' + x.f;
      if (seen[k]) return; seen[k] = 1;
      if (nu === x.v) { same++; return; }
      ok.push({ d: d, f: x.f, old: x.v, nu: nu });
    });
    b.lst = { ok: ok, miss: miss.slice(0, 12), same: same };
  }
  function bpOpen() {
    ui.bp = { tab: 'prod', v: {}, dir: '+', pct: '', secs: [], no: {}, txt: '', lst: null };
    sheet(bpHtml());
  }
  function bpBtn(r) {
    return r.dishes.length >= 2 ? '<button class="bp-open mt12" data-a="bpOpen">' + ic('tag', 18) + '<span class="grow"><b>Actualizar precios</b><span class="xs muted" style="display:block">Cambia 5, 10 o 20 precios en una sola vez</span></span>' + ic('right', 16) + '</button>' : '';
  }
  // Línea del carrito de un producto: «Pechuga de pollo · 3 libras (1,5 kg)», «$9.000 c/libra».
  function prodLine(r, l) {
    var d = dishById(r, l.dishId); if (!pvOf(d)) return null;
    var c = prodChoices(d)[(l.sel || [])[0] || 0]; if (!c) return null;
    return { name: d.name, cant: cantTxt(c, l.qty), unit: c.k === '5' ? fmt(c.p * 200) + ' el kilo' : fmt(c.p) + ' c/' + ({ kg: 'kilo', lb: 'libra', und: 'unidad' }[c.k] || '250 g'), g5: c.k === '5' };
  }
  function ensureWishCart(rid) { if (S.cart.restId !== rid) S.cart = { restId: rid, items: {}, mode: S.cart.restId === rid ? S.cart.mode : 'dom', wish: '', wishImg: '' }; }
  function uploadWish(file, rid) {
    if (ui.upBusy) return;
    ui.upBusy = true; render();
    shrinkPhoto(file, 'list').then(function (x) {
      if (!ONLINE) return { path: x.dataUrl, url: x.dataUrl };
      if (!CLOUD.uploadList) throw new Error('no_upload');
      return CLOUD.uploadList(x.blob).then(function (path) { return { path: path, url: x.dataUrl }; });
    }).then(function (res) {
      ui.upBusy = false; ensureWishCart(rid); S.cart.wishImg = res.path; ui.wishPrev = res; save(); render(); toast('Foto agregada');
    }, function (e) {
      ui.upBusy = false; render();
      toast(/bucket|not found|no_upload|row-level|policy/i.test(String(e && e.message)) ? 'Mandar fotos se activa muy pronto. Por ahora escribe tu lista.' : 'No se pudo subir la foto. Revisa tu internet.');
    });
  }
  // Efectivo: "pago exacto" o los billetes con los que paga (ej. 1 × $50.000 + 1 × $20.000).
  var BILLS = [100000, 50000, 20000, 10000, 5000, 2000];
  function billsSum() { var b = S.co.bills || {}, t = 0; BILLS.forEach(function (v) { t += v * (b[v] || 0); }); return t; }
  function billsTxt(b) { return BILLS.filter(function (v) { return b && b[v]; }).map(function (v) { return (b[v] > 1 ? b[v] + ' × ' : '') + fmt(v); }).join(' + '); }
  function cashBox(total, shop) {
    var exact = S.co.cash !== 'bills', sum = billsSum(), b = S.co.bills || {};
    var h = '<div class="seg mt16"><button class="' + (exact ? 'on' : '') + '" data-a="cash" data-v="exact">Pago exacto</button><button class="' + (exact ? '' : 'on') + '" data-a="cash" data-v="bills">Con billetes</button></div>';
    if (exact) return h + '<div class="xs muted mt8">' + (shop ? 'Tienes el valor justo cuando la tienda te diga el precio.' : 'Tienes listos ' + fmt(total) + ' justos.') + '</div>';
    h += '<div class="label mt12">¿Con qué billetes pagas? <span class="muted" style="font-weight:500">Toca para sumar</span></div><div class="bills">' + BILLS.map(function (v) {
      var n = b[v] || 0;
      return '<div class="bill' + (n ? ' on' : '') + '" data-b="' + v + '"><button class="bill-add" data-a="billAdd" data-v="' + v + '"><span class="bill-v">' + fmt(v).replace('.000', ' mil').replace('$', '$') + '</span>' + (n ? '<span class="bill-n">× ' + n + '</span>' : '') + '</button>' +
        (n ? '<button class="bill-dec" data-a="billDec" data-v="' + v + '" aria-label="Quitar un billete de ' + fmt(v) + '">' + ic('minus', 14) + '</button>' : '') + '</div>';
    }).join('') + '</div>';
    if (!sum) return h + '<div class="xs muted mt8">Así ' + (shop ? 'la tienda' : 'el domiciliario') + ' lleva el cambio exacto.</div>';
    if (shop) return h + '<div class="note green mt12 row between b"><span>Pagas con ' + billsTxt(b) + '</span><span>' + fmt(sum) + '</span></div>';
    if (sum < total) return h + '<div class="note amber mt12 row between b"><span>Te faltan</span><span>' + fmt(total - sum) + '</span></div>';
    return h + '<div class="note green mt12"><div class="row between"><span>Pagas con</span><b>' + fmt(sum) + '</b></div><div class="row between b mt4"><span>Tu cambio</span><span>' + fmt(sum - total) + '</span></div></div>';
  }
  // "¿Para cuándo?": lo antes posible o programado (hoy / mañana, dentro del horario del negocio).
  function whenCard(r) {
    if (!progOn()) return '';
    var co = S.co, open = abierto(r), s0 = slotsDe(r, 0), s1 = slotsDe(r, 1), all = s0.concat(s1);
    if (co.when && all.indexOf(co.when) < 0) co.when = null;
    var later = wantsLater(r), day = (co.day === 1 && s1.length) || !s0.length ? 1 : 0, list = day ? s1 : s0;
    var rec = S.cart.mode === 'rec';
    var h = '<div class="card mt12"><div class="row b" style="gap:8px;margin-bottom:12px"><span class="orange">' + ic('clock', 18) + '</span>¿Para cuándo?</div>' +
      '<button class="radio-row' + (later ? '' : ' on') + (open ? '' : ' off') + '" data-a="whenNow"' + (open ? '' : ' disabled') + '><span class="ring"></span><span class="grow"><span class="b" style="display:block">Lo antes posible</span><span class="small muted">' + (open ? (rec ? 'Listo en ' + esc(pickupDe(r)) + ' · lo prepara ' + esc(r.short) : 'Llega en ' + esc(r.eta)) : (r.horario ? estadoTxt(r) : 'Ahora está cerrado')) + '</span></span></button>' +
      '<button class="radio-row' + (later ? ' on' : '') + '" data-a="whenLater"><span class="ring"></span><span class="grow"><span class="b" style="display:block">Para más tarde</span><span class="small muted">' + (later && co.when ? capi(cuandoCo(co.when)) : 'Elige día y hora') + '</span></span></button>';
    if (later) {
      if (!all.length) return h + '<div class="note amber mt8">No quedan horas para programar hoy ni mañana.' + (r.horario ? ' ' + punto(estadoTxt(r)) : ' Horario: ' + horarioTxt(r) + '.') + '</div></div>';
      h += '<div class="seg mt8">' + (s0.length ? '<button class="' + (day === 0 ? 'on' : '') + '" data-a="whenDay" data-v="0">Hoy</button>' : '') + (s1.length ? '<button class="' + (day === 1 ? 'on' : '') + '" data-a="whenDay" data-v="1">Mañana</button>' : '') + '</div>' +
        '<div class="chips scroll mt12">' + list.map(function (t) { return '<button class="chip sm' + (co.when === t ? ' on' : '') + '" data-a="whenPick" data-v="' + t + '">' + horaCo(t) + '</button>'; }).join('') + '</div>' +
        '<div class="xs muted mt8">' + (rec ? 'Hora para recoger' : 'Hora de entrega aproximada') + '. Horario de ' + esc(r.short) + (day ? ' mañana: ' : ' hoy: ') + horarioTxt(r, dowCo(now() + day * 86400000)) + '.' + (open ? '' : ' ' + esc(r.short) + ' ve tu pedido cuando abra y lo acepta.') + '</div>';
    }
    return h + '</div>';
  }
  function ctaTxt(r, ok) {
    if (ui.busy) return 'Enviando pedido…';
    if (wantsLater(r)) return S.co.when ? 'Programar · ' + capi(cuandoCo(S.co.when)) : 'Elige la hora';
    return ok;
  }
  function ctaOff(r) { return wantsLater(r) ? !S.co.when : !abierto(r); }
  // Celular en el pedido: confirmado por WhatsApp (no se puede cambiar aquí) o escrito a mano.
  function phoneField(ac) {
    if (loginOn() && S.custPhone) return '<label class="label">Celular</label><a class="input row" href="#/cuenta?next=/confirmar" style="gap:6px;text-decoration:none;color:inherit"><span class="grow">' + phoneFmt(S.custPhone) + '</span><span style="color:var(--green)">' + ic('check', 16, { sw: 3 }) + '</span></a>';
    var cc = S.user.cc || '57';
    return '<label class="label" for="ph">Celular</label><div class="tel-row"><label class="tel-cc"><span>' + ccFlag(cc) + ' +' + cc + '</span>' + ic('down', 14) +
      '<select data-a-change="cc" aria-label="País del celular">' + PAISES.map(function (x) { return '<option value="' + x[1] + '"' + (x[1] === cc ? ' selected' : '') + '>' + x[0] + ' ' + x[2] + ' (+' + x[1] + ')</option>'; }).join('') + '</select></label>' +
      '<input class="input" id="ph" data-m="user.phone" inputmode="tel" value="' + esc(S.user.phone) + '"' + (ac ? ' autocomplete="tel-national"' : '') + ' placeholder="' + (cc === '57' ? '310 123 4567' : 'Número') + '"></div>';
  }
  // Celular de otro país: se guarda con el código del país (ej. 31612345678). Colombia sigue con 10 números, como siempre.
  var PAISES = [['🇨🇴', '57', 'Colombia'], ['🇻🇪', '58', 'Venezuela'], ['🇪🇨', '593', 'Ecuador'], ['🇵🇪', '51', 'Perú'], ['🇵🇦', '507', 'Panamá'], ['🇲🇽', '52', 'México'], ['🇺🇸', '1', 'EE. UU. / Canadá'],
    ['🇧🇷', '55', 'Brasil'], ['🇦🇷', '54', 'Argentina'], ['🇨🇱', '56', 'Chile'], ['🇪🇸', '34', 'España'], ['🇳🇱', '31', 'Países Bajos'], ['🇧🇪', '32', 'Bélgica'], ['🇩🇪', '49', 'Alemania'],
    ['🇫🇷', '33', 'Francia'], ['🇮🇹', '39', 'Italia'], ['🇬🇧', '44', 'Reino Unido'], ['🇨🇭', '41', 'Suiza']];
  function ccFlag(cc) { for (var i = 0; i < PAISES.length; i++) if (PAISES[i][1] === cc) return PAISES[i][0]; return '🌐'; }
  // Devuelve el número para guardar, o '' si no es válido.
  function fullPhone(raw, cc) {
    var d = String(raw || '').replace(/\D/g, ''); cc = cc || '57';
    if (cc === '57') { if (d.length === 12 && d.indexOf('57') === 0) d = d.slice(2); return d.length === 10 ? d : ''; }
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.indexOf(cc) === 0 && d.length > cc.length + 7) d = d.slice(cc.length);
    d = d.replace(/^0+/, '');
    return d.length >= 6 && d.length + cc.length <= 15 ? cc + d : '';
  }
  function cuentaNote() {
    if (!needLogin()) return '';
    return '<div class="note green mt8 row" style="gap:8px;align-items:flex-start">' + ic('lock', 16) + '<span>La primera vez te mandamos un <b>código por ' + canalTxt() + '</b> para confirmar tu celular. Así tus pedidos quedan guardados en tu número.</span></div>';
  }
  // ---------- Tus datos al pedir (la primera vez) ----------
  // Se pide el WhatsApp (y el código, si loginWhatsapp está activo) y el nombre justo cuando el cliente va a pedir.
  // Rondar la app no pide nada. Apagar con datosEnCarrito: false en config.js.
  function datosOn() { return (window.PYI_CONFIG || {}).datosEnCarrito !== false; }
  function datosListos() {
    if (!(S.user.name || '').trim()) return false;
    if (loginOn()) return !!S.custPhone;
    return !!fullPhone(S.user.phone, S.user.cc);
  }
  // Clientes que ya pidieron antes (aceptaron la política) no pasan otra vez por aquí.
  function needDatos() { return datosOn() && (!!ui.datosEdit || !!ui.datos || !datosListos() || (!S.datosOk && !S.legalOk)); }
  function scrDatos() {
    var r = R(S.cart.restId), cc = S.user.cc || '57';
    var f = ui.datos || (ui.datos = { step: loginOn() && S.custPhone ? 'name' : 'tel', msg: '' });
    if (f.step === 'tel' && loginOn() && S.custPhone) f.step = 'name';
    var edit = !!ui.datosEdit && datosListos();
    var h = '<div class="screen has-cta datos">' + topbar(edit ? 'Tus datos' : f.step === 'tel' ? 'Último paso' : f.step === 'code' ? 'Confirma tu número' : 'Casi listo', f.step === 'tel' && !edit ? '/r/' + r.id : null, r.name);
    var back = f.step !== 'tel' ? '<button class="link small mb12" data-a="datosAtras">' + ic('back', 14) + ' ' + (f.step === 'code' ? 'Cambiar número' : 'Atrás') + '</button>' :
      edit ? '<button class="link small mb12" data-a="datosCancelar">' + ic('back', 14) + ' Volver al pedido</button>' : '';
    if (f.step === 'tel') h += back;
    var btn;
    if (f.step === 'tel') {
      h += '<div class="card datos-card"><h2 class="datos-h">' + (loginOn() ? 'Crea tu cuenta' : '¿A qué número te contactamos?') + '</h2>' +
        '<div class="small muted mt4">' + (loginOn() ? 'Tu celular (con WhatsApp) es tu cuenta. Te mandamos un código por ' + canalTxt() + ' una sola vez: así los negocios saben que eres una persona real.' : 'Ahí te escribe el negocio si hay algo con tu pedido. Solo te lo pedimos esta vez.') + '</div>' +
        '<div class="mt16"><div class="tel-row"><label class="tel-cc"><span>' + ccFlag(cc) + ' +' + cc + '</span>' + ic('down', 14) +
        '<select data-a-change="cc" aria-label="País del celular">' + PAISES.map(function (x) { return '<option value="' + x[1] + '"' + (x[1] === cc ? ' selected' : '') + '>' + x[0] + ' ' + x[2] + ' (+' + x[1] + ')</option>'; }).join('') + '</select></label>' +
        '<input class="input" id="ph" data-m="user.phone" inputmode="tel" autocomplete="tel-national" data-enter="datosTel" value="' + esc(S.user.phone) + '" placeholder="' + (cc === '57' ? '310 123 4567' : 'Número') + '" aria-label="Tu celular (WhatsApp)"></div></div>' +
        (f.msg ? '<div class="err-msg">' + esc(f.msg) + '</div>' : '') +
        (S.legalOk ? '' : '<div class="xs muted mt12">Al continuar autorizas a Pido y Ido y al negocio a usar tu nombre, celular y dirección para entregar tus pedidos. <a class="link" href="#/legal/privacidad">Política de datos</a> · <a class="link" href="#/legal/terminos">Términos</a></div>') + '</div>';
      btn = ['datosTel', ui.busy ? 'Enviando…' : 'Continuar'];
    } else if (f.step === 'code') {
      var left = f.sentAt ? Math.ceil((60000 - (now() - f.sentAt)) / 1000) : 0;
      if (left > 0) { clearTimeout(scrDatos.t); scrDatos.t = setTimeout(function () { if (ui.datos && ui.datos.step === 'code' && /confirmar/.test(location.hash)) render(); }, 1000); }
      h += back + '<div class="card datos-card"><h2 class="datos-h">Escribe el código</h2>' +
        '<div class="small muted mt4">Te lo mandamos por ' + canalTxt() + ' al <b style="color:var(--text)">' + phoneFmt(f.phone) + '</b>.</div>' +
        '<div class="note green mt12 row" style="gap:8px;align-items:flex-start">' + ic('msg', 16) + '<span>' + (codCanal() === 'sms' ? '<b>Revisa tus mensajes de texto (SMS).</b> El código puede tardar un minuto en llegar.' : '<b>Revisa tu WhatsApp.</b> El mensaje de Pido y Ido puede llegar sin sonido.') + '</span></div>' +
        '<label class="pin-wrap otp mt16"><input id="dCode" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" aria-label="Código de 6 números" data-enter="datosCode" data-pin="1" data-full="datosCode" value="' + esc(f.code || '') + '">' +
        '<span class="pin-boxes" aria-hidden="true">' + [0, 1, 2, 3, 4, 5].map(function (k) { var c = (f.code || '')[k] || ''; return '<i' + (k === (f.code || '').length ? ' class="cur"' : '') + '>' + c + '</i>'; }).join('') + '</span></label>' +
        (f.msg ? '<div class="err-msg center">' + esc(f.msg) + '</div>' : '') +
        '<div class="row between mt12 small">' + (navigator.clipboard && navigator.clipboard.readText ? '<button class="link b" data-a="datosPegar">' + ic('copy', 14) + ' Pegar código</button>' : '<span></span>') +
        (left > 0 ? '<span class="muted">Reenviar en ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + '</span>' : '<button class="link" data-a="datosReenviar">Reenviar código</button>') + '</div></div>';
      btn = ['datosCode', ui.busy ? 'Revisando…' : 'Confirmar'];
    } else {
      var num = loginOn() && S.custPhone ? S.custPhone : fullPhone(S.user.phone, S.user.cc);
      h += back + '<div class="card row" style="gap:12px"><span class="pi" style="background:var(--gtint);color:var(--green)">' + ic('check', 18, { sw: 3 }) + '</span><div class="grow"><div class="b">' + (loginOn() ? 'Número confirmado' : 'Tu WhatsApp') + '</div><div class="xs muted">' + phoneFmt(num) + '</div></div></div>' +
        '<div class="card datos-card mt12"><h2 class="datos-h">¿Cómo te llamas?</h2><div class="small muted mt4">Así el negocio y el domiciliario saben a quién entregar.</div>' +
        '<input class="input mt16" id="nm" data-m="user.name" autocomplete="name" autocapitalize="words" enterkeyhint="done" data-enter="datosListo" value="' + esc(S.user.name) + '" placeholder="Tu nombre" aria-label="Tu nombre">' +
        (f.msg ? '<div class="err-msg">' + esc(f.msg) + '</div>' : '') + '</div>';
      btn = ['datosListo', 'Continuar al pedido'];
    }
    return h + '</div><div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="' + btn[0] + '"' + (ui.busy ? ' disabled' : '') + '>' + btn[1] + '</button></div>';
  }
  // En «Confirmar pedido»: nombre y número ya puestos, con un enlace para cambiarlos.
  function datosResumen() {
    var num = loginOn() && S.custPhone ? S.custPhone : fullPhone(S.user.phone, S.user.cc);
    return '<div class="card mb12 row" style="gap:12px"><span class="pi" style="background:var(--gtint);color:var(--green)">' + ic('check', 18, { sw: 3 }) + '</span>' +
      '<div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(first(S.user.name) || S.user.name) + ' · ' + phoneFmt(num) + '</div><div class="xs muted">' + (loginOn() && S.custPhone ? 'Número confirmado por ' + canalTxt() : 'El negocio te escribe o te llama si hace falta') + '</div></div>' +
      '<button class="link small b" data-a="datosCambiar">Cambiar</button></div>';
  }
  function scrConfirmar() {
    if (S.cart.addTo) return scrAgregar();
    var lines = cartLines(), shop = cartShop();
    if (!lines.length && !wishHas()) {
      return '<div class="screen">' + topbar('Tu carrito', '/inicio') + '<div class="empty"><div class="ic">' + ic('bag', 28) + '</div><div class="b" style="color:var(--text)">Tu carrito está vacío</div><div class="small mt4">Elige un restaurante y agrega algo rico.</div><a class="btn btn-primary mt16" href="#/inicio">Ver restaurantes</a></div></div>';
    }
    if (needDatos()) return scrDatos();
    var r = R(S.cart.restId), sub = cartSubtotal(), fee = cartFee(), emp = cartEmp(), disc = cartDiscount(), prm = cartPromo(), total = Math.max(sub + fee + emp - disc - prm, 0), co = S.co, rw = reward();
    var short = shop ? 0 : r.min - sub;
    if (co.cash !== 'exact' && co.cash !== 'bills') co.cash = 'exact';
    var cashVal = co.cash === 'bills' && billsSum() ? billsSum() : total;
    var far = S.cart.mode === 'dom' && tooFar(r, co.geo);
    var h = '<div class="screen has-cta">' + topbar('Confirmar pedido', '/r/' + r.id, r.name);
    var ag = ui.again && ui.again.rest === r.id && !ui.again.shop ? ui.again : null;
    if (ag) h += '<div class="note green row mb12" style="gap:10px;align-items:flex-start">' + ic('refresh', 18, { sw: 2.4 }) + '<span><b>Repetimos tu pedido.</b> Con la misma dirección y forma de pago. Revisa y toca el botón naranja.' +
      (ag.gone && ag.gone.length ? '<br><b>Ya no está en el menú:</b> ' + esc(ag.gone.join(', ')) + '.' : '') + (ag.changed ? '<br>Algunos precios cambiaron desde la última vez.' : '') + '</span></div>';
    if (datosOn()) h += datosResumen();
    if (S.cart.mode === 'dom') {
      h += '<div class="card"><div class="row b" style="gap:8px"><span class="orange">' + ic('pin', 18) + '</span>¿Dónde te lo llevamos?</div>' +
        '<textarea class="input mt12" id="addr" data-m="user.address" rows="2" placeholder="Barrio, calle y cómo llegar (ej.: dos casas después de la iglesia, puerta azul)">' + esc(S.user.address) + '</textarea>' +
        '<button class="dashed-btn mt8' + (co.geo ? ' done' : '') + (ONLINE && !co.geo ? ' need' : '') + '" data-a="geo">' + ic(co.geo ? 'check' : 'map', 18) + (co.geo ? 'Casa marcada en el mapa · cambiar' : ONLINE ? 'Marca tu casa en el mapa' : 'Poner pin en el mapa (opcional)') + '</button>' +
        (far ? '<div class="note amber mt8">Estás a ' + kmTxt(km(r, co.geo)) + ' y ' + esc(r.short) + ' entrega hasta ' + kmTxt(r.radius || 3) + '. Puedes elegir <b>Recoger</b>.</div>' : '') +
        ((r.zonas || []).length ? '<label class="label mt12" for="zona">Tu barrio</label><select class="input" id="zona" data-a-change="zona"><option value="">Otro barrio · domicilio ' + (r.fee ? fmt(r.fee) : 'gratis') + '</option>' + r.zonas.map(function (z) { return '<option value="' + esc(z.n) + '"' + (co.zona === z.n ? ' selected' : '') + '>' + esc(z.n) + ' · domicilio ' + (+z.fee ? fmt(z.fee) : 'gratis') + '</option>'; }).join('') + '</select>' : '') +
        (datosOn() ? '' : '<div class="row mt12" style="gap:10px"><div class="grow"><label class="label" for="nm">Tu nombre</label><input class="input" id="nm" data-m="user.name" value="' + esc(S.user.name) + '" autocomplete="name"></div>' +
        '<div class="grow">' + phoneField(true) + '</div></div>' + cuentaNote()) +
        '<label class="label mt12" for="note">' + (shop || isCatalog(r) ? 'Nota para la tienda' : 'Nota para la cocina') + '</label><input class="input" id="note" data-m="co.note" value="' + esc(co.note) + '" placeholder="' + (shop ? 'Ej.: si no hay, me llaman' : isCatalog(r) ? 'Ej.: la pechuga en filetes, la carne molida dos veces' : 'Ej.: carne término medio, sin ají') + '"></div>';
    } else {
      h += '<div class="card"><div class="row b" style="gap:8px"><span class="orange">' + ic('store', 18) + '</span>Recoges en ' + (shop ? 'la tienda' : 'el restaurante') + '</div><div class="small muted mt4">' + r.address + ' · listo en ' + esc(pickupDe(r)) + '</div>' +
        (datosOn() ? '' : '<div class="row mt12" style="gap:10px"><div class="grow"><label class="label" for="nm">Tu nombre</label><input class="input" id="nm" data-m="user.name" value="' + esc(S.user.name) + '"></div>' +
        '<div class="grow">' + phoneField(false) + '</div></div>' + cuentaNote()) +
        '<label class="label mt12" for="note">' + (shop ? 'Nota para la tienda' : 'Nota para la cocina') + '</label><input class="input" id="note" data-m="co.note" value="' + esc(co.note) + '" placeholder="' + (shop ? 'Ej.: paso a las 5 p. m.' : 'Ej.: sin cebolla') + '"></div>';
    }
    h += whenCard(r);
    if (co.pay !== 'ef' && payOpts(r).indexOf(co.pay) < 0) co.pay = 'ef';
    h += '<div class="card mt12"><div class="t-h3" style="margin-bottom:12px">¿Cómo pagas?</div>' +
      [['ef', 'Efectivo', 'Pagas al recibir'], ['nequi', 'Nequi', 'Transfieres y nos avisas aquí'], ['davi', 'Daviplata', 'Transfieres y nos avisas aquí']].filter(function (p) { return p[0] === 'ef' || payOpts(r).indexOf(p[0]) >= 0; }).map(function (p) {
        var on = co.pay === p[0];
        var subt = p[0] === 'ef' && on ? (co.cash === 'bills' && billsSum() ? 'Pagas con ' + billsTxt(co.bills) + (!shop && cashVal > total ? ' · cambio ' + fmt(cashVal - total) : '') : 'Pago exacto') : p[2];
        return '<button class="radio-row' + (on ? ' on' : '') + '" data-a="pay" data-v="' + p[0] + '"><span class="ring"></span><span class="grow"><span class="b" style="display:block">' + p[1] + '</span><span class="small muted">' + subt + '</span></span></button>';
      }).join('');
    if (co.pay === 'ef') {
      h += cashBox(total, shop);
    } else {
      h += '<div class="note grey mt12">' + (shop ? 'Cuando la tienda confirme el precio' : 'Después de hacer el pedido') + ' te mostramos el número de ' + (co.pay === 'nequi' ? 'Nequi' : 'Daviplata') + ' ' + (shop ? 'de la tienda' : 'del restaurante') + '.</div>';
    }
    if (waOn()) {
      h += '</div><div class="card mt12"><button class="radio-row check' + (S.user.waOk ? ' on' : '') + '" data-a="waOk" style="margin:0"><span class="ring">' + (S.user.waOk ? ic('check', 14, { sw: 3 }) : '') + '</span><span class="grow"><span class="b" style="display:block">Avísame por WhatsApp</span><span class="small muted">Te escribe Pido y Ido cuando acepten tu pedido y cuando salga.</span></span></button>';
    }
    if (shop) {
      h += '</div><div class="card mt12"><div class="row between"><span class="t-h3">Tu pedido</span><a class="link small" href="#/r/' + r.id + '">Cambiar</a></div>' +
        (String(S.cart.wish || '').trim() ? '<div class="wish-txt mt8">' + esc(S.cart.wish.trim()) + '</div>' : '') +
        (S.cart.wishImg ? '<div class="small green b mt8 row" style="gap:6px">' + ic('check', 14, { sw: 3 }) + 'Foto adjunta</div>' : '') +
        '<div class="divider dashed"></div><div class="row between small" style="padding:3px 0"><span>Productos</span><span class="b">La tienda confirma el precio</span></div>' +
        '<div class="row between small" style="padding:3px 0"><span class="' + (fee ? '' : 'green b') + '">' + (S.cart.mode === 'dom' ? 'Domicilio' : 'Recoges tú') + '</span><span class="' + (fee ? '' : 'green b') + '">' + (fee ? fmt(fee) : 'Gratis') + '</span></div>' +
        '<div class="note green mt12">Te avisamos aquí el precio total. Si no estás de acuerdo, puedes cancelar antes de que salga.</div>' +
        '<button class="btn btn-ghost btn-block mt8" data-a="clearCart">Borrar mi pedido</button>' + orderLegal();
      return h + '</div><div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="placeOrder"' + (ctaOff(r) || ui.busy || far ? ' disabled' : '') + '>' + ctaTxt(r, 'Enviar pedido a ' + esc(r.short)) + '</button></div>';
    }
    // Resumen editable: cambiar cantidades o quitar platos sin volver al menú.
    h += '</div><div class="card mt12"><div class="row between" style="margin-bottom:6px"><span class="t-h3">Tu pedido</span><a class="link small b" href="#/r/' + r.id + '">' + ic('plus', 14) + ' Agregar más</a></div>' + (function () {
      // Platos con adicionales: cada unidad en su propia fila (#1, #2, #3) con «Cambiar adicionales», así eliges para cada perro aparte.
      var rows = [];
      lines.forEach(function (l) { var d = r.dishes.filter(function (x) { return x.id === l.dishId; })[0]; if (d && extrasOf(r, d).length) { for (var u = 0; u < l.qty; u++) rows.push(Object.assign({}, l, { qty: 1, unit: true })); } else rows.push(l); });
      var nums = unitNums(rows);
      return rows.map(function (l, k) {
      if (l.unit) return '<div class="sum-line"><div class="grow"><div class="b" style="font-size:14px">' + unitPill(nums[k]) + esc(l.b || l.name) + '</div>' + lineXtra(l) +
        ((l.x || []).length || l.n ? '' : '<div class="xs muted mt4">Sin adicionales</div>') +
        '<button class="link small b mt4" style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap" data-a="cfgEdit" data-d="' + esc(l.id) + '">' + ic('edit', 13) + ((l.x || []).length || l.n ? ' Cambiar adicionales' : ' Elegir adicionales') + '</button>' +
        (l.off ? '<div class="xs red-txt b">Agotado hoy · quítalo</div>' : '') + '</div>' +
        '<div class="mini-qty"><button data-a="coDec" data-d="' + esc(l.id) + '" aria-label="Quitar este">' + ic('x', 15) + '</button><span>1</span><button data-a="dishView" data-r="' + r.id + '" data-d="' + esc(l.dishId) + '" aria-label="Agregar otro">' + ic('plus', 15) + '</button></div>' +
        '<div class="b" style="min-width:74px;text-align:right;font-size:14px">' + fmt(l.price) + '</div></div>';
      var pl = prodLine(r, l);
      return '<div class="sum-line"><div class="grow"><div class="b" style="font-size:14px">' + unitPill(nums[k]) + (pl ? esc(pl.name) + ' <span class="orange">· ' + esc(pl.cant) + '</span>' : esc(l.b || l.name)) + '</div>' + lineXtra(l) + '<div class="xs ' + (l.off ? 'red-txt b">Agotado hoy · quítalo' : 'muted">' + (pl ? pl.unit : fmt(l.price) + ' c/u')) + '</div></div>' +
        (pl && pl.g5 ? '<div class="mini-qty"><button data-a="coDel" data-d="' + esc(l.id) + '" aria-label="Quitar ' + esc(pl.name) + '">' + ic('x', 15) + '</button><button data-a="dishView" data-r="' + r.id + '" data-d="' + esc(l.dishId) + '" aria-label="Agregar más">' + ic('plus', 15) + '</button></div>' :
        '<div class="mini-qty"><button data-a="coDec" data-d="' + esc(l.id) + '" aria-label="' + (l.qty > 1 ? 'Uno menos' : 'Quitar ' + esc(l.name)) + '">' + ic(l.qty > 1 ? 'minus' : 'x', 15) + '</button><span>' + l.qty + '</span><button data-a="coAdd" data-d="' + esc(l.id) + '" aria-label="Uno más">' + ic('plus', 15) + '</button></div>') +
        '<div class="b" style="min-width:74px;text-align:right;font-size:14px">' + fmt(l.qty * l.price) + '</div></div>';
    }).join(''); })() + '<div class="divider dashed"></div><div class="row between small" style="padding:3px 0"><span>Productos</span><span>' + fmt(sub) + '</span></div>' +
      '<div class="row between small" style="padding:3px 0"><span class="' + (fee ? '' : 'green b') + '">' + (S.cart.mode === 'dom' ? 'Domicilio' : 'Recoges tú') + '</span><span class="' + (fee ? '' : 'green b') + '">' + (fee ? fmt(fee) : 'Gratis') + '</span></div>' + gastoRowsHtml(gastosLines(r, lines)) +
      (disc ? '<div class="row between small green b" style="padding:3px 0"><span class="row" style="gap:6px">' + ic('gift', 15) + 'Premio 5º pedido</span><span>−' + fmt(disc) + '</span></div>' : '') +
      (prm ? '<div class="row between small green b" style="padding:3px 0"><span class="row" style="gap:6px">' + ic('gift', 15) + esc(promoTxt(r, true)) + '</span><span>−' + fmt(prm) + '</span></div>' : '') +
      (promoOn(r) && r.promo.codigo ? '<div class="row mt8" style="gap:8px"><input class="input grow" id="pcode" data-m="co.codigo" data-enter="codeOk" value="' + esc(co.codigo || '') + '" placeholder="Código de promoción" autocapitalize="characters" style="height:42px"><button class="btn btn-ghost btn-sm" data-a="codeOk">Usar</button></div>' +
        (co.codigo && !prm ? '<div class="xs mt4 ' + (String(co.codigo).trim().toUpperCase() === String(r.promo.codigo).toUpperCase() ? 'muted">El código vale en pedidos desde ' + fmt(r.promo.min || 0) : 'red-txt">Ese código no es de ' + esc(r.short)) + '</div>' : '') : '') +
      (promoOn(r) && !prm && !r.promo.codigo && r.promo.min && sub < r.promo.min ? '<div class="xs muted mt4">' + ic('gift', 12) + ' Te faltan ' + fmt(r.promo.min - sub) + ' para ' + esc(promoTxt(r, true).toLowerCase()) + '.</div>' : '') +
      '<div class="divider dashed"></div><div class="row between"><span class="t-h3">Total</span><span class="num" style="font-size:18px">' + fmt(total) + '</span></div></div>' +
      (!disc && rw && rw.ready && sub < rw.min ? '<div class="note green mt12">Tienes un premio de ' + fmt(rw.amount) + '. Se usa en pedidos desde ' + fmt(rw.min) + '.</div>' : '') +
      (short > 0 ? '<div class="note amber mt12">El pedido mínimo es ' + fmt(r.min) + '. Te faltan <b>' + fmt(short) + '</b>. <a class="b" href="#/r/' + r.id + '" style="text-decoration:underline">Agregar más</a></div>' : '') +
      '<button class="btn btn-ghost btn-block mt8" data-a="clearCart">Vaciar carrito</button>' + orderLegal();
    h += '</div><div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="placeOrder"' + (short > 0 || ctaOff(r) || ui.busy || far || lines.some(function (l) { return l.off; }) ? ' disabled' : '') + '>' + ctaTxt(r, 'Hacer pedido · ' + fmt(total)) + '</button></div>';
    return h;
  }
  // Ley 1581: el cliente autoriza el uso de sus datos antes del primer pedido (se pregunta una vez).
  function legalCheck(on, action, html, err) {
    return '<div class="mt12 legal-box' + (err ? ' err' : '') + '"><button class="radio-row check' + (on ? ' on' : '') + '" data-a="' + action + '" style="margin:0;align-items:flex-start"><span class="ring">' + (on ? ic('check', 14, { sw: 3 }) : '') + '</span><span class="grow small" style="text-align:left">' + html + '</span></button></div>';
  }
  // Licorera: el cliente confirma que es mayor de 18 (se pregunta en cada pedido) y sabe que le piden la cédula.
  function edadCheck() {
    var r = S.cart.restId && R(S.cart.restId);
    if (!r || kindOf(r).id !== 'licorera') return '';
    return legalCheck(!!ui.edadOk, 'edadOk', '<b>Soy mayor de 18 años.</b> Sé que el domiciliario me pide la cédula al entregar y no me lo entrega si no la muestro.', ui.edadErr);
  }
  function orderLegal() {
    var ed = edadCheck();
    if (S.legalOk) return ed;
    return ed + legalCheck(false, 'legalOk', 'Autorizo a Pido y Ido y al negocio a usar mi nombre, celular y dirección para entregar este pedido. <a class="link" href="#/legal/privacidad">Política de datos</a> · <a class="link" href="#/legal/terminos">Términos</a>', ui.legalErr);
  }
  function statusLine(o) {
    var r = R(o.restId);
    if (o.status === 'recibido') return o.vistoAt ? r.short + ' recibió tu pedido · ya casi lo acepta' : 'Esperando que ' + r.short + ' acepte';
    if (o.status === 'preparando') return 'Lo están preparando';
    if (o.status === 'preparando' && o.mode === 'dom' && riderOf(o) && o.readyAt) return 'Lo están preparando · ' + callName(riderOf(o).name) + ' lo recoge ' + aLasCo(o.readyAt);
    if (o.status === 'listo') return o.mode === 'rec' ? 'Listo para recoger' : riderOf(o) ? 'Listo, ' + callName(riderOf(o).name) + ' ya viene por él' : 'Listo, buscando quién lo lleva';
    if (o.status === 'sin_respuesta') return 'No respondieron a tiempo';
    if (o.status === 'no_entregado') return 'Cerrado sin entregar';
    if (o.status === 'en_camino') return 'Va en camino';
    if (o.status === 'entregado') return 'Entregado ' + ago(o.deliveredAt);
    if (o.status === 'rechazado') return 'No pudieron aceptarlo';
    if (unpriced(o)) return 'Esperando que ' + r.short + ' confirme el precio';
    return STATUS_TXT[o.status];
  }
  function etaInfo(o) {
    var sf = o.scheduledFor;
    if (sf && o.status === 'recibido') return [horaCo(sf), capi(diaCo(sf)) + ' · ' + (o.wish ? 'esperando que la tienda confirme el precio' : 'esperando que ' + R(o.restId).short + ' acepte')];
    if (sf && o.status === 'preparando' && sf - now() > 45 * 60000) return [horaCo(sf), capi(diaCo(sf)) + ' · ' + R(o.restId).short + ' ya lo aceptó'];
    if (sf && o.status === 'preparando') { var lf = Math.max(5, Math.round((sf - now()) / 60000)); return [lf + ' min', o.mode === 'rec' ? 'Para que esté listo (' + horaCo(sf) + ')' : 'Aprox. para que llegue (' + horaCo(sf) + ')']; }
    if (o.status === 'recibido') return o.vistoAt ? ['Recibido', (o.wish ? 'La tienda ya vio tu lista' : 'El restaurante ya vio tu pedido') + ' ✓'] : ['Esperando', o.wish ? 'Que la tienda confirme el precio' : 'Que el restaurante acepte tu pedido'];
    if (o.status === 'preparando') { var left = Math.max(5, Math.round((o.etaMin || 30) - (now() - o.acceptedAt) / 60000)); return o.mode === 'rec' ? [horaCo(o.acceptedAt + (o.etaMin || 30) * 60000), 'En unos ' + left + ' min · te avisamos cuando esté listo'] : [left + ' min', 'Aprox. para que llegue']; }
    if (o.status === 'listo') return o.mode === 'rec' ? ['¡Listo!', 'Ya puedes ir a recogerlo'] : ['10–15 min', 'Ya está listo, sale en un momento'];
    if (o.status === 'en_camino') { var m = Math.max(2, 12 - Math.round((now() - (o.sentAt || now())) / 60000)); return [Math.max(1, m - 4) + '–' + m + ' min', 'Tu pedido va en camino']; }
    if (o.status === 'entregado') return ['Entregado', 'A las ' + hora(o.deliveredAt)];
    return ['—', statusLine(o)];
  }
  // ---------- "¿Algo salió mal?" (016-reclamo.sql): hasta 24 h después de la entrega, una vez por pedido ----------
  var ISSUES = ['Faltó algo', 'Llegó frío o en mal estado', 'No era lo que pedí', 'Me cobraron mal', 'No me llegó', 'Otro problema'];
  function issueOpen(o) { return o.status === 'entregado' && !o.issue && now() - (o.deliveredAt || o.createdAt || 0) < 24 * 3600000; }
  function issueCard(o, r) {
    if (o.issue) return '<div class="card mt12' + (o.issueDoneAt ? '' : ' issue-card') + '"><div class="b">' + (o.issueDoneAt ? ic('check', 16, { sw: 3 }) + ' ' + esc(r.short) + ' marcó tu reclamo como resuelto' : 'Le avisamos a ' + esc(r.short)) + '</div>' +
      '<div class="small muted mt4">«' + esc(o.issue) + (o.issueNote ? ': ' + esc(o.issueNote) : '') + '»' + (o.issueDoneAt ? '' : ' · Te van a escribir por WhatsApp.') + '</div></div>';
    if (!issueOpen(o)) return '';
    return '<button class="btn btn-ghost btn-block mt8" data-a="issueAsk" data-id="' + o.id + '">' + ic('alert', 16) + ' ¿Algo salió mal?</button>';
  }
  function payDigits(ct) { var d = String(ct.nequi || '').replace(/\D/g, ''); return d.length === 12 && d.indexOf('57') === 0 ? d.slice(2) : d; }
  function payBox(o, r, ct, payApp) {
    return '<div class="pay-box mt12"><div class="row between"><span class="small muted">' + (o.pagoExtra > 0 ? 'Falta (lo que agregaste)' : 'Valor') + '</span><span class="num" style="font-size:22px">' + fmt(o.pagoExtra > 0 ? o.pagoExtra : o.total) + '</span></div>' +
      '<div class="row between mt8"><span class="small muted">' + payApp + ' de ' + esc(r.short) + '</span><button class="pay-copy" data-a="copyPay" data-v="' + esc(payDigits(ct)) + '">' + esc(ct.nequi) + ' ' + ic('copy', 14) + '</button></div></div>';
  }
  // Colores del estado: rojo (esperando) → naranja (preparando) → amarillo (en camino / listo) → verde (entregado).
  function stageOf(o) { return { recibido: 'st-red', preparando: 'st-orange', listo: 'st-yellow', en_camino: 'st-yellow', entregado: 'st-green' }[o.status] || 'st-grey'; }
  // Lo que pidió el cliente, línea por línea (2026-12-12): plato, lo que eligió (acompañamiento, bebida…), adicionales y su nota.
  // «#1», «#2 y #3»: cuando el mismo plato va en varias líneas (cada uno con otros adicionales), cada línea lleva su número.
  function unitNums(list) {
    var cnt = {}, seen = {};
    list.forEach(function (l) { var k = l.dishId || l.id; cnt[k] = (cnt[k] || 0) + 1; });
    return list.map(function (l) {
      var k = l.dishId || l.id, a = (seen[k] || 0) + 1, q = +l.qty || 1; seen[k] = a + q - 1;
      if (cnt[k] < 2) return '';
      return q === 1 ? '#' + a : q === 2 ? '#' + a + ' y #' + (a + 1) : '#' + a + ' a #' + (a + q - 1);
    });
  }
  function unitPill(t) { return t ? '<span class="unit-n">' + t + '</span>' : ''; }
  // Adicionales y nota de UN plato (van con ese plato, no sueltos).
  function lineXtra(l) {
    var xs = l.x || [];
    return (xs.length ? '<div class="ol-x">' + xs.map(function (x) { return '<span>' + ic('plus', 11, { sw: 3 }) + esc(x.n) + '</span>'; }).join('') + '</div>' : '') +
      (l.n ? '<div class="ol-n">' + ic('msg', 12) + '<span>' + esc(l.n) + '</span></div>' : '') +
      (+l.qty > 1 && (xs.length || l.n) ? '<div class="xs muted" style="margin-top:2px">Igual en cada uno</div>' : '');
  }
  // Para la comanda impresa y el texto: «+ Queso», «Nota: sin cebolla» debajo del plato.
  function lineSubTxt(i) { return (i.x || []).map(function (x) { return '+ ' + x.n; }).concat(i.n ? ['Nota: ' + i.n] : []); }
  function lineParts(i) { var m = String(i.name || '').match(/^(.*?) \((.*)\)$/); return m ? { n: m[1], ch: m[2].split(', ').filter(Boolean) } : { n: String(i.name || ''), ch: [] }; }
  function isExtraItem(r, i) { var id = String(i.id || '').split('~')[0], d = (r.dishes || []).filter(function (x) { return x.id === id; })[0]; return !!d && secOf(d) === 'Adicionales'; }
  function orderLines(o, conPrecio) {
    var r = R(o.restId), its = o.items || [], main = its.filter(function (i) { return !isExtraItem(r, i); }), xs = its.filter(function (i) { return isExtraItem(r, i); });
    var nums = unitNums(main);
    var row = function (i, extra, k) {
      var p = lineParts(i.b ? { name: i.b } : i);
      return '<div class="ol-row"><div class="grow" style="min-width:0"><div><b>' + i.qty + '×</b> ' + (extra ? '+ ' : '') + (extra ? '' : unitPill(nums[k])) + esc(p.n) + (i.add ? ' <span class="add-tag">Agregado</span>' : '') + '</div>' +
        (p.ch.length ? '<div class="ol-ch">' + p.ch.map(function (c) { return '<span>' + ic('check', 11, { sw: 3 }) + esc(c) + '</span>'; }).join('') + '</div>' : '') + (extra ? '' : lineXtra(i)) + '</div>' +
        (conPrecio ? '<span class="ol-p">' + fmt(i.qty * i.price) + '</span>' : '') + '</div>';
    };
    return main.map(function (i, k) { return row(i, false, k); }).join('') +
      (xs.length ? '<div class="ol-h">' + (main.some(function (i) { return (i.x || []).length; }) ? 'Adicionales aparte' : 'Adicionales') + '</div>' + xs.map(function (i) { return row(i, true); }).join('') : '') +
      (String(o.note || '').trim() ? '<div class="ol-note">' + ic('msg', 14) + '<span><b>Tu nota:</b> ' + esc(o.note) + '</span></div>' : '');
  }
  // ---------- Agregar algo a un pedido en curso (049-agregar.sql) ----------
  // Mientras está Recibido o Preparando. Recibido: se suma de una vez. Preparando: el negocio acepta o no (puede que ya esté cocinando).
  var ADD_MAX = 3;
  function addOk(o) { return !!o && o.mine && !o.wish && (o.status === 'recibido' || o.status === 'preparando') && !o.agregar && (o.agregados || []).length < ADD_MAX && !isShop(R(o.restId)); }
  function addTarget() { var id = S.cart && S.cart.addTo; return id ? order(id) : null; }
  function addTotal(o, sub) { return Math.max((o.subtotal || 0) + sub + (o.fee || 0) + (o.empaque || 0) - (o.discount || 0) - (o.promoDesc || 0), 0); }
  function addLast(o) { var l = o.agregados || []; return l.length ? l[l.length - 1] : null; }
  // Lo mismo que hace el servidor (demo y mientras llega la respuesta).
  function addMerge(o, lines, sub, cash) {
    var tot = addTotal(o, sub), paid = o.pay !== 'ef' && (o.paidClaimAt || o.payOk === true);
    if (paid) { o.pagoExtra = (o.pagoExtra || 0) + (tot - o.total); o.paidClaimAt = null; o.payOk = null; }
    o.items = (o.items || []).concat(lines); o.subtotal = (o.subtotal || 0) + sub; o.total = tot;
    if (o.pay === 'ef') o.cashGiven = Math.max(cash || 0, tot);
  }
  function addLinesHtml(lines) { return (lines || []).map(function (i) { return '<div class="row between small" style="padding:2px 0"><span><b>' + i.qty + '×</b> ' + esc(i.name) + '</span><span>' + fmt(i.qty * i.price) + '</span></div>'; }).join(''); }
  // Cliente: tarjeta en la pantalla del pedido.
  function addCard(o, r) {
    var h = '', last = addLast(o);
    if (o.agregar) {
      h += '<div class="card mt12 add-wait"><div class="row" style="gap:10px"><span class="pi">' + ic('clock', 18, { sw: 2.4 }) + '</span><div class="grow"><div class="b">Esperando que ' + esc(r.short) + ' acepte lo que agregaste</div><div class="xs muted">Puede que ya esté cocinando. Te avisamos aquí.</div></div></div>' +
        '<div class="mt8">' + addLinesHtml(o.agregar.lines) + '</div><div class="row between small b mt4"><span>Nuevo total si lo aceptan</span><span>' + fmt(addTotal(o, o.agregar.sub)) + '</span></div>' +
        '<button class="btn btn-ghost btn-xs btn-block mt8" data-a="addCancelAsk" data-id="' + o.id + '">Ya no lo quiero</button></div>';
    } else if (last && !last.directo && last.at && now() - (typeof last.at === 'number' ? last.at : Date.parse(last.at)) < 2 * 3600000) {
      h += last.estado === 'ok'
        ? '<div class="note green mt12">' + ic('check', 14, { sw: 3 }) + ' <b>' + esc(r.short) + ' aceptó lo que agregaste</b> (+' + fmt(last.sub) + '). Tu nuevo total es ' + fmt(o.total) + '.</div>'
        : '<div class="note amber mt12"><b>' + esc(r.short) + ' no pudo agregarlo.</b> ' + esc(last.motivo || 'Ya no alcanzaban.') + ' Tu pedido sigue igual y no pagas nada más.</div>';
    }
    if (addOk(o)) h += '<button class="btn btn-outline btn-block mt12" data-a="addStart" data-id="' + o.id + '">' + ic('plus', 18, { sw: 2.4 }) + ' Agregar algo a este pedido</button>' +
      '<div class="xs muted center mt4">' + (o.status === 'recibido' ? 'Se suma a este mismo pedido.' : 'Se suma si ' + esc(r.short) + ' todavía alcanza. Te pregunta antes.') + '</div>';
    return h;
  }
  // Cliente: «Confirmar» cuando el carrito es para agregar a un pedido.
  function scrAgregar() {
    var o = addTarget(), r = R(S.cart.restId), lines = cartLines();
    if (!o || !addOk(o)) return '<div class="screen">' + topbar('Agregar a tu pedido', '/pedidos') + '<div class="empty"><div class="ic">' + ic('bag', 28) + '</div><div class="b" style="color:var(--text)">Ya no se puede agregar a este pedido</div><div class="small mt4">' + (o && o.agregar ? 'Ya le preguntaste a ' + esc(r.short) + ' por algo que agregaste. Espera su respuesta.' : 'Ya salió o ya está cerrado. Puedes hacer un pedido nuevo.') + '</div><button class="btn btn-primary mt16" data-a="addQuit">Volver</button></div></div>';
    var sub = cartSubtotal(), tot = addTotal(o, sub), co = S.co, paid = o.pay !== 'ef' && (o.paidClaimAt || o.payOk === true);
    if (co.cash !== 'exact' && co.cash !== 'bills') co.cash = 'exact';
    var h = '<div class="screen has-cta">' + topbar('Agregar a tu pedido', '/r/' + r.id, 'Pedido #' + o.id + ' · ' + r.name);
    h += '<div class="note ' + (o.status === 'recibido' ? 'green' : 'amber') + ' row" style="gap:10px;align-items:flex-start">' + ic(o.status === 'recibido' ? 'check' : 'clock', 18, { sw: 2.4 }) + '<span>' + (o.status === 'recibido'
      ? 'Se suma a tu pedido #' + o.id + '. ' + esc(r.short) + ' lo ve todo junto cuando lo acepte.'
      : '<b>' + esc(r.short) + ' ya está preparando tu pedido.</b> Le preguntamos si todavía puede agregar esto. Te avisamos aquí.') + '</span></div>';
    if (!lines.length) return h + '<div class="empty"><div class="b" style="color:var(--text)">Elige qué quieres agregar</div><a class="btn btn-primary mt16" href="#/r/' + r.id + '">Ver el menú</a><button class="btn btn-ghost mt8" data-a="addQuit">No agregar nada</button></div></div>';
    h += '<div class="card mt12"><div class="row between" style="margin-bottom:6px"><span class="t-h3">Lo que agregas</span><a class="link small b" href="#/r/' + r.id + '">' + ic('plus', 14) + ' Agregar más</a></div>' + lines.map(function (l) {
      return '<div class="sum-line"><div class="grow"><div class="b" style="font-size:14px">' + esc(l.name) + '</div><div class="xs ' + (l.off ? 'red-txt b">Agotado hoy · quítalo' : 'muted">' + fmt(l.price) + ' c/u') + '</div></div>' +
        '<div class="mini-qty"><button data-a="coDec" data-d="' + esc(l.id) + '" aria-label="' + (l.qty > 1 ? 'Uno menos' : 'Quitar ' + esc(l.name)) + '">' + ic(l.qty > 1 ? 'minus' : 'x', 15) + '</button><span>' + l.qty + '</span><button data-a="coAdd" data-d="' + esc(l.id) + '" aria-label="Uno más">' + ic('plus', 15) + '</button></div>' +
        '<div class="b" style="min-width:74px;text-align:right;font-size:14px">' + fmt(l.qty * l.price) + '</div></div>';
    }).join('') + '<div class="divider dashed"></div><div class="row between small" style="padding:3px 0"><span>Tu pedido de antes</span><span>' + fmt(o.total) + '</span></div>' +
      '<div class="row between small" style="padding:3px 0"><span>Lo que agregas</span><span>+ ' + fmt(sub) + '</span></div>' +
      '<div class="xs muted">El domicilio no cambia.</div>' +
      '<div class="divider dashed"></div><div class="row between"><span class="t-h3">Nuevo total</span><span class="num" style="font-size:18px">' + fmt(tot) + '</span></div></div>';
    h += '<div class="card mt12"><div class="t-h3">Pago</div>';
    var keep = o.pay === 'ef' && co.cash === 'exact' && o.cashGiven > o.total && o.cashGiven >= tot;
    if (keep) h += '<div class="small muted mt4">Pagas todo en efectivo al recibir: ' + fmt(tot) + '.</div><div class="note green mt12"><div class="row between"><span>Sigues pagando con</span><b>' + (o.cashBills ? esc(o.cashBills) : fmt(o.cashGiven)) + '</b></div><div class="row between b mt4"><span>Tu cambio ahora</span><span>' + fmt(o.cashGiven - tot) + '</span></div></div><button class="link small b mt8" data-a="cash" data-v="bills">Pagar con otros billetes</button>';
    else if (o.pay === 'ef') h += '<div class="small muted mt4">Pagas todo en efectivo al recibir: ' + fmt(tot) + '.' + (o.cashGiven > o.total && o.cashGiven < tot ? ' Con ' + fmt(o.cashGiven) + ' ya no alcanza: dinos con qué billetes pagas.' : '') + '</div>' + cashBox(tot, false);
    else h += '<div class="small mt8">' + (paid ? 'Ya pagaste ' + fmt(o.total) + ' por ' + (o.pay === 'nequi' ? 'Nequi' : 'Daviplata') + '. Si ' + esc(r.short) + ' acepta, transfieres solo los <b>' + fmt(sub) + '</b> que faltan.' : 'Pagas el nuevo total de <b>' + fmt(tot) + '</b> por ' + (o.pay === 'nequi' ? 'Nequi' : 'Daviplata') + '.') + '</div>';
    h += '</div><button class="btn btn-ghost btn-block mt8" data-a="addQuit">No agregar nada</button>';
    return h + '</div><div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="placeAdd"' + (ui.busy || lines.some(function (l) { return l.off; }) ? ' disabled' : '') + '>' + ic('plus', 18, { sw: 2.4 }) + ' Agregar al pedido · ' + fmt(sub) + '</button></div>';
  }
  // Negocio: el cliente quiere agregar algo (pedido en Preparando o Listo).
  function addBoxRest(o) {
    var a = o.agregar; if (!a) return '';
    var tot = addTotal(o, a.sub), paid = o.pay !== 'ef' && (o.paidClaimAt || o.payOk === true);
    return '<div class="add-box mt8" id="add-' + esc(o.id) + '"><div class="row" style="gap:8px"><span class="na-bell">' + ic('bell', 16, { sw: 2.4 }) + '</span><b class="grow">El cliente quiere agregar</b><span class="b">+ ' + fmt(a.sub) + '</span></div>' +
      '<div class="mt8">' + addLinesHtml(a.lines) + '</div>' +
      '<div class="xs mt8">Nuevo total ' + fmt(tot) + (o.pay === 'ef' ? (a.cash > tot ? ' · paga con ' + fmt(a.cash) + ', cambio ' + fmt(a.cash - tot) : ' · paga justo') : paid ? ' · te transfiere ' + fmt(a.sub) + ' más' : '') + '.' + (o.riderId && o.riderId !== 'yo' ? ' Si ya le avisaste al domiciliario, reenvíale el pedido.' : '') + '</div>' +
      '<div class="row mt8" style="gap:8px"><button class="btn btn-outline btn-sm" style="flex:1" data-a="addNoAsk" data-id="' + o.id + '">No se puede</button><button class="btn btn-primary btn-sm" style="flex:1.6" data-a="addSi" data-id="' + o.id + '">' + ic('check', 16, { sw: 2.6 }) + ' Aceptar</button></div></div>';
  }
  function addWaiting() { return S.restId ? S.orders.filter(function (o) { return o.restId === S.restId && o.agregar && ['preparando', 'listo', 'recibido'].indexOf(o.status) >= 0; }) : []; }
  // Cliente: el negocio respondió a lo que agregué = sonido + aviso, una vez.
  var addPrev = null;
  function avisoAgregado() {
    var now2 = {}, hits = [];
    (S.orders || []).forEach(function (o) { if (!o.mine) return; now2[o.id] = o.agregar ? 'p' : String((o.agregados || []).length); if (addPrev && addPrev[o.id] === 'p' && !o.agregar && addLast(o)) hits.push(o); });
    addPrev = now2;
    var zona = parse().parts[0];
    if (!hits.length || zona === 'rest' || zona === 'dom' || zona === 'admin') return;
    var o = hits[0], rr = R(o.restId), l = addLast(o), nm = rr ? rr.short || rr.name : 'El negocio';
    if (l.estado === 'ok') { beep('ok'); bigAlert('¡' + nm + ' aceptó lo que agregaste!', 'Nuevo total ' + fmt(o.total) + '.', 'si'); }
    else { beep('no'); bigAlert(nm + ' no pudo agregarlo', l.motivo || 'Tu pedido sigue igual.', 'no'); }
  }
  function scrPedido(id) {
    var o = order(id);
    if (!o) return '<div class="screen">' + topbar('Pedido', '/pedidos') + '<div class="empty">No encontramos este pedido.</div></div>';
    var r = R(o.restId), e = etaInfo(o);
    var steps = o.mode === 'rec' ? ['Recibido', 'Preparando', 'Listo', 'Entregado'] : ['Recibido', 'Preparando', 'En camino', 'Entregado'];
    var idx = { recibido: 0, preparando: 1, listo: o.mode === 'rec' ? 2 : 1, en_camino: 2, entregado: 3 }[o.status];
    var others = myActive();
    var sw = others.length > 1 && others.indexOf(o) >= 0 ? '<div class="ord-switch">' + others.map(function (x) { return '<a class="' + (x === o ? 'on' : '') + '" href="#/pedido/' + x.id + '">' + stageDot(x) + esc(R(x.restId).short) + '</a>'; }).join('') + '</div>' : '';
    var h = '<div class="screen flush has-tabs"><div class="status-head ' + stageOf(o) + '">' + sw + '<div class="row between"><div class="small" style="opacity:.85">Pedido #' + o.id + ' · ' + r.name + '</div><a href="#/pedidos" class="small b" style="opacity:.9">Mis pedidos</a></div>';
    if (o.status === 'rechazado' || o.status === 'sin_respuesta' || o.status === 'no_entregado') {
      var ttl = o.status === 'rechazado' ? 'No pudieron aceptar tu pedido' : o.status === 'sin_respuesta' ? r.short + ' no respondió a tiempo' : 'Pedido cerrado sin entregar';
      var why = o.status === 'rechazado' ? esc(o.rejectReason || 'El restaurante está muy lleno ahora.') + ' No se cobró nada.'
        : o.status === 'sin_respuesta' ? 'Nadie aceptó tu pedido en ' + NO_RESP_MIN + ' minutos, así que lo cerramos. No se cobró nada.'
        : esc(r.short) + ' cerró el pedido: ' + esc(o.rejectReason || 'No se entregó.') + (o.pay !== 'ef' && o.paidClaimAt ? ' Si ya transferiste, escríbeles para que te devuelvan el dinero.' : ' Si crees que es un error, habla con ' + esc(r.short) + '.');
      h += '<h1 class="mt12" style="font-size:28px">' + esc(ttl) + '</h1><div class="small mt8" style="opacity:.85">' + why + '</div></div>' +
        '<div class="pad" style="margin-top:-40px"><div class="card raised"><a class="btn btn-primary btn-block" href="#/inicio">' + (isShop(r) ? 'Ver otras tiendas' : 'Pedir en otro restaurante') + '</a></div></div></div>' + tabs('cliente', 'pedidos');
      return h;
    }
    var progHead = o.scheduledFor && (o.status === 'recibido' || (o.status === 'preparando' && o.scheduledFor - now() > 45 * 60000));
    h += '<div class="small mt12" style="opacity:.85">' + (progHead ? (o.mode === 'rec' ? 'Programado para recoger' : 'Programado para') : o.status === 'preparando' && o.mode === 'rec' && !o.scheduledFor ? esc(r.short) + ' lo tiene listo ' + (horaCo(o.acceptedAt + (o.etaMin || 30) * 60000).indexOf('1:') === 0 ? 'a la' : 'a las') : o.status === 'en_camino' || o.status === 'preparando' ? 'Llega en' : '') + '</div><div class="eta">' + e[0] + '</div><div style="opacity:.9">' + e[1] + '</div></div>';
    var priced = o.wish && ['preparando', 'listo', 'en_camino'].indexOf(o.status) >= 0;
    // Nequi / Daviplata: un paso propio para el pago, aparte del estado del pedido (pay_ok de 015-cierre.sql).
    var cells = steps.map(function (s, i) {
      var cls = i < idx || o.status === 'entregado' ? 'done' : i === idx ? 'active' : '';
      return { t: s, cls: cls, on: i === idx, st: ['st-red', 'st-orange', 'st-yellow', 'st-green'][i] };
    });
    if (o.pay !== 'ef' && !unpriced(o)) {
      var pc = o.payOk === true || (o.status === 'entregado' && o.payOk !== false) ? 'done' : o.payOk === false ? 'bad' : o.status === 'recibido' ? '' : 'active';
      // Primero se paga y después se prepara: el pago va justo después de Recibido.
      cells.splice(1, 0, { t: pc === 'done' ? 'Pagado' : pc === 'bad' ? 'Pago no llegó' : o.paidClaimAt ? 'Revisando pago' : 'Pagar', cls: pc, on: pc === 'active' || pc === 'bad', pay: true, st: 'st-orange' });
    }
    h += '<div class="pad" style="margin-top:-44px"><div class="card raised"><div class="progress" style="grid-template-columns:repeat(' + cells.length + ',1fr)">' + cells.map(function (c) {
      return '<div class="' + (c.st || '') + '"><div class="bar ' + c.cls + (c.pay ? ' pay' : '') + '"><i style="width:' + (c.cls === 'done' || c.cls === 'bad' ? '100%' : c.cls === 'active' ? '50%' : '0') + '"></i></div><div class="lbl' + (c.on ? ' on' : '') + (c.cls === 'bad' ? ' bad' : '') + (c.pay && c.cls === 'done' ? ' paid' : '') + '">' + c.t + '</div></div>';
    }).join('') + '</div>';
    var rd = riderOf(o);
    if (o.status === 'en_camino' && rd) {
      var c = avColor(rd.id);
      h += '<div class="divider"></div><div class="row"><div class="avatar" style="background:' + c[0] + ';color:' + c[1] + '">' + initials(rd.name) + '</div><div class="grow"><div class="b">' + esc(rd.name) + '</div><div class="small muted">' + (o.pickedAt ? 'Recogió tu pedido a las ' + hora(o.pickedAt) : 'Domiciliario del restaurante · ' + esc((rd.vehicle || 'Moto').toLowerCase())) + '</div></div>' +
        '<a class="icon-btn green" href="' + waLink(rd.phone, 'Hola ' + first(rd.name) + ', soy ' + S.user.name + ' (pedido #' + o.id + ').') + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + ic('msg', 20) + '</a><a class="icon-btn green" href="tel:' + rd.phone + '" aria-label="Llamar">' + ic('phone', 20) + '</a><button class="icon-btn" data-a="copyPay" data-v="' + esc(String(rd.phone).replace(/\D/g, '')) + '" aria-label="Copiar número">' + ic('copy', 18) + '</button></div>';
    } else if (o.status === 'en_camino' && o.riderId === 'yo') {
      h += '<div class="divider"></div><div class="row"><div class="avatar">' + ic('store', 22) + '</div><div class="grow"><div class="b">Lo lleva el restaurante</div><div class="small muted">' + r.name + '</div></div>' + (contactFor(o).phone ? '<a class="icon-btn green" href="tel:' + contactFor(o).phone + '" aria-label="Llamar">' + ic('phone', 20) + '</a><button class="icon-btn" data-a="copyPay" data-v="' + esc(String(contactFor(o).phone).replace(/\D/g, '')) + '" aria-label="Copiar número">' + ic('copy', 18) + '</button>' : '') + '</div>';
    }
    if (o.status === 'preparando' && o.mode === 'dom' && !o.riderId && !(o.scheduledFor && o.scheduledFor - now() > 45 * 60000))
      h += '<div class="divider"></div><div class="row small" style="gap:10px"><span class="pi">' + ic('bike', 18) + '</span><span class="grow">' + esc(r.short) + ' está preparando tu pedido y elige el domiciliario que te lo lleva. Cuando salga, aquí ves quién es.</span></div>';
    h += '</div>' + addCard(o, r);
    if (o.status !== 'entregado') {
      h += '<div class="pin-box mt12"><div class="b" style="color:var(--soft-t)">' + (o.mode === 'rec' ? 'Dale este código al recoger' : 'Dale este código a ' + (rd ? esc(callName(rd.name)) : 'quien te entregue') + ' al recibir') + '</div>' +
        '<div class="pin">' + String(o.pin || '····').split('').map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div><div class="small" style="color:var(--soft-t)">Así sabemos que el pedido llegó a la persona correcta.</div></div>';
    }
    if (o.status === 'en_camino' || o.status === 'listo') {
      h += '<div class="card mt12 row" style="gap:12px"><div class="grow"><div class="b">¿Ya te llegó?</div><div class="small muted">Si nadie te pidió el código, confírmalo tú.</div></div><button class="btn btn-green btn-sm" data-a="gotIt" data-id="' + o.id + '">' + ic('check', 16, { sw: 2.6 }) + ' Ya lo recibí</button></div>';
    }
    if (priced) {
      h += '<div class="card mt12" style="box-shadow:inset 0 0 0 2px var(--green)"><div class="row" style="gap:10px"><span class="pi">' + ic('check', 18, { sw: 2.6 }) + '</span><div class="grow"><div class="b">' + esc(r.short) + ' confirmó el precio</div><div class="small muted">Productos ' + fmt(o.subtotal) + (o.fee ? ' + domicilio ' + fmt(o.fee) : '') + '</div></div><div class="num" style="font-size:20px">' + fmt(o.total) + '</div></div>' +
        (o.status === 'preparando' ? '<button class="btn btn-ghost btn-block mt8" data-a="cancelOrder" data-id="' + o.id + '">No estoy de acuerdo · cancelar</button>' : '') + '</div>';
    }
    if (o.pay !== 'ef' && o.status !== 'entregado' && !unpriced(o)) {
      var payApp = o.pay === 'nequi' ? 'Nequi' : 'Daviplata', ct = o.status === 'recibido' ? {} : contactFor(o);
      // Título arriba: «Paga con Nequi», o la confirmación cuando ya pagó.
      var payT = o.status !== 'recibido' && ct.nequi && o.payOk === true ? '<div class="pay-title ok">' + ic('check', 18, { sw: 3 }) + esc(r.short) + ' confirmó tu pago</div>'
        : o.status !== 'recibido' && ct.nequi && o.paidClaimAt && o.payOk !== false ? '<div class="pay-title ok">' + ic('check', 18, { sw: 3 }) + 'Le avisamos a ' + esc(r.short) + ' que ya pagaste</div>'
        : '<div class="pay-title">' + ic('wallet', 18) + 'Paga con ' + payApp + '</div>';
      h += '<div class="card mt12">' + payT +
        (o.status === 'recibido' ? '<div class="small muted mt4">Cuando ' + esc(r.short) + ' acepte tu pedido, aquí te mostramos el número para transferir.</div>'
          : ct.nequi ? payBox(o, r, ct, payApp) +
            (o.payOk === true ? '<div class="xs muted mt8">Ya no tienes que hacer nada más con el pago.</div>'
              : o.payOk === false ? '<div class="note amber mt12">' + esc(r.short) + ' todavía no ve tu transferencia. Revisa que salió bien' + (o.paidClaimAt ? '' : ' y toca <b>Ya transferí</b>') + '.' + (o.paidClaimAt ? '' : '<button class="btn btn-green btn-sm btn-block mt8" data-a="markPaid" data-id="' + o.id + '">' + ic('check', 18) + ' Ya transferí</button>') + '</div>'
              : o.paidClaimAt ? '<div class="xs muted mt8">' + esc(r.short) + ' lo revisa en su ' + payApp + ' y te confirma aquí.</div>'
              : '<button class="btn btn-pay btn-block mt12" data-a="payApp" data-id="' + o.id + '">' + ic('wallet', 18) + ' Pagar con ' + payApp + '</button>' +
                '<button class="btn btn-green btn-block mt8" data-a="markPaid" data-id="' + o.id + '">' + ic('check', 18) + ' Ya transferí</button>' +
                '<div class="xs muted mt8 center">Copiamos el número, abrimos ' + payApp + ' y al volver aquí te preguntamos si ya pagaste.</div>')
          : '<div class="small muted mt4">' + (ct.loading ? 'Cargando el número…' : 'Paga al recibir o pregúntale al domiciliario.') + '</div>') + '</div>';
    }
    h += '<div class="card mt12 small">' + (o.discount ? '<div class="row between green b" style="padding:3px 0"><span>Premio 5º pedido (ya descontado)</span><span>−' + fmt(o.discount) + '</span></div>' : '') +
      (o.promoDesc ? '<div class="row between green b" style="padding:3px 0"><span>' + esc(o.promoTxt || 'Promoción') + ' (ya descontado)</span><span>−' + fmt(o.promoDesc) + '</span></div>' : '') + (unpriced(o) ? '<div class="row between" style="padding:3px 0"><span class="muted">Total</span><span class="b">Por confirmar</span></div>' : o.pay === 'ef' ? '<div class="row between" style="padding:3px 0"><span class="muted">Pagas en efectivo</span><span class="b">' + fmt(o.total) + '</span></div>' +
      (o.cashGiven > o.total ? '<div class="row between" style="padding:3px 0"><span class="muted">Ten listo</span><span class="b" style="text-align:right">' + (o.cashBills ? esc(o.cashBills) : fmt(o.cashGiven)) + ' · cambio ' + fmt(o.cashGiven - o.total) + '</span></div>' : '') : '<div class="row between" style="padding:3px 0"><span class="muted">Total</span><span class="b">' + fmt(o.total) + '</span></div>') +
      '<div class="row between" style="padding:3px 0"><span class="muted">' + (o.mode === 'rec' ? 'Recoges en' : 'Entrega') + '</span><span class="b" style="text-align:right;max-width:65%">' + esc(o.mode === 'rec' ? r.address : o.customer.address) + '</span></div>' +
      (o.wish && !o.wishLines ? '<div class="row between" style="padding:3px 0"><span class="muted">Pediste</span><span style="text-align:right;max-width:65%;white-space:pre-line">' + esc(o.wish === '(Ver la foto)' ? 'Lista en foto' : o.wish) + '</span></div>' : '') +
      (o.wishImg ? '<div class="row" style="justify-content:flex-end;padding-top:6px">' + wishPic(o, false) + '</div>' : '') + '</div>' +
      (o.wishLines ? wlCliente(o) : o.wish ? '' : '<div class="card mt12"><div class="t-h3">Tu pedido</div><div class="ol mt8">' + orderLines(o, true) + '</div></div>');
    if (o.status === 'entregado') {
      h += o.rating ? '<div class="card mt12 center"><div class="small muted">Tu calificación</div><div style="color:var(--orange);font-size:24px;letter-spacing:2px">' + '★★★★★'.slice(0, o.rating) + '<span style="color:#E9E3DB">' + '★★★★★'.slice(o.rating) + '</span></div></div>'
        : '<a class="btn btn-primary btn-block mt12" href="#/calificar/' + o.id + '">Calificar pedido</a>';
      h += '<button class="btn btn-outline btn-block mt12" data-a="reorder" data-id="' + o.id + '">' + ic('refresh', 18, { sw: 2.4 }) + ' Pedir lo mismo otra vez</button>' +
        '<button class="btn btn-ghost btn-block mt8" data-a="recibo" data-id="' + o.id + '">' + ic('receipt', 17) + ' Ver recibo</button>' + issueCard(o, r) + stampCard('mt12');
    }
    // demo helper
    if (['recibido', 'preparando', 'listo', 'en_camino'].indexOf(o.status) >= 0) {
      var next = o.status === 'en_camino' && o.riderId && o.riderId !== 'yo'
        ? '<a class="btn btn-outline btn-block mt8" href="#/wa/' + o.id + '">Abrir el WhatsApp del domiciliario</a>'
        : '<a class="btn btn-outline btn-block mt8" href="#/rest?r=' + o.restId + '">Abrir el panel del restaurante</a>';
      if (!ONLINE) h += '<div class="demo-bar mt16"><b>Modo demo</b>En la vida real el restaurante y el domiciliario hacen el siguiente paso desde su propio celular. Aquí lo puedes hacer tú:' + next + '</div>';
      else if (o.status === 'recibido') h += (o.vistoAt ? '<div class="note green mt16 center">' + ic('check', 14, { sw: 3 }) + ' <b>' + esc(r.short) + ' recibió tu pedido</b> y lo está revisando.</div>' : '') + '<div class="note grey mt16 center">' + (o.vistoAt ? '' : 'Le avisamos a ' + esc(r.short) + '.') + (o.wish ? ' Aquí ves el precio cuando lo confirme.' : '') + ' Si no responde ' + (o.scheduledFor ? aLasCo(noRespAt(o)).replace(/^a la/, 'antes de la') : 'en ' + NO_RESP_MIN + ' minutos') + ', se cancela solo y no pagas nada.</div>';
      if (o.status === 'recibido') h += '<button class="btn btn-ghost btn-block mt8" data-a="cancelOrder" data-id="' + o.id + '">Cancelar pedido</button>';
    }
    h += '</div></div>' + tabs('cliente', 'pedidos');
    return h;
  }
  function scrCalificar(id) {
    var o = order(id); if (!o) return scrPedidos();
    var r = R(o.restId);
    if (!ui.rate || ui.rate.id !== id) ui.rate = { id: id, stars: 0, tags: {} };
    var d = r.dishes.filter(function (x) { return o.items[0] && x.id === o.items[0].id; })[0];
    var shopR = isShop(r), tags = shopR ? ['Todo completo', 'Rápido', 'Buen precio', 'Buena atención'] : ['Llegó caliente', 'Buena porción', 'Rápido', 'Bien empacado'];
    return '<div class="screen has-cta center"><div class="big-check">' + ic('check', 44, { sw: 2.6 }) + '</div>' +
      '<h1 class="t-title mt16">' + (shopR ? '¡Listo' : '¡Buen provecho') + ', ' + esc(first(o.customer.name)) + '!</h1><div class="muted mt8">Tu pedido de ' + r.name + ' llegó a las ' + hora(o.deliveredAt || now()).replace(/\.$/, '') + '.</div>' +
      '<div class="card mt20">' + (d ? photo(d.img, '', 'height:150px;border-radius:12px') : cover(r, '', 'height:150px;border-radius:12px')) + '<div class="t-h3 mt16">' + (shopR ? '¿Qué tal te atendieron?' : '¿Qué tal estuvo la comida?') + '</div>' +
      '<div class="stars mt8">' + [1, 2, 3, 4, 5].map(function (n) { return '<button data-a="star" data-v="' + n + '" aria-label="' + n + ' estrellas" style="color:' + (n <= ui.rate.stars ? '#FF6B2C' : '#E9E3DB') + '">' + ic('star', 34, { fill: true, sw: 1 }) + '</button>'; }).join('') + '</div>' +
      '<div class="chips mt16" style="justify-content:center">' + tags.map(function (t) { return '<button class="chip g sm' + (ui.rate.tags[t] ? ' on' : '') + '" data-a="tag" data-v="' + t + '">' + t + '</button>'; }).join('') + '</div>' +
      '<textarea class="input mt16" id="revTxt" data-m="ui.rate.txt" rows="3" maxlength="400" placeholder="Cuéntale a otros vecinos qué tal (opcional)" style="text-align:left">' + esc(ui.rate.txt || '') + '</textarea><div class="xs muted mt4" style="text-align:left">Lo ven todos en la página de ' + esc(r.short) + ' con tu primer nombre.</div></div>' +
      '</div><div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="sendRating" data-id="' + id + '"' + (ui.rate.stars ? '' : ' disabled') + '>Enviar calificación</button><a class="btn btn-ghost btn-block" href="#/inicio" style="height:44px">Ahora no</a></div>';
  }
  function orderRow(o, href) {
    var r = R(o.restId);
    return '<a class="list-row" href="' + href + '">' + cover(r, 'thumb') + '<div class="grow"><div class="row between"><span class="b">#' + o.id + ' · ' + r.short + '</span>' + statusBadge(o) + '</div><div class="small muted ellipsis mt4">' + esc(itemsTxt(o)) + ' · ' + fmt(o.total) + '</div>' + (progTag(o) ? '<div class="mt4">' + progTag(o) + '</div>' : '<div class="xs muted">' + ago(o.createdAt) + '</div>') + '</div></a>';
  }
  function scrPedidos() {
    var mine = S.orders.filter(function (o) { return o.mine; });
    var act = mine.filter(function (o) { return ['recibido', 'preparando', 'listo', 'en_camino'].indexOf(o.status) >= 0; });
    var past = mine.filter(function (o) { return act.indexOf(o) < 0; });
    return '<div class="screen has-tabs">' + topbar('Mis pedidos') +
      (act.length ? '<div class="t-h3">En curso</div><div class="card mt8" style="padding:4px 14px">' + act.map(function (o) { return orderRow(o, '#/pedido/' + o.id); }).join('') + '</div>' : '') +
      '<div class="t-h3 mt20">Anteriores</div>' + (past.length ? '<div class="card mt8" style="padding:4px 14px">' + past.map(function (o) { return o.status === 'entregado' && R(o.restId).id ? '<div class="past-row">' + orderRow(o, '#/pedido/' + o.id) + '<button class="btn btn-soft btn-xs" data-a="reorder" data-id="' + o.id + '">' + ic('refresh', 15, { sw: 2.4 }) + 'Repetir</button></div>' : orderRow(o, '#/pedido/' + o.id); }).join('') + '</div>' : '<div class="empty">Aún no tienes pedidos anteriores.</div>') +
      '</div>' + tabs('cliente', 'pedidos');
  }
  function scrPerfil() {
    var c = avColor('luz');
    return '<div class="screen has-tabs">' + topbar('Perfil') +
      '<div class="card row"><div class="avatar" style="background:' + c[0] + ';color:' + c[1] + '">' + initials(S.user.name) + '</div><div class="grow"><div class="t-h3">' + esc(S.user.name) + '</div><div class="small muted">' + (S.user.phone ? phoneFmt(S.user.phone) + ' · ' : '') + 'Villanueva</div></div></div>' +
      cuentaCard() +
      '<div class="card mt12"><div class="field"><label class="label" for="pn">Nombre</label><input class="input" id="pn" data-m="user.name" value="' + esc(S.user.name) + '"></div>' +
      (loginOn() && S.custPhone ? '' : '<div class="field"><label class="label" for="pp">Celular / WhatsApp</label><input class="input" id="pp" data-m="user.phone" inputmode="tel" value="' + esc(S.user.phone) + '"></div>') +
      '<div class="field"><label class="label" for="pa">Dirección</label><textarea class="input" id="pa" data-m="user.address" rows="2">' + esc(S.user.address) + '</textarea></div>' +
      '<button class="btn btn-green btn-sm btn-block mt12" data-a="saveProfile">Guardar</button></div>' +
      '<div class="card mt12" style="padding:4px 14px">' +
      '<button class="menu-row" data-a="editAddress"><span class="mi">' + ic('pin', 20) + '</span><span class="grow">Mis direcciones' + (addrList().length ? ' <span class="xs muted">· ' + addrList().length + '</span>' : '') + '</span>' + ic('right', 18) + '</button>' +
      '<a class="menu-row" href="#/alcalde"><span class="mi" style="background:#FFF1C9;color:#8A6200">' + ic('crown', 20) + '</span><span class="grow">Alcalde de ' + esc(myTown()) + (invN() ? ' <span class="xs muted">· invitaste ' + invN() + '</span>' : '') + '</span>' + ic('right', 18) + '</a>' +
      '<button class="menu-row" data-a="invitarAmigo"><span class="mi">' + ic('share', 20) + '</span><span class="grow">Invita a un amigo a Pido y Ido</span>' + ic('right', 18) + '</button>' +
      '<a class="menu-row" href="#/dom"><span class="mi">' + ic('bike', 20) + '</span><span class="grow">Quiero ser domiciliario</span>' + ic('right', 18) + '</a>' +
      '<a class="menu-row" href="#/rest"><span class="mi">' + ic('store', 20) + '</span><span class="grow">Panel del restaurante</span>' + ic('right', 18) + '</a>' +
      '<a class="menu-row" href="#/"><span class="mi">' + ic('swap', 20) + '</span><span class="grow">Cambiar de rol</span>' + ic('right', 18) + '</a>' +
      '<a class="menu-row" href="#/legal/privacidad"><span class="mi">' + ic('lock', 20) + '</span><span class="grow">Tus datos y privacidad</span>' + ic('right', 18) + '</a>' +
      '<a class="menu-row" href="#/legal/terminos"><span class="mi">' + ic('receipt', 20) + '</span><span class="grow">Términos de uso</span>' + ic('right', 18) + '</a>' +
      (ONLINE ? '<button class="menu-row" data-a="cuentaAsk"><span class="mi" style="background:#FDE8E6;color:#A1291B">' + ic('x', 20) + '</span><span class="grow">Eliminar mi cuenta</span>' + ic('right', 18) + '</button>' : '') +
      (ONLINE ? '' : '<button class="menu-row" data-a="resetAsk"><span class="mi" style="background:#FDE8E6;color:#A1291B">' + ic('refresh', 20) + '</span><span class="grow">Reiniciar datos de demo</span></button>') + '</div>' +
      installCard() + '<div class="xs muted center mt16">Pido y Ido · ' + (ONLINE ? 'Villanueva, Casanare' : 'prototipo de demostración') + '</div></div>' + tabs('cliente', 'perfil');
  }

  // ---------- Restaurant ----------
  function restHeader(r) {
    var open = S.open[r.id];
    return '<div class="row">' + cover(r, 'thumb s44') + '<button class="grow" style="text-align:left" data-a="pickRest"><div class="xs muted">' + (enTiendas(r) ? 'Panel de tu ' + kindOf(r).t.toLowerCase() : 'Panel del restaurante') + '</div><div class="b row" style="gap:4px"><span class="clamp2">' + esc(r.name) + '</span>' + ic('down', 16) + '</div></button>' +
      (real(r) && r.aprobado === false ? '<button class="badge amber" style="padding:8px 12px;font-size:12px" data-a="reviewInfo" aria-label="En revisión: todavía no puedes abrir">En revisión</button>' :
      open && enPausa(r) ? '<button class="toggle" data-a="llenoSheet" style="background:var(--amber);color:var(--amber-t);box-shadow:inset 0 0 0 1.5px #F2DDB0" aria-label="En pausa: no recibes pedidos. Toca para cambiar"><span style="line-height:1.1;text-align:left">En pausa<span style="display:block;font-size:10px;font-weight:600">hasta ' + hora(r.pausaHasta).replace(/\s*[ap]\.\s*m\.?$/, '') + '</span></span>' +
        '<span class="tr" style="background:#E0A43A;--k:11px"></span></button>'
      : '<button class="toggle" data-a="toggleOpen" style="background:' + (open ? 'var(--gtint)' : 'var(--track)') + ';color:' + (open ? 'var(--green)' : 'var(--muted)') + '">' + (open ? (extraMin(r) ? '<span style="line-height:1.1;text-align:left">Abierto<span style="display:block;font-size:10px;font-weight:600">+' + extraMin(r) + ' min</span></span>' : 'Abierto') : 'Cerrado') +
      '<span class="tr" style="background:' + (open ? 'var(--green)' : '#C9C1B7') + ';--k:' + (open ? '19px' : '3px') + '"></span></button>') +
      '<button class="icon-btn acct-btn" data-a="restAcct" aria-label="Mi cuenta y cerrar sesión">' + ic('user', 20) + '</button></div>';
  }
  // Online: "get ready" card until the restaurant has a menu, a photo, a map pin and is open.
  function setupItems(r) {
    var own = r.img && !PHOTOS.some(function (p) { return p[1] === r.img; });
    if (isShop(r)) return [
      { ok: true, t: 'Cuenta creada', s: '' },
      { ok: !!String(r.sub || '').trim(), t: 'Cuenta qué vendes', s: 'Ej.: ' + kindOf(r).sub, href: '#/rest/menu' },
      { ok: hasLoc(r), t: 'Marca tu tienda en el mapa', s: 'Y hasta dónde entregas', href: '#/rest/menu' },
      { ok: !!S.open[r.id], t: 'Abre para recibir pedidos', s: 'Toca Abierto arriba', a: 'toggleOpen' }
    ];
    return [
      { ok: true, t: 'Cuenta creada', s: '' },
      { ok: r.dishes.length >= 3, t: 'Agrega tu menú', s: r.dishes.length ? r.dishes.length + ' de 3 platos o más' : 'Con precio y foto', href: '#/rest/menu' },
      { ok: !!r.img, t: 'Pon una foto de portada', s: own ? '' : 'Mejor una foto real de tu comida', href: '#/rest/menu' },
      { ok: hasLoc(r), t: 'Marca tu local en el mapa', s: 'Y hasta dónde entregas', href: '#/rest/menu' },
      { ok: !!S.open[r.id], t: 'Abre para recibir pedidos', s: 'Toca Abierto arriba', a: 'toggleOpen' }
    ];
  }
  // 018-sin-revision.sql: los negocios salen de una vez; Pido y Ido puede ocultar uno desde #/admin.
  // Verificación (033, feedback 12-12): negocio nuevo = «En revisión» hasta que Pido y Ido lo aprueba; después «Activo».
  function hiddenCard(r) {
    if (!real(r)) return '';
    S.aprobPrev = S.aprobPrev || {};
    if (r.aprobado === false && S.aprobPrev[r.id] !== false) { S.aprobPrev[r.id] = false; save(); }
    if (r.aprobado !== false && S.aprobPrev[r.id] === false) {
      delete S.aprobPrev[r.id]; (S.aprobNuevo = S.aprobNuevo || {})[r.id] = true; save();
      setTimeout(function () { try { beep('ok'); } catch (e) {} confetti(); toast('¡Tu negocio está verificado y Activo!'); }, 300);
    }
    if (r.aprobado !== false) {
      if (!(S.aprobNuevo && S.aprobNuevo[r.id])) return '';
      return '<div class="card mt12 verif-ok row" style="gap:12px;align-items:flex-start"><span class="pi" style="background:var(--gtint);color:var(--green)">' + ic('check', 18, { sw: 3 }) + '</span><div class="grow"><div class="b">¡Tu negocio está verificado! Estado: Activo</div>' +
        '<div class="xs muted mt4">Los clientes ya te ven. ' + (S.open[r.id] ? 'Estás Abierto y recibes pedidos.' : 'Toca «Abierto» arriba para empezar a recibir pedidos.') + '</div>' +
        '<button class="link small b mt8" data-a="aprobOk" data-v="' + esc(r.id) + '">Entendido</button></div></div>';
    }
    var st = function (on, done, t, s2) { return '<div class="verif-st' + (done ? ' done' : on ? ' on' : '') + '"><span class="dot">' + (done ? ic('check', 12, { sw: 3 }) : '') + '</span><div><div class="b small">' + t + '</div><div class="xs muted">' + s2 + '</div></div></div>'; };
    return '<div class="card mt12 verif-card"><div class="row between"><span class="b">Verificación de tu negocio</span><span class="badge amber">En revisión</span></div>' +
      '<div class="mt12">' + st(true, true, 'Registro', 'Recibimos tus datos.') + st(true, false, 'Revisión de Pido y Ido', 'Revisamos que tu negocio exista y que los datos estén bien. Normalmente en 1 día hábil.') + st(false, false, 'Activo', 'Te avisamos aquí y por WhatsApp. Entonces podrás abrir y recibir pedidos.') + '</div>' +
      '<div class="xs muted mt8">Mientras tanto, completa tu menú, tus fotos y tu horario. Los clientes todavía no ven tu negocio.</div>' +
      (nuevoDemo(r) ? '<div class="demo-bar mt12"><b>Modo demo</b>En la vida real Pido y Ido revisa tu negocio (normalmente en 1 día hábil). Aquí lo apruebas tú:<button class="btn btn-green btn-sm mt8" data-a="demoAprobar">Aprobar mi negocio (como Pido y Ido)</button></div>'
        : '<button class="btn btn-ghost btn-sm mt8" data-a="reviewInfo">' + ic('msg', 15) + ' Escribirnos</button>') + '</div>';
  }
  function recoveryCard() {
    if (!ONLINE || S.hasRecovery !== false) return '';
    return '<div class="card mt12 row" style="gap:12px;align-items:flex-start"><span class="pi">' + ic('lock', 18) + '</span><div class="grow"><div class="b">Guarda tu código para recuperar la clave</div>' +
      '<div class="xs muted mt4">Si un día olvidas tu clave, con este código creas una nueva tú mismo.</div>' +
      '<button class="btn btn-green btn-sm mt8" data-a="recoveryNew">Ver mi código</button></div></div>';
  }
  // 047: el negocio quedó en pausa solo porque 2 pedidos se quedaron sin respuesta.
  function pausaAutoCard(r) {
    if (!ONLINE || !enPausa(r) || !r.pausaAutoAt || now() - r.pausaAutoAt > 3600000) return '';
    return '<div class="note amber mt12"><b>Pusimos tu negocio en pausa hasta las ' + hora(r.pausaHasta) + '.</b> Dos pedidos se quedaron sin respuesta y los clientes los vieron cancelados. Si ya estás pendiente, quita la pausa.' +
      '<div class="row mt8" style="gap:8px"><button class="btn btn-green btn-sm" data-a="llenoSet" data-v="p0">Quitar la pausa</button><button class="btn btn-ghost btn-sm" data-a="pushTest">Probar mi aviso</button></div></div>';
  }
  // Con los avisos ya activos: probar una vez que de verdad suenan en este celular.
  function pruebaCard() {
    if (!ONLINE || !pushOk() || Notification.permission !== 'granted' || S.pushOn !== S.restId || S.pushTest === S.restId) return '';
    return '<div class="card mt12 row" style="gap:12px;align-items:flex-start"><span class="pi">' + ic('bell', 18) + '</span><div class="grow"><div class="b">Prueba que tu aviso suena</div>' +
      '<div class="xs muted mt4">Te mandamos un aviso de prueba, como si fuera un pedido. Así sabes que no se te va a pasar ninguno.</div>' +
      '<button class="btn btn-green btn-sm mt8" data-a="pushTest">Enviar aviso de prueba</button></div></div>';
  }
  function notifCard() {
    if (pruebaCard()) return pruebaCard();
    if (pushOk() && Notification.permission === 'granted' && S.pushOn !== S.restId) return '<div class="card mt12 row" style="gap:12px;align-items:flex-start"><span class="pi">' + ic('bell', 18) + '</span><div class="grow"><div class="b">Avisos con la app cerrada</div><div class="xs muted mt4">Te suena el celular con cada pedido nuevo, aunque Pido y Ido esté cerrado.' + (/iPhone|iPad/.test(navigator.userAgent) && !NATIVE ? ' En iPhone funciona si agregaste Pido y Ido a tu pantalla de inicio.' : '') + '</div><button class="btn btn-green btn-sm mt8" data-a="pushOn">Activar</button></div></div>';
    if (ONLINE && !NATIVE && /iPhone|iPad/.test(navigator.userAgent) && !(window.matchMedia && matchMedia('(display-mode: standalone)').matches || navigator.standalone) && S.notifIosOk !== 1)
      return '<div class="card mt12 row" style="gap:12px;align-items:flex-start"><span class="pi">' + ic('bell', 18) + '</span><div class="grow"><div class="b">Avisos de pedidos en iPhone</div><div class="xs muted mt4">En iPhone los avisos solo funcionan si agregas Pido y Ido a tu pantalla de inicio (o con la app de la App Store).</div><div class="row mt8" style="gap:8px"><button class="btn btn-green btn-sm" data-a="pushHow">Ver cómo</button><button class="btn btn-ghost btn-sm" data-a="notifIosOk">Ahora no</button></div></div></div>';
    if (!ONLINE || !('Notification' in window) || Notification.permission !== 'default') return '';
    return '<div class="card mt12 row" style="gap:12px;align-items:flex-start"><span class="pi">' + ic('bell', 18) + '</span><div class="grow"><div class="b">Activa los avisos de pedidos</div>' +
      '<div class="xs muted mt4">' + (pushOk() ? 'Te suena el celular con cada pedido nuevo, aunque Pido y Ido esté cerrado.' : 'Así te sale un aviso con sonido aunque estés en otra app. Deja Pido y Ido abierto en el celular o la tablet del negocio.') + '</div>' +
      '<button class="btn btn-green btn-sm mt8" data-a="notifOn">Activar avisos</button></div></div>';
  }
  function setupDone(r) { return setupItems(r).every(function (x) { return x.ok; }); }
  function setupCard(r) {
    // No volver a mostrar lo que ya está hecho (feedback 12-12): solo los pasos pendientes, y nunca más cuando ya se completó una vez.
    var it = setupItems(r), n = it.filter(function (x) { return x.ok; }).length;
    S.setupOk = S.setupOk || {};
    if (n === it.length) { if (!S.setupOk[r.id]) { S.setupOk[r.id] = 1; save(); } return ''; }
    if (S.setupOk[r.id] || (S.setupHide && S.setupHide[r.id])) return '';
    var tot = it.length; it = it.filter(function (x) { return !x.ok; });
    return '<div class="card setup mt12"><div class="row between"><div><div class="t-h3">Prepara ' + (isShop(r) ? 'tu tienda' : 'tu restaurante') + '</div><div class="small muted mt4">' + n + ' de ' + tot + ' pasos listos</div></div><span class="ring-pct" style="--p:' + Math.round(n / tot * 100) + '"><span>' + Math.round(n / tot * 100) + '%</span></span></div>' +
      '<div class="setup-list mt12">' + it.map(function (x) {
        var inner = '<span class="sc' + (x.ok ? ' ok' : '') + '">' + (x.ok ? ic('check', 14, { sw: 3 }) : '') + '</span><span class="grow"><span class="b' + (x.ok ? ' done' : '') + '">' + x.t + '</span>' + (!x.ok && x.s ? '<span class="xs muted" style="display:block">' + x.s + '</span>' : '') + '</span>' + (x.ok ? '' : ic('right', 18));
        if (x.ok) return '<div class="setup-row">' + inner + '</div>';
        return x.a ? '<button class="setup-row" data-a="' + x.a + '">' + inner + '</button>' : '<a class="setup-row" href="' + x.href + '">' + inner + '</a>';
      }).join('') + '</div><button class="link xs mt8" data-a="setupHide" data-v="' + esc(r.id) + '">Ocultar esta lista</button></div>';
  }
  function scrRest(query) {
    if (!ONLINE && query && query.r && RESTAURANTS.some(function (x) { return x.id === query.r; })) { S.restId = query.r; save(); }
    var r = R(S.restId);
    var mine = S.orders.filter(function (o) { return o.restId === r.id; });
    var groups = {
      nuevos: mine.filter(function (o) { return o.status === 'recibido'; }),
      preparando: mine.filter(function (o) { return o.status === 'preparando' || o.status === 'listo'; }).sort(function (a, b) { return due(a) - due(b); }),
      camino: mine.filter(function (o) { return o.status === 'en_camino'; }),
      hechos: mine.filter(function (o) { return o.status === 'entregado' || CLOSED_BAD.indexOf(o.status) >= 0; })
    };
    var today = mine.filter(function (o) { return isToday(o.createdAt) && CLOSED_BAD.indexOf(o.status) < 0; });
    var base = ONLINE ? [0, 0] : { llanero: [14, 412000], plaza: [9, 318000], rosa: [11, 276000] }[r.id] || [0, 0];
    var doneT = today.filter(function (o) { return o.deliveredAt && o.createdAt; });
    var avgMin = ONLINE ? (doneT.length ? Math.round(doneT.reduce(function (a, o) { return a + (o.deliveredAt - o.createdAt); }, 0) / doneT.length / 60000) : '—') : 24;
    var h = '<div class="screen has-tabs">' + restHeader(r) +
      '<div class="stats mt16"><div class="stat"><div class="xs muted">Hoy</div><div class="v">' + (base[0] + today.length) + '</div><div class="xs muted">pedidos</div></div>' +
      '<div class="stat"><div class="xs muted">Ventas</div><div class="v">$' + Math.round((base[1] + today.reduce(function (a, o) { return a + o.total; }, 0)) / 1000) + 'k</div><div class="xs muted">COP</div></div>' +
      '<div class="stat"><div class="xs muted">Promedio</div><div class="v">' + avgMin + '</div><div class="xs muted">min</div></div></div>' +
      '<div class="chips scroll mt12 rest-links"><a class="chip sm" href="#/rest/resenas">' + ic('star', 14) + ' Reseñas' + (restRating(r).count ? ' · ' + ratingTxt(r).split(' ')[0] : '') + '</a><a class="chip sm" href="#/rest/cifras">' + ic('chart', 14) + ' Tus cifras</a>' + (esStaff() ? '' : '<a class="chip sm" href="#/rest/equipo">' + ic('users', 14) + ' Tu equipo</a>') + '</div>' +
      hiddenCard(r) + (real(r) && !esStaff() ? setupCard(r) : '') + (esStaff() ? '' : recoveryCard()) + pausaAutoCard(r) + notifCard() + (S.open[r.id] ? hoyCard(r) : '') +
      (S.open[r.id] && r.horario && !enHorario(r, now()) ? '<div class="note grey mt12"><b style="color:var(--text)">Fuera de tu horario.</b> Los clientes ven: «' + estadoTxt(r) + '». Pueden programar pedidos para cuando abras. <a href="#/rest/menu" class="b orange">Cambiar horario</a></div>' : '') +
      (S.open[r.id] || (ONLINE && !setupDone(r)) ? '' : '<div class="note amber mt12"><b>Estás cerrado.</b> ' + (ONLINE ? 'Cuando quieras recibir pedidos, toca <b>Abierto</b> arriba.' : 'Los clientes ven tu menú, pero no pueden pedir.') + '</div>') +
      '<div class="chips scroll mt16">' + [['nuevos', 'Nuevos'], ['preparando', 'Preparando'], ['camino', 'En camino'], ['hechos', 'Terminados']].map(function (t) {
        var n = t[0] === 'hechos' ? groups.hechos.filter(function (o) { return o.issue && !o.issueDoneAt; }).length : groups[t[0]].length;
        return '<button class="chip' + (ui.rtab === t[0] ? ' on' : '') + '" data-a="rtab" data-v="' + t[0] + '">' + t[1] + (n ? ' <span class="cnt">' + n + '</span>' : '') + '</button>';
      }).join('') + '</div><div class="mt12">';
    if (ancho()) return h.replace(/<div class="chips scroll mt16">[\s\S]*$/, '') + restBoard(r, groups) + '</div>' + tabs('rest', 'pedidos');
    var list = groups[ui.rtab];
    if (!list.length) {
      var emptyTxt = { nuevos: 'No hay pedidos nuevos. Cuando llegue uno, aparece aquí' + (waOn() ? ' (y Pido y Ido te avisa por WhatsApp).' : '.'), preparando: 'Nada en preparación.', camino: 'Ningún pedido en camino.', hechos: 'Todavía no hay pedidos terminados.' }[ui.rtab];
      h += '<div class="empty"><div class="ic">' + ic('receipt', 26) + '</div>' + emptyTxt + '</div>';
      if (ui.rtab === 'nuevos' && ONLINE) h += '<div class="note grey center">Deja esta pantalla abierta: suena cuando llega un pedido. <button class="link b" data-a="probarSonido">' + ic('bell', 13) + ' Probar sonido</button></div>';
      if (ui.rtab === 'nuevos' && !ONLINE) h += '<div class="demo-bar"><b>Modo demo</b>Haz un pedido como cliente y vuelve aquí para aceptarlo.<a class="btn btn-outline btn-block mt8" href="#/r/' + r.id + '">Pedir como cliente</a><button class="link b mt8" data-a="probarSonido">' + ic('bell', 13) + ' Probar sonido</button></div>';
    }
    h += list.map(function (o) { return restOrderCard(o); }).join('');
    return h + '</div></div>' + tabs('rest', 'pedidos');
  }
  // ---------- Computador: pedidos en columnas (como un tablero de cocina) ----------
  // En pantalla ancha (computador, tablet acostada) se ven Nuevos, Preparando y En camino a la vez, sin cambiar de pestaña.
  function ancho() { return !!(window.matchMedia && matchMedia('(min-width:1100px)').matches); }
  function restBoard(r, groups) {
    var hechos = ui.rtab === 'hechos', abiertos = groups.hechos.filter(function (o) { return o.issue && !o.issueDoneAt; }).length;
    var h = '<div class="board-head mt24"><div class="t-h2">' + (hechos ? 'Pedidos terminados' : 'Pedidos en curso') + '</div><div class="chips">' +
      '<button class="chip' + (hechos ? '' : ' on') + '" data-a="rtab" data-v="nuevos">En curso</button>' +
      '<button class="chip' + (hechos ? ' on' : '') + '" data-a="rtab" data-v="hechos">Terminados' + (abiertos ? ' <span class="cnt">' + abiertos + '</span>' : '') + '</button></div></div>';
    if (hechos) {
      return h + (groups.hechos.length ? '<div class="board-done mt12">' + groups.hechos.map(function (o) { return restOrderCard(o); }).join('') + '</div>' :
        '<div class="empty"><div class="ic">' + ic('receipt', 26) + '</div>Todavía no hay pedidos terminados.</div>');
    }
    var cols = [['nuevos', 'Nuevos', 'acéptalos rápido'], ['preparando', 'Preparando', 'por hora de entrega'], ['camino', 'En camino', 'con tu domiciliario']];
    return h + '<div class="board mt12">' + cols.map(function (c) {
      var list = groups[c[0]];
      var vacio = c[0] === 'nuevos' ? (ONLINE ? 'No hay pedidos nuevos. Deja esta pantalla abierta: suena cuando llega uno. <button class="link b" data-a="probarSonido">' + ic('bell', 13) + ' Probar sonido</button>' :
        'Modo demo: haz un pedido como cliente y vuelve aquí.<a class="btn btn-outline btn-block mt8" href="#/r/' + r.id + '">Pedir como cliente</a>') : c[0] === 'preparando' ? 'Nada en preparación.' : 'Ningún pedido en camino.';
      return '<section class="board-col bc-' + c[0] + '"><div class="board-col-h"><span class="b">' + c[1] + '</span>' + (list.length ? '<span class="cnt">' + list.length + '</span>' : '') + '<span class="xs muted grow" style="text-align:right">' + c[2] + '</span></div>' +
        (list.length ? list.map(function (o) { return restOrderCard(o); }).join('') : '<div class="board-empty small muted">' + vacio + '</div>') + '</section>';
    }).join('') + '</div>';
  }
  // Al pasar de celular a computador (o girar la tablet) se redibuja con el diseño que toca.
  try { matchMedia('(min-width:1100px)').addEventListener('change', function () { if (!document.querySelector('#sheet-root .sheet')) render(); }); } catch (e) {}

  // ---------- Resumen del mes (lo que Pido y Ido le trajo al negocio) ----------
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Comisión: los primeros 3 meses 0% (decisión 1-dic-2026). Si después hace falta una, se acuerda con los negocios; la cifra vive en restaurants.comision_pct.
  var COMISION = 0, OTRA_APP = 25;
  // Texto del plan (feedback 12-12, propuesta del socio; pendiente de confirmar: ver Werkbord). La cifra real que se cobra vive en restaurants.comision_pct.
  var PLAN_PCT_LUEGO = 5;
  var GRATIS_TXT = '<b>0 % de comisión durante los primeros 3 meses.</b> Durante este periodo recibes el 100 % del valor de tus ventas hechas a través de Pido y Ido. A partir del cuarto mes se aplica una comisión del ' + PLAN_PCT_LUEGO + ' % por cada pedido entregado a través de la plataforma. Los domicilios no pagan comisión.';
  function ymOf(t) { var d = new Date(t - CO_OFF); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'); }
  function ymShift(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + String(m + 1).padStart(2, '0'); }
  function ymTxt(ym) { return MESES[+ym.slice(5) - 1]; }
  function ymDays(ym) { return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate(); }
  // Misma cuenta que el servidor (supabase/010-resumen-mes.sql): demo, y respaldo si ese paso aún no está pegado.
  function monthStats(list, ym, pct) {
    var del = list.filter(function (o) { return o.status === 'entregado' && o.createdAt; }).sort(function (a, b) { return a.createdAt - b.createdAt; });
    var who = function (o) { var p = String((o.customer || {}).phone || '').replace(/\D/g, '').slice(-10); return p || 'n:' + (o.customer || {}).name; };
    var firstAt = {}; del.forEach(function (o) { var k = who(o); if (!firstAt[k]) firstAt[k] = ymOf(o.createdAt); });
    var mes = del.filter(function (o) { return ymOf(o.createdAt) === ym; }), prevYm = ymShift(ym, -1), prev = del.filter(function (o) { return ymOf(o.createdAt) === prevYm; });
    var per = {}, top = {}, dias = {};
    mes.forEach(function (o) {
      var k = who(o); per[k] = (per[k] || 0) + 1;
      (o.items || []).forEach(function (i) { var tn = i.b || i.name; top[tn] = (top[tn] || 0) + (i.qty || 1); });
      var d = new Date(o.createdAt - CO_OFF).getUTCDate(); dias[d] = (dias[d] || 0) + 1;
    });
    var ks = Object.keys(per), sum = function (a, f) { return a.reduce(function (x, o) { return x + (o[f] || 0); }, 0); };
    return {
      mes: ym, comision_pct: pct == null ? COMISION : pct, pedidos: mes.length, ventas: sum(mes, 'subtotal'), domicilios: sum(mes, 'fee'), premios: sum(mes, 'discount'),
      clientes: ks.length, nuevos: ks.filter(function (k) { return firstAt[k] === ym; }).length,
      pedidos_nuevos: mes.filter(function (o) { return firstAt[who(o)] === ym; }).length,
      repiten: ks.filter(function (k) { return per[k] > 1; }).length, volvieron: ks.filter(function (k) { return firstAt[k] !== ym; }).length,
      top: Object.keys(top).sort(function (a, b) { return top[b] - top[a] || (a < b ? -1 : 1); }).slice(0, 3).map(function (n) { return { name: n, qty: top[n] }; }),
      dias: dias, antes: { pedidos: prev.length, ventas: sum(prev, 'subtotal') }
    };
  }
  // Demo: historia inventada (pero fija) de los últimos meses, para ver cómo se ve el resumen.
  function demoHistory(r) {
    if (ui.demoHist && ui.demoHist[r.id]) return ui.demoHist[r.id];
    var seedN = 0; String(r.id).split('').forEach(function (c) { seedN = (seedN * 31 + c.charCodeAt(0)) % 2147483647; });
    var rnd = function () { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };
    var dishes = r.dishes.length ? r.dishes : [{ id: 'x', name: 'Pedido', price: 25000 }], out = [], t0 = now(), pool = 0;
    for (var day = 92; day >= 1; day--) {
      var growth = 1 + (92 - day) / 40, n = Math.round((2 + rnd() * 4) * growth);
      for (var j = 0; j < n; j++) {
        var back = pool && rnd() < Math.min(.62, .2 + pool / 160), c = back ? Math.floor(rnd() * pool) : pool++;
        var items = [], k = 1 + Math.floor(rnd() * 2);
        for (var q = 0; q < k; q++) { var d = dishes[Math.floor(rnd() * dishes.length)]; items.push({ id: d.id, name: d.name, price: d.price, qty: 1 + (rnd() < .25 ? 1 : 0) }); }
        var sub = items.reduce(function (a, i) { return a + i.price * i.qty; }, 0), at = t0 - day * 86400000 + (11 + rnd() * 9) * 3600000;
        if (at > t0) continue;
        out.push({ status: 'entregado', restId: r.id, createdAt: at, subtotal: sub, fee: r.fee || 0, discount: PREMIOS_ON && rnd() < .08 ? 2000 : 0, items: items, customer: { phone: '3' + String(100000000 + c * 7919).slice(0, 9) } });
      }
    }
    ui.demoHist = ui.demoHist || {}; ui.demoHist[r.id] = out;
    return out;
  }
  function restMonth(r, ym) {
    if (!ONLINE) return monthStats(demoHistory(r).concat(S.orders.filter(function (o) { return o.restId === r.id; })), ym);
    ui.mes = ui.mes || {};
    var key = r.id + ym, c = ui.mes[key];
    if (c && (c.data || c.err) && now() - c.at < 60000) return c.data || c.err;
    if (!c || !c.loading) {
      ui.mes[key] = { loading: true, at: now(), data: c && c.data };
      CLOUD.restMonth(ym).then(function (d) { ui.mes[key] = { data: d, at: now() }; render(); },
        function () { ui.mes[key] = { data: Object.assign(monthStats(S.orders.filter(function (o) { return o.restId === r.id; }), ym), { parcial: true }), at: now() }; render(); });
    }
    return c && c.data ? c.data : null;
  }
  function pctTxt(p) { return String(+p).replace('.', ',') + '%'; }
  function trendTxt(cur, prev, unit) {
    if (!prev) return '';
    var d = Math.round((cur - prev) / prev * 100);
    return '<span class="trend ' + (d >= 0 ? 'up' : 'down') + '">' + (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d) + '%</span> <span class="xs muted">vs. ' + unit + '</span>';
  }
  function scrRestMes(query) {
    var r = R(S.restId), cur = ymOf(now()), ym = query && /^\d{4}-\d{2}$/.test(query.m || '') && query.m <= cur ? query.m : cur;
    var h = '<div class="screen has-tabs">' + factHead('mes', r) + '<div class="t-h2 mt16">Tu mes con Pido y Ido</div>' +
      '<div class="chips scroll mt8">' + [0, -1, -2].map(function (n) { var m = ymShift(cur, n); return '<a class="chip' + (m === ym ? ' on' : '') + '" href="#/rest/mes?m=' + m + '">' + capi(ymTxt(m)) + (n === 0 ? ' (va)' : '') + '</a>'; }).join('') + '</div>';
    var st = restMonth(r, ym);
    if (!st) return h + '<div class="empty">' + ic('chart', 26) + '<div class="mt8">Sumando tus pedidos…</div></div></div>' + tabs('rest', 'fact');
    var pct = +st.comision_pct, com = Math.round(st.ventas * pct / 100), net = Math.max(com - st.premios, 0), queda = st.ventas - com;
    var otra = Math.round(st.ventas * OTRA_APP / 100), ticket = st.pedidos ? Math.round(st.ventas / st.pedidos) : 0, enCurso = ym === cur;
    var mesTxt = ymTxt(ym), antes = ymTxt(ymShift(ym, -1));
    h += '<div class="mes-hero mt16"><div class="xs" style="opacity:.8">' + (enCurso ? 'En ' + mesTxt + ', hasta hoy' : 'En ' + mesTxt) + ' Pido y Ido te trajo</div>' +
      '<div class="row mt8" style="gap:18px;align-items:flex-end"><div><div class="mes-big">' + st.pedidos + '</div><div class="small">pedidos entregados</div></div><div><div class="mes-big">' + fmt(st.ventas) + '</div><div class="small">en ventas</div></div></div>' +
      (st.antes && st.antes.pedidos && !enCurso ? '<div class="mt8 small">' + trendTxt(st.pedidos, st.antes.pedidos, antes).replace('xs muted', 'xs') + '</div>' : '') + '</div>';
    if (!st.pedidos) {
      h += '<div class="empty">' + (enCurso ? 'Todavía no hay pedidos entregados este mes. Aquí vas a ver cuántos clientes nuevos te trae la app.' : 'En ' + mesTxt + ' no hubo pedidos entregados por la app.') + '</div>';
      return h + '</div>' + tabs('rest', 'fact');
    }
    h += '<div class="stats mt12"><div class="stat"><div class="xs muted">Clientes nuevos</div><div class="v green">' + st.nuevos + '</div><div class="xs muted">primera vez</div></div>' +
      '<div class="stat"><div class="xs muted">Volvieron</div><div class="v">' + st.volvieron + '</div><div class="xs muted">ya te conocían</div></div>' +
      '<div class="stat"><div class="xs muted">Promedio</div><div class="v">$' + Math.round(ticket / 1000) + 'k</div><div class="xs muted">por pedido</div></div></div>';
    h += '<div class="note green mt12 row" style="gap:10px;align-items:flex-start">' + ic('users', 18) + '<span><b>' + st.nuevos + (st.nuevos === 1 ? ' cliente nuevo</b> te pidió' : ' clientes nuevos</b> te pidieron') + ' por primera vez por la app' + (st.pedidos_nuevos ? ' (' + st.pedidos_nuevos + ' pedidos)' : '') + '.' +
      (st.repiten ? ' <b>' + st.repiten + '</b> ' + (st.repiten === 1 ? 'cliente pidió' : 'clientes pidieron') + ' más de una vez este mes.' : '') + '</span></div>';
    // Pedidos por semana
    var days = ymDays(ym), weeks = [], dias = st.dias || {};
    var hoyD = enCurso ? new Date(now() - CO_OFF).getUTCDate() : 99;
    for (var w = 0; w * 7 < days && w * 7 + 1 <= hoyD; w++) { var n = 0; for (var d = w * 7 + 1; d <= Math.min(days, w * 7 + 7); d++) n += +(dias[d] || dias[String(d)] || 0); weeks.push([w * 7 + 1, Math.min(days, w * 7 + 7), n]); }
    var mx = Math.max.apply(null, weeks.map(function (x) { return x[2]; }).concat([1]));
    h += '<div class="card mt12"><div class="t-h3">Pedidos por semana</div><div class="wk-bars mt12">' + weeks.map(function (x) {
      return '<div class="wk-col"><div class="wk-n">' + x[2] + '</div><div class="wk-bar" style="height:' + Math.max(4, Math.round(x[2] / mx * 90)) + 'px"></div><div class="xs muted">' + x[0] + '–' + x[1] + '</div></div>';
    }).join('') + '</div></div>';
    // La cuenta
    h += '<div class="card mt12"><div class="t-h3">La cuenta del mes</div>' +
      '<div class="row between small mt12"><span>Ventas por la app</span><span class="b">' + fmt(st.ventas) + '</span></div>' +
      '<div class="row between small mt8"><span>' + (pct ? 'Comisión Pido y Ido (' + pctTxt(pct) + ')' : 'Comisión Pido y Ido (primeros 3 meses)') + '</span><span>' + (pct ? '−' + fmt(com) : '<b class="green">$0</b>') + '</span></div>' +
      '<div class="divider dashed"></div><div class="row between"><span class="t-h3">Te queda</span><span class="num" style="font-size:18px">' + fmt(queda) + '</span></div>' +
      (st.premios && com ? '<div class="note green mt12 row" style="gap:8px;align-items:flex-start">' + ic('gift', 16) + '<span>Tus clientes recibieron ' + fmt(st.premios) + ' en premios (cada 5º pedido). Ese descuento lo paga Pido y Ido: se resta de la comisión, así que nos pagas ' + fmt(net) + '.</span></div>' : '') +
      '<div class="xs muted mt8">Los domicilios (' + fmt(st.domicilios) + ') no pagan comisión: son todos tuyos.</div></div>';
    h += '<div class="card mt12 compare"><div class="row" style="gap:10px;align-items:flex-start"><span class="orange">' + ic('wallet', 20) + '</span><div class="grow"><div class="b">Con una app grande pagarías ' + fmt(otra) + '</div>' +
      '<div class="small muted mt4">Las apps grandes cobran ' + OTRA_APP + '% o más. Con Pido y Ido ' + (pct ? 'son ' + fmt(com) : 'no pagas nada este mes') + ', o sea <b class="green">' + fmt(otra - com) + ' más para ti</b>.</div></div></div></div>';
    if (st.top && st.top.length) h += '<div class="card mt12"><div class="t-h3">' + (isShop(r) ? 'Lo que más piden' : 'Tus platos más pedidos') + '</div>' + st.top.map(function (t, i) {
      return '<div class="row between small mt8"><span><b class="orange">' + (i + 1) + '.</b> ' + esc(t.name) + '</span><span class="muted">' + t.qty + '×</span></div>'; }).join('') + '</div>';
    h += '<div class="xs muted mt12 center">Solo cuenta pedidos entregados por la app. Un cliente es nuevo si ese mes te pidió por primera vez por Pido y Ido.' + (st.parcial ? ' (Cuenta aproximada con tus últimos 100 pedidos.)' : '') + (ONLINE ? '' : ' En la demo los números son de ejemplo.') + '</div>';
    return h + '</div>' + tabs('rest', 'fact');
  }
  // ---------- Facturación: lo que el negocio le paga a Pido y Ido (comisión de los pedidos entregados) ----------
  // Cada mes cerrado es una factura: comisión (restaurants.comision_pct; 0% los primeros 3 meses) menos los premios que paga Pido y Ido.
  // Se factura el 1 del mes siguiente y vence el día FACT_VENCE. El negocio avisa «Ya pagué» y Pido y Ido lo confirma (020-facturacion.sql).
  var FACT_VENCE = 10;
  function factHead(on, r) {
    return topbar('Facturación', null, esc(r.name)) + '<div class="seg mt4"><a class="' + (on === 'fact' ? 'on' : '') + '" href="#/rest/facturacion">' + ic('receipt', 16) + 'Facturas</a><a class="' + (on === 'mes' ? 'on' : '') + '" href="#/rest/mes">' + ic('chart', 16) + 'Tu mes</a></div>';
  }
  function payCfg() { return (window.PYI_CONFIG || {}).pago || {}; }
  // Formas de pagarle a Pido y Ido (config.js > pago). Solo salen las que tienen datos.
  function payMethods() {
    var p = payCfg(), out = [];
    if (p.nequi) out.push({ id: 'nequi', t: 'Nequi', icon: 'phone', lines: [['Número', phoneFmt(p.nequi)], ['A nombre de', p.titular || 'Pido y Ido']], copy: String(p.nequi).replace(/\D/g, '') });
    if (p.llaveBreB) out.push({ id: 'breb', t: 'Bre-B (llave)', icon: 'zap', lines: [['Llave', p.llaveBreB], ['A nombre de', p.titular || 'Pido y Ido']], copy: p.llaveBreB, sub: 'Desde cualquier banco o billetera, al instante' });
    if (p.cuenta) out.push({ id: 'banco', t: 'Transferencia bancaria', icon: 'bank', lines: [['Banco', p.banco || ''], ['Cuenta de ' + (p.tipoCuenta || 'ahorros'), p.cuenta], ['Titular', p.titular || ''], [p.documento ? 'Documento' : '', p.documento || '']].filter(function (x) { return x[0] && x[1]; }), copy: String(p.cuenta).replace(/\D/g, '') });
    return out;
  }
  function payMethodsHtml() {
    var ms = payMethods(), sop = (window.PYI_CONFIG || {}).soporteWhatsapp;
    if (!ms.length) return '<div class="note amber">Muy pronto te damos aquí el Nequi y la cuenta de Pido y Ido para pagar. ' + (sop ? '<a class="b orange" target="_blank" rel="noopener" href="' + waLink(sop, 'Hola, quiero pagar mi factura de Pido y Ido.') + '">Escríbenos por WhatsApp</a>' : '') + '</div>';
    return ms.map(function (m) {
      return '<div class="pay-m"><div class="row" style="gap:10px"><span class="pi">' + ic(m.icon, 18) + '</span><div class="grow"><div class="b">' + m.t + '</div>' + (m.sub ? '<div class="xs muted">' + m.sub + '</div>' : '') + '</div>' +
        '<button class="btn btn-soft btn-sm" data-a="copyPay" data-v="' + esc(m.copy) + '">' + ic('copy', 15) + ' Copiar</button></div>' +
        '<div class="pay-lines">' + m.lines.map(function (l) { return '<div class="row between xs"><span class="muted">' + esc(l[0]) + '</span><span class="b">' + esc(l[1]) + '</span></div>'; }).join('') + '</div></div>';
    }).join('');
  }
  // Pagos avisados: online desde factura_pagos, demo en este celular.
  function factPagos() {
    if (!ONLINE) return S.fpagos || (S.fpagos = {});
    var c = ui.fact;
    if (!c || (!c.loading && now() - c.at > 60000)) {
      ui.fact = { loading: true, at: now(), map: c && c.map };
      CLOUD.factPagos().then(function (l) { var m = {}; (l || []).forEach(function (x) { m[x.mes] = x; }); ui.fact = { map: m, at: now() }; render(); },
        function () { ui.fact = { map: (c && c.map) || {}, at: now(), off: true }; render(); });
    }
    return (ui.fact && ui.fact.map) || {};
  }
  function factOf(r, ym, pagos) {
    var st = restMonth(r, ym); if (!st) return null;
    var pct = +st.comision_pct, com = Math.round(st.ventas * pct / 100), total = Math.max(com - (st.premios || 0), 0), p = pagos[ym];
    var vence = Date.UTC(+ymShift(ym, 1).slice(0, 4), +ymShift(ym, 1).slice(5) - 1, FACT_VENCE, 23, 59) + CO_OFF;
    var est = !total ? 'cero' : p && p.estado === 'pagado' ? 'pagada' : p && p.estado === 'enviado' ? 'revision' : p && p.estado === 'no_llego' ? 'nollego' : now() > vence ? 'vencida' : 'pendiente';
    return { ym: ym, st: st, pct: pct, com: com, total: total, pago: p, est: est, vence: vence, num: 'PYI-' + ym.replace('-', '') + '-' + String(r.id).replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() };
  }
  var FACT_EST = { cero: ['green', 'Sin cobro'], pagada: ['green', 'Pagada'], revision: ['amber', 'Revisando tu pago'], nollego: ['red', 'El pago no llegó'], vencida: ['red', 'Vencida'], pendiente: ['orange', 'Por pagar'] };
  function factMethodChips() {
    var ms = payMethods().map(function (m) { return [m.id, m.t.replace(/ \(.*\)/, '')]; }).concat([['otro', 'Otro']]);
    return ms.map(function (m) { return '<button class="chip sm' + (ui.fpay.metodo === m[0] ? ' on' : '') + '" data-a="factMetodo" data-v="' + m[0] + '">' + m[1] + '</button>'; }).join('');
  }
  function factDue(f) { return f.est === 'pendiente' || f.est === 'vencida' || f.est === 'nollego'; }
  function diaTxt(t) { var d = new Date(t - CO_OFF); return d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()]; }
  // Fechas de la factura: se emite el 1 del mes siguiente y vence el día FACT_VENCE de ese mes (siempre calculado, nunca a mano).
  function factFechas(f) {
    var nx = ymShift(f.ym, 1);
    return f.total ? 'Emitida el 1 de ' + ymTxt(nx) + ' · vence el ' + FACT_VENCE + ' de ' + ymTxt(nx) : 'Sin cobro' + (f.pct ? '' : ': periodo sin comisión');
  }
  function primeraFactTxt(r, pct, cur) {
    if (pct) return 'Aún no tienes facturas. La primera se emite el 1 de ' + ymTxt(ymShift(cur, 1)) + ' con los pedidos de ' + ymTxt(cur) + ', y vence el ' + FACT_VENCE + ' de ' + ymTxt(ymShift(cur, 1)) + '.';
    var gh = gratisHasta(r), d1 = hoyCo(Date.parse(gh + 'T12:00:00Z') + 86400000), m1 = ymShift(d1.slice(0, 7), 1);
    return 'Durante tus 3 meses sin comisión no tienes nada que pagar. Desde el ' + fechaLarga(d1) + ' empieza la comisión; esa primera factura se emite el 1 de ' + ymTxt(m1) + ' de ' + m1.slice(0, 4) + ' y vence el ' + FACT_VENCE + ' de ' + ymTxt(m1) + '.';
  }
  function planTxt(pct) { return pct === 0 ? 'Sin comisión' : pctTxt(pct) + ' por pedido entregado'; }
  function scrRestFact() {
    var r = R(S.restId), cur = ymOf(now()), pagos = factPagos();
    var since = r.createdAt ? ymOf(r.createdAt) : ymShift(cur, -3), months = [];
    for (var n = 1; n <= 6; n++) { var m = ymShift(cur, -n); if (m < since) break; months.push(m); }
    var facts = months.map(function (m) { return factOf(r, m, pagos); }), loading = facts.some(function (f) { return !f; });
    facts = facts.filter(function (f) { return f; });
    var debe = facts.filter(factDue), sum = debe.reduce(function (a, f) { return a + f.total; }, 0);
    var now0 = restMonth(r, cur), pctNow = now0 ? +now0.comision_pct : COMISION;
    var h = '<div class="screen has-tabs">' + factHead('fact', r);
    // Lo que debe ahora
    h += '<div class="fact-hero mt16' + (sum ? '' : ' ok') + '"><div class="xs" style="opacity:.85">' + (sum ? 'Por pagar a Pido y Ido' : 'Tu cuenta con Pido y Ido') + '</div>' +
      (sum ? '<div class="mes-big mt4">' + fmt(sum) + '</div><div class="small">' + debe.length + (debe.length === 1 ? ' factura' : ' facturas') + ' · ' + (debe.some(function (f) { return f.est === 'vencida'; }) ? '<b>vencida</b>' : 'vence el ' + diaTxt(debe[debe.length - 1].vence)) + '</div>' +
        '<button class="btn btn-block mt12 fact-pay" data-a="factVer" data-v="' + debe[debe.length - 1].ym + '">Pagar ' + capi(ymTxt(debe[debe.length - 1].ym)) + '</button>'
        : '<div class="row mt8" style="gap:8px">' + ic('check', 22, { sw: 2.6 }) + '<span class="t-h2" style="color:#fff">Estás al día</span></div><div class="small mt4">' + (loading ? 'Revisando tus facturas…' : 'No debes nada. ¡Gracias!') + '</div>') + '</div>';
    // Mes en curso
    if (now0) {
      var comNow = Math.max(Math.round(now0.ventas * pctNow / 100) - (now0.premios || 0), 0);
      h += '<div class="card mt12 row" style="gap:12px"><span class="pi">' + ic('clock', 18) + '</span><div class="grow"><div class="b">' + capi(ymTxt(cur)) + ', hasta hoy</div><div class="xs muted">' + now0.pedidos + ' pedidos entregados · ' + (pctNow ? 'factura el 1 de ' + ymTxt(ymShift(cur, 1)) + ', vence el ' + FACT_VENCE + ' de ' + ymTxt(ymShift(cur, 1)) : 'sin comisión') + '</div></div><div class="b">' + fmt(comNow) + '</div></div>';
    }
    // Plan
    var gh = gratisHasta(r), gd = gratisDias(r), gIni = r.createdAt ? hoyCo(r.createdAt) : hoyCo(), gTot = Math.max(diasEntre(gIni, gh) + 1, 1);
    if (!pctNow) h += '<div class="card mt12 gratis-card"><div class="row" style="gap:14px"><div class="gratis-n"><b>' + gd + '</b><span>' + (gd === 1 ? 'día' : 'días') + '</span></div><div class="grow"><div class="b">' + (gd ? 'Te ' + (gd === 1 ? 'queda' : 'quedan') + ' ' + gd + ' ' + (gd === 1 ? 'día' : 'días') + ' sin comisión' : 'Terminó tu periodo sin comisión') + '</div>' +
      '<div class="xs muted mt4">' + (gd ? 'Hasta el ' + fechaLarga(gh) + ', inclusive. Todo lo que vendes por la app es tuyo.' : 'Desde el ' + fechaLarga(gh) + '. Te avisamos antes de cobrar cualquier comisión.') + '</div></div></div>' +
      '<div class="bar mt12"><i style="width:' + Math.min(100, Math.round((gTot - gd) / gTot * 100)) + '%;background:var(--green)"></i></div>' +
      (gTot > 95 ? '<div class="xs green b mt8">' + ic('gift', 13) + ' Te ampliamos el periodo sin comisión.</div>' : '') + '</div>';
    h += '<div class="card mt12"><div class="row between"><span class="t-h3">Tu plan de vinculación</span><span class="badge ' + (pctNow ? 'orange' : 'green') + '">' + planTxt(pctNow) + '</span></div>' +
      '<div class="small muted mt8">' + (pctNow ? 'Pagas solo por pedidos <b>entregados</b> por la app: ' + pctTxt(pctNow) + ' del valor de la comida, la comisión que acordamos contigo. Sin mensualidad ni contrato. Los domicilios no pagan comisión. Los premios de tus clientes (cada 5º pedido) los paga Pido y Ido y se restan de tu factura.' : GRATIS_TXT + ' Sin mensualidades ni cuotas de afiliación.') + '</div></div>';
    // Facturas
    h += '<h2 class="t-h2 mt24">Tus facturas</h2>';
    if (!facts.length) h += '<div class="card mt12"><div class="empty" style="padding:18px 8px">' + (loading ? 'Cargando…' : primeraFactTxt(r, pctNow, cur)) + '</div></div>';
    else h += '<div class="card mt12" style="padding:4px 14px">' + facts.map(function (f) {
      var e = FACT_EST[f.est];
      return '<button class="list-row fact-row" data-a="factVer" data-v="' + f.ym + '"><span class="fact-ic ' + e[0] + '">' + ic(f.est === 'pagada' || f.est === 'cero' ? 'check' : 'receipt', 18) + '</span><div class="grow"><div class="b">' + capi(ymTxt(f.ym)) + ' ' + f.ym.slice(0, 4) + '</div><div class="xs muted">' + f.st.pedidos + ' pedidos · ' + f.num + '</div><div class="xs muted">' + factFechas(f) + '</div></div>' +
        '<div style="text-align:right"><div class="b">' + fmt(f.total) + '</div><span class="badge ' + e[0] + '">' + e[1] + '</span></div></button>';
    }).join('') + '</div>';
    // Cómo pagar
    if (pctNow || sum) h += '<h2 class="t-h2 mt24">Cómo pagar</h2><div class="card mt12">' + payMethodsHtml() + '<div class="xs muted mt8">Después de pagar toca la factura y <b>Ya pagué</b>. Nosotros lo revisamos y queda como pagada.</div></div>';
    if (ONLINE && ui.fact && ui.fact.off) h += '<div class="xs muted mt12 center">El aviso «Ya pagué» se activa muy pronto.</div>';
    return h + '</div>' + tabs('rest', 'fact');
  }
  function due(o) { return o.scheduledFor || (o.acceptedAt || o.createdAt || 0) + (o.etaMin || 30) * 60000; }
  function restPayNotes(o) {
    return (o.discount ? '<div class="xs green b mt4">' + ic('gift', 12) + ' Premio Pido y Ido: el cliente paga ' + fmt(o.discount) + ' menos. Ese descuento lo paga Pido y Ido.</div>' : '') +
      (o.pay === 'ef' || ['preparando', 'listo', 'en_camino', 'entregado'].indexOf(o.status) < 0 ? '' : payCheckBox(o));
  }
  // Nequi / Daviplata: el negocio confirma si la plata llegó (015-cierre.sql).
  function payCheckBox(o) {
    var app = o.pay === 'nequi' ? 'Nequi' : 'Daviplata';
    if (o.payOk === true) return '<div class="xs b mt4" style="color:var(--green)">' + ic('check', 12, { sw: 3 }) + ' Pago por ' + app + ' recibido</div>';
    if (o.payOk === false) return '<div class="xs b mt4" style="color:#A1291B">El pago por ' + app + ' no ha llegado. Si no llega, ciérralo con «No se entregó».</div>' +
      '<button class="btn btn-soft btn-xs mt4" data-a="payOk" data-id="' + o.id + '" data-v="1">' + ic('check', 14, { sw: 2.6 }) + 'Ya llegó</button>';
    return '<div class="pay-check mt8"><div class="xs b">' + (o.pagoExtra > 0 ? (o.paidClaimAt ? 'El cliente dice que ya transfirió los ' + fmt(o.pagoExtra) + ' de lo que agregó.' : 'Ya pagó lo de antes. Falta que transfiera ' + fmt(o.pagoExtra) + ' de lo que agregó.') + ' Revisa tu ' + app + '.' : o.paidClaimAt ? 'El cliente dice que ya transfirió ' + fmt(o.total) + '. Revisa tu ' + app + '.' : 'Paga ' + fmt(o.total) + ' por ' + app + '. Revisa tu ' + app + '.') + '</div>' +
      '<div class="row mt8" style="gap:8px"><button class="btn btn-green btn-xs" style="flex:1" data-a="payOk" data-id="' + o.id + '" data-v="1">' + ic('check', 14, { sw: 2.6 }) + 'Pago recibido</button><button class="btn btn-outline btn-xs" style="flex:1" data-a="payOk" data-id="' + o.id + '" data-v="0">No ha llegado</button></div></div>';
  }
  // Cerrar un pedido que no se entregó + aviso de cierre automático.
  function closeBits(o) {
    var at = autoAt(o), left = at - now();
    return (left < 3600000 ? '<div class="xs muted mt8">' + ic('clock', 12, { sw: 2.4 }) + ' Si no lo cierras, ' + aLasCo(at) + ' cuenta como entregado.</div>' : '') +
      '<button class="btn btn-ghost btn-xs mt8" data-a="noEntAsk" data-id="' + o.id + '">No se entregó</button>';
  }
  // Nota del cliente bien visible (feedback 12-12).
  function cliNote(o) { return o && o.note ? '<div class="cli-note mt8"><span class="cn-ic">📝</span><span><b>Nota del cliente</b>' + esc(o.note) + '</span></div>' : ''; }
  // Recoger: el negocio elige a qué hora estará listo; parte de su propio tiempo para recoger.
  function listoPick(o) {
    var b = pickupMax(R(o.restId)), opts = [b - 5, b, b + 10, b + 20].filter(function (m, i, a) { return m >= 5 && a.indexOf(m) === i; }), cur = etaElegida(o);
    return '<div class="label mt12">¿A qué hora estará listo?</div><div class="chips">' + opts.map(function (m) {
      return '<button class="chip sm' + (cur === m ? ' on' : '') + '" data-a="etaPick" data-id="' + o.id + '" data-v="' + m + '">' + horaCo(now() + m * 60000) + ' <span class="xs" style="opacity:.7">· ' + m + ' min</span></button>';
    }).join('') + '</div><div class="xs muted mt4">El cliente ve «Listo ' + aLasCo(now() + cur * 60000) + '» y sabe cuándo venir.</div>';
  }
  // ---------- Lista por producto (053-lista-por-producto.sql, persona 15-12) ----------
  // La tienda marca cada línea de la lista: Hay / No hay / Cambio (con lo que manda en su lugar), y le pone precio.
  // El total = la suma de lo que sí manda. Lista solo en foto: la tienda escribe los productos o pone un solo total.
  function wishSplit(w) { return w === '(Ver la foto)' ? [] : String(w || '').split(/\n+/).map(function (x) { return x.replace(/^[\s•\-*·]+/, '').trim(); }).filter(Boolean).slice(0, 40); }
  function wlOf(o) { var k = 'wl' + o.id; if (!ui.choose[k]) ui.choose[k] = wishSplit(o.wish).map(function (t) { return { t: t, st: 'ok', alt: '', p: '' }; }); return ui.choose[k]; }
  function wlSum(l) { return l.reduce(function (a, x) { return a + (x.st === 'no' ? 0 : +x.p || 0); }, 0); }
  function wlTotIn(o) { var n = wlSum(wlOf(o)); return '<div class="row between b"><span>Productos</span><span>' + fmt(n) + '</span></div>' + (o.fee && o.mode === 'dom' ? '<div class="xs muted">+ domicilio ' + fmt(o.fee) + ' = <b>' + fmt(n + o.fee) + '</b></div>' : ''); }
  function wlTot(o) { return '<div class="mt8" id="wlt' + o.id + '">' + wlTotIn(o) + '</div>'; }
  function wlEditor(o) {
    var l = wlOf(o), r = R(o.restId), k = kindOf(r);
    var h = '<div class="label mt12">' + (l.length ? '¿Qué tienes? Pon el precio de cada producto' : 'Valor de los productos') + '</div>';
    if (l.length) h += '<div class="wl">' + l.map(function (x, i) {
      var id = o.id + '|' + i;
      return '<div class="wl-row' + (x.st === 'no' ? ' wl-no' : '') + '">' +
        (x.nuevo ? '<div class="row" style="gap:6px"><input class="input input-sm grow" data-wl="' + id + '|t" value="' + esc(x.t) + '" placeholder="Producto (ej.: Dolex x 10)" maxlength="120"><button class="icon-btn wl-del" data-a="wlDel" data-id="' + o.id + '" data-v="' + i + '" aria-label="Quitar">' + ic('x', 15) + '</button></div>'
          : '<div class="b small wl-t">' + esc(x.t) + '</div>') +
        '<div class="row mt8" style="gap:6px;flex-wrap:wrap"><div class="seg seg-sm">' + [['ok', 'Hay'], ['no', 'No hay'], ['cambio', 'Cambio']].map(function (b) {
          return '<button class="' + (x.st === b[0] ? 'on' : '') + '" data-a="wlSt" data-id="' + o.id + '" data-i="' + i + '" data-v="' + b[0] + '">' + b[1] + '</button>'; }).join('') + '</div>' +
        (x.st === 'no' ? '' : '<div class="input-ic wl-p">' + '<span class="pre money">$</span><input class="input input-sm" inputmode="numeric" autocomplete="off" data-wl="' + id + '|p" value="' + esc(x.p ? String(x.p) : '') + '" placeholder="Precio"></div>') + '</div>' +
        (x.st === 'cambio' ? '<input class="input input-sm mt8" data-wl="' + id + '|alt" value="' + esc(x.alt || '') + '" placeholder="¿Qué mandas en su lugar? (ej.: otra marca)" maxlength="120">' : '') + '</div>';
    }).join('') + '</div>' + wlTot(o);
    else h += '<div class="input-ic">' + ic('wallet', 18) + '<span class="pre money">$</span><input class="input" id="wp' + o.id + '" inputmode="numeric" autocomplete="off" data-price="' + o.id + '" value="' + esc(ui.choose['p' + o.id] || '') + '" placeholder="Ej.: 23000"></div>';
    h += '<button class="link xs mt8 row" style="gap:4px" data-a="wlAdd" data-id="' + o.id + '">' + ic('plus', 13, { sw: 3 }) + (l.length ? ' Agregar otro producto' : ' Escribir los productos uno por uno') + '</button>';
    h += '<div class="xs muted mt4">' + (l.length ? 'El cliente ve qué hay, qué no hay y los cambios, con el precio de cada cosa. ' : (o.fee && o.mode === 'dom' ? 'Se suma el domicilio de ' + fmt(o.fee) + '. ' : '')) + 'Puede cancelar si no está de acuerdo.</div>';
    if (k.id === 'drogueria') h += legalCheck(!!ui.choose['rx' + o.id], 'rxOk" data-id="' + o.id, 'Revisé la <b>fórmula médica</b> de lo que la necesita. Lo que no puedo vender sin fórmula, o es de <b>control especial</b>, lo marqué «No hay».', false);
    if (k.id === 'licorera') h += '<div class="note amber mt12 small">' + ic('alert', 14) + ' Solo mayores de 18. El domiciliario debe ver la cédula antes de entregar.</div>';
    return h;
  }
  // Lo que ve el cliente: cada producto con Hay / No hay / Cambio y su precio.
  function wlLines(o, cls) {
    return (o.wishLines || []).map(function (x) {
      return '<div class="wl-c' + (x.st === 'no' ? ' wl-no' : '') + '"><div class="grow"><div class="' + (cls || 'small') + (x.st === 'no' ? ' muted' : ' b') + '" style="' + (x.st === 'no' ? 'text-decoration:line-through' : '') + '">' + esc(x.t) + '</div>' +
        (x.st === 'no' ? '<div class="xs red-txt b">No había</div>' : x.st === 'cambio' ? '<div class="xs" style="color:var(--orange)"><b>Cambio:</b> ' + esc(x.alt) + '</div>' : '') + '</div>' +
        '<span class="' + (cls || 'small') + (x.st === 'no' ? ' muted' : ' b') + '">' + (x.st === 'no' ? '—' : fmt(x.p)) + '</span></div>';
    }).join('');
  }
  function wlCliente(o) {
    var no = o.wishLines.filter(function (x) { return x.st === 'no'; }).length, ca = o.wishLines.filter(function (x) { return x.st === 'cambio'; }).length;
    return '<div class="card mt12"><div class="t-h3">Tu lista</div>' + (no || ca ? '<div class="note amber mt8 small">' + [no ? (no > 1 ? no + ' productos no había' : '1 producto no había') : '', ca ? (ca > 1 ? ca + ' cambios' : '1 cambio') : ''].filter(Boolean).join(' y ') + '. ' + (o.status === 'preparando' ? 'Si no te sirve, puedes cancelar mientras lo alistan.' : '') + '</div>' : '') +
      '<div class="mt8">' + wlLines(o) + '</div><div class="row between b mt8" style="border-top:1px solid var(--divider);padding-top:8px"><span>Productos</span><span>' + fmt(o.subtotal) + '</span></div></div>';
  }
  function restOrderCard(o) {
    var items = o.wish && o.status === 'recibido' && wlOf(o).length ? (o.wishImg ? '<div class="wish-box">' + wishPic(o, true) + '<div class="grow xs muted b" style="text-transform:uppercase;letter-spacing:.4px">Foto del cliente</div></div>' : '')
      : o.wish ? '<div class="wish-box">' + (o.wishImg ? wishPic(o, true) : '') + '<div class="grow"><div class="xs muted b" style="text-transform:uppercase;letter-spacing:.4px">Lista del cliente</div><div class="wish-txt mt4">' + esc(o.wish === '(Ver la foto)' ? 'Ver la foto' : o.wish) + '</div></div></div>'
      : (function () { var nums = unitNums(o.items); return o.items.map(function (i, k) { return '<div class="row between" style="padding:3px 0;align-items:flex-start"><span><b>' + i.qty + '×</b> ' + unitPill(nums[k]) + esc(i.b || i.name) + (i.add ? ' <span class="add-tag">Agregado</span>' : '') + lineXtra(i) + '</span><span>' + fmt(i.qty * i.price) + '</span></div>'; }).join(''); })();
    var cust = '<div class="small mt8"><b>' + esc(o.customer.name) + '</b>' + (o.phoneOk ? ' <span class="xs" style="color:var(--green)" title="Número confirmado con código">' + ic('check', 12, { sw: 3 }) + ' número confirmado</span>' : '') + ' · ' + (o.mode === 'rec' ? 'Recoge en el local' : esc(o.customer.address)) + (o.mode === 'dom' && o.geo ? ' · <a class="link" target="_blank" rel="noopener" href="' + mapsLink(o.geo) + '">Ver en el mapa</a>' : '') + '</div><div class="small mt4"><b>' + payTxt(o).split(' · ')[0] + '</b>' + (payTxt(o).indexOf(' · ') > 0 ? ' · ' + payTxt(o).split(' · ').slice(1).join(' · ') : '') + '</div>' + (o.status === 'recibido' ? restPayNotes(o) : '');
    var note = cliNote(o) +
      (o.zona ? '<div class="xs mt8">' + ic('pin', 12) + ' Barrio: <b>' + esc(o.zona) + '</b> · domicilio ' + fmt(o.fee) + '</div>' : '') +
      (o.promoDesc ? '<div class="xs green b mt4">' + ic('gift', 12) + ' Tu promoción: ' + esc(o.promoTxt || '') + ' · el cliente paga ' + fmt(o.promoDesc) + ' menos</div>' : '') +
      '<button class="link xs mt8 row" style="gap:4px" data-a="printTk" data-id="' + o.id + '">' + ic('receipt', 13) + ' Imprimir comanda de pedido</button>';
    var sf = o.scheduledFor;
    if (o.status === 'recibido') {
      return '<div class="order-card" id="ord-' + esc(o.id) + '"><div class="oh"><span class="row" style="gap:8px"><span class="pulse"></span>' + (sf ? 'Pedido programado' : 'Pedido nuevo') + ' · ' + ago(o.createdAt) + '</span><span>#' + o.id + '</span></div><div class="ob">' +
        (sf ? '<div class="prog-box">' + ic('clock', 20, { sw: 2.2 }) + '<div class="grow"><div class="b">Para ' + cuandoCo(sf) + '</div><div class="xs">' + (o.mode === 'rec' ? 'El cliente lo recoge a esa hora.' : 'Entrégalo a esa hora, no antes.') + '</div></div></div>' : '') +
        (o.flags ? '<div class="note amber mt8">' + ic('alert', 14) + ' Este cliente tiene ' + (o.flags > 1 ? o.flags + ' pedidos' : '1 pedido') + ' sin pagar o sin recibir en Pido y Ido.' + (o.pay === 'ef' ? ' Puedes llamarlo antes de cocinar.' : '') + '</div>' : '') +
        items + note + '<div class="divider"></div>' + cust +
        (o.wish ? wlEditor(o) : '') +
        (sf ? '' : o.mode === 'rec' ? listoPick(o) : '<div class="label mt12">' + (o.wish ? 'Tiempo para alistarlo' : 'Tiempo de preparación') + ' y entrega</div><div class="chips">' + [20, 30, 45].map(function (m) { var on = etaElegida(o) === m; return '<button class="chip sm' + (on ? ' on' : '') + '" data-a="etaPick" data-id="' + o.id + '" data-v="' + m + '">' + m + ' min</button>'; }).join('') + '</div>') +
        '<div class="row mt12" style="gap:10px"><button class="btn btn-outline" style="flex:1" data-a="reject" data-id="' + o.id + '">Rechazar</button><button class="btn btn-primary" style="flex:1.6" data-a="accept" data-id="' + o.id + '">' + (o.wish ? 'Aceptar con este precio' : sf ? 'Aceptar para ' + (diaCo(sf) === 'hoy' ? '' : diaCo(sf) + ' ') + horaCo(sf) : o.mode === 'rec' ? 'Aceptar · listo ' + horaCo(now() + etaElegida(o) * 60000) : 'Aceptar · ' + etaElegida(o) + ' min') + '</button></div>' +
        '<div class="xs muted center mt8">Responde ' + aLasCo(noRespAt(o)).replace(/^a la/, 'antes de la') + ' o se cancela solo.</div></div></div>';
    }
    var head = '<div class="row between"><span class="b">#' + o.id + ' · ' + esc(first(o.customer.name)) + '</span>' + statusBadge(o) + '</div>' + (progTag(o) ? '<div class="mt4">' + progTag(o) + '</div>' : '') + '<div class="small muted mt4">' + esc(itemsTxt(o)) + ' · ' + fmt(o.total) + '</div>' + (['preparando', 'listo'].indexOf(o.status) >= 0 ? addBoxRest(o) : '') + ((o.items || []).some(function (i) { return i.add; }) ? '<div class="xs b mt4" style="color:var(--orange)">' + ic('plus', 12, { sw: 3 }) + ' El cliente agregó: ' + esc(o.items.filter(function (i) { return i.add; }).map(function (i) { return i.qty + '× ' + i.name; }).join(', ')) + '</div>' : '') + restPayNotes(o) + (['preparando', 'listo'].indexOf(o.status) >= 0 ? cliNote(o) : '');
    if (o.status === 'preparando') {
      var mins = Math.round((now() - o.acceptedAt) / 60000);
      var left = sf ? Math.round((sf - now()) / 60000) : 0;
      return '<div class="order-card' + (sf && left > 45 ? ' later' : '') + '"><div class="ob">' + head + '<div class="xs muted mt4">' + (sf ? (o.mode === 'rec' ? 'Listo para recoger ' : 'Entregar ') + cuandoCo(sf) + (left >= 720 ? '' : left > 0 ? ' · faltan ' + (left >= 60 ? Math.floor(left / 60) + ' h ' + (left % 60) + ' min' : left + ' min') : ' · ¡ya es la hora!') : (o.mode === 'rec' ? 'El cliente viene por él ' + aLasCo(o.acceptedAt + o.etaMin * 60000) + ' · ' + mins + ' de ' + o.etaMin + ' min' : 'Aceptado ' + ago(o.acceptedAt) + ' · ' + mins + ' de ' + o.etaMin + ' min')) + '</div>' + note + riderLine(o) +
        (o.mode === 'dom' && !o.riderId ? '<div class="next-step mt12">' + ic('bike', 18) + '<span><b>Siguiente paso: elige quién lo lleva.</b> Se abre tu WhatsApp con el pedido listo para tu domiciliario' + (o.pay !== 'ef' && o.payOk !== true ? '. Antes revisa que te llegó el pago.' : '.') + '</span></div>' +
          '<a class="btn btn-primary btn-sm btn-block mt8" href="#/rest/enviar/' + o.id + '">' + ic('bike', 16) + ' Elegir domiciliario</a><button class="btn btn-ghost btn-xs btn-block mt4" data-a="ready" data-id="' + o.id + '">' + ic('check', 14) + ' Ya está listo (elijo después)</button>'
          : '<button class="btn btn-green btn-sm btn-block mt12" data-a="ready" data-id="' + o.id + '">' + ic('check', 18) + ' Listo' + (o.mode === 'dom' ? (riderOf(o) ? ', avisar a ' + esc(callName(riderOf(o).name)) : ', sale ya') : ' para recoger') + '</button>') + closeBits(o) + '</div></div>';
    }
    if (o.status === 'listo') {
      return '<div class="order-card"><div class="ob">' + head + riderLine(o) + (o.mode === 'dom' && riderOf(o)
        ? '<div class="row mt12" style="gap:8px">' + (ONLINE ? '<a class="btn btn-outline btn-sm" style="flex:1" target="_blank" rel="noopener" href="' + waLink(riderOf(o).phone, riderMsg(o)) + '">Reenviar</a>' : '') + '<button class="btn btn-primary btn-sm" style="flex:1" data-a="goneOut" data-id="' + o.id + '">' + ic('bike', 16) + ' Ya salió</button></div>'
        : o.mode === 'dom' ? '<a class="btn btn-primary btn-sm btn-block mt12" href="#/rest/enviar/' + o.id + '">' + ic('bike', 18) + ' Elegir domiciliario</a>'
        : '<button class="btn btn-green btn-sm btn-block mt12" data-a="pinAsk" data-id="' + o.id + '">Entregar (pedir código)</button>') + closeBits(o) + '</div></div>';
    }
    if (o.status === 'en_camino') {
      var rd = riderOf(o);
      return '<div class="order-card"><div class="ob">' + head + '<div class="small mt8">' + ic('bike', 14) + ' ' + (rd ? esc(rd.name) + (o.pickedAt ? ' · lo recogió a las ' + hora(o.pickedAt) : riderAns(o) === 'si' ? riderAnsTxt(o) + ', aún no marca recogido' : riderAns(o) === 'no' ? riderAnsTxt(o) : ' · enviado ' + ago(o.sentAt) + (ONLINE ? ', aún no responde' : ', aún no marca recogido')) : 'Lo lleva alguien del restaurante') + '</div>' + (rd ? riderOtro(o) : '') + cust +
        '<div class="row mt12" style="gap:8px">' + (rd ? (ONLINE ? '<a class="btn btn-outline btn-sm" style="flex:1" target="_blank" rel="noopener" href="' + waLink(rd.phone, riderMsg(o)) + '">Reenviar</a>' : '<a class="btn btn-outline btn-sm" style="flex:1" href="#/wa/' + o.id + '">Ver chat</a>') : '') + '<button class="btn btn-green btn-sm" style="flex:1" data-a="pinAsk" data-id="' + o.id + '">Confirmar entrega</button></div>' + closeBits(o) + '</div></div>';
    }
    return '<div class="order-card" style="opacity:' + (o.status === 'entregado' ? 1 : .6) + '"><div class="ob">' + head + (o.status === 'entregado' && o.deliveredAt ? '<div class="xs muted mt4">' + ic('check', 12, { sw: 3 }) + ' Entregado a las ' + hora(o.deliveredAt) + (porTxt(o) ? ' · ' + porTxt(o) : '') + '</div>' : '') + ((o.status === 'no_entregado' || o.status === 'sin_respuesta') && o.rejectReason ? '<div class="xs muted mt4">' + esc(o.rejectReason) + '</div>' : '') + restIssue(o) + (o.rating ? '<div class="small mt4"><span style="color:var(--orange)">' + '★★★★★'.slice(0, o.rating) + '</span> ' + esc((o.tags || []).join(', ')) + '</div>' : '') + '</div></div>';
  }
  function restIssue(o) {
    if (!o.issue) return '';
    if (o.issueDoneAt) return '<div class="xs muted mt8">' + ic('check', 12, { sw: 3 }) + ' Reclamo resuelto: ' + esc(o.issue) + '</div>';
    var msg = 'Hola ' + first(o.customer.name) + ', somos ' + R(o.restId).name + '. Vimos tu mensaje sobre el pedido #' + o.id + ' («' + o.issue + '»). ';
    return '<div class="issue-box mt8"><div class="xs b">' + ic('alert', 13) + ' El cliente avisó: ' + esc(o.issue) + '</div>' + (o.issueNote ? '<div class="xs mt4">«' + esc(o.issueNote) + '»</div>' : '') +
      '<div class="row mt8" style="gap:8px"><a class="btn btn-green btn-xs" style="flex:1" target="_blank" rel="noopener" href="' + waLink(o.customer.phone, msg) + '">' + ic('msg', 14) + 'Escribirle</a>' +
      '<button class="btn btn-outline btn-xs" style="flex:1" data-a="issueDone" data-id="' + o.id + '">' + ic('check', 14, { sw: 2.6 }) + 'Resuelto</button></div></div>';
  }
  // ---------- Mis domiciliarios: hoy trabaja, nota, nombre propio, cuentas del día y la semana ----------
  function rmetaOf(rest, id) { var m = (S.rmeta || {})[rest] || {}; return m[id] || {}; }
  function rmeta(id) { S.rmeta = S.rmeta || {}; var m = S.rmeta[S.restId] = S.rmeta[S.restId] || {}; return m[id] || (m[id] = {}); }
  function riderNm(rd) { return (rd && rmeta(rd.id).alias) || (rd && rd.name) || ''; }
  function hoyTrabaja(id) { return rmeta(id).hoy === hoyCo(); }
  function metaSet(id, patch) {
    Object.assign(rmeta(id), patch); save(); render();
    if (ONLINE) push(CLOUD.riderMeta(id, patch));
  }
  function riderCuentas(id) {
    var hoy = hoyCo(), semana = now() - 7 * 864e5, h = { n: 0, fee: 0 }, w = { n: 0, fee: 0 };
    S.orders.forEach(function (o) {
      if (o.riderId !== id || o.restId !== S.restId || o.status !== 'entregado') return;
      var t = o.deliveredAt || o.createdAt;
      if (t >= semana) { w.n++; w.fee += +o.fee || 0; }
      if (hoyCo(t) === hoy) { h.n++; h.fee += +o.fee || 0; }
    });
    return { hoy: h, semana: w };
  }
  function riderOrden(ids) {
    return ids.slice().sort(function (a, b) { return (hoyTrabaja(b) - hoyTrabaja(a)) || (riderBusy(a) - riderBusy(b)); });
  }
  function scrEnviar(id) {
    var o = order(id); if (!o) return scrRest();
    var r = R(o.restId);
    var ids = riderOrden((S.myRiders[r.id] || []).filter(function (x) { return S.riders[x]; }));
    var sel = ui.choose['r' + id] || ids.filter(function (x) { return !riderBusy(x) && hoyTrabaja(x); })[0] || ids.filter(function (x) { return !riderBusy(x); })[0] || 'yo';
    ui.choose['r' + id] = sel;
    var rowsH = ids.map(function (rid) {
      var rd = S.riders[rid], busy = riderBusy(rid), c = avColor(rid), on = sel === rid;
      return '<button class="radio-row' + (on ? ' on' : '') + '" data-a="choose" data-id="' + id + '" data-v="' + rid + '"><span class="avatar sm" style="background:' + c[0] + ';color:' + c[1] + '">' + initials(riderNm(rd)) + '</span><span class="grow"><span class="b" style="display:block">' + esc(riderNm(rd)) + (hoyTrabaja(rid) ? ' <span class="badge green" style="font-size:10px;padding:2px 6px">Hoy</span>' : '') + '</span><span class="small muted">' + esc(rd.vehicle || 'Moto') + ' · ' + phoneFmt(rd.phone) + '</span>' + (rmeta(rid).nota ? '<span class="xs muted" style="display:block;font-style:italic">' + esc(rmeta(rid).nota) + '</span>' : '') + '</span>' +
        riderStatus(rid) + '<span class="ring"></span></button>';
    }).join('');
    rowsH += '<button class="radio-row' + (sel === 'yo' ? ' on' : '') + '" data-a="choose" data-id="' + id + '" data-v="yo"><span class="avatar sm" style="background:var(--track);color:var(--text)">' + ic('store', 18) + '</span><span class="grow"><span class="b" style="display:block">Lo llevo yo</span><span class="small muted">Alguien del restaurante</span></span><span class="ring"></span></button>';
    var rd = sel === 'yo' ? null : S.riders[sel];
    var early = o.status === 'preparando', times = early ? pickTimes(o) : [];
    if (early && times.indexOf(ui.choose['t' + id]) < 0) ui.choose['t' + id] = times[Math.min(1, times.length - 1)];
    var timeH = early ? '<div class="t-h2 mt20">¿A qué hora lo recoge?</div><div class="small muted mt4">Cuando la comida esté lista. Así llega a tiempo y no se enfría.</div><div class="chips mt8">' +
      times.map(function (t) { return '<button class="chip' + (ui.choose['t' + id] === t ? ' on' : '') + '" data-a="pickT" data-id="' + id + '" data-v="' + t + '">' + horaCo(t) + ' <span class="xs muted">(' + Math.max(0, Math.round((t - now()) / 60000)) + ' min)</span></button>'; }).join('') + '</div>' : '';
    return '<div class="screen has-cta">' + topbar('¿Quién lo lleva?', '/rest', 'Pedido #' + o.id + (early ? ' en preparación' : ' listo')) +
      '<div class="card row">' + cover(r, 'thumb s44') + '<div class="grow"><div class="b">' + esc(o.customer.name) + ' · ' + fmt(o.total) + ' ' + (o.pay === 'ef' ? 'efectivo' : o.pay) + '</div><div class="small muted ellipsis">' + esc(o.customer.address) + '</div></div></div>' +
      '<div class="row between mt20"><div class="t-h2">Mis domiciliarios</div><a class="link" href="#/rest/bolsa">Buscar más</a></div><div class="mt8">' + rowsH + '</div>' +
      '<button class="dashed-btn mt12" data-a="addRiderForm">' + ic('plus', 18) + ' Guardar un domiciliario</button>' + (ONLINE ? buscaMini(ids.length) : '') + timeH +
      '<div class="note grey mt16 center">' + (ONLINE ? 'Se abre tu WhatsApp con el pedido listo' : 'Le enviamos el pedido por WhatsApp') + (early ? ' con la hora para recogerlo' : '') + '. El pago lo acuerdan ustedes.</div></div>' +
      '<div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="sendRider" data-id="' + id + '">' + (rd ? (early ? 'Avisar a ' + esc(rd.name) + ' · ' + horaCo(ui.choose['t' + id]) : 'Enviar a ' + esc(rd.name)) : 'Lo llevo yo') + '</button></div>';
  }
  // Horas para recoger: cuando la comida debería estar lista (programado: 15 min antes; si no: el tiempo prometido menos ~15 min de camino).
  function pickTimes(o) {
    var step = 5 * 60000, up = function (t) { return Math.ceil(t / step) * step; };
    var minT = up(now() + step);
    var base = o.scheduledFor ? o.scheduledFor - 15 * 60000 : (o.acceptedAt || now()) + Math.max(10, (o.etaMin || 30) - 15) * 60000;
    base = Math.max(up(base), minT);
    var out = [];
    [-step, 0, step, 2 * step].forEach(function (d) { var t = base + d; if (t >= minT && out.indexOf(t) < 0) out.push(t); });
    return out;
  }
  // Quién lo lleva y a qué hora lo recoge (cuando se avisó mientras se cocinaba).
  // Respuesta del domiciliario elegido ahora («Acepto» / «No puedo», 023-acepto.sql). '' = aún no responde.
  function riderAns(o) { return o && o.riderOk && o.riderOkRider === o.riderId && !o.pickedAt ? o.riderOk : ''; }
  function riderAnsTxt(o) { var a = riderAns(o); return a === 'si' ? ' · <span style="color:var(--green);font-weight:700">aceptó</span>' : a === 'no' ? ' · <span style="color:#A1291B;font-weight:700">no puede</span>' : ''; }
  function riderOtro(o) { return riderAns(o) === 'no' ? '<a class="btn btn-primary btn-sm btn-block mt8" href="#/rest/enviar/' + o.id + '">' + ic('bike', 16) + ' Elegir otro domiciliario</a>' : ''; }
  function riderLine(o) {
    if (o.mode !== 'dom' || !o.riderId) return '';
    var rd = riderOf(o);
    if (!rd) return '<div class="small mt8">' + ic('store', 14) + ' Lo lleva alguien del restaurante' + (o.readyAt ? ' · sale ' + aLasCo(o.readyAt) : '') + '</div>';
    return '<div class="small mt8 row" style="gap:6px">' + ic('bike', 14) + '<span class="grow"><b>' + esc(rd.name) + '</b>' + riderAnsTxt(o) + (o.pickedAt ? ' · lo recogió a las ' + hora(o.pickedAt) : o.readyAt ? ' · recoge ' + aLasCo(o.readyAt) : '') + '</span>' +
      (o.status === 'preparando' && ONLINE ? '<a class="link xs" target="_blank" rel="noopener" href="' + waLink(rd.phone, riderMsg(o)) + '">Reenviar</a>' : '') + '</div>' + riderOtro(o);
  }
  function riderMsg(o) {
    var r = R(o.restId);
    var cash = o.pay === 'ef' ? 'Cobrar ' + fmt(o.total) + ' en efectivo' + (o.cashGiven > o.total ? '. Paga con ' + fmt(o.cashGiven) + ', lleva ' + fmt(o.cashGiven - o.total) + ' de cambio' : '') : 'Ya pagó por ' + (o.pay === 'nequi' ? 'Nequi' : 'Daviplata') + ' (no cobrar)';
    var early = o.status === 'preparando' && o.readyAt;
    return '*Domicilio #' + o.id + '* · ' + r.name + '\n' +
      (early ? '*Recoger ' + aLasCo(o.readyAt) + '* (lo estamos preparando)\n' : '') +
      'Recoger: ' + r.address + '\n' +
      'Entregar: ' + o.customer.address + '\n' +
      (o.geo ? 'Mapa: ' + mapsLink(o.geo) + '\n' : '') +
      'Cliente: ' + o.customer.name + ' · ' + phoneFmt(o.customer.phone) + '\n' +
      cash + '\n' +
      'Tu enlace: toca *Acepto* (o *No puedo*), después *Ya lo recogí* al salir y *Entregado* con el código de 4 números del cliente: ' + riderLink(o);
  }
  // Enlace del domiciliario. En la demo apunta al pedido guardado en este celular (#/entrega/<número>).
  function riderLink(o) { return webBase() + '#/entrega/' + (ONLINE ? o.dbId + (o.riderKey ? '-' + o.riderKey : '') : o.id); }
  // Demo (2026-12-12): el mismo enlace que en la versión real, pero leyendo y guardando el pedido de este celular.
  function demoRiderOrder(id) { return order(String(id).padStart(4, '0')); }
  function demoRiderInfo(id) {
    var o = demoRiderOrder(id); if (!o) return null;
    var iso = function (t) { return t ? new Date(t).toISOString() : null; };
    return { id: +o.id, status: o.status, rest: R(o.restId).name, kind: R(o.restId).kind || 'restaurante', address: o.customer.address, name: first(o.customer.name), total: o.total, pay: o.pay, pay_ok: o.pay === 'ef' ? null : o.payOk === false ? false : null,
      cash_given: o.cashGiven || 0, ready_at: iso(o.readyAt), picked_at: iso(o.pickedAt), delivered_at: iso(o.deliveredAt), delivered_by: o.deliveredBy || null,
      rider_ok: o.riderOkRider === o.riderId ? (o.riderOk || null) : null };
  }
  var DEMO_RIDER = {
    orderForRider: function (id) { return Promise.resolve(demoRiderInfo(id)); },
    riderAnswer: function (id, key, ok) { var o = demoRiderOrder(id); if (!o) return Promise.resolve('no_existe'); o.riderOk = ok ? 'si' : 'no'; o.riderOkRider = o.riderId; save(); return Promise.resolve('ok'); },
    riderPicked: function (id) {
      var o = demoRiderOrder(id); if (!o) return Promise.resolve('no_existe');
      if (o.status === 'entregado') return Promise.resolve('cerrado');
      o.pickedAt = o.pickedAt || now(); o.onWay = true; o.status = 'en_camino'; o.sentAt = o.sentAt || now(); save(); return Promise.resolve('ok');
    },
    deliver: function (id, pin) {
      var o = demoRiderOrder(id); if (!o) return Promise.resolve('no_existe');
      if (o.status === 'entregado') return Promise.resolve('ya_entregado');
      if (o.status !== 'en_camino') return Promise.resolve('cerrado');
      if (String(pin) !== String(o.pin)) return Promise.resolve('incorrecto');
      deliver(o, 'domiciliario'); save(); return Promise.resolve('ok');
    }
  };
  function riderApi() { return ONLINE ? CLOUD : DEMO_RIDER; }
  function scrMisRiders() {
    var r = R(S.restId);
    var ids = riderOrden((S.myRiders[r.id] || []).filter(function (x) { return S.riders[x]; })), nHoy = ids.filter(hoyTrabaja).length;
    var tot = ids.reduce(function (a, id) { var c = riderCuentas(id).hoy; a.n += c.n; a.fee += c.fee; return a; }, { n: 0, fee: 0 });
    return '<div class="screen has-tabs">' + restHeader(r) + '<div class="row between mt20"><h1 class="t-title" style="font-size:22px">Mis domiciliarios</h1><button class="link" data-a="toBolsa">Buscar más</button></div>' +
      '<div class="small muted mt4">Tu propia lista. Tú eliges a quién mandar cada pedido; el pago lo acuerdan ustedes.</div>' +
      (ids.length ? '<div class="stats mt12"><div class="stat"><div class="xs muted">Hoy trabajan</div><div class="v">' + nHoy + '<span class="small muted"> de ' + ids.length + '</span></div></div><div class="stat"><div class="xs muted">Domicilios hoy</div><div class="v">' + tot.n + '</div></div><div class="stat"><div class="xs muted">En domicilios</div><div class="v">' + fmt(tot.fee) + '</div></div></div>' : '') +
      (ids.length ? '<div class="rider-grid">' + ids.map(function (rid) {
        var rd = S.riders[rid], c = avColor(rid), m = rmeta(rid), on = hoyTrabaja(rid), k = riderCuentas(rid);
        var sinReg = !rd.board && (!ONLINE ? !rd.modalidad : rd.owner === CLOUD.restUid());
        return '<div class="card mt12 rider-card' + (on ? ' on' : '') + '"><div class="row" style="gap:10px">' + riderAv(rd, 40, riderNm(rd)) + '<div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(riderNm(rd)) + '</div><div class="small muted ellipsis">' + esc(rd.vehicle || 'Moto') + ' · ' + phoneFmt(rd.phone) + (MODAL[rd.modalidad] ? ' · ' + MODAL[rd.modalidad] : '') + '</div></div>' + riderStatus(rid, true) + '</div>' +
          (m.verificado ? '<div class="verif mt8">' + ic('check', 13, { sw: 3 }) + ' Verificado por ti' + (riderVerif(rid).length > 1 ? ' y ' + (riderVerif(rid).length - 1) + ' negocio' + (riderVerif(rid).length > 2 ? 's' : '') + ' más' : '') + '</div>' : verifLine(rid, 'mt8')) +
          (sinReg ? '<div class="row between mt8 small" style="gap:8px"><span class="muted">Aún no completa su registro</span><button class="link small" data-a="riderLink" data-v="' + rid + '">Reenviar enlace</button></div>' : '') +
          (m.nota ? '<div class="rider-nota mt8">' + ic('edit', 13) + ' ' + esc(m.nota) + '</div>' : '') +
          '<div class="row between mt12" style="gap:8px"><button class="toggle sm" data-a="riderHoy" data-v="' + rid + '" style="background:' + (on ? 'var(--gtint)' : 'var(--track)') + ';color:' + (on ? 'var(--green)' : 'var(--muted)') + '">' + (on ? 'Hoy trabaja' : 'Hoy no') + '<span class="tr" style="background:' + (on ? 'var(--green)' : '#C9C1B7') + ';--k:' + (on ? '19px' : '3px') + '"></span></button>' +
          '<div class="xs muted" style="text-align:right">Hoy: <b style="color:var(--text)">' + k.hoy.n + '</b> · ' + fmt(k.hoy.fee) + '<br>7 días: <b style="color:var(--text)">' + k.semana.n + '</b> · ' + fmt(k.semana.fee) + '</div></div>' +
          '<div class="row mt12" style="gap:8px"><a class="btn btn-soft btn-sm grow" target="_blank" rel="noopener" href="' + waLink(rd.phone, 'Hola ' + first(riderNm(rd)) + ', te escribo de ' + r.name + '.') + '">' + ic('msg', 15) + ' WhatsApp</a>' +
          '<button class="btn btn-ghost btn-sm grow" data-a="riderCuenta" data-v="' + rid + '">' + ic('receipt', 15) + ' Cuentas</button>' +
          '<button class="btn btn-ghost btn-sm" data-a="riderEditForm" data-v="' + rid + '" aria-label="Editar">' + ic('edit', 15) + '</button></div></div>';
      }).join('') + '</div>' : '<div class="card mt12"><div class="empty">Aún no tienes domiciliarios guardados.</div></div>') +
      '<button class="dashed-btn mt12" data-a="addRiderForm">' + ic('plus', 18) + ' Guardar un domiciliario</button>' +
      (ids.length ? '' : '<div class="note amber mt16">Consejo de prueba: guarda tu propio número como domiciliario. Al enviarle un pedido te llega el mensaje de verdad a WhatsApp.</div>') +
      (esStaff() ? '' : buscaSec()) +
      // La bolsa, en la misma página, abajo.
      '<div id="bolsa" class="bolsa-sec"><div class="row" style="gap:10px"><span class="pi">' + ic('users', 18) + '</span><div class="grow"><h2 class="t-h2">Bolsa de domiciliarios</h2><div class="small muted">Gente de tu municipio buscando trabajo. Escríbeles y acuerden pago y horario. Toca <b>Guardar</b> y queda en tu lista de arriba. Solo los negocios ven esta lista.</div></div></div>' +
      bolsaList(true) + '</div></div>' + tabs('rest', 'riders');
  }
  // Lista de la bolsa (filtros + tarjetas). Se usa sola (domiciliario) y debajo de «Mis domiciliarios» (negocio).
  function bolsaList(canSave) {
    var F = ui.bf;
    var list = Object.keys(S.riders).map(function (k) { return S.riders[k]; }).filter(function (rd) {
      if (!rd.board) return false;
      if (F.noche && riderHours(rd).indexOf('Noche') < 0) return false;
      if (F.finde && riderHours(rd).indexOf('Fines de semana') < 0) return false;
      if (F.completo && rd.modalidad !== 'completo') return false;
      if (F.moto && rd.vehicle !== 'Moto') return false;
      return true;
    });
    var my = S.myRiders[S.restId] || [], r = R(S.restId);
    return '<div class="chips mt12">' + [['noche', 'Noche'], ['finde', 'Fines de semana'], ['moto', 'Con moto'], ['completo', 'Tiempo completo']].map(function (f) { return '<button class="chip' + (F[f[0]] ? ' on' : '') + '" data-a="bf" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div><div class="mt12">' +
      (list.length ? list.map(function (rd) {
        var c = avColor(rd.id), saved = my.indexOf(rd.id) >= 0;
        return '<div class="card" style="margin-bottom:12px"><div class="row" style="gap:10px">' + riderAv(rd, 48) + '<div class="grow"><div class="t-h3">' + esc(rd.name) + (rd.id === S.myProfile ? ' <span class="badge orange">Tú</span>' : '') + '</div><div class="small muted">' + esc(rd.vehicle) + ' · ' + esc(rd.barrio) + '</div></div></div>' +
          (horarioN(rd.horario) || rd.modalidad ? riderDatos(rd) + '<div class="chips mt8" style="gap:6px">' + docBadges(rd) + '</div>'
            : '<div class="chips mt12" style="gap:6px">' + (rd.hours || []).map(function (hh) { return '<span class="badge grey">' + hh + '</span>'; }).join('') + docBadges(rd) + '</div>') +
          verifLine(rd.id, 'mt8') +
          '<div class="row mt12" style="gap:8px"><a class="btn btn-green btn-sm grow" target="_blank" rel="noopener" href="' + waLink(rd.phone, canSave ? bolsaTxt(rd, r) : 'Hola ' + first(rd.name) + ', te vi en la bolsa de domiciliarios de Pido y Ido.') + '">' + ic('msg', 18) + ' Escribir por WhatsApp</a>' +
          ((rd.docs || []).length ? '<button class="btn btn-ghost btn-sm" data-a="verDocs" data-v="' + rd.id + '" aria-label="Ver documentos">' + ic('receipt', 16) + '</button>' : '') +
          (canSave ? '<button class="btn btn-sm ' + (saved ? 'btn-soft' : 'btn-outline') + '" data-a="saveRider" data-v="' + rd.id + '" aria-label="Guardar">' + ic(saved ? 'check' : 'bookmark', 18) + (saved ? ' Guardado' : ' Guardar') + '</button>' : '') + '</div></div>';
      }).join('') : '<div class="empty">Nadie con esos filtros todavía.</div>') +
      '</div><div class="note amber">Pido y Ido no revisa documentos ni recomienda a nadie. «Verificado» lo marca cada negocio que vio los documentos en persona. Te recomendamos verlos tú también.</div>';
  }
  function scrBolsa(fromRest) {
    var canSave = !ONLINE || !!S.restId;
    if (ONLINE && !S.restId) return '<div class="screen has-tabs">' + topbar('Bolsa de domiciliarios', '/dom/perfil') + '<div class="card center mt8"><span class="pi" style="margin:0 auto">' + ic('lock', 18) + '</span><div class="t-h3 mt8">Solo los negocios ven la bolsa</div><div class="small muted mt4">Así nadie ve los datos de otros domiciliarios. Si buscas trabajo, mira los negocios que buscan domiciliarios.</div><a class="btn btn-primary btn-block mt12" href="#/dom/negocios">Negocios que buscan</a></div></div>' + tabs('dom', 'perfil');
    return '<div class="screen has-tabs">' + topbar('Bolsa de domiciliarios', fromRest ? '/rest/domiciliarios' : null) +
      '<div class="muted small" style="margin-top:-8px">Gente de tu municipio buscando trabajo. Escríbeles y acuerden pago y horario.</div>' +
      bolsaList(canSave) + '</div>' + (canSave ? tabs('rest', 'riders') : tabs('dom', 'perfil'));
  }

  // ---------- Domiciliario: perfil completo (031-domiciliarios.sql, 12 dic) ----------
  var DIAS_DOM = [['lu', 'Lun'], ['ma', 'Mar'], ['mi', 'Mié'], ['ju', 'Jue'], ['vi', 'Vie'], ['sa', 'Sáb'], ['do', 'Dom']];
  var FRANJAS = [['manana', 'Mañana'], ['mediodia', 'Mediodía'], ['tarde', 'Tarde'], ['noche', 'Noche']];
  var MODAL = { completo: 'Tiempo completo', horas: 'Por horas' };
  var DOCN = { lic: 'Licencia', soat: 'SOAT', cedula: 'Cédula' };
  // Moto: licencia + SOAT. Bici o a pie: cédula.
  function docReq(veh) { return veh === 'Moto' ? ['lic', 'soat'] : ['cedula']; }
  function horarioN(h) { var n = 0; Object.keys(h || {}).forEach(function (d) { n += (h[d] || []).length; }); return n; }
  // «Lun a Vie: mañana, mediodía · Sáb y Dom: noche»
  function riderHorarioTxt(h) {
    h = h || {};
    var grupos = [];
    DIAS_DOM.forEach(function (d, i) {
      var f = FRANJAS.filter(function (x) { return (h[d[0]] || []).indexOf(x[0]) >= 0; }).map(function (x) { return x[1].toLowerCase(); }).join(', ');
      if (!f) return;
      var g = grupos[grupos.length - 1];
      if (g && g.f === f && g.to === i - 1) g.to = i; else grupos.push({ from: i, to: i, f: f });
    });
    return grupos.map(function (g) {
      var dd = g.from === g.to ? DIAS_DOM[g.from][1] : g.to === g.from + 1 ? DIAS_DOM[g.from][1] + ' y ' + DIAS_DOM[g.to][1] : DIAS_DOM[g.from][1] + ' a ' + DIAS_DOM[g.to][1];
      return dd + ': ' + g.f;
    }).join(' · ');
  }
  // Horas «viejas» (filtros de la bolsa) sacadas del horario nuevo.
  function riderHours(rd) {
    var h = rd && rd.horario; if (!horarioN(h)) return (rd && rd.hours) || [];
    var any = function (fr) { return DIAS_DOM.some(function (d) { return (h[d[0]] || []).indexOf(fr) >= 0; }); };
    return [].concat(any('manana') ? ['Mañana'] : [], any('mediodia') ? ['Mediodía'] : [], any('tarde') ? ['Tarde'] : [], any('noche') ? ['Noche'] : [],
      (h.sa || []).length || (h['do'] || []).length ? ['Fines de semana'] : []);
  }
  function riderFoto(rd) { return rd ? (rd.fotoUrl || rd.fotoData || '') : ''; }
  function riderAv(rd, px, nm) {
    var c = avColor(rd ? rd.id : '?'), u = riderFoto(rd), st = 'width:' + px + 'px;height:' + px + 'px;font-size:' + Math.round(px / 3) + 'px;';
    if (u) return '<span class="avatar" style="' + st + 'overflow:hidden;padding:0"><img src="' + esc(u) + '" alt="" style="width:100%;height:100%;object-fit:cover"></span>';
    return '<span class="avatar" style="' + st + 'background:' + c[0] + ';color:' + c[1] + '">' + initials(nm || (rd && rd.name)) + '</span>';
  }
  // Negocios que marcaron «Vimos sus documentos en persona». Pido y Ido no revisa nada.
  function riderVerif(id) {
    if (ONLINE) return (S.verif && S.verif[id]) || [];
    var out = []; Object.keys(S.rmeta || {}).forEach(function (rid) { var m = S.rmeta[rid][id]; if (m && m.verificado) { var r = R(rid); out.push(r ? (r.short || r.name) : rid); } });
    return out;
  }
  function yList(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]; }
  function verifLine(id, cls) {
    var v = riderVerif(id); if (!v.length) return '';
    return '<div class="verif ' + (cls || '') + '">' + ic('check', 13, { sw: 3 }) + ' Verificado por ' + esc(yList(v)) + '</div>';
  }
  function docBadges(rd) {
    if (!(rd.docs || []).length) return '<span class="badge grey">Sin documentos subidos</span>';
    return (rd.docs || []).map(function (d) { return '<span class="badge green">' + ic('check', 12, { sw: 3 }) + ' ' + esc(d) + '</span>'; }).join('');
  }
  function riderDatos(rd) {
    var ht = riderHorarioTxt(rd.horario), m = MODAL[rd.modalidad];
    return (m || ht ? '<div class="small mt8" style="line-height:1.45">' + (m ? '<b>' + m + '</b>' : '') + (m && ht ? ' · ' : '') + (ht ? '<span class="muted">' + esc(ht) + '</span>' : '') + '</div>' : '');
  }
  // Negocios que buscan domiciliarios (tablero: el negocio decide y escribe; la app no asigna).
  var DEMO_BUSCAS = [
    { restId: 'llanero', activo: true, zonas: 'El Centro, Los Libertadores', horario: 'Viernes a domingo, de 6 a 10 de la noche', nota: 'Pagamos por domicilio, el mismo día.' },
    { restId: 'plaza', activo: true, zonas: 'Todo el municipio', horario: 'Almuerzo, de lunes a sábado', nota: '' }
  ];
  function buscas() {
    if (ONLINE) return S.buscas || [];
    if (!S.buscas) S.buscas = DEMO_BUSCAS.map(function (b) { return Object.assign({}, b); });
    return S.buscas.filter(function (b) { return b.activo && R(b.restId); });
  }
  function myBusca() {
    if (ONLINE) return S.myBusca || { activo: false, zonas: '', horario: '', nota: '' };
    buscas(); return S.buscas.filter(function (b) { return b.restId === S.restId; })[0] || { restId: S.restId, activo: false, zonas: '', horario: '', nota: '' };
  }
  function myInteres() { return (ONLINE ? S.myInteres : (S.demoInteres || {})[S.myProfile]) || []; }
  function interesados() {
    if (ONLINE) return S.interesados || [];
    var out = []; Object.keys(S.demoInteres || {}).forEach(function (rid) { if ((S.demoInteres[rid] || []).indexOf(S.restId) >= 0 && S.riders[rid]) out.push({ riderId: rid }); });
    return out;
  }
  function interesCard(rd) {
    var r = R(S.restId), my = S.myRiders[S.restId] || [], saved = my.indexOf(rd.id) >= 0;
    return '<div class="card" style="margin-bottom:12px"><div class="row" style="gap:10px">' + riderAv(rd, 48) + '<div class="grow" style="min-width:0"><div class="t-h3 ellipsis">' + esc(rd.name) + '</div><div class="small muted ellipsis">' + esc(rd.vehicle || '') + (rd.barrio ? ' · ' + esc(rd.barrio) : '') + '</div></div></div>' +
      riderDatos(rd) + '<div class="chips mt8" style="gap:6px">' + docBadges(rd) + '</div>' + verifLine(rd.id, 'mt8') +
      '<div class="row mt12" style="gap:8px"><a class="btn btn-green btn-sm grow" target="_blank" rel="noopener" href="' + waLink(rd.phone, 'Hola ' + first(rd.name) + ', te escribo de ' + (r ? r.name : 'mi negocio') + '. Vimos que te interesa trabajar con nosotros en Pido y Ido. ¿Podemos conocernos?') + '">' + ic('msg', 16) + ' WhatsApp</a>' +
      (rd.docs && rd.docs.length ? '<button class="btn btn-ghost btn-sm" data-a="verDocs" data-v="' + rd.id + '" aria-label="Ver documentos">' + ic('receipt', 16) + '</button>' : '') +
      '<button class="btn btn-sm ' + (saved ? 'btn-soft' : 'btn-outline') + '" data-a="saveRider" data-v="' + rd.id + '">' + ic(saved ? 'check' : 'bookmark', 16) + (saved ? ' Guardado' : ' Guardar') + '</button></div>' +
      '<button class="link xs mt8" data-a="interesQuitar" data-v="' + rd.id + '">Quitar de esta lista</button></div>';
  }
  // En «¿Quién lo lleva?»: si no tienes domiciliario, avisa que buscas uno. Los domiciliarios ven el aviso y te escriben ellos (no asignamos a nadie).
  function buscaMini(n) {
    var b = myBusca(), k = interesados().length;
    return '<div class="card mt12' + (n ? '' : ' busca-hi') + '"><div class="row" style="gap:10px;align-items:flex-start"><span class="pi">' + ic('bell', 18) + '</span><div class="grow"><div class="b">' + (n ? '¿Te falta un domiciliario?' : '¿No tienes domiciliario?') + '</div>' +
      '<div class="xs muted mt4">' + (b.activo ? 'Tu aviso «Buscamos domiciliario» está activo. Los domiciliarios que lo vean te escriben.' : 'Activa «Buscamos domiciliario». Los domiciliarios de tu municipio ven tu aviso y te contactan ellos. Tú decides con quién trabajar.') + '</div>' +
      (k ? '<a class="link small b mt8" style="display:inline-block" href="#/rest/bolsa">' + k + (k === 1 ? ' domiciliario quiere' : ' domiciliarios quieren') + ' trabajar contigo</a>' : '') +
      '<div class="row mt8" style="gap:8px">' + (b.activo ? '' : '<button class="btn btn-primary btn-sm" data-a="buscaForm">Buscamos domiciliario</button>') + '<a class="btn btn-ghost btn-sm" href="#/rest/bolsa">Ver la bolsa</a></div></div></div></div>';
  }
  function buscaSec() {
    var b = myBusca(), l = interesados().map(function (x) { return S.riders[x.riderId]; }).filter(Boolean);
    return '<div class="card mt16"><div class="row" style="gap:10px;align-items:flex-start"><span class="pi">' + ic('bell', 18) + '</span><div class="grow"><div class="t-h3">Buscamos domiciliarios</div><div class="small muted">' +
      (b.activo ? 'Los domiciliarios con perfil completo ven tu aviso y pueden marcar «Me interesa». Tú decides a quién escribir.' : 'Actívalo y los domiciliarios de tu municipio ven que buscas gente.') + '</div>' +
      (b.activo && (b.zonas || b.horario) ? '<div class="small mt8">' + (b.zonas ? '<b>Zonas:</b> ' + esc(b.zonas) + '<br>' : '') + (b.horario ? '<b>Horario:</b> ' + esc(b.horario) : '') + '</div>' : '') + '</div>' +
      '<button class="toggle sm" data-a="buscaForm" style="background:' + (b.activo ? 'var(--gtint)' : 'var(--track)') + ';color:' + (b.activo ? 'var(--green)' : 'var(--muted)') + '">' + (b.activo ? 'Activo' : 'No') + '<span class="tr" style="background:' + (b.activo ? 'var(--green)' : '#C9C1B7') + ';--k:' + (b.activo ? '19px' : '3px') + '"></span></button></div></div>' +
      (l.length ? '<div class="t-h3 mt16">Les interesa trabajar contigo <span class="badge orange">' + l.length + '</span></div><div class="mt8">' + l.map(interesCard).join('') + '</div>' : '');
  }
  function scrDomNegocios() {
    var prof = S.myProfile && S.riders[S.myProfile];
    var h = '<div class="screen has-tabs">' + topbar('Buscan domiciliarios', '/dom') +
      '<div class="small muted" style="margin-top:-8px">Si te interesa, toca <b>Me interesa</b>. El negocio ve tu perfil y, si le sirve, te escribe por WhatsApp. Pido y Ido no asigna trabajos.</div>';
    if (!prof || !prof.board) return h + '<div class="card mt16 center"><div class="t-h3">Primero completa tu perfil</div><div class="small muted mt4">Con tu foto y tu horario. Así el negocio sabe quién eres.</div><a class="btn btn-primary btn-block mt12" href="#/dom/perfil">Completar mi perfil</a></div></div>' + tabs('dom', 'msgs');
    var l = buscas(), mine = myInteres();
    h += l.length ? l.map(function (b) {
      var r = R(b.restId); if (!r) return '';
      var on = mine.indexOf(b.restId) >= 0, c = avColor(b.restId);
      var av = r.logo ? '<span class="avatar" style="overflow:hidden;padding:0">' + photo(r.logo, '', 'width:100%;height:100%', 120) + '</span>' : '<span class="avatar" style="background:' + c[0] + ';color:' + c[1] + '">' + initials(r.name) + '</span>';
      return '<div class="card mt12"><div class="row" style="gap:10px">' + av + '<div class="grow" style="min-width:0"><div class="t-h3 ellipsis">' + esc(r.name) + '</div><div class="small muted ellipsis">' + esc([r.town, r.address].filter(Boolean).join(' · ')) + '</div></div></div>' +
        '<div class="small mt8" style="line-height:1.5">' + (b.zonas ? '<b>Zonas:</b> ' + esc(b.zonas) + '<br>' : '') + (b.horario ? '<b>Horario:</b> ' + esc(b.horario) + '<br>' : '') + (b.nota ? esc(b.nota) : '') + '</div>' +
        '<button class="btn btn-block btn-sm mt12 ' + (on ? 'btn-soft' : 'btn-primary') + '" data-a="interes" data-v="' + b.restId + '">' + (on ? ic('check', 16, { sw: 3 }) + ' Te interesa · el negocio ve tu perfil' : 'Me interesa') + '</button></div>';
    }).join('') : '<div class="card mt16"><div class="empty">Ahora ningún negocio está buscando. Cuando uno publique, aparece aquí.</div></div>';
    return h + '<div class="note grey mt16">Solo el negocio ve tu perfil. Otros domiciliarios no ven tus datos.</div></div>' + tabs('dom', 'msgs');
  }
  // Enlace personal que manda el negocio: #/dom/unirse/<código>
  function scrDomUnirse(tok) {
    var j = ui.join && ui.join.tok === tok ? ui.join : null;
    if (!j) {
      ui.join = j = { tok: tok, busy: true };
      if (!ONLINE) { var rd0 = S.riders[tok], rid0 = Object.keys(S.myRiders).filter(function (k) { return (S.myRiders[k] || []).indexOf(tok) >= 0; })[0], r0 = rid0 && R(rid0); j.busy = false; j.info = rd0 ? { name: rd0.name, phone: rd0.phone, vehicle: rd0.vehicle, rest_name: r0 ? r0.name : '' } : null; }
      else CLOUD.joinInfo(tok).then(function (x) { j.busy = false; j.info = x; render(); }, function () { j.busy = false; j.info = null; render(); });
    }
    var top = '<div class="screen flush"><div class="status-head" style="padding-bottom:28px"><span class="badge" style="background:rgba(255,255,255,.14);color:#fff">Domiciliarios · Pido y Ido</span>';
    if (j.busy) return top + '<h1 class="mt12" style="font-size:24px">Un momento…</h1></div></div>';
    if (!j.info) return top + '<h1 class="mt12" style="font-size:24px">Este enlace ya no sirve</h1></div><div class="pad mt16"><div class="small muted">Puede que ya lo hayas usado. Si ya tienes perfil, ábrelo aquí.</div><a class="btn btn-primary btn-block mt16" href="#/dom/perfil">Mi perfil</a></div></div>';
    var i = j.info;
    return top + '<h1 class="mt12" style="font-size:26px;line-height:1.2;letter-spacing:-.4px">' + esc(i.rest_name || 'Un negocio') + ' te agregó a su grupo de domiciliarios</h1></div>' +
      '<div class="pad mt16"><div class="t-h3">Hola ' + esc(first(i.name)) + ', completa tu registro</div><div class="small muted mt4">Agrega tu foto y tu horario (tus documentos, si quieres). El negocio te escribe por WhatsApp cuando tenga un pedido para ti.</div>' +
      '<div class="note grey mt16"><b style="color:var(--text)">Pido y Ido no es tu empleador ni te asigna pedidos.</b> El pago y el horario los acuerdas con cada negocio.</div>' +
      '<button class="btn btn-primary btn-xl btn-block mt16" data-a="joinGo">Completar mi registro</button></div></div>';
  }
  // Documentos (fotos privadas): los abre un negocio o el mismo domiciliario.
  function docsSheet(rd, urls) {
    var keys = Object.keys(rd.docPaths || {}).filter(function (k) { return rd.docPaths[k]; });
    sheet('<div class="t-h2">Documentos de ' + esc(first(rd.name)) + '</div><div class="small muted mt4">Fotos que subió el domiciliario. Pido y Ido no las revisa: compáralas tú con los originales, en persona.</div>' +
      (keys.length ? keys.map(function (k) { var u = urls[rd.docPaths[k]] || ''; return '<div class="label mt12">' + (DOCN[k] || k) + '</div>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img src="' + esc(u) + '" alt="' + (DOCN[k] || k) + '" style="width:100%;border-radius:12px;border:1px solid var(--border)"></a>' : '<div class="small muted">Para ver este documento, guarda primero a este domiciliario en tu lista (o espera a que te marque «Me interesa»). Tu negocio debe estar aprobado.</div>'); }).join('')
        : '<div class="empty mt12">' + ((rd.docs || []).length ? 'Este perfil es de antes: marcó ' + esc((rd.docs || []).join(' y ')) + ' pero sin foto. Pídeselos en persona.' : 'Todavía no ha subido documentos.') + '</div>') +
      '<button class="btn btn-ghost btn-block mt16" data-a="closeSheet">Cerrar</button>');
  }

  // ---------- Rider ----------
  function scrDom() {
    var prof = S.myProfile && S.riders[S.myProfile];
    var assigned = ONLINE ? [] : S.orders.filter(function (o) { return o.riderId && o.riderId !== 'yo' && ['preparando', 'listo', 'en_camino', 'entregado'].indexOf(o.status) >= 0 && S.chats[o.id]; });
    assigned.sort(function (a, b) { return (b.sentAt || 0) - (a.sentAt || 0); });
    var h = '<div class="screen has-tabs">' + topbar('Mensajes', null, 'Domiciliario') +
      '<div class="small muted" style="margin-top:-8px">' + (ONLINE ? 'Los pedidos te llegan por WhatsApp desde el restaurante, con un enlace. Al entregar, abres el enlace y escribes el código de 4 números que te da el cliente.' : 'Los pedidos te llegan por WhatsApp desde el restaurante, con un enlace. Ábrelo para tocar <b>Acepto</b>, <b>Ya lo recogí</b> y <b>Entregado</b> con el código de 4 números del cliente.') + '</div>';
    if (assigned.length) {
      h += '<div class="card mt16" style="padding:4px 14px">' + assigned.map(function (o) {
        var r = R(o.restId), rd = riderOf(o);
        return '<a class="list-row" href="#/wa/' + o.id + '">' + logo(44, 'icon') + '<div class="grow"><div class="row between"><span class="b">' + r.name + '</span>' + statusBadge(o) + '</div><div class="small muted ellipsis">Para ' + esc(rd ? rd.name : '') + ' · Domicilio #' + o.id + '</div></div></a>';
      }).join('') + '</div>';
    } else if (!ONLINE) {
      h += '<div class="empty mt16"><div class="ic">' + ic('msg', 26) + '</div>Todavía no hay pedidos enviados a domiciliarios.<br>Desde el panel del restaurante, marca un pedido como listo y envíaselo a alguien.</div><a class="btn btn-outline btn-block" href="#/rest">Abrir panel del restaurante</a>';
    }
    h += riderRestsCard(prof);
    if (prof) { var nb = buscas().length; h += '<a class="card mt16 row" style="gap:10px" href="#/dom/negocios"><span class="pi">' + ic('store', 18) + '</span><div class="grow"><div class="t-h3">Negocios que buscan domiciliarios' + (nb ? ' <span class="badge orange">' + nb + '</span>' : '') + '</div><div class="small muted">' + (prof.board ? 'Marca «Me interesa» y el negocio ve tu perfil.' : 'Completa tu perfil para verlos.') + '</div></div>' + ic('right', 18) + '</a>'; }
    if (prof) h += riderHoyCard();
    h += '<div class="card mt16 row" style="background:var(--green);color:#fff"><div class="grow"><div class="t-h3">' + (prof ? 'Tu perfil está publicado' : '¿Tienes moto o bici?') + '</div><div class="small" style="opacity:.85">' + (prof ? 'Los restaurantes te pueden escribir.' : 'Publica tu perfil gratis en la bolsa.') + '</div></div><a class="btn btn-sm" style="background:#fff;color:var(--green)" href="#/dom/perfil">' + (prof ? 'Ver' : 'Empezar') + '</a></div>';
    return h + '</div>' + tabs('dom', 'msgs');
  }
  // Negocios que guardaron mi perfil en «Mis domiciliarios». La app no asigna pedidos: solo te dice quién te tiene en su lista.
  function riderRestsList() {
    if (!S.myProfile) return null;
    if (ONLINE) return S.riderRests;
    return Object.keys(S.myRiders).filter(function (k) { return (S.myRiders[k] || []).indexOf(S.myProfile) >= 0; }).map(function (k) { var r = R(k); return { restId: k, name: r ? r.name : k, town: r ? r.town : '', since: null }; });
  }
  function riderNewCount() { var l = riderRestsList() || [], seen = S.riderSeen || []; return l.filter(function (x) { return seen.indexOf(x.restId) < 0; }).length; }
  function riderRestsCard(prof) {
    var l = riderRestsList();
    if (!prof || !l) return '';
    var seen = S.riderSeen || [];
    // Visto: después de mostrar la lista (con «Nuevo» y el número en la pestaña) se apaga el aviso en la próxima vista.
    if (l.some(function (x) { return seen.indexOf(x.restId) < 0; })) setTimeout(function () { S.riderSeen = l.map(function (x) { return x.restId; }); save(); }, 0);
    return '<div class="card mt16"><div class="row" style="gap:10px;align-items:flex-start"><span class="pi">' + ic('bookmark', 18) + '</span><div class="grow"><div class="t-h3">Negocios que te guardaron' + (l.length ? ' <span class="badge green">' + l.length + '</span>' : '') + '</div><div class="small muted">' + (l.length ? 'Te tienen en su lista de domiciliarios. Cuando tengan un pedido para ti, te escriben por WhatsApp.' : 'Todavía ningún negocio te ha guardado. Cuando uno lo haga, aparece aquí.') + '</div></div></div>' +
      (l.length ? '<div class="mt8">' + l.map(function (x) {
        var r = R(x.restId), c = avColor(x.restId);
        var av = r && r.logo ? '<span class="avatar sm" style="overflow:hidden;padding:0">' + photo(r.logo, '', 'width:100%;height:100%', 80) + '</span>' : '<span class="avatar sm" style="background:' + c[0] + ';color:' + c[1] + '">' + initials(x.name) + '</span>';
        return '<div class="list-row">' + av + '<div class="grow"><div class="b ellipsis">' + esc(x.name) + (seen.indexOf(x.restId) < 0 ? ' <span class="badge orange">Nuevo</span>' : '') + '</div><div class="small muted ellipsis">' + (x.since ? 'Te guardó el ' + diaTxt(x.since) : 'Te guardó') + (x.town ? ' · ' + esc(x.town) : '') + '</div>' + (x.verificado || (!ONLINE && rmetaOf(x.restId, S.myProfile).verificado) ? '<div class="verif mt4">' + ic('check', 12, { sw: 3 }) + ' Vio tus documentos</div>' : '') + '</div></div>';
      }).join('') + '</div>' : '') + '</div>';
  }
  // Después de guardar a alguien: el negocio le avisa por WhatsApp (la app no le manda nada sola).
  // Primer mensaje a alguien de la bolsa (texto elegido por Pido y Ido, 29 nov).
  function bolsaTxt(rd, r) { return 'Hola ' + first(rd.name) + ', te escribo de ' + (r ? r.name : 'mi negocio') + ', vimos tu solicitud en la bolsa de Pido y Ido para ser parte de nuestro grupo de domiciliarios, ¿estás interesado?'; }
  // Mensaje al agregar a alguien a «Mis domiciliarios» (12 dic): ya es parte del grupo + enlace para completar el registro.
  function joinLink(rd) { return webBase() + '#/dom/unirse/' + (ONLINE ? rd.joinToken : rd.id); }
  function vincTxt(rd, name) {
    if (rd.board) return 'Hola ' + first(rd.name) + ', te escribo de ' + name + '. Te agregamos a nuestro grupo de domiciliarios en Pido y Ido. Cuando tengamos un pedido para ti te escribimos por aquí, con un enlace para marcar Recogido y Entregado. También lo ves en la app: ' + webBase() + '#/dom';
    return 'Hola ' + first(rd.name) + ', ' + name + ' te agregó a su grupo de domiciliarios en Pido y Ido. Cuando tengamos un pedido para ti te escribimos por aquí, con un enlace para marcar Recogido y Entregado.' +
      ((ONLINE ? rd.joinToken : true) ? ' Completa tu registro (foto y horario) en este enlace: ' + joinLink(rd) : '');
  }
  function verifBtn(id) {
    var on = !!rmeta(id).verificado;
    return '<button class="verif-btn mt12' + (on ? ' on' : '') + '" data-a="riderVerifTog" data-v="' + id + '"><span class="vb-box">' + (on ? ic('check', 14, { sw: 3 }) : '') + '</span><span><b>Vimos sus documentos en persona</b><br><span class="xs muted">Cédula, licencia y SOAT. Otros negocios ven «Verificado por ' + esc((R(S.restId) || {}).name || 'tu negocio') + '». Pido y Ido no revisa nada.</span></span></button>';
  }
  function riderSavedSheet(rd) {
    var r = R(S.restId), name = r ? r.name : 'mi negocio';
    var txt = vincTxt(rd, name);
    sheet('<div class="center"><span class="pi" style="margin:0 auto;width:52px;height:52px;border-radius:16px">' + ic('check', 26, { sw: 3 }) + '</span>' +
      '<div class="t-h2 mt12">' + esc(first(rd.name)) + ' está en tu lista</div><div class="small muted mt4">Avísale por WhatsApp para que sepa que ya es parte de tu grupo.' + (rd.board ? ' También lo ve en la app, en «Negocios que te guardaron».' : ' Con el enlace completa su registro.') + '</div></div>' +
      '<div class="wa-preview mt16">' + esc(txt) + '</div>' +
      '<a class="btn btn-green btn-block mt16" target="_blank" rel="noopener" data-a="waGo" href="' + waLink(rd.phone, txt) + '">' + ic('msg', 18) + ' Avisarle por WhatsApp</a>' +
      '<button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Ahora no</button>');
  }
  function scrDomPerfil() {
    var prof = S.myProfile && S.riders[S.myProfile];
    if (prof && !ui.editProfile) {
      var falta = !riderFoto(prof) || !prof.modalidad || !horarioN(prof.horario), sinDocs = !docReq(prof.vehicle).some(function (k) { return (prof.docPaths || {})[k] || (prof.docData || {})[k]; });
      return '<div class="screen has-tabs">' + topbar('Mi perfil') + '<div class="card center"><div style="display:flex;justify-content:center">' + riderAv(prof, 80) + '</div>' +
        '<div class="t-h2 mt12">' + esc(prof.name) + '</div><div class="small muted">' + esc(prof.vehicle) + ' · ' + esc(prof.barrio || '') + ' · ' + phoneFmt(prof.phone) + '</div>' +
        riderDatos(prof) +
        '<div class="chips mt12" style="justify-content:center;gap:6px">' + docBadges(prof) + '</div>' +
        (riderVerif(prof.id).length ? '<div style="display:flex;justify-content:center">' + verifLine(prof.id, 'mt8') + '</div>' : '') +
        (falta ? '<div class="note amber mt16">Completa tu perfil: falta ' + yList([].concat(!riderFoto(prof) ? ['tu foto'] : [], !prof.modalidad ? ['tiempo completo o por horas'] : [], !horarioN(prof.horario) ? ['tu horario'] : [])) + '.</div><button class="btn btn-primary btn-block mt12" data-a="editRiderProfile">Completar ahora</button>'
          : '<div class="note green mt16">' + (prof.board ? 'Tu perfil está en la bolsa. Solo los negocios lo ven, otros domiciliarios no.' : 'Tu perfil está guardado. Solo lo ven los negocios que te agregaron.') + '</div>' + (sinDocs ? '<div class="small muted mt8">Tus documentos son opcionales. Si los subes, los negocios los pueden ver antes de escribirte.</div>' : '')) + '</div>' +
        riderRestsCard(prof) +
        (prof.board ? '<a class="btn btn-outline btn-block mt12" href="#/dom/negocios">Negocios que buscan domiciliarios</a>' : '') +
        (falta ? '' : '<button class="btn btn-ghost btn-block mt8" data-a="editRiderProfile">Editar mi perfil</button>') + '<button class="btn btn-ghost btn-block" data-a="unpublish" style="color:#A1291B">Borrar mi perfil</button></div>' + tabs('dom', 'perfil');
    }
    if (!ui.signup) {
      var dp = (prof && prof.docPaths) || {}, dd = (prof && prof.docData) || {}, docs = {};
      Object.keys(DOCN).forEach(function (k) { if (dp[k] || dd[k]) docs[k] = { path: dp[k] || '', url: dd[k] || '' }; });
      var hor = {}; if (prof && prof.horario) Object.keys(prof.horario).forEach(function (d) { hor[d] = (prof.horario[d] || []).slice(); });
      ui.signup = prof ? { name: prof.name, phone: prof.phone, barrio: prof.barrio || '', vehicle: prof.vehicle === 'Bicicleta' || prof.vehicle === 'A pie' ? 'Bicicleta' : 'Moto', modalidad: prof.modalidad || '', horario: hor, foto: riderFoto(prof) ? { path: prof.foto || '', url: riderFoto(prof) } : null, docs: docs, board: prof.board || !(riderRestsList() || []).length }
        : { name: '', phone: '', barrio: '', vehicle: 'Moto', modalidad: '', horario: {}, foto: null, docs: {}, board: true };
    }
    var f = ui.signup, err = ui.signupErr || {}, req = docReq(f.vehicle), linked = prof && (riderRestsList() || []).length;
    var upTile = function (k, label) {
      var d = f.docs[k], busy = ui.upBusy === k;
      return '<label class="photo-up' + (d ? ' done' : '') + (err.docs && !d ? ' err' : '') + '">' + ic(busy ? 'refresh' : d ? 'check' : 'camera', 18) + (busy ? 'Subiendo…' : d ? label : 'Foto ' + (k === 'soat' ? 'SOAT' : label.toLowerCase())) + '<input type="file" accept="image/*" data-file="ddoc" data-k="' + k + '"></label>';
    };
    return '<div class="screen flush has-tabs has-cta"><div class="status-head" style="padding-bottom:28px"><span class="badge" style="background:rgba(255,255,255,.14);color:#fff">Domiciliarios · gratis</span><h1 class="mt12" style="font-size:26px;line-height:1.2;letter-spacing:-.4px">' + (prof ? 'Tu perfil de domiciliario' : '¿Tienes moto o bici? Trabaja con los negocios de tu municipio') + '</h1></div>' +
      '<div class="pad mt16"><div class="row" style="gap:14px;align-items:center"><label class="logo-circle" style="width:84px;height:84px;flex:none' + (err.foto ? ';border-color:#C0392B' : '') + '">' + (f.foto ? '<img src="' + esc(f.foto.url) + '" alt="" style="width:100%;height:100%;object-fit:cover">' : ic(ui.upBusy === 'foto' ? 'refresh' : 'camera', 24)) + '<input type="file" accept="image/*" data-file="dfoto"></label>' +
      '<div class="grow"><div class="b">Tu foto de perfil</div><div class="small muted">Una foto clara de tu cara. Así el negocio sabe quién llega.</div>' + (err.foto ? '<div class="err-msg">' + err.foto + '</div>' : '') + '</div></div>' +
      '<div class="row mt16" style="gap:10px;align-items:flex-start"><div class="grow"><label class="label" for="sn">Nombre</label><input class="input' + (err.name ? ' err' : '') + '" id="sn" data-m="ui.signup.name" value="' + esc(f.name) + '" placeholder="Yesid Rojas" autocomplete="name"></div>' +
      '<div class="grow"><label class="label" for="sp">WhatsApp</label><input class="input' + (err.phone ? ' err' : '') + '" id="sp" data-m="ui.signup.phone" value="' + esc(f.phone) + '" inputmode="tel" placeholder="313 000 0000" autocomplete="tel"></div></div>' +
      (err.name || err.phone ? '<div class="err-msg">' + (err.name || err.phone) + '</div>' : '') +
      '<label class="label mt12" for="sb">Barrio</label><input class="input' + (err.barrio ? ' err' : '') + '" id="sb" data-m="ui.signup.barrio" value="' + esc(f.barrio) + '" placeholder="Los Libertadores">' +
      '<div class="label mt16">Vehículo</div><div class="row" style="gap:10px">' + ['Moto', 'Bicicleta'].map(function (v) { var on = f.vehicle === v; return '<button class="btn grow" data-a="veh" data-v="' + v + '" style="border:' + (on ? '2px solid var(--green)' : '1.5px solid var(--border)') + ';background:' + (on ? 'var(--gsoft)' : '#fff') + ';color:' + (on ? 'var(--green)' : 'var(--text)') + ';font-size:15px;font-weight:600">' + v + '</button>'; }).join('') + '</div>' +
      '<div class="label mt16">¿Cómo quieres trabajar?</div><div class="row" style="gap:10px">' + [['completo', 'Tiempo completo'], ['horas', 'Por horas']].map(function (v) { var on = f.modalidad === v[0]; return '<button class="btn grow" data-a="modal" data-v="' + v[0] + '" style="border:' + (on ? '2px solid var(--green)' : err.modalidad ? '1.5px solid #C0392B' : '1.5px solid var(--border)') + ';background:' + (on ? 'var(--gsoft)' : '#fff') + ';color:' + (on ? 'var(--green)' : 'var(--text)') + ';font-size:15px;font-weight:600">' + v[1] + '</button>'; }).join('') + '</div>' +
      (err.modalidad ? '<div class="err-msg">' + err.modalidad + '</div>' : '') +
      '<div class="label mt16">¿Qué días y a qué horas puedes trabajar?</div><div class="small muted" style="margin-top:-4px">Toca las casillas. Toca el día para marcar el día entero.</div>' +
      '<div class="hor-grid mt8' + (err.horario ? ' err' : '') + '"><span></span>' + FRANJAS.map(function (x) { return '<span class="hor-h">' + x[1] + '</span>'; }).join('') +
      DIAS_DOM.map(function (d) { return '<button class="hor-d" data-a="horDia" data-v="' + d[0] + '">' + d[1] + '</button>' + FRANJAS.map(function (x) { var on = (f.horario[d[0]] || []).indexOf(x[0]) >= 0; return '<button class="hor-c' + (on ? ' on' : '') + '" data-a="hor" data-v="' + d[0] + '|' + x[0] + '" aria-label="' + d[1] + ' ' + x[1] + '">' + (on ? ic('check', 14, { sw: 3 }) : '') + '</button>'; }).join(''); }).join('') + '</div>' +
      (err.horario ? '<div class="err-msg">' + err.horario + '</div>' : '') +
      '<div class="label mt16">Documentos (opcional)</div><div class="small muted" style="margin-top:-4px">' + (f.vehicle === 'Moto' ? 'Si quieres, sube la foto de tu licencia de conducción y del SOAT de la moto.' : 'Si quieres, sube la foto de tu cédula.') + ' Solo los negocios los pueden ver. Pido y Ido no los pide ni los revisa: cada negocio los mira contigo en persona.</div>' +
      '<div class="row mt8" style="gap:10px">' + req.map(function (k) { return upTile(k, DOCN[k]); }).join('') + '</div>' +
      (err.docs ? '<div class="err-msg">' + err.docs + '</div>' : '') +
      (linked ? '<label class="row mt16" style="gap:10px;align-items:flex-start"><input type="checkbox" data-a="boardTog"' + (f.board ? ' checked' : '') + ' style="width:20px;height:20px;margin-top:2px"><span class="small"><b>Mostrarme también en la bolsa</b><br><span class="muted">Así otros negocios de tu municipio te pueden encontrar.</span></span></label>' : '') +
      '<div class="note grey mt16 center"><b style="color:var(--text)">Pido y Ido no es tu empleador ni te asigna pedidos.</b> El pago y el horario los acuerdas con cada negocio.</div>' +
      '<div class="xs muted center mt12">Al guardar aceptas los <a class="link" href="#/legal/domiciliarios">términos para domiciliarios</a> y la <a class="link" href="#/legal/privacidad">política de datos</a>.</div></div></div>' +
      '<div class="cta-wrap above-tabs"><button class="btn btn-primary btn-xl btn-block" data-a="publish"' + (ui.upBusy ? ' disabled' : '') + '>' + (prof ? 'Guardar mi perfil' : 'Publicar mi perfil') + '</button></div>' + tabs('dom', 'perfil');
  }
  // Demo: el WhatsApp que recibe el domiciliario. Es el mismo mensaje de la versión real, con su enlace
  // (Acepto / Ya lo recogí / Entregado). Antes se respondía RECOGIDO / ENTREGADO por chat.
  function scrWa(id) {
    var o = order(id); if (!o) return scrDom();
    var r = R(o.restId), rd = riderOf(o);
    var d = r.dishes.filter(function (x) { return o.items[0] && x.id === o.items[0].id; })[0];
    var link = riderLink(o), msg = esc(riderMsg(o)).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(esc(link), '<a href="#/entrega/' + o.id + '" style="color:#0B8A6A;text-decoration:underline;word-break:break-all">' + esc(link) + '</a>');
    var h = '<div class="wa"><div class="wa-head"><a href="#/dom" aria-label="Volver" style="padding:6px">' + ic('back', 22) + '</a>' + logo(40, 'icon') + '<div class="grow"><div class="b">' + r.name + '</div><div class="xs muted">WhatsApp de ' + esc(rd ? rd.name : 'domiciliario') + '</div></div></div><div class="wa-body">' +
      '<div class="day-pill">Hoy ' + hora(o.sentAt || now()) + '</div>' +
      '<div class="bubble order">' + photo(d ? d.img : r.img, '', 'height:120px;width:100%') + '<div style="padding:10px 12px;white-space:pre-line;font-size:13.5px">' + msg + '<div class="time">' + hora(o.sentAt || now()) + '</div></div>' +
      '<a class="wa-qr" href="#/entrega/' + o.id + '">Abrir mi enlace</a></div></div>' +
      '<div class="wa-input" style="justify-content:center;gap:8px"><a class="btn btn-green btn-sm" href="#/entrega/' + o.id + '">' + ic('bike', 16) + ' Abrir mi enlace</a><a class="btn btn-outline btn-sm" href="#/pedido/' + id + '">Ver como cliente</a></div></div>';
    return h;
  }

  // ---------- Restaurant: menu + data (online) ----------
  var PHOTOS = [['Asado', IMG.asado], ['Carne', IMG.carne], ['Parrilla', IMG.parrilla], ['Pollo', IMG.pollo], ['Empanadas', IMG.emp], ['Arepas', IMG.arepa], ['Almuerzo', IMG.almuerzo], ['Pescado', IMG.pescado], ['Hamburguesa', IMG.burger], ['Pizza', IMG.pizza], ['Pizza 2', IMG.pizza2], ['Pincho', IMG.pincho], ['Jugo', IMG.jugo]];
  // Gallery of stock photos + "upload your own" tile. kind = 'rest' (cover) | 'dish'
  function ownCats(f) { var fixed = CATS.map(function (c) { return c[0]; }); return (f.cats || []).filter(function (c) { return fixed.indexOf(c) < 0; }); }
  // Foto del plato: solo la propia (sin fotos de ejemplo) y se puede quitar.
  function algChips() {
    var a = ui.dish.alg;
    return ALG.map(function (x) { return '<button type="button" class="chip sm' + (a.indexOf(x[0]) >= 0 ? ' on' : '') + '" data-a="dishAlg" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<button type="button" class="chip sm' + (ui.dish.algNone ? ' on' : '') + '" data-a="dishAlg" data-v="_none">Ninguno de estos</button>';
  }
  function avoidSheet() {
    var a = ui.avoid;
    return '<div class="t-h2">¿Tienes alguna alergia?</div><div class="muted mt4">Márcala y en cada menú te avisamos qué platos la tienen. Se guarda solo en tu celular.</div>' +
      '<div class="chips mt16">' + ALG.map(function (x) { return '<button class="chip' + (a.indexOf(x[0]) >= 0 ? ' on' : '') + '" data-a="avoidPick" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="xs muted mt12">Solo vemos lo que cada restaurante nos contó. Si un plato dice «Sin información de alérgenos», pregúntale al restaurante.</div>' +
      '<button class="btn btn-primary btn-block mt16" data-a="avoidSave">' + (a.length ? 'Guardar' : 'No tengo alergias') + '</button>';
  }
  // Varias fotos por plato (feedback 12-12): d.img = la principal, d.fotos = hasta 4 más. d.ilus = la principal es ilustrativa (no es foto real del plato).
  var FOTOS_MAS = 4;
  function dishPick() {
    var f = ui.dish.fotos || [];
    return photoPick(ui.dish.img, 'dishImg', 'dish', true) + (ui.dish.img ? '<button class="btn btn-ghost btn-sm mt8" data-a="dishImg" data-v="">' + ic('x', 14) + 'Quitar foto</button>' +
      '<label class="row mt8 small" style="gap:8px"><input type="checkbox" id="dIlus"' + (ui.dish.ilus ? ' checked' : '') + ' style="width:18px;height:18px"><span>No es foto real de mi plato. Mostrar «Imagen ilustrativa».</span></label>' : '') +
      (ui.dish.img ? '<div class="label mt12" style="font-size:13px">Más fotos (opcional, hasta ' + FOTOS_MAS + ')</div><div class="pick-row mt4">' +
        f.map(function (u, i) { return '<span class="pick on" style="position:relative;padding:0;border-radius:14px;overflow:hidden;width:64px;height:64px;flex:none">' + photo(u, '', 'width:100%;height:100%', 200) + '<button class="foto-x" data-a="dishFotoDel" data-v="' + i + '" aria-label="Quitar foto">' + ic('x', 12, { sw: 3 }) + '</button></span>'; }).join('') +
        (f.length < FOTOS_MAS ? '<label class="pick-up" style="padding:0;border-radius:14px;overflow:hidden;width:64px;height:64px;flex:none">' + ic(ui.upBusy === 'mas' ? 'refresh' : 'plus', 20) + '<span>' + (ui.upBusy === 'mas' ? 'Subiendo' : 'Otra') + '</span><input type="file" accept="image/*" multiple data-file="dishMas"></label>' : '') + '</div>' : '');
  }
  function photoPick(cur, action, kind, noStock) {
    var own = cur && !PHOTOS.some(function (p) { return p[1] === cur; });
    var tile = 'padding:0;border-radius:14px;overflow:hidden;width:64px;height:64px;flex:none;';
    return '<div class="pick-row mt8">' +
      '<label class="pick-up" style="' + tile + '">' + ic(ui.upBusy ? 'refresh' : 'camera', 20) + '<span>' + (ui.upBusy ? 'Subiendo' : 'Tu foto') + '</span><input type="file" accept="image/*" data-file="' + (kind === 'dish' ? 'dishImg' : 'restImg') + '"></label>' +
      (own ? '<button aria-label="Tu foto" class="pick on" style="' + tile + '">' + photo(cur, '', 'width:100%;height:100%', 200) + '</button>' : '') +
      (noStock ? '' : PHOTOS.map(function (p) {
        return '<button data-a="' + action + '" data-v="' + esc(p[1]) + '" aria-label="' + p[0] + '" class="pick' + (cur === p[1] ? ' on' : '') + '" style="' + tile + '">' + photo(p[1], '', 'width:100%;height:100%', 200) + '</button>';
      }).join('')) + '</div>';
  }
  // Shrink + crop a phone photo before upload (cover 3:2, dish square), JPEG.
  function shrinkPhoto(file, kind) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        if (kind === 'list') {
          var m = Math.min(1, 1400 / Math.max(im.width, im.height)), c0 = document.createElement('canvas');
          c0.width = Math.round(im.width * m); c0.height = Math.round(im.height * m);
          c0.getContext('2d').drawImage(im, 0, 0, c0.width, c0.height); URL.revokeObjectURL(url);
          return c0.toBlob(function (b) { b ? ok({ blob: b, dataUrl: c0.toDataURL('image/jpeg', 0.7) }) : bad(new Error('img')); }, 'image/jpeg', 0.8);
        }
        var W = kind === 'dish' ? 640 : kind === 'logo' ? 400 : 1200, H = kind === 'dish' ? 640 : kind === 'logo' ? 400 : 800;
        var sc = Math.max(W / im.width, H / im.height), sw = W / sc, sh = H / sc;
        if (sc > 1) { W = Math.round(W / sc); H = Math.round(H / sc); sc = 1; sw = W; sh = H; }
        var c = document.createElement('canvas'); c.width = W; c.height = H;
        c.getContext('2d').drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, W, H);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok({ blob: b, dataUrl: c.toDataURL('image/jpeg', 0.72) }) : bad(new Error('img')); }, 'image/jpeg', 0.78);
      };
      im.onerror = function () { URL.revokeObjectURL(url); bad(new Error('img')); };
      im.src = url;
    });
  }
  // Foto de perfil o documento del domiciliario (carpeta privada). En la demo se queda en este celular.
  function uploadDomiFile(file, kind) {
    if (ui.upBusy || !ui.signup) return;
    ui.upBusy = kind; render();
    shrinkPhoto(file, kind === 'foto' ? 'logo' : 'list').then(function (x) {
      if (!ONLINE) return { path: '', url: x.dataUrl };
      return CLOUD.uploadDomi(x.blob, kind);
    }).then(function (v) {
      ui.upBusy = false; if (!ui.signup) return;
      if (kind === 'foto') ui.signup.foto = v; else ui.signup.docs[kind] = v;
      if (ui.signupErr) { if (kind === 'foto') delete ui.signupErr.foto; else delete ui.signupErr.docs; }
      render(); toast(kind === 'foto' ? 'Foto lista' : DOCN[kind] + ' lista');
    }, function (e) {
      ui.upBusy = false; render();
      toast(/bucket|not found|row-level|policy/i.test(String(e && e.message)) ? 'Falta un paso en la base de datos (031-domiciliarios.sql).' : 'No se pudo subir la foto. Revisa tu internet.');
    });
  }
  function uploadOwnPhoto(file, kind) {
    if (ui.upBusy) return;
    ui.upBusy = true; refreshPick(kind);
    shrinkPhoto(file, kind).then(function (x) {
      if (!ONLINE) return x.dataUrl; // demo: stays on this phone
      if (!CLOUD.uploadPhoto) throw new Error('no_upload');
      return CLOUD.uploadPhoto(x.blob);
    }).then(function (src) {
      ui.upBusy = false;
      if (kind === 'dish') { ui.dish.img = src; } else if (kind === 'logo' && ui.rm) { ui.rm.logo = src; } else if (ui.rm) { ui.rm.img = src; }
      refreshPick(kind); toast(kind === 'dish' ? 'Foto lista' : kind === 'logo' ? 'Logo listo. Se guarda solo.' : 'Foto lista. Se guarda sola.');
    }, function (e) {
      ui.upBusy = false; refreshPick(kind);
      toast(/bucket|not found|no_upload|row-level|policy/i.test(String(e && e.message)) ? 'Subir tus propias fotos se activa muy pronto. Por ahora elige una de la lista.' : 'No se pudo subir la foto. Revisa tu internet.');
    });
  }
  function uploadDishMas(files) {
    if (ui.upBusy || !ui.dish) return;
    files = files.slice(0, FOTOS_MAS - (ui.dish.fotos || []).length); if (!files.length) return;
    ui.upBusy = 'mas'; refreshPick('dish');
    var next = function () {
      var file = files.shift();
      if (!file) { ui.upBusy = false; refreshPick('dish'); toast('Fotos listas'); return; }
      shrinkPhoto(file, 'dish').then(function (x) { return ONLINE ? CLOUD.uploadPhoto(x.blob) : x.dataUrl; }).then(function (src) {
        if (ui.dish) { ui.dish.fotos = (ui.dish.fotos || []).concat([src]).slice(0, FOTOS_MAS); refreshPick('dish'); } next();
      }, function () { ui.upBusy = false; refreshPick('dish'); toast('No se pudo subir la foto. Revisa tu internet.'); });
    };
    next();
  }
  function refreshPick(kind) {
    if (kind === 'dish') { var il = document.getElementById('dIlus'); if (il && ui.dish) ui.dish.ilus = il.checked; var w = document.getElementById('dishPh'); if (w) w.innerHTML = dishPick(); }
    else render();
  }
  var RM_KEYS = ['name', 'sub', 'address', 'phone', 'nequi', 'davi', 'licencia', 'fee', 'min', 'eta', 'pickup', 'img', 'logo', 'cats', 'lat', 'lng', 'radius', 'kind', 'tipo', 'abre', 'cierra', 'hor'];
  // Horario por día solo cuando la base de datos ya tiene el paso 012-horario.sql.
  function horOn() { return !ONLINE || RESTAURANTS.some(function (r) { return r.horOk; }); }
  function horDe(r) { return r.hor !== undefined ? r.hor : r.horario ? JSON.parse(JSON.stringify(r.horario)) : DIAS.map(function () { return [abreDe(r), cierraDe(r)]; }); }
  function rmVal(r, k) { var v = k === 'radius' ? +(r.radius || 3) : k === 'fee' || k === 'min' ? +(r[k] || 0) : k === 'eta' ? etaOf(r) : k === 'pickup' ? (r.pkA != null ? (+r.pkA === +r.pkB ? +r.pkA : (+r.pkA || 0) + '–' + (+r.pkB || 0)) + ' min' : r.pickup || '15 min') : k === 'kind' ? (r.kind || 'restaurante') : k === 'abre' ? abreDe(r) : k === 'cierra' ? cierraDe(r) : k === 'hor' ? (horOn() ? horDe(r) : '') : k === 'davi' ? payNum(r, 'davi') : r[k]; return JSON.stringify(v == null ? '' : v); }
  function madeRest(r) { return !real(r) || !!r.open || !!(S.made && S.made[r.id]) || S.orders.some(function (o) { return o.restId === r.id; }); }
  // Revisa y guarda los datos del negocio. then() corre al guardar bien.
  // Revisa y guarda los datos del negocio. then() corre al guardar bien. auto = guardado automático (sin avisos).
  function rmSaveDo(then, auto) {
    var f = ui.rm; if (!f || ui.busy) return;
    var fail = function (m) { if (auto) { ui.autoMsg = m; var sb = document.getElementById('saveBar'); if (sb) sb.innerHTML = saveBtn(true); } else toast(m); };
    if (!String(f.name || '').trim()) { fail('Escribe el nombre'); return; }
    var num = function (v) { return +String(v == null ? '' : v).replace(',', '.').replace(/[^\d.]/g, ''); };
    var rad = num(f.radius), fee = Math.round(num(f.fee)), min = Math.round(num(f.min)), ea = Math.round(num(f.etaA)), eb = Math.round(num(f.etaB));
    if (!(rad >= 0.5 && rad <= 30)) { fail('¿Hasta dónde entregas? Escribe entre 0,5 y 30 km'); return; }
    if (!(fee >= 0 && fee <= 50000)) { fail('El domicilio debe ser entre $0 y $50.000'); return; }
    if (!(min >= 0 && min <= 500000)) { fail('Revisa el pedido mínimo'); return; }
    if (!(ea >= 5 && eb >= ea && eb <= 180)) { fail('Tiempo de entrega: por ejemplo de 30 a 40 minutos'); return; }
    var pa = Math.round(num(f.pkA)), pb = Math.round(num(f.pkB));
    if (!(pa >= 5 && pb >= pa && pb <= 120)) { fail('Tiempo para recoger: por ejemplo de 15 a 20 minutos'); return; }
    var fields = { name: f.name.trim(), short: shortName(f.name), sub: String(f.sub || '').trim(), address: String(f.address || '').trim(),
      phone: String(f.phone || '').replace(/\D/g, ''), nequi: String(f.nequi || '').trim(), fee: fee, min: min, eta: ea + '–' + eb + ' min', pickup: (pa === pb ? pa : pa + '–' + pb) + ' min', img: f.img, cats: f.cats.slice(), radius_km: rad };
    if (horOn()) {
      var bad = [1, 2, 3, 4, 5, 6, 0].filter(function (i) { return f.hor[i] && hm(f.hor[i][1]) < hm(f.hor[i][0]) + 60; })[0];
      if (bad != null) { fail(capi(DIAS[bad]) + ': la hora de cerrar debe ser al menos 1 hora después de abrir'); return; }
      if (!f.hor.some(function (d) { return d; })) { fail('Deja al menos un día abierto'); return; }
      if (!R(S.restId).horario || JSON.stringify(f.hor) !== JSON.stringify(R(S.restId).horario)) fields.horario = f.hor;
    } else {
      if (hm(f.cierra) < hm(f.abre) + 60) { fail('La hora de cerrar debe ser al menos 1 hora después de abrir'); return; }
      if (f.abre !== abreDe(R(S.restId)) || f.cierra !== cierraDe(R(S.restId))) { fields.abre = f.abre; fields.cierra = f.cierra; }
    }
    if (hasLoc(f)) { fields.lat = f.lat; fields.lng = f.lng; }
    // 035-daviplata.sql: Daviplata aparte; el cliente solo ve los medios con número.
    if (!ONLINE || R(S.restId).pagosOk) { fields.davi = String(f.davi || '').trim(); fields.pagos = [fields.nequi ? 'nequi' : '', fields.davi ? 'davi' : ''].filter(Boolean); }
    // 053: droguería = número de inscripción ante la Secretaría de Salud (lo revisa Pido y Ido al aprobar).
    if (f.kind === 'drogueria') { var lic = String(f.licencia || '').replace(/\s+/g, ' ').trim().slice(0, 60); if (lic.length < 3) { fail('Escribe la inscripción de tu droguería ante la Secretaría de Salud'); return; } if (lic !== (R(S.restId).licencia || '')) fields.licencia = lic; }
    if ((f.kind || 'restaurante') !== (R(S.restId).kind || 'restaurante')) fields.kind = f.kind;
    if (needsTipo(f.kind)) { var tp = String(f.tipo || '').replace(/\s+/g, ' ').trim().slice(0, 40); if (tp.length < 3) { fail('Escribe qué tipo de negocio es (ej.: Papelería)'); return; } if (tp !== (R(S.restId).tipo || '')) fields.tipo = tp; }
    if ((f.logo || '') !== (R(S.restId).logo || '')) fields.logo = f.logo || '';
    ui.busy = true; ui.autoMsg = '';
    if (auto) { var sb0 = document.getElementById('saveBar'); if (sb0) sb0.innerHTML = '<button class="btn btn-block save-done" disabled>' + ic('refresh', 18) + 'Guardando…</button>'; } else render();
    var ok = function () {
      ui.busy = false; var rr = R(S.restId); Object.assign(rr, fields, { radius: fields.radius_km }); if (!ONLINE) save();
      if (auto) { var sb = document.getElementById('saveBar'); if (sb) sb.innerHTML = saveBtn(rmDirty(rr, ui.rm)); } else { ui.rm = null; render(); }
      if (then) then(); else if (!auto) toast('Datos guardados');
      if (!auto) sync();
    };
    if (!ONLINE) { restUpdate(fields); ok(); return; }
    var send = function (fl) { return CLOUD.updateRest(fl).then(function () { fields = fl; }); };
    send(fields).catch(function (e) {
      var m = String(e && e.message);
      // Sin el paso 021: tipo nuevo -> tipo de antes; sin columna logo -> se guarda todo lo demás.
      if (/kind/.test(m) && OLD_KIND[fields.kind]) { var a = Object.assign({}, fields, { kind: OLD_KIND[fields.kind] }); if (fields.kind === 'carniceria' && !a.sub) a.sub = 'Carnicería'; ui.rm.kind = a.kind; return send(a); }
      if (/licencia/.test(m) && 'licencia' in fields) { var c2 = Object.assign({}, fields); delete c2.licencia; return send(c2); }
      if (/logo/.test(m) && 'logo' in fields) { var b = Object.assign({}, fields); delete b.logo; ui.rm.logo = R(S.restId).logo || ''; if (!auto) toast('El logo se activa muy pronto. Lo demás quedó guardado.'); return send(b); }
      throw e;
    }).then(ok, function (e) {
      ui.busy = false; if (!auto) render();
      var m = String(e && e.message);
      fail(/kind/.test(m) ? 'Falta un paso en la base de datos (004-tiendas.sql).' : /horario/.test(m) ? 'Falta un paso en la base de datos (012-horario.sql).' : /abre|cierra/.test(m) ? 'Falta un paso en la base de datos (009-programar.sql).' : errTxt(e));
    });
  }
  // Guardado automático en «Menú»: 2,5 s después del último cambio.
  var AUTO_MS = 2500;
  function autoSave() {
    clearTimeout(autoSave.t);
    autoSave.t = setTimeout(function () {
      if (!/^#\/rest\/(menu|negocio)/.test(location.hash) || !ui.rm || ui.busy || !R(S.restId) || ui.rm.id !== S.restId) return;
      if (rmDirty(R(S.restId), ui.rm)) rmSaveDo(null, true);
      else { var sb = document.getElementById('saveBar'); if (sb) sb.innerHTML = saveBtn(false); }
    }, AUTO_MS);
  }
  function rmDirty(r, f) { return RM_KEYS.some(function (k) { return rmVal(f, k) !== rmVal(r, k); }); }
  function hourSelect(id, path, cur, from, to) {
    var h = '<select class="input" id="' + id + '" data-m="' + path + '" data-dirty="1">';
    for (var m = from; m <= to; m += 30) { var v = (m < 600 ? '0' : '') + Math.floor(m / 60) + ':' + (m % 60 ? '30' : '00'); h += '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + hmTxt(v) + '</option>'; }
    return h + '</select>';
  }
  // Editor del horario: una fila por día, empezando el lunes. Cada día abierto (abre / cierra) o cerrado.
  function horEditor(f) {
    var rows = [1, 2, 3, 4, 5, 6, 0].map(function (i) {
      var d = f.hor[i];
      return '<div class="hor-row' + (d ? '' : ' off') + '"><button class="hor-day" data-a="horDay" data-v="' + i + '" aria-pressed="' + !!d + '"><span class="tr-mini"></span>' + capi(DIAS[i]).slice(0, 3) + '</button>' +
        (d ? '<div class="hor-sel">' + hourSelect('rmH' + i + 'a', 'ui.rm.hor.' + i + '.0', d[0], 5 * 60, 20 * 60) + '<span class="muted">a</span>' + hourSelect('rmH' + i + 'c', 'ui.rm.hor.' + i + '.1', d[1], 8 * 60, 23 * 60 + 30) + '</div>'
          : '<div class="hor-closed muted">Cerrado todo el día</div>') + '</div>';
    }).join('');
    return '<h2 class="t-h2 mt24" id="rmHor">Horarios</h2><div class="card mt12 hor-card">' + rows +
      '<button class="chip sm mt12" data-a="horCopy">' + ic('refresh', 14) + 'Copiar el lunes a los demás días</button>' +
      '<div class="xs muted mt12">Los clientes ven <b>«Abierto hasta …»</b> o <b>«Cerrado · abre …»</b>. Fuera de este horario no te llegan pedidos para ya, solo <b>pedidos programados</b> para cuando abras. ¿Un día no abres o estás muy ocupado? Toca <b>Abierto</b> arriba para pausar.</div></div>';
  }

  // ---------- Menú: barrios, promoción, días cerrados (se guardan al tocar, sin el botón verde) ----------
  function zonasCard(r, word) {
    var z = r.zonas || [], f = ui.zn || (ui.zn = { n: '', fee: '' });
    return '<div class="card mt12"><div class="b">Barrios con otro precio de domicilio</div><div class="xs muted mt4">Opcional. Para barrios o veredas más lejos. El cliente elige su barrio al pedir; los demás pagan ' + (r.fee ? fmt(r.fee) : 'domicilio gratis') + '.</div>' +
      (z.length ? '<div class="mt8">' + z.map(function (x, i) { return '<div class="row between small" style="padding:6px 0;border-bottom:1px solid var(--divider)"><span class="b">' + esc(x.n) + '</span><span class="row" style="gap:8px">' + (+x.fee ? fmt(x.fee) : 'Gratis') + '<button class="icon-btn" style="width:30px;height:30px;box-shadow:none" data-a="zonaDel" data-v="' + i + '" aria-label="Quitar">' + ic('x', 14) + '</button></span></div>'; }).join('') + '</div>' : '') +
      '<div class="row mt8" style="gap:8px"><input class="input grow" id="znN" data-m="ui.zn.n" maxlength="40" value="' + esc(f.n) + '" placeholder="Barrio o vereda"><div class="input-ic num-in" style="width:120px"><span class="pre money">$</span><input class="input" id="znF" data-m="ui.zn.fee" inputmode="numeric" value="' + esc(f.fee) + '" placeholder="5000" data-enter="zonaAdd"></div></div>' +
      '<button class="btn btn-ghost btn-sm mt8" data-a="zonaAdd">' + ic('plus', 14) + ' Agregar barrio</button></div>';
  }
  // Mi negocio > Costos adicionales: la lista de icopor, bolsa, vaso… (pedido de la persona 15-12, una sola lista para todo el menú).
  function gastosCard(r) {
    var gs = Array.isArray(r.gastos) ? r.gastos : [], aT = function (a) { return (GASTO_A.filter(function (x) { return x[0] === a; })[0] || GASTO_A[0])[1]; };
    var ej = gs.length ? (function () { var d = (r.dishes || []).filter(function (x) { return gastoSec(x) === 'Platos'; })[0]; if (!d) return ''; var its = [{ id: d.id, qty: 2 }], ls = gastosLines(r, its); return ls.length ? '<div class="note soft mt12 small"><b>Ejemplo:</b> 2 × ' + esc(d.name) + ' = ' + fmt(2 * d.price) + ' + ' + ls.map(function (l) { return esc(String(l.n).toLowerCase()) + ' ' + fmt(l.q * l.p); }).join(' + ') + ' = <b>' + fmt(2 * d.price + gastosSum(ls)) + '</b></div>' : ''; })() : '';
    return '<h2 class="t-h2 mt24" id="rmGastos">Costos adicionales</h2><div class="card mt12">' +
      '<div class="small muted">Icopor, bolsa, vaso, cubiertos… Los pones una vez aquí y se suman solos a cada pedido. El cliente los ve aparte en su cuenta y en el recibo. <b>No cuentan para la comisión.</b></div>' +
      (gs.length ? '<div class="mt12">' + gs.map(function (g, i) {
        return '<div class="row gasto-row" style="gap:10px;padding:10px 0;border-top:1px solid var(--line)"><div class="grow" style="min-width:0"><div class="b">' + esc(g.n) + ' · ' + fmt(g.p) + '</div><div class="xs muted">' + aT(g.a) + '</div></div>' +
          '<button class="sw' + (g.on !== false ? ' on' : '') + '" data-a="gastoOn" data-v="' + i + '" role="switch" aria-checked="' + (g.on !== false) + '" aria-label="Activo"><i></i></button>' +
          '<button class="icon-btn sm" data-a="gastoForm" data-v="' + i + '" aria-label="Editar">' + ic('edit', 16) + '</button><button class="icon-btn sm" data-a="gastoDel" data-v="' + i + '" aria-label="Quitar">' + ic('trash', 16) + '</button></div>';
      }).join('') + '</div>' : '<div class="xs muted mt12">Toca un ejemplo para empezar:</div><div class="chips mt8">' + [['Icopor', 500, 'plato'], ['Vaso', 400, 'bebida'], ['Bolsa', 300, 'pedido']].map(function (x) { return '<button class="chip sm" data-a="gastoForm" data-n="' + x[0] + '" data-p="' + x[1] + '" data-k="' + x[2] + '">' + ic('plus', 13) + ' ' + x[0] + '</button>'; }).join('') + '</div>') +
      (gs.length < 8 ? '<button class="dashed-btn mt12" data-a="gastoForm">' + ic('plus', 16) + ' Agregar costo</button>' : '') + ej + '</div>';
  }
  function gastoSheet(g, i) {
    ui.gs = { i: i, a: g.a || 'plato' };
    sheet('<div class="t-h2">' + (i >= 0 ? 'Editar costo' : 'Agregar costo') + '</div>' +
      '<label class="label mt12" for="gsN">Nombre</label><input class="input" id="gsN" maxlength="30" placeholder="Ej.: Icopor" value="' + esc(g.n || '') + '">' +
      '<label class="label mt12" for="gsP">Valor</label><div class="input-ic num-in"><span class="pre money">$</span><input class="input" id="gsP" inputmode="numeric" placeholder="500" value="' + esc(g.p || '') + '"></div>' +
      '<div class="label mt12">¿Cuándo se cobra?</div><div id="gsA">' + gastoAHtml() + '</div>' +
      '<div id="gsErr" class="err-msg"></div><button class="btn btn-primary btn-block mt16" data-a="gastoSave">Guardar</button><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Cancelar</button>');
  }
  function gastoAHtml() { return GASTO_A.map(function (x) { return '<button class="radio-row' + (ui.gs.a === x[0] ? ' on' : '') + '" data-a="gastoA" data-v="' + x[0] + '"><span class="ring"></span><span class="grow">' + x[1] + '<span class="xs muted" style="display:block">' + { plato: 'Ej.: un icopor por cada perro, hamburguesa o almuerzo', bebida: 'Ej.: un vaso por cada jugo o gaseosa', pedido: 'Ej.: una bolsa por pedido, sin importar cuántos platos' }[x[0]] + '</span></span></button>'; }).join(''); }
  function promoCard(r) {
    var p = ui.pr && ui.pr.id === r.id ? ui.pr : (ui.pr = Object.assign({ id: r.id, tipo: '', valor: '', min: '', codigo: '', hasta: '' }, r.promo || {}));
    var T = [['', 'Ninguna'], ['pct', '% de descuento'], ['monto', '$ de descuento'], ['envio', 'Domicilio gratis']];
    var on = promoOn(r);
    return '<h2 class="t-h2 mt24" id="rmPromo">Promoción</h2><div class="card mt12">' +
      (on ? '<div class="promo-note" style="margin-bottom:12px">' + ic('gift', 16, { sw: 2.2 }) + '<span><b>Activa:</b> ' + esc(promoTxt(r)) + '</span></div>' : r.promo && r.promo.tipo ? '<div class="note grey small" style="margin-bottom:12px">Tu promoción ya terminó.</div>' : '') +
      '<div class="xs muted">Atrae clientes nuevos. El descuento lo das tú: el cliente paga menos y tú recibes menos. Sale en tu foto y en «Con promoción».</div>' +
      '<div class="chips mt8">' + T.map(function (t) { return '<button class="chip sm' + (p.tipo === t[0] ? ' on' : '') + '" data-a="promoTipo" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      (p.tipo ? (p.tipo !== 'envio' ? '<div class="field mt12"><label class="label" for="prV">' + (p.tipo === 'pct' ? 'Porcentaje' : 'Valor del descuento') + '</label><div class="input-ic num-in">' + (p.tipo === 'pct' ? '' : '<span class="pre money">$</span>') + '<input class="input" id="prV" data-m="ui.pr.valor" inputmode="numeric" value="' + esc(p.valor) + '" placeholder="' + (p.tipo === 'pct' ? '10' : '3000') + '">' + (p.tipo === 'pct' ? '<span class="unit">%</span>' : '') + '</div></div>' : '') +
        '<div class="row" style="gap:10px"><div class="grow field"><label class="label" for="prM">Pedido mínimo</label><div class="input-ic num-in"><span class="pre money">$</span><input class="input" id="prM" data-m="ui.pr.min" inputmode="numeric" value="' + esc(p.min) + '" placeholder="0"></div></div>' +
        '<div class="grow field"><label class="label" for="prH">Hasta (opcional)</label><input class="input" id="prH" type="date" data-m="ui.pr.hasta" value="' + esc(p.hasta || '') + '" min="' + hoyCo() + '"></div></div>' +
        '<div class="field" style="margin-bottom:0"><label class="label" for="prC">Código (opcional)</label><input class="input" id="prC" data-m="ui.pr.codigo" maxlength="16" autocapitalize="characters" value="' + esc(p.codigo || '') + '" placeholder="Ej.: BIENVENIDO"><div class="xs muted mt4">Sin código vale para todos. Con código, solo para quien lo escribe (útil en tus redes o volantes).</div></div>' : '') +
      '<div class="row mt12" style="gap:8px"><button class="btn btn-green btn-sm grow" data-a="promoSave">' + (p.tipo ? 'Guardar promoción' : 'Quitar promoción') + '</button></div></div>';
  }
  function cerradoCard(r) {
    var l = (r.cerradoDias || []).filter(function (d) { return d >= hoyCo(); }).sort();
    return '<div class="card mt12"><div class="b">Días que no abres</div><div class="xs muted mt4">Festivos, vacaciones o un día libre. Ese día sales como «Cerrado hoy» y nadie puede programar.</div>' +
      (l.length ? '<div class="chips mt8">' + l.map(function (d) { return '<button class="chip sm on" data-a="cdDel" data-v="' + d + '">' + capi(DIAS[new Date(d + 'T12:00:00Z').getUTCDay()]).slice(0, 3) + ' ' + diaCorto(d) + ' ' + ic('x', 12) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="row mt8" style="gap:8px"><input class="input grow" id="cdIn" type="date" min="' + hoyCo() + '" value="' + esc(ui.cd || '') + '" data-m="ui.cd"><button class="btn btn-ghost btn-sm" data-a="cdAdd">Agregar</button></div>' +
      '<div class="chips mt8"><button class="chip sm" data-a="cdHoy">Hoy no abro</button></div></div>';
  }
  // "18–30 min" -> [18, 30]
  function etaParts(t) { var m = String(t || '').match(/(\d+)\D+(\d+)/); return m ? [+m[1], +m[2]] : [30, 40]; }
  function pkParts(t) { var m = String(t || '15 min').match(/(\d+)(?:\D+(\d+))?/); return m ? [+m[1], +(m[2] || m[1])] : [15, 15]; }
  function etaOf(f) { return f.etaA != null ? (+f.etaA || 0) + '–' + (+f.etaB || 0) + ' min' : f.eta; }
  function saveBtn(dirty) {
    if (dirty && ui.autoMsg) return '<button class="btn btn-block save-warn" data-a="rmSave">' + ic('info', 18) + '<span class="sv-t"><b>Sin guardar</b><span>' + esc(ui.autoMsg) + '</span></span></button>';
    return dirty ? '<button class="btn btn-green btn-block" data-a="rmSave"' + (ui.busy ? ' disabled' : '') + '>' + ic('check', 18) + (ui.busy ? 'Guardando…' : 'Guardar cambios') + '<span class="sv-auto">· se guarda solo</span></button>'
      : '<button class="btn btn-block save-done" data-a="rmSave">' + ic('check', 18) + 'Datos guardados</button>';
  }
  // Campo con número escrito a mano + sugerencias rápidas debajo.
  function numField(id, key, label, val, unit, pre, picks, fmtPick, hint) {
    return '<div class="field"><label class="label" for="' + id + '">' + label + '</label><div class="input-ic num-in">' + (pre ? '<span class="pre">' + pre + '</span>' : '') +
      '<input class="input" id="' + id + '" data-m="ui.rm.' + key + '" data-dirty="1" inputmode="decimal" value="' + esc(val) + '">' + (unit ? '<span class="unit">' + unit + '</span>' : '') + '</div>' +
      '<div class="chips mt8">' + picks.map(function (v) { return '<button class="chip sm' + (String(val) === String(v) ? ' on' : '') + '" data-a="rmSet" data-k="' + key + '" data-v="' + v + '">' + fmtPick(v) + '</button>'; }).join('') + '</div>' +
      (hint ? '<div class="xs muted mt4">' + hint + '</div>' : '') + '</div>';
  }
  // Contador grande: un restaurante sale en la app desde MIN_DISHES platos.
  function dishMeter(r) {
    var n = r.dishes.length, ok = n >= MIN_DISHES;
    if (ok && madeRest(r)) return '';
    return '<div class="dish-meter mt12' + (ok ? ' ok' : '') + '"><div class="row between"><span class="b">' + (ok ? ic('check', 16, { sw: 3 }) + ' ¡Listo! Ya tienes ' + n + ' platos' : 'Platos: ' + n + ' de ' + MIN_DISHES) + '</span>' +
      '<span class="dm-n">' + Math.min(n, MIN_DISHES) + '/' + MIN_DISHES + '</span></div><div class="dm-bar">' + [0, 1, 2].map(function (i) { return '<i class="' + (i < n ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="xs mt8">' + (ok ? 'Tu restaurante ya puede salir en la app. Puedes agregar todos los que quieras.' : 'Agrega mínimo ' + MIN_DISHES + ' platos para que los clientes vean tu restaurante. ' + (MIN_DISHES - n === 1 ? 'Te falta 1.' : 'Te faltan ' + (MIN_DISHES - n) + '.')) + '</div></div>';
  }
  // Saltos dentro de la página Menú (es larga): Menú, Fotos, Datos, Domicilios, Horarios.
  function rmNav(shop) {
    var l = (shop ? [] : [['rmMenu', 'Menú']]).concat([['rmFotos', 'Fotos'], ['rmDatos', 'Datos'], ['rmDom', 'Domicilios']], shop ? [] : [['rmPromo', 'Promoción']], horOn() || progOn() ? [['rmHor', 'Horarios']] : []);
    return '<div class="sec-tabs rm-nav" id="rmNav"><div class="chips scroll">' + l.map(function (x) { return '<button class="chip sm" data-a="rmJump" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div>';
  }
  // Entró desde una categoría (p. ej. Empanadas): baja al primer plato de esa categoría y lo resalta un momento.
  function jumpToCat(r, cat) {
    var re = catRe(cat), d = re && (r.dishes || []).filter(function (x) { return x && x.sec !== 'Adicionales' && (cat === 'Bebidas' ? secOf(x) === 'Bebidas' : re.test(normTxt(x.name))); })[0];
    if (re && !d && cat === 'Bebidas') d = (r.dishes || []).filter(function (x) { return x && x.sec !== 'Adicionales' && re.test(normTxt(x.name)); })[0];
    var el = d && document.getElementById('dish-' + d.id); if (!el) return;
    setTimeout(function () {
      var bar = document.getElementById('secTabs');
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0) - 12, behavior: 'smooth' });
      el.classList.add('dish-hit'); setTimeout(function () { el.classList.remove('dish-hit'); }, 2200);
    }, 250);
  }
  function rmJumpTo(id, smooth) {
    var t = document.getElementById(id), bar = document.getElementById('rmNav'); if (!t) return;
    window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0) - 8, behavior: smooth ? 'smooth' : 'auto' });
  }
  // «Mi negocio»: un resumen por tema (como en Rappi Aliados / Uber Eats Manager); cada fila abre su propia página.
  function scrNegocioHub(r, f, shop) {
    var z = (r.zonas || []).length, cd = (r.cerradoDias || []).filter(function (d) { return d >= hoyCo(); }).length;
    var row = function (href, icon, t, s2, warn) {
      return '<a class="neg-row" href="#' + href + '"><span class="pi' + (warn ? ' warn' : '') + '">' + ic(icon, 18) + '</span><span class="grow"><span class="b" style="display:block">' + t + '</span><span class="small muted clamp2">' + s2 + '</span></span>' + ic('right', 18) + '</a>';
    };
    var own = r.img && !PHOTOS.some(function (p) { return p[1] === r.img; });
    var hoy = r.horario ? r.horario[new Date(Date.now() - CO_OFF).getUTCDay()] : [abreDe(r), cierraDe(r)];
    return '<div class="screen has-tabs">' + restHeader(r) +
      '<a class="neg-hero mt16" href="#/r/' + esc(r.id) + '">' + cover(r, '', 'position:absolute;inset:0;width:100%;height:100%', 900) + '<div class="cover-fade"></div>' +
        '<div class="cover-txt"><div class="xs" style="opacity:.85">Así te ven los clientes · toca para ver</div><div class="t-h2" style="color:#fff">' + esc(r.name) + '</div><div class="xs" style="opacity:.9">' + esc(r.sub || '') + '</div></div></a>' +
      '<div class="neg-h">Tu ' + (shop ? 'tienda' : 'restaurante') + '</div><div class="card neg-list">' +
        (function () { var d = segDe(); return d ? '<div class="neg-row seg-hub"><span class="pi">' + ic('heart', 18) + '</span><span class="grow"><span class="b" style="display:block">' + segTxt(d.total || 0) + (d.semana ? ' <span class="badge-new">+' + d.semana + ' esta semana</span>' : '') + '</span><span class="small muted clamp2">Reciben un aviso cuando publicas un estado o una promoción (máx. 1 al día).</span></span></div>' : ''; })() +
        row('/rest/negocio/estado', 'play', 'Tu estado <span class="badge-new">Nuevo</span>', histHubTxt(r)) +
        row('/rest/negocio/fotos', 'camera', 'Fotos y logo', own ? 'Foto de portada' + (r.logo ? ' y logo' : ' · falta el logo') : 'Usas una foto de ejemplo: sube una tuya', !own) +
        row('/rest/negocio/datos', 'store', 'Datos ' + (shop ? 'de la tienda' : 'del restaurante'), esc([r.address, r.phone ? 'WhatsApp ' + phoneFmt(r.phone) : ''].filter(Boolean).join(' · ') || 'Nombre, dirección, WhatsApp, Nequi')) +
        row('/rest/negocio/domicilios', 'bike', 'Domicilios y tiempos', 'Hasta ' + String(r.radius || 3).replace('.', ',') + ' km · ' + (r.fee ? fmt(r.fee) : 'domicilio gratis') + (shop || !r.min ? '' : ' · mínimo ' + fmt(r.min)) + ' · ' + esc(r.eta || '') + ' · recoger ' + esc(r.pickup || '15 min') + (z ? ' · ' + z + (z === 1 ? ' barrio' : ' barrios') + ' con otro precio' : ''), !hasLoc(r)) +
        row('/rest/negocio/horario', 'clock', 'Horarios y días cerrados', (hoy ? 'Hoy ' + hmTxt(hoy[0]) + ' a ' + hmTxt(hoy[1]) : 'Hoy no abres') + (cd ? ' · ' + cd + (cd === 1 ? ' día cerrado' : ' días cerrados') : '')) +
        (shop ? '' : row('/rest/negocio/costos', 'bag', 'Costos adicionales <span class="badge-new">Nuevo</span>', (function () { var g = gastosOf(r); return g.length ? esc(g.map(function (x) { return x.n + ' ' + fmt(x.p); }).join(' · ')) : 'Icopor, bolsa, vaso… se suman solos a cada pedido'; })())) +
        (shop || !(r.gemOk || !ONLINE) ? '' : row('/rest/negocio/promocion', 'gift', 'Promoción', promoOn(r) ? '<b style="color:var(--green)">Activa:</b> ' + esc(promoTxt(r)) : 'Ninguna. Atrae clientes nuevos con un descuento')) +
      '</div>' +
      (esStaff() ? '' : '<div class="neg-h">Más</div><div class="card neg-list">' +
        row('/rest/qr', 'qr', 'Mi código QR', 'Para tus mesas, tus bolsas y WhatsApp') +
        row('/kit/' + r.id, 'megaphone', 'Kit para redes', 'Imágenes para Instagram, Facebook y un póster') +
        row('/rest/equipo', 'users', 'Tu equipo', 'Empleados con su propia clave') +
        row('/rest/resenas', 'star', 'Reseñas', 'Lo que dicen tus clientes') + '</div>') +
      '<div class="neg-h">Ayuda</div><div class="card neg-list">' +
        (shop ? '' : '<a class="neg-row" href="' + esc((window.PYI_CONFIG || {}).soporteMenuLink || 'https://wa.me/message/GBW3YSWHVORYB1') + '" target="_blank" rel="noopener"><span class="pi">' + ic('camera', 18) + '</span><span class="grow"><span class="b" style="display:block">Envíanos la foto de tu menú</span><span class="small muted clamp2">Por WhatsApp a servicio al cliente. Nosotros lo montamos.</span></span>' + ic('right', 18) + '</a>') +
        '<a class="neg-row" href="' + esc(waLink(supportWa(), 'Hola Pido y Ido, necesito ayuda con mi negocio ' + (r.name || ''))) + '" target="_blank" rel="noopener"><span class="pi">' + ic('msg', 18) + '</span><span class="grow"><span class="b" style="display:block">Escríbenos por WhatsApp</span><span class="small muted clamp2">Dudas, errores o cambios que no puedes hacer tú</span></span>' + ic('right', 18) + '</a>' +
      '</div>' +
      '</div>' + tabs('rest', 'negocio');
  }
  function scrRestMenu(part, sub) {
    var r = R(S.restId);
    var f = ui.rm && ui.rm.id === r.id ? ui.rm : (ui.rm = { id: r.id, licencia: r.licencia || '', kind: r.kind || 'restaurante', tipo: r.tipo || '', name: r.name, sub: r.sub, address: r.address, phone: r.phone, nequi: r.nequi, davi: payNum(r, 'davi'), fee: r.fee, min: r.min, eta: r.eta, etaA: etaParts(r.eta)[0], etaB: etaParts(r.eta)[1], pkA: pkParts(r.pickup)[0], pkB: pkParts(r.pickup)[1], img: r.img, logo: r.logo || '', cats: r.cats.slice(), lat: r.lat, lng: r.lng, radius: r.radius || 3, abre: abreDe(r), cierra: cierraDe(r), hor: horOn() ? horDe(r) : undefined });
    var shop = isShop(f), cat = isCatalog(f), k = kindOf(f), word = shop || cat ? 'tienda' : 'restaurante';
    var dirty = rmDirty(r, f), made = madeRest(r);
    var cIntro = (made ? '' : '<div class="note green mt16 row" style="gap:10px;align-items:flex-start">' + ic('store', 18) + '<span>Llena los datos de tu ' + word + (shop ? '' : cat ? ', agrega tus productos' : ', agrega tu menú') + ' y al final toca <b>Crear mi negocio</b>. Puedes guardar en cualquier momento con el botón verde de abajo.</span></div>') +
      rmNav(shop) + '';
    var cFotos = '<div class="cover mt16" id="rmFotos">' + cover(f, '', 'position:absolute;inset:0;width:100%;height:100%', 900) + '<div class="cover-fade"></div>' +
      '<div class="cover-txt"><div class="xs" style="opacity:.85">Así te ven los clientes</div><div class="t-h2" style="color:#fff">' + esc(f.name || r.name) + '</div></div></div>' +
      '<div class="label mt12">Foto de portada' + (shop ? ' <span class="muted" style="font-weight:500">(opcional: tu local o tus productos)</span>' : '') + '</div>' + photoPick(f.img, 'rmImg', 'rest', true) + (f.img ? '<button class="btn btn-ghost btn-sm mt8" data-a="rmImg" data-v="">' + ic('x', 14) + (PHOTOS.some(function (p) { return p[1] === f.img; }) ? 'Quitar la foto de ejemplo' : 'Quitar portada') + '</button>' : '') + '<div class="xs muted mt4">La foto grande arriba de tu página. Sube una foto real de tu comida o de tu local. Sin foto mostramos tu logo o un dibujo de tu tipo de negocio.</div>' +
      '<div class="logo-up mt16"><label class="logo-circle">' + (f.logo ? photo(f.logo, '', 'width:100%;height:100%', 200) : ic(ui.upBusy === 'logo' ? 'refresh' : 'camera', 22)) + '<input type="file" accept="image/*" data-file="logoImg"></label>' +
        '<div class="grow"><div class="b">Logo</div><div class="xs muted">Sale redondo al lado de tu nombre. Cuadrado, con fondo claro.</div>' +
        '<div class="row mt8" style="gap:8px"><label class="btn btn-soft btn-sm" style="position:relative;overflow:hidden">' + ic('camera', 15) + (f.logo ? ' Cambiar logo' : ' Subir logo') + '<input type="file" accept="image/*" data-file="logoImg" style="position:absolute;inset:0;opacity:0"></label>' +
        (f.logo ? '<button class="btn btn-ghost btn-sm" data-a="rmLogoDel">Quitar</button>' : '') + '</div></div></div>' + '';
    var cDatos = '<h2 class="t-h2 mt24" id="rmDatos">Datos ' + (shop ? 'de la tienda' : 'del restaurante') + '</h2><div class="card mt12">' +
      '<div class="label">Tipo de negocio' + REQ + '</div><div style="margin-bottom:14px">' + kindGroups(k.id, 'rmSet', { tipo: { path: 'ui.rm.tipo', val: f.tipo } }).replace(/data-a="rmSet"/g, 'data-a="rmSet" data-k="kind"') + '</div>' +
      '<div class="field"><label class="label" for="rm1">Nombre' + REQ + '</label><input class="input" id="rm1" data-m="ui.rm.name" data-dirty="1" value="' + esc(f.name) + '"></div>' +
      '<div class="field"><label class="label" for="rm2">Qué vendes (corto)</label><input class="input" id="rm2" data-m="ui.rm.sub" data-dirty="1" value="' + esc(f.sub) + '" placeholder="' + esc(k.sub) + '"></div>' +
      (k.id === 'drogueria' ? '<div class="field"><label class="label" for="rmLic">Inscripción ante la Secretaría de Salud' + REQ + '</label><input class="input" id="rmLic" data-m="ui.rm.licencia" data-dirty="1" maxlength="60" value="' + esc(f.licencia || '') + '" placeholder="Número del acta o de la inscripción"><div class="xs muted mt4">Lo revisamos antes de aprobar tu droguería. Los clientes no lo ven. Tú respondes por lo que vendes: lo que necesita fórmula médica lo vendes solo con fórmula, y los medicamentos de control especial no se piden por Pido y Ido.</div></div>' : '') +
      fieldIc('rm3', 'Dirección ' + (shop ? 'de la tienda' : 'del restaurante') + REQ, 'pin', '<input class="input" id="rm3" data-m="ui.rm.address" data-dirty="1" value="' + esc(f.address) + '" placeholder="Calle 10 # 8-24, El Centro" autocomplete="street-address">', 'Con barrio. Los clientes la ven en tu página.') +
      '<button class="dashed-btn' + (hasLoc(f) ? ' done' : ' need') + '" style="margin-bottom:14px" data-a="rmLoc">' + ic(hasLoc(f) ? 'check' : 'map', 18) + (hasLoc(f) ? 'Ubicación confirmada · cambiar' : 'Marca y confirma tu ' + word + ' en el mapa' + REQ) + '</button>' +
      '<div class="row" style="gap:10px"><div class="grow field"><label class="label" for="rm4">WhatsApp' + REQ + '</label><input class="input" id="rm4" data-m="ui.rm.phone" data-dirty="1" inputmode="tel" value="' + esc(f.phone) + '"></div>' +
      '</div>' + (ONLINE && !r.pagosOk ? '<div class="field"><label class="label" for="rm5">Nequi / Daviplata</label><input class="input" id="rm5" data-m="ui.rm.nequi" data-dirty="1" inputmode="tel" value="' + esc(f.nequi) + '"></div>'
        : '<div class="row" style="gap:10px"><div class="grow field"><label class="label" for="rm5">Nequi</label><input class="input" id="rm5" data-m="ui.rm.nequi" data-dirty="1" inputmode="tel" value="' + esc(f.nequi) + '" placeholder="Vacío = no recibes Nequi"></div>' +
        '<div class="grow field"><label class="label" for="rm5d">Daviplata</label><input class="input" id="rm5d" data-m="ui.rm.davi" data-dirty="1" inputmode="tel" value="' + esc(f.davi || '') + '" placeholder="Vacío = no recibes Daviplata"></div></div>' +
        '<div class="xs muted" style="margin:-6px 0 8px">Si usas el mismo número en las dos, escríbelo en las dos. Deja vacía la que no usas: el cliente solo ve <b>Efectivo</b> y los medios que llenaste.</div>') +
      '<div class="xs muted" style="margin:-2px 0 8px">' + ic('lock', 12) + ' Los clientes no ven tu WhatsApp. Tu Nequi y tu Daviplata solo los ve quien tiene un pedido aceptado contigo.</div>' +
      (shop || cat ? '' : '<div class="label mt8">Categorías</div>' + (function () { var au = autoCats(r.dishes).filter(function (c) { return CAT_AUTO[c] || CAT_STYLE[c]; });
          return '<div class="xs muted">Según los platos de tu menú, los clientes te encuentran en:</div><div class="chips mt4">' + (au.length ? au.map(function (c) { return '<span class="chip sm auto-cat">' + ic('check', 12, { sw: 3 }) + esc(c) + '</span>'; }).join('') : '<span class="xs muted">Todavía nada: agrega platos a tu menú.</span>') + '</div>' +
          '<div class="xs muted mt8">Estilo de tu cocina (opcional):</div>'; })() + '<div class="chips mt4">' + Object.keys(CAT_STYLE).filter(function (c) { return autoCats(r.dishes).indexOf(c) < 0; }).map(function (c) { return '<button class="chip sm' + (f.cats.indexOf(c) >= 0 ? ' on' : '') + '" data-a="rmCat" data-v="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') +
        ownCats(f).map(function (c) { return '<button class="chip sm on" data-a="rmCat" data-v="' + esc(c) + '" aria-label="Quitar ' + esc(c) + '">' + esc(c) + ' ' + ic('x', 12) + '</button>'; }).join('') + '</div>' +
        (ownCats(f).length < 3 ? '<div class="row mt8" style="gap:8px"><input class="input grow" id="rmCatNew" data-m="ui.rm.catNew" data-enter="rmCatAdd" maxlength="20" value="' + esc(f.catNew || '') + '" placeholder="Otra, ej.: Mariscos"><button class="btn btn-ghost btn-sm" data-a="rmCatAdd">Agregar</button></div>' : '')) +
      '</div>' + '';
    var cComo = (shop ? '<h2 class="t-h2 mt24">Cómo te piden</h2><div class="card mt12"><div class="row top" style="gap:12px"><span class="pi">' + ic('list', 18) + '</span><div class="grow small">Tus clientes <b>escriben su lista</b> o te mandan <b>una foto</b>' + (k.id === 'drogueria' ? ' (por ejemplo de la fórmula)' : '') + '. Tú pones el precio al aceptar y el cliente lo ve en su app. No necesitas subir productos.</div></div></div>' : '') + '';
    var cMenu = (shop ? '' : cat ? prodAdmin(r) : '<div class="row between mt24" id="rmMenu"><h2 class="t-h2">Tu menú</h2><span class="small muted">' + r.dishes.length + ' platos</span></div>' + dishMeter(r) + bpBtn(r) + (made && r.dishes.length >= 8 ? '' : menuFotoCard(r)) +
      (r.dishes.length ? allSecs(r.dishes).map(function (sx) {
        var list = r.dishes.filter(function (d) { return secOf(d) === sx; }); if (!list.length) return '';
        return '<div class="menu-sec-h">' + esc(secTxt(sx)) + ' <span class="muted">' + list.length + '</span></div><div class="card" style="padding:4px 14px">' + list.map(function (d) {
          return '<div class="list-row">' + photo(d.img, 'thumb') + '<div class="grow"><div class="b ellipsis">' + esc(d.name) + '</div><div class="small muted ellipsis">' + (d.desc ? esc(d.desc) : 'Sin descripción') + '</div><div class="row mt4" style="gap:8px"><span class="b" style="font-size:14px">' + priceTxt(d.price) + '</span><button class="sec-pill" data-a="dishSec" data-v="' + esc(d.id) + '">' + esc(secTxt(secOf(d))) + ' ' + ic('down', 12) + '</button><button class="sec-pill' + (agotado(d) ? ' off' : '') + '" data-a="agotadoSet" data-v="' + esc(d.id) + '">' + (agotado(d) ? 'Agotado hoy' : 'Hay hoy') + '</button></div>' + (d.ing || algKnown(d) ? '<div class="xs mt4" style="color:var(--green);white-space:nowrap">' + ic('check', 12, { sw: 2.6 }) + ' Alérgenos</div>' : '') + '</div>' +
            '<button class="icon-btn" style="width:40px;height:40px;box-shadow:none;background:var(--track);margin-right:6px" data-a="dishForm" data-v="' + esc(d.id) + '" aria-label="Editar ' + esc(d.name) + '">' + ic('edit', 17) + '</button>' +
            '<button class="icon-btn" style="width:40px;height:40px;box-shadow:none;background:var(--track)" data-a="dishDel" data-v="' + esc(d.id) + '" aria-label="Quitar">' + ic('x', 18) + '</button></div>';
        }).join('') + '</div>';
      }).join('') : '<div class="card mt12"><div class="empty" style="padding:22px 8px"><div class="ic">' + ic('fire', 24) + '</div>Aún no hay platos. Agrega el primero: con foto y precio se vende más.</div></div>') +
      '<button class="dashed-btn mt12" data-a="dishForm">' + ic('plus', 18) + ' Agregar un plato</button>') + '';
    var cDom = '<h2 class="t-h2 mt24" id="rmDom">Domicilios</h2><div class="card mt12">' +
      numField('rmR', 'radius', '¿Hasta dónde entregas?', f.radius, 'km', '', [2, 3, 5, 8], function (v) { return v + ' km'; }, 'Desde tu ' + word + ' en línea recta. Más lejos no te pueden pedir.') +
      numField('rmF', 'fee', 'Precio del domicilio', f.fee, '', '$', [0, 2000, 3000, 4000, 5000], function (v) { return v ? fmt(v) : 'Gratis'; }, '0 = domicilio gratis.') +
      (shop ? '' : numField('rmM', 'min', 'Pedido mínimo', f.min, '', '$', [0, 10000, 15000, 20000], function (v) { return v ? fmt(v) : 'Sin mínimo'; }, '0 = sin mínimo.')) +
      '<div class="field" style="margin-bottom:0"><div class="label">Tiempo de entrega</div><div class="row" style="gap:8px;align-items:center">' +
      '<div class="input-ic num-in grow"><span class="pre">de</span><input class="input" id="rmEa" data-m="ui.rm.etaA" data-dirty="1" inputmode="numeric" value="' + esc(f.etaA) + '" aria-label="Mínimo de minutos"></div>' +
      '<div class="input-ic num-in grow"><span class="pre">a</span><input class="input" id="rmEb" data-m="ui.rm.etaB" data-dirty="1" inputmode="numeric" value="' + esc(f.etaB) + '" aria-label="Máximo de minutos"><span class="unit">min</span></div></div>' +
      '<div class="chips mt8">' + [[20, 30], [30, 40], [40, 60]].map(function (v) { return '<button class="chip sm' + (+f.etaA === v[0] && +f.etaB === v[1] ? ' on' : '') + '" data-a="rmEta" data-v="' + v[0] + '-' + v[1] + '">' + v[0] + '–' + v[1] + ' min</button>'; }).join('') + '</div>' +
      '<div class="xs muted mt4">Preparar y llevarlo hasta la casa del cliente.</div></div>' +
      '<div class="field mt16" style="margin-bottom:0"><div class="label">Tiempo para recoger</div><div class="row" style="gap:8px;align-items:center">' +
      '<div class="input-ic num-in grow"><span class="pre">de</span><input class="input" id="rmPa" data-m="ui.rm.pkA" data-dirty="1" inputmode="numeric" value="' + esc(f.pkA) + '" aria-label="Mínimo de minutos para recoger"></div>' +
      '<div class="input-ic num-in grow"><span class="pre">a</span><input class="input" id="rmPb" data-m="ui.rm.pkB" data-dirty="1" inputmode="numeric" value="' + esc(f.pkB) + '" aria-label="Máximo de minutos para recoger"><span class="unit">min</span></div></div>' +
      '<div class="chips mt8">' + [[10, 15], [15, 20], [20, 30], [30, 45]].map(function (v) { return '<button class="chip sm' + (+f.pkA === v[0] && +f.pkB === v[1] ? ' on' : '') + '" data-a="rmPk" data-v="' + v[0] + '-' + v[1] + '">' + v[0] + '–' + v[1] + ' min</button>'; }).join('') + '</div>' +
      '<div class="xs muted mt4">Lo que tardas en tenerlo listo cuando el cliente pasa a recoger. Al aceptar cada pedido puedes elegir otra hora. En Hora pico sube solo.</div></div></div>' + '';
    var cZonas = r.gemOk || !ONLINE ? zonasCard(r, word) : '';
    var cPromo = (r.gemOk || !ONLINE) && !shop ? promoCard(r) : '';
    var cHor = (horOn() ? horEditor(f) : progOn() ? '<h2 class="t-h2 mt24" id="rmHor">Horarios</h2><div class="card mt12"><div class="row" style="gap:10px">' +
      '<div class="grow"><label class="label" for="rmAb">Abre</label>' + hourSelect('rmAb', 'ui.rm.abre', f.abre, 5 * 60, 14 * 60) + '</div>' +
      '<div class="grow"><label class="label" for="rmCi">Cierra</label>' + hourSelect('rmCi', 'ui.rm.cierra', f.cierra, 12 * 60, 23 * 60 + 30) + '</div></div>' +
      '<div class="xs muted mt8">Los clientes pueden <b>programar pedidos</b> para hoy o mañana dentro de este horario, también cuando estás cerrado. Tú los aceptas igual que los demás.</div></div>' : '') + '';
    var cCer = (r.gemOk || !ONLINE ? cerradoCard(r) : '') + '';
    var cFin = (made ? '' : '<div class="card mt24 crear-card"><div class="t-h3">¿Listo?</div><div class="small muted mt4">Guardamos todo y abrimos tu ' + word + ' en Pido y Ido. Desde ahí ya te llegan pedidos.</div>' +
        '<button class="btn btn-primary btn-xl btn-block mt12" data-a="crearNegocio"' + (ui.busy ? ' disabled' : '') + '>' + ic('store', 20) + ' Crear mi negocio</button></div>') + '';
    var bar = '<div class="cta-wrap above-tabs save-bar show" id="saveBar">' + saveBtn(dirty) + '</div>';
    // Negocio ya creado: «Menú» = solo los platos; lo demás vive en «Mi negocio», una página por tema.
    if (made && part === 'menu' && !shop) return '<div class="screen has-tabs">' + restHeader(r) + cMenu + '</div>' + tabs('rest', 'menu');
    if (made && part) {
      if (!sub) return scrNegocioHub(r, f, shop);
      var P = { fotos: ['Fotos y logo', cFotos, 1], datos: [shop ? 'Datos de la tienda' : 'Datos del restaurante', cDatos + (shop ? cComo : ''), 1], domicilios: ['Domicilios y tiempos', cDom + cZonas, 1],
        promocion: ['Promoción', cPromo, 0], costos: ['Costos adicionales', shop ? '' : gastosCard(r), 0], horario: ['Horarios y días cerrados', cHor + cCer, 1] }[sub];
      if (!P) return scrNegocioHub(r, f, shop);
      return '<div class="screen has-tabs' + (P[2] ? ' has-cta' : '') + ' neg-sub">' + topbar(P[0], '/rest/negocio', esc(r.name)) + P[1].replace(/^<h2 class="t-h2 mt24"[^>]*>[^<]*<\/h2>/, '') + '</div>' +
        (P[2] ? bar : '') + tabs('rest', 'negocio');
    }
    return '<div class="screen has-tabs has-cta">' + restHeader(r) + cIntro + cFotos + cDatos + cComo + cMenu + cDom + cZonas + cPromo + cHor + cCer + cFin + '</div>' + bar + tabs('rest', 'menu');
  }
  // Enlace del domiciliario: #/entrega/<id>-<clave>. Paso 1 "Ya lo recogí", paso 2 "Entregado" con el código del cliente.
  // Salir de la pantalla del domicilio (persona 15-12: después de «Entregado» no había cómo volver).
  function entVolver() { return '<a class="btn btn-outline btn-block mt16" href="#/' + (S.myProfile ? 'dom' : '') + '">' + ic('back', 18) + ' Volver al inicio</a>'; }
  function scrEntrega(ref) {
    var e = ui.ent && ui.ent.ref === ref ? ui.ent : null;
    if (!e) {
      var parts = String(ref || '').split('-');
      ui.ent = { ref: ref, id: +parts[0], key: parts[1] || '', info: null, msg: '', done: false };
      if (!ONLINE) ui.ent.info = demoRiderInfo(ui.ent.id) || { missing: true };
      else CLOUD.orderForRider(ui.ent.id, ui.ent.key).then(function (info) { if (ui.ent && ui.ent.ref === ref) { ui.ent.info = info || { missing: true }; render(); } }, function (err) { if (ui.ent) { ui.ent.info = { missing: true }; ui.ent.msg = errTxt(err); render(); } });
      e = ui.ent;
    }
    if (!ONLINE) e.info = demoRiderInfo(e.id) || { missing: true };
    var i = e.info;
    var h = '<div class="screen flush has-cta auth">' + authHero('Pido y Ido · domiciliario', 'Tu domicilio', ONLINE ? null : '/wa/' + String(e.id).padStart(4, '0')).replace('auth-tag">Restaurantes', 'auth-tag">Domicilios').replace(IMG_ESC_ASADO, IMG_ESC_MOTO) + '<div class="auth-body">';
    if (!i) return h + '<div class="skel" style="height:120px"></div><div class="skel mt12" style="height:150px"></div></div></div>';
    if (i.missing) return h + '<div class="card center"><div class="t-h3">No encontramos este pedido</div><div class="small muted mt4">' + (e.msg ? esc(e.msg) : 'Revisa el enlace que te mandó el restaurante, o pídele que te lo reenvíe.') + '</div></div>' + entVolver() + '</div></div>';
    var cg = +i.cash_given || 0;
    var cobrar = i.pay === 'ef' ? '<b>Cobrar ' + fmt(i.total) + ' en efectivo</b>' + (cg > i.total ? '<br>Paga con ' + fmt(cg) + ' · lleva ' + fmt(cg - i.total) + ' de cambio' : cg === i.total ? '<br>Paga con el valor exacto: no necesita cambio' : '') : i.pay_ok === false ? 'El pago por ' + (i.pay === 'nequi' ? 'Nequi' : 'Daviplata') + ' no ha llegado. Habla con el restaurante antes de entregar.' : i.pay ? 'Ya pagó por ' + (i.pay === 'nequi' ? 'Nequi' : 'Daviplata') + ' · no cobrar' : '';
    h += '<div class="card"><div class="row between"><span class="badge dark">Domicilio #' + String(i.id).padStart(4, '0') + '</span>' + (i.total ? '<span class="b">' + fmt(i.total) + '</span>' : '') + '</div>' +
      '<div class="route mt12"><div class="route-row"><span class="rdot from">' + ic('store', 14) + '</span><div><div class="xs muted">Recoger en</div><div class="b">' + esc(i.rest) + '</div></div></div>' +
      '<div class="route-row"><span class="rdot to">' + ic('pin', 14) + '</span><div><div class="xs muted">Entregar a ' + esc(i.name) + '</div><div class="b">' + esc(i.address) + '</div></div></div></div>' +
      (cobrar ? '<div class="note ' + (i.pay === 'ef' || i.pay_ok === false ? 'amber' : 'green') + ' mt12">' + cobrar + '</div>' : '') + '</div>';
    if (e.done || i.status === 'entregado') {
      var por = e.done ? '' : i.delivered_by === 'cliente' ? 'El cliente confirmó que lo recibió.' : i.delivered_by === 'negocio' ? 'El restaurante lo confirmó.' : i.delivered_by === 'auto' ? 'Se cerró solo después de ' + AUTO_H + ' horas.' : '';
      return h + '<div class="card mt12 center"><div class="big-check pop">' + ic('check', 44, { sw: 2.6 }) + '</div><div class="t-h2 mt12">¡Pedido entregado!</div><div class="small muted mt4">' + (por ? por + ' ' : '') + 'Gracias. El restaurante ya lo ve como entregado.</div></div>' + entVolver() + '</div></div>';
    }
    if (['preparando', 'listo', 'en_camino'].indexOf(i.status) < 0) return h + '<div class="note amber mt12">Este pedido ya no está activo (' + esc(STATUS_TXT[i.status] || i.status) + ').</div>' + entVolver() + '</div></div>';
    var picked = i.picked_at ? new Date(i.picked_at).getTime() : 0;
    // ¿Puedes llevarlo? Solo cuando la base ya tiene 023-acepto.sql (rider_ok viene en la respuesta).
    if (!picked && 'rider_ok' in i) {
      if (i.rider_ok === 'no') return h + '<div class="card mt12 center"><div class="t-h3">Le avisamos a ' + esc(i.rest) + ' que no puedes</div><div class="small muted mt4">Van a buscar a otra persona. Gracias por responder.</div>' +
        '<button class="btn btn-outline btn-block mt16" data-a="entregaAns" data-v="1"' + (ui.busy ? ' disabled' : '') + '>Me equivoqué, sí puedo</button></div><div class="err-msg center">' + esc(e.msg || '') + '</div>' + entVolver() + '</div></div>';
      if (i.rider_ok !== 'si') h += '<div class="card mt12"><div class="t-h3">¿Puedes llevar este pedido?</div><div class="small muted mt4">' + esc(i.rest) + ' te lo pidió a ti. Responde para que sepan si vienes.</div>' +
        '<div class="row mt12" style="gap:8px"><button class="btn btn-green grow" data-a="entregaAns" data-v="1"' + (ui.busy ? ' disabled' : '') + '>' + ic('check', 18) + ' Acepto</button><button class="btn btn-outline grow" data-a="entregaAns" data-v="0"' + (ui.busy ? ' disabled' : '') + '>No puedo</button></div></div>';
      else h += '<div class="note green mt12">' + ic('check', 16, { sw: 3 }) + ' Aceptaste. ' + esc(i.rest) + ' ya lo sabe.</div>';
    }
    if (!picked && i.ready_at) {
      var rt = new Date(i.ready_at).getTime();
      h += '<div class="prog-box mt12">' + ic('clock', 20, { sw: 2.2 }) + '<div class="grow"><div class="b">Recoger ' + aLasCo(rt) + '</div><div class="xs">' + (i.status === 'preparando' ? 'Lo están preparando. Llega a esa hora para que no se enfríe.' : '¡Ya está listo! Pasa por él.') + '</div></div></div>';
    }
    h += '<div class="card mt12"><div class="row" style="gap:10px"><span class="step-n' + (picked ? ' ok' : '') + '">' + (picked ? ic('check', 16, { sw: 3 }) : '1') + '</span><div class="grow"><div class="b">' + (picked ? 'Recogido a las ' + hora(picked) : '¿Ya lo recogiste?') + '</div><div class="small muted">' + (picked ? 'El cliente ve que su pedido va en camino.' : 'Tócalo al salir del local. El cliente ve que va en camino.') + '</div></div></div>' +
      (picked ? '' : '<button class="btn btn-green btn-block mt12" data-a="entregaPick"' + (ui.busy ? ' disabled' : '') + '>' + ic('bike', 18) + ' Ya lo recogí</button>') + '</div>';
    if (!picked && i.status === 'preparando') return h + '<div class="err-msg center">' + esc(e.msg || '') + '</div><div class="card mt12 row" style="gap:10px;opacity:.6"><span class="step-n">2</span><div class="grow"><div class="b">Al entregar, pídele el código</div><div class="small muted">Aparece cuando lo recojas.</div></div></div></div></div>';
    return h + '<div class="card mt12 center"><div class="row" style="gap:10px;text-align:left"><span class="step-n">2</span><div class="grow"><div class="b">Al entregar, pídele el código</div><div class="small muted">Son 4 números. El cliente los ve en su app.</div></div></div>' +
      (i.kind === 'licorera' ? '<div class="note amber mt12 small" style="text-align:left">' + ic('alert', 14) + ' <b>Licor: solo mayores de 18.</b> Pide la cédula antes de entregar. Si no la muestra o es menor, no lo entregues y avísale a ' + esc(i.rest) + '.</div>' +
        '<div style="text-align:left">' + legalCheck(!!e.edad, 'entEdad', 'Vi la cédula: es mayor de 18 años.', false) + '</div>' : '') +
      '<label class="pin-wrap mt16"><input id="entPin" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="4" aria-label="Código de 4 números" data-enter="entregaDo" data-pin="1">' +
      '<span class="pin-boxes" aria-hidden="true"><i></i><i></i><i></i><i></i></span></label>' +
      '<div class="err-msg center">' + esc(e.msg || '') + '</div><div class="xs muted mt8">¿El cliente no tiene el código a mano? Puede tocar <b>Ya lo recibí</b> en su app.</div></div></div></div>' +
      '<div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="entregaDo"' + (ui.busy ? ' disabled' : '') + '>' + (ui.busy ? 'Revisando…' : ic('check', 20) + 'Entregado') + '</button></div>';
  }

  // ---------- Promoter ----------
  function promoLink(restId) {
    var base = webBase();
    return base + '#/r/' + restId + '?p=' + S.promo.slug;
  }
  function scrPromo() {
    if (ONLINE) {
      var list = shown();
      if (!list.length) return '<div class="screen has-tabs">' + topbar('Recomienda y gana') + '<div class="empty">' + (ui.synced ? 'Pronto vas a poder recomendar los restaurantes de Villanueva.' : 'Cargando…') + '</div></div>' + tabs('promo', 'enlace');
      if (!R(S.promo.restId).id) S.promo.restId = list[0].id;
      if (!S.promo.slug) {
        if (!ui.promoAsk) { ui.promoAsk = true; CLOUD.ensurePromoter(String(first(S.user.name) || 'p').toLowerCase().replace(/[^a-z]/g, '').slice(0, 8) || 'p').then(function (slug) { S.promo.slug = slug; save(); render(); }, function (e) { ui.promoAsk = false; toast(errTxt(e)); }); }
        return '<div class="screen has-tabs">' + topbar('Recomienda y gana') + '<div class="empty">Creando tu enlace…</div></div>' + tabs('promo', 'enlace');
      }
    }
    var pr = R(S.promo.restId);
    var link = promoLink(pr.id);
    var pretty = link.replace(/^https?:\/\//, '');
    return '<div class="screen has-tabs has-cta"><span class="badge orange">Recomienda y gana</span><h1 class="t-title mt12">Comparte tu restaurante favorito</h1>' +
      '<div class="muted mt8">Ganas <b style="color:var(--text)">' + S.promo.pct + '%</b> <button class="badge amber" data-a="pctEdit" style="vertical-align:1px">ejemplo · cambiar</button> de cada pedido entregado que llegue con tu enlace.</div>' +
      '<div class="row mt16" style="gap:10px;overflow-x:auto">' + shown().map(function (x) {
        var on = x.id === pr.id;
        return '<button class="card flat row grow" style="padding:10px;gap:8px;' + (on ? 'border:2px solid var(--orange)' : '') + '" data-a="promoRest" data-v="' + x.id + '">' + cover(x, 'thumb', 'width:36px;height:36px;border-radius:999px') + '<span class="small b ellipsis" style="text-align:left">' + x.short + '</span></button>';
      }).join('') + '</div>' +
      '<div class="qr-card mt16"><div class="qr-wrap"><canvas id="qr" width="210" height="210"></canvas><div class="qr-logo">' + logo(40, 'icon') + '</div></div><div class="t-h3 mt12">' + pr.name + '</div>' +
      '<div class="linkbox"><span>' + esc(pretty) + '</span><button class="btn btn-soft btn-sm" style="height:38px" data-a="copyLink">' + ic('copy', 16) + ' Copiar</button></div>' +
      '<button class="btn btn-ghost btn-block mt8" data-a="downloadQR" style="color:var(--green)">' + ic('download', 18) + ' Descargar QR para imprimir</button>' +
      '<a class="small muted" href="' + esc('#/r/' + pr.id + '?p=' + S.promo.slug) + '" style="text-decoration:underline">Probar el enlace aquí</a></div>' +
      '<div class="steps mt20"><div><div class="n">1</div><div class="small muted">Compartes tu enlace o QR</div></div><div><div class="n">2</div><div class="small muted">Tus conocidos piden</div></div><div><div class="n">3</div><div class="small muted">Te pagamos a Nequi</div></div></div></div>' +
      '<div class="cta-wrap above-tabs"><a class="btn btn-primary btn-xl btn-block" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('¿Ya probaste ' + pr.name + '? Pide aquí y te lo llevan a la casa: ' + link) + '">' + ic('share', 20) + ' Compartir por WhatsApp</a></div>' + tabs('promo', 'enlace');
  }
  function promoReal() {
    if (ONLINE) {
      if (!ui.promoAt || now() - ui.promoAt > 15000) {
        ui.promoAt = now();
        CLOUD.promoOrders().then(function (rows) {
          var next = rows.map(function (x) { return { id: String(x.id).padStart(4, '0'), restId: x.rest_id, subtotal: x.subtotal, status: x.status, customer: { phone: x.cust } }; });
          var changed = JSON.stringify(next) !== JSON.stringify(ui.promoRows || []);
          ui.promoRows = next; if (changed && parse().parts[1] === 'ganancias') render();
        }, function () {});
      }
      return (ui.promoRows || []).slice().reverse();
    }
    return S.orders.filter(function (o) { return o.ref && o.ref.slug === S.promo.slug; });
  }
  function scrGanancias() {
    var real = promoReal();
    var X = ONLINE ? { w: [0, 0, 0], t: 0, cl: 0, del: 0, pay: 0 } : { w: [9800, 14200, 12200], t: 48600, cl: 14, del: 31, pay: 12400 };
    var del = real.filter(function (o) { return o.status === 'entregado'; });
    var realSum = del.reduce(function (a, o) { return a + Math.round(o.subtotal * S.promo.pct / 100); }, 0);
    var month = new Date().toLocaleDateString('es-CO', { month: 'long' });
    var weeks = X.w.concat([X.pay + realSum]);
    var max = Math.max.apply(null, weeks.concat([1]));
    var total = X.t + realSum;
    var ex = ONLINE ? [] : [
      { t: '#0139 · La Plaza', s: 'Pedido 2 de 3', a: 1200, img: IMG.pizza2 },
      { t: '#0137 · El Llanero', s: 'Cliente nuevo · pedido 1 de 3', a: 980, img: IMG.pollo },
      { t: '#0136 · El Llanero', s: 'Cancelado · no suma', a: 0, img: IMG.emp, x: true }
    ];
    var rows = real.slice().reverse().map(function (o) {
      var ok = o.status === 'entregado', bad = ['rechazado', 'cancelado'].indexOf(o.status) >= 0;
      return { t: '#' + o.id + ' · ' + R(o.restId).short, s: ok ? 'Por tu enlace · entregado' : bad ? 'Cancelado · no suma' : 'En curso · suma al entregarse', a: ok ? Math.round(o.subtotal * S.promo.pct / 100) : 0, img: R(o.restId).img, x: bad, pend: !ok && !bad };
    }).concat(ex);
    return '<div class="screen has-tabs"><div class="row between"><h1 class="t-title">Mis ganancias</h1><span class="badge amber">' + (ONLINE ? 'Comisión de ejemplo' : 'Montos de ejemplo') + '</span></div>' +
      '<div class="earn mt16"><div class="small" style="opacity:.85">Este mes · ' + month + '</div><div class="big">' + fmt(total) + '</div>' +
      '<div class="bars">' + weeks.map(function (w, i) { return '<div class="' + (i === 3 ? 'cur' : '') + '" style="height:' + Math.round(w / max * 100) + '%"></div>'; }).join('') + '</div>' +
      '<div class="bars-l"><span>Sem 1</span><span>Sem 2</span><span>Sem 3</span><span>Esta semana</span></div></div>' +
      '<div class="stats mt12" style="grid-template-columns:1fr 1fr"><div class="stat"><div class="xs muted">Clientes traídos</div><div class="v">' + (X.cl + new Set(real.map(function (o) { return o.customer.phone; })).size) + '</div></div><div class="stat"><div class="xs muted">Pedidos entregados</div><div class="v">' + (X.del + del.length) + '</div></div></div>' +
      (rows.length ? '' : '<div class="empty">Aún no hay pedidos con tu enlace. Compártelo por WhatsApp o imprime tu QR.</div>') +
      '<div class="card mt12" style="padding:4px 14px' + (rows.length ? '' : ';display:none') + '">' + rows.map(function (x) {
        return '<div class="list-row" style="opacity:' + (x.x ? .5 : 1) + '">' + photo(x.img, 'thumb s44') + '<div class="grow"><div class="b">' + x.t + '</div><div class="small muted">' + x.s + '</div></div><div class="b" style="color:' + (x.a ? 'var(--green)' : 'var(--muted)') + '">' + (x.a ? '+' + fmt(x.a) : x.pend ? '…' : '$0') + '</div></div>';
      }).join('') + '</div>' +
      '<div class="small muted mt12">Solo cuentan pedidos entregados de clientes que llegaron con tu enlace. Los cancelados no suman.</div>' +
      '<div class="card mt12 row" style="background:var(--soft)"><div class="grow"><div class="b" style="color:var(--soft-t)">Próximo pago a Nequi</div><div class="small" style="color:var(--soft-t)">1 de ' + (function () { var d = new Date(); d.setMonth(d.getMonth() + 1); return d.toLocaleDateString('es-CO', { month: 'long' }); })() + (S.user.phone ? ' · ' + phoneFmt(S.user.phone) : '') + '</div></div><div class="num" style="font-size:22px">' + fmt(X.pay + realSum) + '</div></div></div>' + tabs('promo', 'ganancias');
  }

  // ---------- Router ----------
  function parse() {
    var h = location.hash.replace(/^#/, '') || '/';
    var qi = h.indexOf('?'), query = {};
    if (qi >= 0) { h.slice(qi + 1).split('&').forEach(function (kv) { var p = kv.split('='); query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); h = h.slice(0, qi); }
    return { path: h, parts: h.split('/').filter(Boolean), query: query };
  }
  function view(rt) {
    var p = rt.parts;
    switch (p[0]) {
      case undefined: return scrStart();
      case 'inicio': return scrInicio();
      case 'buscar': return scrBuscar();
      case 'pedidos': return scrPedidos();
      case 'perfil': return scrPerfil();
      case 'r': return scrMenu(p[1], rt.query);
      case 'negocio': return scrNegocio(p[1]);
      case 'sugerir': return scrSugerir(rt.query);
      case 'alcalde': return scrAlcalde();
      case 'hoja': return scrHoja(p[1]);
      case 'kit': return scrKit(p[1]);
      case 'pueblo': return scrPueblo(false);
      case 'confirmar': return scrConfirmar();
      case 'pedido': return scrPedido(p[1]);
      case 'calificar': return scrCalificar(p[1]);
      case 'entrega': return scrEntrega(p[1]);
      case 'rest':
        if (p[1] === 'registro') { if (rt.query.n && !(ui.reg && ui.reg.pslug === rt.query.n)) { var pq = prontoById(rt.query.n); ui.reg = pq ? { kind: pq.kind, name: pq.name, phone: '', addr: '', pass: '', town: pq.town, pslug: pq.id } : Object.assign(ui.reg || { name: '', phone: '', addr: '', pass: '' }, { pslug: rt.query.n }); } return scrRestRegistro(); }
        if (ONLINE && p[1] === 'clave') return scrRestClave();
        if (ONLINE && p[1] === 'login') return CLOUD.restUid() ? (setTimeout(function () { go('/rest'); }, 0), scrLoading()) : scrRestLogin();
        if (p[1] === 'bolsa' && !S.restId) return scrBolsa(false);
        if (ONLINE && !ui.synced && !S.restId) return scrLoading('Panel del restaurante');
        if (ONLINE && !CLOUD.restUid() && ui.synced) return scrRestLogin();
        if (ONLINE && !S.restId) return scrRestRegistro();
        if (esStaff() && ['menu', 'negocio', 'facturacion', 'mes', 'equipo', 'qr'].indexOf(p[1]) >= 0) return scrRest(rt.query);
        if (p[1] === 'negocio' && p[2] === 'estado') { if (!ONLINE && !S.restId) { S.restId = 'llanero'; save(); } return scrHistRest(); }
        if (p[1] === 'menu' || p[1] === 'negocio') { if (!ONLINE && !S.restId) { S.restId = 'llanero'; save(); } if (p[1] === 'menu' && isShop(R(S.restId)) && madeRest(R(S.restId))) { try { history.replaceState(null, '', '#/rest/negocio'); } catch (e) {} return scrRestMenu('negocio'); } return scrRestMenu(p[1], p[2]); }
        if (p[1] === 'resenas') return scrRestResenas();
        if (p[1] === 'cifras') return scrRestCifras(rt.query);
        if (p[1] === 'equipo') return scrRestEquipo();
        if (p[1] === 'enviar') return scrEnviar(p[2]);
        if (p[1] === 'mes') return scrRestMes(rt.query);
        if (p[1] === 'domiciliarios') return scrMisRiders();
        if (p[1] === 'bolsa') { try { history.replaceState(null, '', '#/rest/domiciliarios'); } catch (e) {} setTimeout(function () { A.toBolsa(); }, 60); return scrMisRiders(); }
        if (p[1] === 'qr') return scrRestQr();
        if (p[1] === 'facturacion') return scrRestFact(rt.query);
        return scrRest(rt.query);
      case 'dom': return p[1] === 'perfil' ? scrDomPerfil() : p[1] === 'negocios' ? scrDomNegocios() : p[1] === 'unirse' ? scrDomUnirse(p[2] || '') : p[1] === 'bolsa' ? scrBolsa(false) : scrDom();
      case 'wa': return scrWa(p[1]);
      case 'legal': return scrLegal(p[1]);
      case 'admin': return ONLINE ? scrAdmin(p[1]) : scrStart();
      case 'empleado': return scrEmpleado(rt.query);
      case 'cuenta': return loginOn() ? scrCuenta(rt.query) : scrPerfil();
      case 'promo': return p[1] === 'ganancias' ? scrGanancias() : scrPromo();
      default: return scrStart();
    }
  }
  // Negocio: el domiciliario o el cliente marcó «Entregado» = sonido de caja registradora + aviso verde (persona 15-12).
  // Una vez por pedido y solo si vimos el cambio (no suena por pedidos ya entregados al abrir el panel).
  var entPrev = null, entPend = [];
  function avisoEntregado() {
    var now2 = {}, mid = S.restId;
    (S.orders || []).forEach(function (o) {
      if (!mid || o.restId !== mid) return; now2[o.id] = o.status;
      if (entPrev && entPrev[o.id] && entPrev[o.id] !== 'entregado' && o.status === 'entregado' && entPend.indexOf(o.id) < 0) entPend.push(o.id);
    });
    entPrev = mid ? now2 : null;
    if (!entPend.length || parse().parts[0] !== 'rest') return;
    var ids = entPend; entPend = [];
    beepCaja();
    bigAlert(ids.length > 1 ? ids.length + ' pedidos entregados' : 'Pedido #' + ids[0] + ' entregado', '¡Listo! Pedido terminado.', 'si');
  }
  // «Cha-ching»: campanita de caja registradora y monedas, hecho con Web Audio (sin archivo).
  function beepCaja() {
    try {
      var c = audioCtx(); if (!c) return;
      var out = c.createDynamicsCompressor(), mg = c.createGain(); out.threshold.value = -14; out.ratio.value = 12; mg.gain.value = 0.7; out.connect(mg); mg.connect(c.destination);
      var bell = function (t, f, vol, dur) {
        [1, 2.76, 5.4, 8.9].forEach(function (k, i) {
          var o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * k; o.connect(g); g.connect(out);
          var v = vol / (i + 1);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (1 + i * 0.6));
          o.start(t); o.stop(t + dur + 0.05);
        });
      };
      var t0 = c.currentTime + 0.02;
      // «cha»: golpe corto del cajón
      var n = c.createBufferSource(), b = c.createBuffer(1, Math.floor(c.sampleRate * 0.08), c.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500; var ng = c.createGain(); ng.gain.value = 0.6;
      n.buffer = b; n.connect(hp); hp.connect(ng); ng.connect(out); n.start(t0);
      // «ching»: campana de la caja
      bell(t0 + 0.09, 1568, 0.55, 1.2); bell(t0 + 0.09, 2093, 0.4, 1.0);
      // monedas que caen
      [0.32, 0.41, 0.48, 0.56, 0.62, 0.70].forEach(function (dt, j) { bell(t0 + dt, 2600 + (j % 3) * 420 + Math.random() * 150, 0.18, 0.22); });
    } catch (e) {}
    try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {}
  }
  // Cliente: el negocio aceptó mi pedido = sonido + aviso verde, una vez por pedido (persona, 15-12).
  // Funciona en línea y en el demo (mismo celular). Solo cuenta un cambio de «recibido» a aceptado que vimos pasar
  // (no suena al abrir la app). Si en ese momento estás en el panel del negocio, suena cuando vuelves a la parte del cliente.
  var acepPrev = null, acepPend = [];
  function avisoAceptado() {
    var now2 = {}, ACEP = ['preparando', 'listo', 'en_camino', 'entregado'];
    (S.orders || []).forEach(function (o) {
      if (!o.mine) return; now2[o.id] = o.status;
      if (acepPrev && acepPrev[o.id] === 'recibido' && ACEP.indexOf(o.status) >= 0 && acepPend.indexOf(o.id) < 0) acepPend.push(o.id);
    });
    acepPrev = now2;
    var zona = parse().parts[0];
    if (!acepPend.length || zona === 'rest' || zona === 'dom' || zona === 'admin') return;
    var o = S.orders.filter(function (x) { return x.id === acepPend[acepPend.length - 1]; })[0]; acepPend = [];
    if (!o) return;
    var rr = R(o.restId);
    beep('ok'); setTimeout(function () { beep('ok'); }, 700);
    bigAlert('¡' + (rr ? rr.short || rr.name : 'El negocio') + ' aceptó tu pedido!', 'Ya lo están preparando.', 'si');
  }
  function render() {
    ui.pendingRender = false;
    try { avisoAceptado(); } catch (e) {}
    try { avisoAgregado(); } catch (e) {}
    try { avisoEntregado(); } catch (e) {}
    var rt = parse();
    var key = location.hash;
    var same = key === ui.lastRoute;
    var y = window.scrollY;
    var active = document.activeElement && document.activeElement.id;
    // Si una pantalla falla, no queda en blanco (parecía que la app se cerraba): mostramos cómo seguir.
    var html; try { html = view(rt); } catch (e) {
      console.error('render', e);
      html = '<div class="screen"><div class="empty" style="padding-top:80px"><div class="t-h2">Algo no cargó bien</div><div class="small muted mt8">Tu sesión sigue abierta. Vuelve a intentarlo.</div>' +
        '<button class="btn btn-primary mt16" onclick="location.reload()">Volver a cargar</button><div class="mt12"><a class="link" href="#/' + (S.role === 'rest' && S.restId ? 'rest' : '') + '">Ir al inicio</a></div></div></div>';
    }
    // Computador: las subpantallas del negocio (elegir domiciliario, cifras, reseñas…) mantienen el menú lateral. En el celular no se ve.
    if (rt.parts[0] === 'rest' && S.restId && S.role !== 'cliente' && html.indexOf('class="tabbar') < 0 && ['registro', 'login', 'clave'].indexOf(rt.parts[1]) < 0) {
      try { var tb = tabs('rest', { mes: 'fact', qr: 'negocio', bolsa: 'riders' }[rt.parts[1]] || 'pedidos'); html += tb.slice(tb.indexOf('<nav')).replace('class="tabbar ', 'class="tabbar tb-desk '); } catch (e) {}
    }
    document.getElementById('app').innerHTML = html;
    document.getElementById('app').classList.toggle('alert-on', !!document.getElementById('newAlert'));
    var nav = document.querySelector('#app .tabbar'), nk = nav ? (nav.className.match(/tb-(?!desk)(\w+)/) || [])[1] || 'x' : '';
    document.body.className = document.body.className.replace(/\bnav-\w+\b/g, '').trim();
    if (nk) document.body.classList.add('nav-' + nk);
    document.body.setAttribute('data-pg', rt.parts[0] || 'inicio');
    if (rt.parts[0] === 'rest' && (rt.parts[1] === 'menu' || rt.parts[1] === 'negocio') && ui.rm && !ui.busy && R(S.restId) && rmDirty(R(S.restId), ui.rm)) autoSave();
    if (same) window.scrollTo(0, y); else { window.scrollTo(0, 0); sheet(null); }
    ui.lastRoute = key;
    if (ONLINE) keepAwake(rt.parts[0] === 'rest' && !!S.restId);
    flashUpd();
    if (!same && rt.parts[0] === 'r' && rt.query.cat && catRe(rt.query.cat)) jumpToCat(R(rt.parts[1]), rt.query.cat);
    if (document.getElementById('secTabs')) { secMark.last = -1; window.dispatchEvent(new Event('scroll')); }
    if (rt.parts[0] === 'promo' && !rt.parts[1]) drawQR();
    if (rt.parts[0] === 'rest' && rt.parts[1] === 'qr') drawRestQR();
    if (rt.parts[0] === 'kit') drawKit(rt.parts[1]);
    if (rt.parts[0] === 'wa') { setTimeout(function () { window.scrollTo(0, document.body.scrollHeight); }, 30); }
    if (rt.parts[0] === 'buscar' && !same) { var q = document.getElementById('q'); if (q && !('ontouchstart' in window)) q.focus(); }
    if (same && active) { var el = document.getElementById(active); if (el && el.tagName === 'INPUT' && el.type !== 'file') { el.focus(); try { var v = el.value.length; el.setSelectionRange(v, v); } catch (e) {} } }
  }

  // ---------- QR ----------
  function makeQR(text) {
    var q = qrcode(0, 'H'); q.addData(text); q.make(); return q;
  }
  function drawQR() {
    var c = document.getElementById('qr'); if (!c || typeof qrcode === 'undefined') return;
    var q = makeQR(promoLink(S.promo.restId)), n = q.getModuleCount();
    var scale = 4, size = n * scale, pad = 0;
    c.width = size; c.height = size;
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.fillStyle = '#1A1A1A';
    for (var r = 0; r < n; r++) for (var cc = 0; cc < n; cc++) if (q.isDark(r, cc)) x.fillRect(pad + cc * scale, pad + r * scale, scale, scale);
  }
  function downloadQR() {
    var pr = R(S.promo.restId), q = makeQR(promoLink(pr.id)), n = q.getModuleCount();
    var W = 1000, H = 1300, cell = Math.floor(760 / n), qs = cell * n, ox = (W - qs) / 2, oy = 230;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.fillStyle = '#FAF8F5'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#FF6B2C'; x.fillRect(0, 0, W, 16);
    x.fillStyle = '#1A1A1A'; x.textAlign = 'center';
    x.font = '700 64px Poppins, sans-serif'; x.fillText('Pide aquí', W / 2, 110);
    x.font = '600 40px Inter, sans-serif'; x.fillStyle = '#6B6B6B'; x.fillText(pr.name, W / 2, 170);
    x.fillStyle = '#fff'; x.fillRect(ox - 30, oy - 30, qs + 60, qs + 60);
    x.fillStyle = '#1A1A1A';
    for (var r = 0; r < n; r++) for (var cc = 0; cc < n; cc++) if (q.isDark(r, cc)) x.fillRect(ox + cc * cell, oy + r * cell, cell, cell);
    var img = new Image();
    img.onload = function () {
      var L = 150; x.fillStyle = '#fff'; x.fillRect(W / 2 - L / 2 - 10, oy + qs / 2 - L / 2 - 10, L + 20, L + 20);
      x.drawImage(img, W / 2 - L / 2, oy + qs / 2 - L / 2, L, L); finish();
    };
    img.onerror = finish;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(logo(48, 'icon').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
    function finish() {
      x.fillStyle = '#1F4D3A'; x.font = '700 44px Poppins, sans-serif'; x.fillText('Pido y Ido · Villanueva', W / 2, oy + qs + 110);
      x.fillStyle = '#6B6B6B'; x.font = '500 30px Inter, sans-serif'; x.fillText('Escanea con la cámara del celular', W / 2, oy + qs + 160);
      var a = document.createElement('a'); a.download = 'qr-' + pr.id + '.png'; a.href = c.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove();
      toast('QR descargado');
    }
  }

  // ---------- Mi código QR (restaurante) ----------
  // Cada negocio tiene su propio QR que abre directo su menú (#/r/<id>). src= dice de qué material vino el pedido.
  function restLink(r, src) { return webBase() + '#/r/' + r.id + (src ? '?src=' + src : ''); }
  var RQ_KINDS = {
    mesa: { t: 'Habladero para las mesas', s: 'Tamaño A6 (10,5 × 14,8 cm). Para un portahabladores de acrílico.', icon: 'store' },
    pedido: { t: 'Tarjeta para cada pedido', s: '10,5 × 7,4 cm. Métala en la bolsa de cada domicilio que ya hace.', icon: 'receipt' },
    sticker: { t: 'Sticker redondo', s: '8 cm. Para la puerta, la caja o la bolsa.', icon: 'qr' }
  };
  function scrRestQr() {
    var r = R(S.restId);
    var link = restLink(r), pretty = link.replace(/^https?:\/\//, '');
    return '<div class="screen">' + topbar('Mi código QR', '/rest', esc(r.name)) +
      '<div class="muted">Quien escanee este código llega directo a ' + (isShop(r) ? 'su tienda' : 'su menú') + ' en Pido y Ido. Es solo suyo.</div>' +
      '<div class="qr-card mt16"><div class="qr-wrap"><canvas id="rqr" width="210" height="210"></canvas><div class="qr-logo">' + logo(40, 'icon') + '</div></div><div class="t-h3 mt12">' + esc(r.name) + '</div>' +
      '<div class="linkbox"><span>' + esc(pretty) + '</span><button class="btn btn-soft btn-sm" style="height:38px" data-a="rqCopy">' + ic('copy', 16) + ' Copiar</button></div>' +
      '<a class="small muted" href="' + esc('#/r/' + r.id) + '" style="text-decoration:underline">Ver cómo lo ven sus clientes</a></div>' +
      '<div class="t-h3 mt24">¿Se le acabó el material?</div><div class="small muted mt4">Pido y Ido le entrega su material impreso. Si necesita más, descárguelo aquí y llévelo a cualquier papelería para imprimirlo en el tamaño indicado.</div>' +
      Object.keys(RQ_KINDS).map(function (k) {
        var d = RQ_KINDS[k];
        return '<button class="card flat row mt8" style="gap:12px;width:100%;text-align:left;padding:14px" data-a="rqDl" data-v="' + k + '"><span class="pi">' + ic(d.icon, 20) + '</span><span class="grow"><span class="b" style="display:block">' + d.t + '</span><span class="small muted">' + d.s + '</span></span>' + ic('download', 20) + '</button>';
      }).join('') +
      '<a class="btn btn-primary btn-block mt20" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Ya nos puede pedir a domicilio por Pido y Ido 🛵 ' + r.name + ': ' + restLink(r, 'wa')) + '">' + ic('share', 20) + ' Compartir por WhatsApp</a>' +
      '<div class="xs muted mt8" style="text-align:center">Para sus estados de WhatsApp, su Facebook y sus clientes.</div></div>';
  }
  function drawRestQR() {
    var c = document.getElementById('rqr'); if (!c || typeof qrcode === 'undefined') return;
    var q = makeQR(restLink(R(S.restId))), n = q.getModuleCount(), scale = 4, size = n * scale;
    c.width = size; c.height = size;
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.fillStyle = '#1F4D3A';
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(j * scale, i * scale, scale, scale);
  }
  // Dibuja la pieza para imprimir (300 dpi) y la entrega como imagen.
  function rqMake(kind) {
    var r = R(S.restId), G = '#1F4D3A', O = '#FF6B2C', BG = '#FAF8F5';
    var M = { mesa: [1240, 1748], pedido: [1240, 874], sticker: [945, 945] }[kind];
    var W = M[0], H = M[1], c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    function rr(px, py, w, h, rad) { x.beginPath(); x.moveTo(px + rad, py); x.arcTo(px + w, py, px + w, py + h, rad); x.arcTo(px + w, py + h, px, py + h, rad); x.arcTo(px, py + h, px, py, rad); x.arcTo(px, py, px + w, py, rad); x.closePath(); }
    function qr(text, px, py, size, col) {
      var q = makeQR(text), n = q.getModuleCount(), cell = Math.floor(size / n), off = Math.floor((size - cell * n) / 2);
      x.fillStyle = '#fff'; x.fillRect(px, py, size, size); x.fillStyle = col || G;
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(px + off + j * cell, py + off + i * cell, cell, cell);
    }
    function font(w, s, fam) { x.font = w + ' ' + s + 'px ' + (fam === 'i' ? 'Inter, Arial, sans-serif' : 'Poppins, Arial, sans-serif'); }
    function fit(t, w, s, fam, maxW) { font(w, s, fam); while (x.measureText(t).width > maxW && s > 10) { s -= 2; font(w, s, fam); } return s; }
    function wrap(t, maxW) {
      var words = String(t).split(/\s+/), lines = [], cur = '';
      words.forEach(function (wd) { var tr = cur ? cur + ' ' + wd : wd; if (x.measureText(tr).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = tr; });
      if (cur) lines.push(cur); return lines;
    }
    var icon = logo(100, 'icon').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    var light = icon.replace('stroke="#fff"', 'stroke="#1F4D3A"').replace('rx="24" fill="#1F4D3A"', 'rx="24" fill="#fff"');
    function img(svg) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }); }
    var fonts = document.fonts && document.fonts.load ? Promise.all(['700 40px Poppins', '600 40px Poppins', '500 40px Inter', '600 40px Inter'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    return Promise.all([fonts, img(light), img(icon)]).then(function (res) {
      var LI = res[1], DI = res[2];
      function brand(px, py, size, onDark) { var im = onDark ? LI : DI; if (im) x.drawImage(im, px, py, size, size); font('600', Math.round(size * 0.62)); x.fillStyle = onDark ? '#fff' : G; x.textAlign = 'left'; x.fillText('Pido y Ido', px + size * 1.22, py + size * 0.76); }
      if (kind === 'mesa') {
        x.fillStyle = BG; x.fillRect(0, 0, W, H);
        x.fillStyle = O; x.fillRect(0, 0, W, 820);
        x.fillStyle = 'rgba(255,255,255,.10)'; x.beginPath(); x.arc(W - 60, 80, 300, 0, 7); x.fill();
        brand(110, 100, 92, true);
        var hs = fit('Pídalo también', '700', 116, 'p', W - 220); x.textAlign = 'left';
        x.fillStyle = '#fff'; x.fillText('¿Le gusta?', 110, 390); x.fillText('Pídalo también', 110, 390 + hs * 1.02);
        x.fillStyle = G; x.fillText('para la casa.', 110, 390 + hs * 2.04);
        x.save(); x.shadowColor = 'rgba(31,77,58,.18)'; x.shadowBlur = 50; x.shadowOffsetY = 16; x.fillStyle = '#fff'; rr(110, 720, W - 220, 920, 56); x.fill(); x.restore();
        var qs = 560, qx = (W - qs) / 2, qy = 790;
        x.strokeStyle = O; x.lineWidth = 10; rr(qx - 34, qy - 34, qs + 68, qs + 68, 40); x.stroke();
        qr(restLink(r, 'mesa'), qx, qy, qs);
        x.textAlign = 'center'; font('600', 34, 'i'); x.fillStyle = O; x.fillText('ESCANEE CON LA CÁMARA', W / 2, qy + qs + 100);
        var ns = fit('Pida de ' + r.name, '600', 54, 'p', W - 300); x.fillStyle = G; x.fillText('Pida de ' + r.name, W / 2, qy + qs + 100 + ns + 18);
        font('500', 40, 'i'); x.fillStyle = '#444'; x.fillText('a domicilio, desde su celular', W / 2, qy + qs + 100 + ns + 80);
        font('500', 32, 'i'); x.fillStyle = '#666'; x.fillText('Sin descargar nada · Pague al recibir', W / 2, H - 50);
      } else if (kind === 'pedido') {
        x.fillStyle = G; x.fillRect(0, 0, W, H);
        x.fillStyle = '#24543F'; x.beginPath(); x.arc(W - 120, H + 60, 420, 0, 7); x.fill();
        brand(90, 80, 72, true);
        font('700', 82); x.textAlign = 'left';
        x.fillStyle = '#fff'; x.fillText('¿Le gustó?', 90, 290); x.fillStyle = O; x.fillText('La próxima,', 90, 382); x.fillStyle = '#fff'; x.fillText('pídalo aquí.', 90, 474);
        font('500', 34, 'i'); x.fillStyle = '#DCE8E1';
        wrap(r.name + ' a domicilio, desde su celular. Pague al recibir.', 600).slice(0, 3).forEach(function (l, i) { x.fillText(l, 90, 580 + i * 46); });
        font('600', 38); x.fillStyle = O; x.fillText(NATIVE ? 'pidoyido.co' : (location.host || 'pidoyido.co'), 90, H - 80);
        x.fillStyle = '#fff'; rr(W - 90 - 430, 140, 430, 430, 30); x.fill();
        qr(restLink(r, 'pedido'), W - 90 - 430 + 25, 165, 380);
        x.textAlign = 'center'; font('600', 34); x.fillStyle = O; x.fillText('Escanee y pida', W - 90 - 215, 640);
      } else {
        x.fillStyle = O; x.beginPath(); x.arc(W / 2, H / 2, W / 2, 0, 7); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, H / 2, 345, 0, 7); x.fill();
        x.textAlign = 'center'; font('700', 46); x.fillStyle = '#fff'; x.fillText('PIDA A DOMICILIO', W / 2, 98);
        font('600', 30, 'i'); x.fillText('efectivo · Nequi · Daviplata', W / 2, H - 52);
        font('700', 50); x.fillStyle = G; x.fillText('Escanee y pida', W / 2, 250);
        qr(restLink(r, 'sticker'), (W - 360) / 2, 290, 360);
        fit(r.name, '600', 40, 'p', 480); x.fillStyle = G; x.fillText(r.name, W / 2, 712);
        if (DI) x.drawImage(DI, W / 2 - 30, 740, 60, 60);
      }
      return c;
    });
  }
  // Pone 300 dpi dentro del PNG (bloque pHYs) para que la papelería lo imprima en su tamaño real (8 cm, A6...).
  function png300(b) {
    return b.arrayBuffer().then(function (buf) {
      var u = new Uint8Array(buf), ppm = 11811, ch = new Uint8Array(21), dv = new DataView(ch.buffer);
      dv.setUint32(0, 9); ch.set([112, 72, 89, 115], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); ch[16] = 1;
      var crc = -1; for (var i = 4; i < 17; i++) { crc ^= ch[i]; for (var k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1)); }
      dv.setUint32(17, (crc ^ -1) >>> 0);
      var at = 33; // firma (8) + IHDR (25)
      return new Blob([u.slice(0, at), ch, u.slice(at)], { type: 'image/png' });
    }).catch(function () { return b; });
  }
  function rqDeliver(c, name) {
    c.toBlob(function (b0) {
      if (!b0) return toast('No se pudo crear la imagen');
      png300(b0).then(function (b) { rqGive(b, name); });
    }, 'image/png');
  }
  function rqGive(b, name) {
    (function () {
      var f = null; try { f = new File([b], name, { type: 'image/png' }); } catch (e) {}
      if (f && navigator.canShare && navigator.canShare({ files: [f] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
        navigator.share({ files: [f], title: name }).catch(function () {});
        return;
      }
      var u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000); toast('Imagen descargada');
    })();
  }

  // ---------- Kit para redes (Instagram, Facebook, estado, póster) ----------
  // Cada negocio nuevo recibe imágenes listas para publicar: se dibujan aquí en el celular (canvas), sin servidor.
  // El enlace pidoyido.co/#/kit/<id> va en el WhatsApp de «ya estás activo». Toma el nombre, foto, logo y pagos de ese momento.
  var KIT = {
    post: { t: 'Publicación', s: 'Instagram y Facebook · cuadrada', W: 1080, H: 1080, out: 1, file: 'publicacion' },
    story: { t: 'Historia y estado', s: 'Instagram, Facebook y estado de WhatsApp', W: 1080, H: 1920, out: 1, file: 'historia' },
    fb: { t: 'Facebook horizontal', s: 'Para tu página o grupos del municipio', W: 1200, H: 630, out: 1, file: 'facebook' },
    poster: { t: 'Póster A4', s: 'PDF para imprimir en cualquier papelería', W: 1240, H: 1754, out: 2, file: 'poster-a4' }
  };
  var kitCache = {}, kitShow = {}; // kitShow: última imagen lista por negocio y pieza, para que cualquier redibujo la muestre.
  function kitKey(r, k) { return [k, r.id, r.name, r.img || '', String(r.logo || '').length + String(r.logo || '').slice(-24), kitPayTxt(r), r.kind].join('|'); }
  function kitLink(r, src) { return 'https://pidoyido.co/#/r/' + r.id + (src ? '?src=' + src : ''); }
  function kitPayTxt(r) {
    var m = (Array.isArray(r.pagos) || r.nequi) ? payOpts(r) : [], n = m.map(function (k) { return k === 'davi' ? 'Daviplata' : 'Nequi'; });
    return 'Efectivo al recibir' + (n.length ? ', o ' + n.join(' y ') + ' al pedir' : '');
  }
  function kitCaption(r) {
    var t = townOf(r), tag = String(t).normalize('NFD').replace(/[̀-ͯ\s]/g, '');
    return '¡Ya estamos en Pido y Ido! 🛵\n\nAhora puedes pedir ' + (isShop(r) ? 'a ' : 'de ') + r.name + ' a domicilio desde tu celular, sin descargar nada.\n' +
      '💵 ' + kitPayTxt(r) + '.\n\nPide aquí 👉 ' + kitLink(r, 'redes') + '\n\n#' + tag + ' #PidoYIdo #Domicilios' + tag;
  }
  function kitImg(src, cors) {
    return new Promise(function (ok) {
      if (!src) return ok(null);
      var i = new Image(); if (cors) i.crossOrigin = 'anonymous';
      i.onload = function () { ok(i); }; i.onerror = function () { ok(null); };
      i.src = src;
    });
  }
  // Foto o logo del negocio. Con su propia dirección (?kit) para que el navegador la pida con permiso de usarla en el dibujo.
  function kitPhoto(src, w) {
    if (!src) return Promise.resolve(null);
    src = imgSrc(src, w);
    if (/^data:/.test(src)) return kitImg(src, false);
    return kitImg(src + (src.indexOf('?') >= 0 ? '&' : '?') + 'kit=1', true);
  }
  // Solo la foto propia del negocio. Una foto de ejemplo (PHOTOS) no sirve para su publicación: ahí salen Pido e Ido.
  function kitOwnImg(r) { var u = r.img; if (!u || (ONLINE && PHOTOS.some(function (p) { return p[1] === u; }))) return ''; return u; }
  function kitMake(r, kind, scale) {
    var K = KIT[kind], s = scale || 1, W = K.W, H = K.H, G = '#1F4D3A', O = '#FF6B2C', BG = '#FAF8F5', INK = '#1A1A1A';
    var c = document.createElement('canvas'); c.width = Math.round(W * s); c.height = Math.round(H * s);
    var x = c.getContext('2d'); x.scale(s, s);
    function rr(px, py, w, h, rad) { x.beginPath(); x.moveTo(px + rad, py); x.arcTo(px + w, py, px + w, py + h, rad); x.arcTo(px + w, py + h, px, py + h, rad); x.arcTo(px, py + h, px, py, rad); x.arcTo(px, py, px + w, py, rad); x.closePath(); }
    function font(w, sz, fam) { x.font = w + ' ' + sz + 'px ' + (fam === 'i' ? 'Inter, Arial, sans-serif' : 'Poppins, Arial, sans-serif'); }
    function wrap(t, maxW) {
      var words = String(t).split(/\s+/), lines = [], cur = '';
      words.forEach(function (wd) { var tr = cur ? cur + ' ' + wd : wd; if (x.measureText(tr).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = tr; });
      if (cur) lines.push(cur); return lines;
    }
    // Texto en máximo `max` líneas: baja la letra hasta que quepa. Devuelve [líneas, tamaño].
    function fitLines(t, w, sz, fam, maxW, max) {
      for (; sz > 14; sz -= 2) { font(w, sz, fam); var L = wrap(t, maxW); if (L.length <= max && L.every(function (l) { return x.measureText(l).width <= maxW; })) return [L, sz]; }
      font(w, sz, fam); return [wrap(t, maxW).slice(0, max), sz];
    }
    function text(lines, px, py, lh) { lines.forEach(function (l, i) { x.fillText(l, px, py + i * lh); }); return py + (lines.length - 1) * lh; }
    function qr(text, px, py, size, col) {
      var q = makeQR(text), n = q.getModuleCount(), cell = size / n;
      x.fillStyle = '#fff'; x.fillRect(px, py, size, size); x.fillStyle = col || G;
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(px + j * cell, py + i * cell, cell + 0.6, cell + 0.6);
    }
    var MASK = null; // Pido e Ido: cuando el negocio todavía no tiene foto, ellos llenan el espacio.
    function photoIn(im, px, py, w, h, rad) {
      x.save(); rr(px, py, w, h, rad || 0); x.clip();
      if (im) { var k = Math.max(w / im.width, h / im.height), iw = im.width * k, ih = im.height * k; x.drawImage(im, px + (w - iw) / 2, py + (h - ih) / 2, iw, ih); }
      else { var g = x.createLinearGradient(px, py, px + w, py + h); g.addColorStop(0, '#FFB38A'); g.addColorStop(1, O); x.fillStyle = g; x.fillRect(px, py, w, h);
        x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.arc(px + w * .85, py + h * .2, h * .5, 0, 7); x.fill(); x.beginPath(); x.arc(px + w * .1, py + h, h * .45, 0, 7); x.fill();
        if (MASK) { var mw = Math.min(w * .72, h * .78 * 900 / 590), mh = mw * 590 / 900; x.drawImage(MASK, px + (w - mw) / 2, py + (h - mh) / 2 - h * .04, mw, mh); } }
      x.restore();
    }
    function initials(n) { return String(n).replace(/[^\wÁÉÍÓÚÑáéíóúñ ]/g, '').split(/\s+/).filter(function (w) { return w.length > 2 || /^[A-ZÁÉÍÓÚÑ]/.test(w); }).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || 'P'; }
    function logoAt(im, cx, cy, rad) {
      x.save(); x.shadowColor = 'rgba(0,0,0,.22)'; x.shadowBlur = rad * .35; x.shadowOffsetY = rad * .08;
      x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill(); x.restore();
      var ir = rad * .9; x.save(); x.beginPath(); x.arc(cx, cy, ir, 0, 7); x.clip();
      if (im) { var k = Math.max(2 * ir / im.width, 2 * ir / im.height); x.drawImage(im, cx - im.width * k / 2, cy - im.height * k / 2, im.width * k, im.height * k); }
      else { x.fillStyle = G; x.fillRect(cx - ir, cy - ir, 2 * ir, 2 * ir); x.fillStyle = '#fff'; x.textAlign = 'center'; font('700', ir * .8); x.fillText(initials(r.name), cx, cy + ir * .28); }
      x.restore();
    }
    function pill(t, px, py, sz, bg, fg, align) {
      font('700', sz); var w = x.measureText(t).width + sz * 1.3, h = sz * 1.9; if (align === 'center') px -= w / 2;
      x.fillStyle = bg; rr(px, py, w, h, h / 2); x.fill(); x.fillStyle = fg; x.textAlign = 'left'; x.fillText(t, px + sz * .65, py + h * .66);
    }
    function blob(cx, cy, rad, col) { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill(); }
    var icon = logo(100, 'icon').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    var light = icon.replace('stroke="#fff"', 'stroke="#1F4D3A"').replace('rx="24" fill="#1F4D3A"', 'rx="24" fill="#fff"');
    function svgImg(svg) { return kitImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), false); }
    var fonts = document.fonts && document.fonts.load ? Promise.all(['700 40px Poppins', '600 40px Poppins', '500 40px Inter', '600 40px Inter', '700 40px Inter'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    var pw = kind === 'fb' ? 700 : 1000;
    return Promise.all([fonts, svgImg(light), svgImg(icon), kitPhoto(kitOwnImg(r), pw), kitPhoto(r.logo, 300), kitImg(BASE + 'img/pido-y-ido.svg', false)]).then(function (res) {
      var LI = res[1], DI = res[2], PH = res[3], LG = res[4], MAS = res[5]; MASK = MAS;
      function brand(px, py, size, onDark, align) {
        font('600', Math.round(size * .62)); var tw = x.measureText('Pido y Ido').width, tot = size * 1.22 + tw;
        if (align === 'center') px -= tot / 2; else if (align === 'right') px -= tot;
        var im = onDark ? LI : DI; if (im) x.drawImage(im, px, py, size, size);
        x.textAlign = 'left'; x.fillStyle = onDark ? '#fff' : G; x.fillText('Pido', px + size * 1.22, py + size * .76);
        var a = x.measureText('Pido ').width; x.fillStyle = onDark ? '#FFD9C7' : O; x.fillText('y', px + size * 1.22 + a, py + size * .76);
        var b = x.measureText('y ').width; x.fillStyle = onDark ? '#fff' : G; x.fillText('Ido', px + size * 1.22 + a + b, py + size * .76);
      }
      function mascots(px, py, w) { if (MAS) x.drawImage(MAS, px, py, w, w * 590 / 900); }
      var pay = kitPayTxt(r), sub = isShop(r) ? 'Haz tu pedido a domicilio desde tu celular' : 'Pídenos a domicilio desde tu celular';
      x.textBaseline = 'alphabetic';
      if (kind === 'post') {
        x.fillStyle = BG; x.fillRect(0, 0, W, H);
        photoIn(PH, 0, 0, W, 600);
        var g = x.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 220);
        pill('¡NUEVO EN PIDO Y IDO!', 56, 52, 34, O, '#fff');
        logoAt(LG, 160, 600, 100);
        var nm = fitLines(r.name, '700', 66, 'p', 640, 2); x.fillStyle = G; x.textAlign = 'left';
        var y = text(nm[0], 60, 770, nm[1] * 1.06);
        font('600', 32, 'i'); x.fillStyle = INK; x.fillText(sub, 60, y + 58);
        var pl = fitLines(pay, '500', 26, 'i', 640, 1); x.fillStyle = '#6B6B6B'; x.fillText(pl[0][0], 60, y + 104);
        x.save(); x.shadowColor = 'rgba(31,77,58,.18)'; x.shadowBlur = 30; x.shadowOffsetY = 8; x.fillStyle = '#fff'; rr(762, 640, 262, 300, 28); x.fill(); x.restore();
        qr(kitLink(r, 'ig'), 788, 664, 210);
        x.textAlign = 'center'; font('700', 26); x.fillStyle = O; x.fillText('Escanea y pide', 893, 912);
        x.fillStyle = G; x.fillRect(0, 980, W, 100);
        brand(56, 1003, 54, true);
        x.textAlign = 'right'; font('600', 34); x.fillStyle = O; x.fillText('pidoyido.co', W - 56, 1043);
      } else if (kind === 'story') {
        x.fillStyle = BG; x.fillRect(0, 0, W, H);
        x.fillStyle = O; x.fillRect(0, 0, W, 900);
        blob(W - 40, 120, 300, 'rgba(255,255,255,.12)'); blob(60, 860, 220, 'rgba(255,255,255,.10)');
        brand(W / 2, 200, 78, true, 'center');
        x.textAlign = 'center'; font('700', 92); x.fillStyle = '#fff'; x.fillText('¡Ya estamos en', W / 2, 420); x.fillText('Pido y Ido!', W / 2, 520);
        x.save(); x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 50; x.shadowOffsetY = 16; x.fillStyle = '#fff'; rr(80, 600, W - 160, 640, 48); x.fill(); x.restore();
        photoIn(PH, 96, 616, W - 192, 608, 36);
        logoAt(LG, W / 2, 1240, 116);
        var ns = fitLines(r.name, '700', 76, 'p', W - 160, 2); x.textAlign = 'center'; x.fillStyle = G;
        var y2 = text(ns[0], W / 2, 1440, ns[1] * 1.06);
        font('600', 38, 'i'); x.fillStyle = INK; x.fillText(sub, W / 2, y2 + 66);
        var by = y2 + 110;
        x.save(); x.shadowColor = 'rgba(31,77,58,.16)'; x.shadowBlur = 30; x.shadowOffsetY = 8; x.fillStyle = '#fff'; rr(150, by, W - 300, 230, 32); x.fill(); x.restore();
        qr(kitLink(r, 'historia'), 176, by + 22, 186);
        x.textAlign = 'left'; font('700', 38); x.fillStyle = O; x.fillText('Escanea y pide', 392, by + 92);
        font('600', 32, 'i'); x.fillStyle = G; x.fillText('o entra a pidoyido.co', 392, by + 140);
        font('500', 24, 'i'); x.fillStyle = '#6B6B6B'; var pl2 = fitLines(pay, '500', 24, 'i', 520, 2); text(pl2[0], 392, by + 182, 30);
      } else if (kind === 'fb') {
        x.fillStyle = BG; x.fillRect(0, 0, W, H);
        photoIn(PH, 0, 0, 560, H);
        blob(W + 20, -30, 220, 'rgba(255,107,44,.10)');
        logoAt(LG, 560, 120, 78);
        pill('¡NUEVO EN PIDO Y IDO!', 680, 64, 24, O, '#fff');
        var nf = fitLines(r.name, '700', 58, 'p', 470, 2); x.textAlign = 'left'; x.fillStyle = G;
        var y3 = text(nf[0], 680, 200, nf[1] * 1.06);
        font('600', 28, 'i'); x.fillStyle = INK; x.fillText('Ya nos puedes pedir', 680, y3 + 54); x.fillText('a domicilio por Pido y Ido', 680, y3 + 90);
        var pl3 = fitLines(pay, '500', 21, 'i', 300, 2); x.fillStyle = '#6B6B6B'; text(pl3[0], 680, y3 + 136, 28);
        x.save(); x.shadowColor = 'rgba(31,77,58,.16)'; x.shadowBlur = 24; x.shadowOffsetY = 6; x.fillStyle = '#fff'; rr(988, 364, 176, 220, 22); x.fill(); x.restore();
        qr(kitLink(r, 'fb'), 1001, 377, 150);
        x.textAlign = 'center'; font('700', 20); x.fillStyle = O; x.fillText('Escanea y pide', 1076, 562);
        brand(680, 540, 44, false);
      } else {
        x.fillStyle = BG; x.fillRect(0, 0, W, H);
        x.fillStyle = O; x.fillRect(0, 0, W, 760);
        blob(W - 60, 80, 320, 'rgba(255,255,255,.12)'); blob(40, 700, 200, 'rgba(255,255,255,.10)');
        brand(110, 90, 84, true);
        x.textAlign = 'left'; var hl = fitLines('¡Ya estamos en Pido y Ido!', '700', 96, 'p', 640, 2); x.fillStyle = '#fff'; text(hl[0], 110, 300, hl[1] * 1.04);
        mascots(760, 150, 440);
        x.save(); x.shadowColor = 'rgba(31,77,58,.22)'; x.shadowBlur = 60; x.shadowOffsetY = 18; x.fillStyle = '#fff'; rr(110, 470, W - 220, 470, 52); x.fill(); x.restore();
        photoIn(PH, 126, 486, W - 252, 438, 40);
        logoAt(LG, 250, 940, 120);
        var np = fitLines(r.name, '700', 76, 'p', W - 480, 2); x.textAlign = 'left'; x.fillStyle = G;
        var y4 = text(np[0], 400, 1030, np[1] * 1.06);
        font('600', 38, 'i'); x.fillStyle = INK; x.fillText(isShop(r) ? 'Ahora también a domicilio' : 'Ahora nos pides a domicilio', 400, y4 + 60);
        var qy = Math.max(1130, y4 + 90), QS = 360;
        x.save(); x.shadowColor = 'rgba(31,77,58,.16)'; x.shadowBlur = 40; x.shadowOffsetY = 10; x.fillStyle = '#fff'; rr(110, qy, QS, QS, 36); x.fill(); x.restore();
        x.strokeStyle = O; x.lineWidth = 8; rr(110, qy, QS, QS, 36); x.stroke();
        qr(kitLink(r, 'poster'), 145, qy + 35, QS - 70);
        var steps = ['Escanea el código con la cámara', isShop(r) ? 'Escribe o manda foto de tu lista' : 'Elige lo que se te antoja', 'Te lo llevamos a tu casa'];
        steps.forEach(function (st, i) {
          var sy = qy + 20 + i * 118; blob(570, sy + 36, 34, i === 2 ? G : O);
          x.textAlign = 'center'; font('700', 36); x.fillStyle = '#fff'; x.fillText(String(i + 1), 570, sy + 49);
          x.textAlign = 'left'; var sl = fitLines(st, '600', 34, 'i', 500, 2); x.fillStyle = INK; text(sl[0], 624, sl[0].length > 1 ? sy + 28 : sy + 48, 42);
        });
        var pl4 = fitLines(pay + '. Sin descargar nada.', '500', 28, 'i', W - 220, 1); x.textAlign = 'center'; x.fillStyle = '#6B6B6B'; x.fillText(pl4[0][0], W / 2, qy + QS + 52);
        x.fillStyle = G; x.fillRect(0, H - 110, W, 110);
        brand(110, H - 84, 58, true);
        x.textAlign = 'right'; font('600', 40); x.fillStyle = O; x.fillText('pidoyido.co', W - 110, H - 40);
      }
      return c;
    });
  }
  // PDF de una página A4 con la imagen JPEG del póster (para la papelería).
  function kitPdf(jpg, w, h) {
    var enc = function (s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
    var PW = 595.28, PH = 841.89, parts = [], len = 0, offs = [];
    function add(p) { if (typeof p === 'string') p = enc(p); parts.push(p); len += p.length; }
    function obj(n, body, stream) { offs[n] = len; add(n + ' 0 obj\n' + body + '\n'); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); }
    var cs = 'q ' + PW + ' 0 0 ' + PH + ' 0 0 cm /Im0 Do Q';
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    obj(4, '<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>', jpg);
    obj(5, '<< /Length ' + cs.length + ' >>', cs);
    var xr = len, t = 'xref\n0 6\n0000000000 65535 f \n';
    for (var i = 1; i <= 5; i++) t += ('000000000' + offs[i]).slice(-10) + ' 00000 n \n';
    add(t + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function kitSlug(r) { return String(r.name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || r.id; }
  function kitDownload(r, kind) {
    var K = KIT[kind];
    toast('Preparando la imagen…');
    kitMake(r, kind, K.out).then(function (c) {
      var name = 'pidoyido-' + kitSlug(r) + '-' + K.file;
      try { c.toDataURL(); } catch (e) { return toast('No se pudo usar tu foto. Intenta otra vez más tarde.'); }
      if (kind === 'poster') {
        c.toBlob(function (b) {
          if (!b) return toast('No se pudo crear el PDF');
          b.arrayBuffer().then(function (buf) {
            var pdf = kitPdf(new Uint8Array(buf), c.width, c.height), f = null;
            try { f = new File([pdf], name + '.pdf', { type: 'application/pdf' }); } catch (e) {}
            if (f && navigator.canShare && navigator.canShare({ files: [f] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) { navigator.share({ files: [f], title: name }).catch(function () {}); return; }
            var u = URL.createObjectURL(pdf), a = document.createElement('a'); a.href = u; a.download = name + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(u); }, 4000); toast('Póster descargado');
          });
        }, 'image/jpeg', 0.92);
        return;
      }
      c.toBlob(function (b) { if (!b) return toast('No se pudo crear la imagen'); rqGive(b, name + '.png'); }, 'image/png');
    });
  }
  function scrKit(id) {
    var r = R(id);
    if (ONLINE && !r.id) return ui.synced ? '<div class="screen">' + topbar('Kit para redes', '/inicio') + '<div class="empty">No encontramos este negocio.</div></div>' : scrLoading('Kit para redes');
    var mine = S.restId === r.id, cap = kitCaption(r);
    return '<div class="screen">' + topbar('Kit para redes', mine ? '/rest/negocio' : '/r/' + r.id, esc(r.name)) +
      '<div class="muted">Cuéntales a tus clientes que ya estás en Pido y Ido. Descarga estas imágenes y publícalas en tu Instagram, tu Facebook y tu estado de WhatsApp.</div>' +
      (mine && (!r.logo || !kitOwnImg(r)) ? '<a class="note soft mt12" style="display:block" href="#/rest/negocio/fotos">' + (!kitOwnImg(r) ? 'Todavía no tienes una foto tuya, por eso salen Pido e Ido. ' : '') + 'Sube ' + [!kitOwnImg(r) ? 'una foto de tu negocio o de tu plato estrella' : '', !r.logo ? 'tu logo' : ''].filter(Boolean).join(' y ') + ' en <b>Mi negocio › Fotos y logo</b> y aquí se actualiza solo. ' + ic('right', 14) + '</a>' : '') +
      '<div class="kit-grid mt16">' + Object.keys(KIT).map(function (k) {
        var d = KIT[k], src = kitShow[r.id + ':' + k] || '';
        return '<div class="card flat kit-it"><div class="kit-pv kit-' + k + '">' + (src ? '<img src="' + src + '" alt="' + esc(d.t) + '">' : '<span class="kit-wait">' + ic('fire', 22) + '</span>') + '</div>' +
          '<div class="b mt8">' + d.t + '</div><div class="xs muted">' + d.s + '</div>' +
          '<button class="btn btn-soft btn-sm btn-block mt8" data-a="kitDl" data-r="' + esc(r.id) + '" data-v="' + k + '">' + ic('download', 16) + (k === 'poster' ? ' Descargar PDF' : ' Descargar') + '</button></div>';
      }).join('') + '</div>' +
      '<div class="t-h3 mt24">Texto para tu publicación</div><div class="small muted mt4">Cópialo y pégalo debajo de la imagen.</div>' +
      '<div class="card flat mt8 kit-cap">' + esc(cap).replace(/\n/g, '<br>') + '</div>' +
      '<div class="row mt8" style="gap:8px"><button class="btn btn-outline grow" data-a="kitCopy" data-r="' + esc(r.id) + '">' + ic('copy', 18) + ' Copiar texto</button>' +
      '<a class="btn btn-primary grow" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(cap) + '">' + ic('share', 18) + ' WhatsApp</a></div>' +
      '<div class="xs muted mt12" style="text-align:center">Las imágenes usan tu nombre, foto y logo de hoy. Si los cambias, vuelve aquí y descárgalas otra vez.</div></div>';
  }
  function drawKit(id) {
    var r = R(id); if (!r || !r.id) return;
    Object.keys(KIT).forEach(function (k) {
      var key = kitKey(r, k); if (kitCache[key]) return;
      kitCache[key] = 'data:,';
      kitMake(r, k, k === 'poster' ? 0.4 : k === 'fb' ? 0.5 : 0.45).then(function (c) {
        try { kitCache[key] = kitShow[r.id + ':' + k] = c.toDataURL('image/jpeg', 0.85); } catch (e) { delete kitCache[key]; return; }
        var el = document.querySelector('.kit-pv.kit-' + k); if (el && parse().parts[0] === 'kit') el.innerHTML = '<img src="' + kitCache[key] + '" alt="">';
      });
    });
  }

  // ---------- Actions ----------
  // ================= Gemakken (026-gemakken.sql) =================
  // Fecha de hoy en Colombia, 'AAAA-MM-DD'.
  function hoyCo(t) { return new Date((t || now()) - CO_OFF).toISOString().slice(0, 10); }
  // Plato agotado hoy (el negocio lo apagó; mañana vuelve solo).
  function agotado(d) { return !!d && d.agotado === hoyCo(); }
  // «Hora pico» (antes «Estoy lleno»): pausa (sin pedidos un rato) o minutos de más en el tiempo de entrega.
  function enPausa(r) { return !!r && !!r.pausaHasta && r.pausaHasta > now(); }
  function extraMin(r) { return r && r.extraMin && r.extraHasta && r.extraHasta > now() ? r.extraMin : 0; }
  function etaDe(r) {
    var x = extraMin(r); if (!x) return r.eta;
    var m = String(r.eta || '').match(/(\d+)\D+(\d+)/);
    return m ? (+m[1] + x) + '–' + (+m[2] + x) + ' min' : r.eta;
  }
  // Tiempo para recoger que pone el negocio (Mi negocio > Domicilios y tiempos); «Hora pico» lo sube igual que el domicilio.
  function pickupDe(r) {
    var x = extraMin(r), m = String(r.pickup || '15 min').match(/(\d+)(?:\D+(\d+))?/);
    if (!m) return r.pickup || '15 min';
    var a = +m[1] + x, b = m[2] ? +m[2] + x : 0;
    return b ? a + '–' + b + ' min' : a + ' min';
  }
  function pickupMax(r) { var m = pickupDe(r).match(/(\d+)\D*(\d+)?/); return m ? +(m[2] || m[1]) : 15; }
  // Minutos que propone la tarjeta de aceptar: recoger = el tiempo del negocio; domicilio = 30.
  function etaElegida(o) { return ui.choose['eta' + o.id] || (o.mode === 'rec' ? pickupMax(R(o.restId)) : 30); }
  function cerradoHoy(r, t) { return !!r && (r.cerradoDias || []).indexOf(hoyCo(t)) >= 0; }
  // Promoción propia del negocio: {tipo: 'pct'|'monto'|'envio', valor, min, codigo, hasta}.
  function promoOn(r) { var p = r && r.promo; return !!p && ['pct', 'monto', 'envio'].indexOf(p.tipo) >= 0 && !isShop(r) && (!p.hasta || p.hasta >= hoyCo()); }
  function promoTxt(r, corto) {
    if (!promoOn(r)) return '';
    var p = r.promo, t = p.tipo === 'pct' ? p.valor + '% menos' : p.tipo === 'monto' ? fmt(p.valor) + ' menos' : 'Domicilio gratis';
    if (corto) return t;
    return t + (p.min ? ' en pedidos desde ' + fmt(p.min) : '') + (p.codigo ? ' con el código ' + String(p.codigo).toUpperCase() : '') + (p.hasta ? ' · hasta el ' + diaCorto(p.hasta) : '');
  }
  // Periodo sin comisión del negocio (restaurants.gratis_hasta, 027-gratis-hasta.sql). Demo: registro + 3 meses.
  function gratisHasta(r) {
    if (r && r.gratisHasta) return String(r.gratisHasta).slice(0, 10);
    var d = new Date((r && r.createdAt) || now()); d.setUTCMonth(d.getUTCMonth() + 3); return hoyCo(d.getTime());
  }
  function diasEntre(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }
  function gratisDias(r) { return Math.max(diasEntre(hoyCo(), gratisHasta(r)) + 1, 0); }
  function fechaLarga(ymd) { return diaCorto(ymd) + ' de ' + ymd.slice(0, 4); }
  function diaCorto(ymd) { var d = new Date(ymd + 'T12:00:00Z'); return d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()]; }
  function promoDesc(r, sub, fee) {
    if (!promoOn(r)) return 0;
    var p = r.promo;
    if (sub < (p.min || 0)) return 0;
    if (p.codigo && String(S.co.codigo || '').trim().toUpperCase() !== String(p.codigo).trim().toUpperCase()) return 0;
    return p.tipo === 'pct' ? Math.round(sub * Math.min(Math.max(+p.valor || 0, 0), 90) / 100) : p.tipo === 'monto' ? Math.min(+p.valor || 0, sub) : fee;
  }
  // Domicilio por barrio: r.zonas = [{n: 'La Esperanza', fee: 5000}]. Sin barrio elegido = precio normal.
  function zonaFee(r) {
    var z = S.cart.mode === 'dom' && S.co.zona && (r.zonas || []).filter(function (x) { return x.n === S.co.zona; })[0];
    return z ? +z.fee || 0 : null;
  }

  // ---------- Opciones obligatorias por plato: d.opts = [{t: 'Bebida', ch: [{n: 'Limonada', p: 0}, …]}] ----------
  // En el carrito cada combinación es una línea: clave 'idPlato~0.1'.
  function optsOf(d) { return d && Array.isArray(d.opts) ? d.opts.filter(function (g) { return g && Array.isArray(g.ch) && g.ch.length; }) : []; }
  // Clave: 'idPlato~opciones~adicionales~nota' (2026-12-15). Cada plato armado es su propia línea, con sus adicionales y su nota;
  // así el negocio sabe qué va en cada perro. Claves viejas ('id' o 'id~0.1') siguen sirviendo.
  function lineKey(id, sel, xs, n) {
    n = String(n || '').replace(/~/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120);
    var k = [id, (sel || []).join('.'), (xs || []).slice().sort().join('.'), n ? encodeURIComponent(n) : ''];
    while (k.length > 1 && !k[k.length - 1]) k.pop();
    return k.join('~');
  }
  function lineOf(r, key) {
    var k = String(key).split('~'), d = r.dishes.filter(function (x) { return x.id === k[0]; })[0];
    if (!d) return null;
    var g = optsOf(d), sel = k[1] ? k[1].split('.').map(Number) : [];
    if (g.length !== sel.length) return null;
    var price = +d.price, names = [], xs = [], n = '';
    for (var i = 0; i < g.length; i++) { var c = g[i].ch[sel[i]]; if (!c) return null; price += +c.p || 0; names.push(c.n); }
    var ids = k[2] ? k[2].split('.') : [];
    for (var j = 0; j < ids.length; j++) {
      var e = r.dishes.filter(function (x) { return x.id === ids[j]; })[0];
      if (!e) return null;
      price += +e.price || 0; xs.push({ id: e.id, n: e.name, p: +e.price || 0, off: agotado(e) });
    }
    try { n = k[3] ? decodeURIComponent(k[3]) : ''; } catch (er) { n = ''; }
    var b = d.name + (names.length ? ' (' + names.join(', ') + ')' : '');
    return { key: key, id: d.id, d: d, sel: sel, b: b, x: xs, n: n, name: b + xs.map(function (x) { return ' + ' + x.n; }).join('') + (n ? ' · ' + n : ''), price: price, off: xs.some(function (x) { return x.off; }) };
  }
  function optSheet(r, d) {
    var g = optsOf(d), c = cfgOf(d), sel = c.sel;
    var xp = function (id) { var e = r.dishes.filter(function (x) { return x.id === id; })[0]; return e ? +e.price || 0 : 0; };
    var one = +d.price + g.reduce(function (a, x, i) { return a + (sel[i] >= 0 ? +x.ch[sel[i]].p || 0 : 0); }, 0);
    var price = one * c.qty + c.u.reduce(function (a, u) { return a + u.x.reduce(function (b, id) { return b + xp(id); }, 0); }, 0);
    var ready = sel.every(function (v) { return v >= 0; });
    var units = []; for (var i = 0; i < c.qty; i++) units.push(unitBlock(r, d, i));
    return g.map(function (x, i) {
      return '<div class="t-h3 mt16">' + esc(x.t) + '</div><div class="xs ' + (sel[i] >= 0 ? 'muted' : ui.optTry === d.id ? 'req-miss b' : 'orange b') + '">' + (sel[i] >= 0 ? ic('check', 12) + ' Listo' : 'Obligatorio · elige 1') + '</div><div class="extras mt8">' + x.ch.map(function (ch, j) {
        var on = sel[i] === j;
        return '<button class="radio-row' + (on ? ' on' : '') + '" style="margin:0 0 6px" data-a="optPick" data-r="' + r.id + '" data-d="' + d.id + '" data-g="' + i + '" data-v="' + j + '"><span class="ring"></span><span class="grow b">' + esc(ch.n) + '</span><span class="small muted">' + (+ch.p ? '+ ' + fmt(ch.p) : '') + '</span></button>';
      }).join('') + '</div>';
    }).join('') +
      (c.edit ? '' : '<div class="row between mt16"><span class="t-h3">¿Cuántos?</span><div class="mini-qty"><button data-a="cfgQty" data-r="' + r.id + '" data-d="' + d.id + '" data-v="-1" aria-label="Uno menos"' + (c.qty < 2 ? ' disabled' : '') + '>' + ic('minus', 15) + '</button><span>' + c.qty + '</span><button data-a="cfgQty" data-r="' + r.id + '" data-d="' + d.id + '" data-v="1" aria-label="Uno más">' + ic('plus', 15) + '</button></div></div>' +
        (c.qty > 1 && extrasOf(r, d).length ? '<div class="xs muted mt4">Elige los adicionales de cada uno.</div>' : '')) +
      units.join('') +
      '<button class="btn btn-primary btn-block btn-xl mt16" data-a="optAdd" data-r="' + r.id + '" data-d="' + d.id + '"' + (ready || agotado(d) ? '' : ' data-need="1"') + (agotado(d) ? ' disabled' : '') + '>' + ic('plus', 18) + (agotado(d) ? ' Agotado hoy' : (c.edit ? ' Guardar · ' : c.qty > 1 ? ' Agregar ' + c.qty + ' · ' : dishQty(r, d) ? ' Agregar otro · ' : ' Agregar · ') + fmt(price)) + '</button>';
  }
  // Editor de opciones en «Agregar un plato»: un texto por grupo, «Bebida: Limonada, Coca-Cola +1500».
  function optsTxt(d) { return optsOf(d).map(function (g) { return g.t + ': ' + g.ch.map(function (c) { return c.n + (+c.p ? ' +' + c.p : ''); }).join(', '); }).join('\n'); }
  // Editor visual de opciones en «Agregar un plato»: preguntas con sus opciones y el precio extra de cada una.
  function optsEd() {
    var g = (ui.dish && ui.dish.opts) || [];
    return g.map(function (x, i) {
      return '<div class="opt-grp mt12"><div class="row" style="gap:8px"><input class="input grow oq" data-g="' + i + '" maxlength="30" value="' + esc(x.t) + '" placeholder="Pregunta, ej.: ¿Qué término?"><button class="icon-btn sm" data-a="optGrDel" data-g="' + i + '" aria-label="Quitar pregunta">' + ic('x', 16) + '</button></div>' +
        '<div class="xs muted mt8">Opciones (el cliente elige 1):</div>' +
        x.ch.map(function (c, j) {
          return '<div class="row mt8" style="gap:6px"><input class="input grow ocn" data-g="' + i + '" data-c="' + j + '" maxlength="40" value="' + esc(c.n) + '" placeholder="' + (j === 0 ? 'Ej.: Término medio' : j === 1 ? 'Ej.: Bien asada' : 'Otra opción') + '">' +
            '<div class="input-ic num-in" style="width:118px;flex:none"><span class="pre money">+$</span><input class="input ocp" data-g="' + i + '" data-c="' + j + '" inputmode="numeric" value="' + esc(c.p) + '" placeholder="0"></div>' +
            (x.ch.length > 2 ? '<button class="icon-btn sm" data-a="optChDel" data-g="' + i + '" data-c="' + j + '" aria-label="Quitar opción">' + ic('x', 15) + '</button>' : '') + '</div>';
        }).join('') +
        (x.ch.length < 12 ? '<button class="link small b mt8" data-a="optChAdd" data-g="' + i + '">' + ic('plus', 14) + ' Otra opción</button>' : '') + '</div>';
    }).join('') +
    (g.length < 4 ? '<button class="dashed-btn mt12" data-a="optGrAdd">' + ic('plus', 16) + (g.length ? ' Agregar otra pregunta' : ' Agregar una pregunta') + '</button>' : '') +
    (g.length ? '' : '<div class="xs muted mt8">+$ es lo que cuesta de más esa opción. Déjalo vacío si cuesta lo mismo.</div>');
  }
  function optsSync() {
    var g = ui.dish && ui.dish.opts; if (!g) return;
    Array.prototype.forEach.call(document.querySelectorAll('#dOpts .oq'), function (el) { var x = g[+el.dataset.g]; if (x) x.t = el.value; });
    Array.prototype.forEach.call(document.querySelectorAll('#dOpts .ocn'), function (el) { var x = g[+el.dataset.g]; if (x && x.ch[+el.dataset.c]) x.ch[+el.dataset.c].n = el.value; });
    Array.prototype.forEach.call(document.querySelectorAll('#dOpts .ocp'), function (el) { var x = g[+el.dataset.g]; if (x && x.ch[+el.dataset.c]) x.ch[+el.dataset.c].p = el.value; });
  }
  function optsRedraw(focus) { var box = document.getElementById('dOpts'); if (!box) return; box.innerHTML = optsEd(); if (focus) { var f = box.querySelector(focus); if (f) f.focus(); } }
  function optsFrom() {
    optsSync();
    var out = [], bad = '';
    ((ui.dish && ui.dish.opts) || []).forEach(function (g) {
      var t = String(g.t || '').trim().slice(0, 30), ch = g.ch.map(function (c) { return { n: String(c.n || '').trim().slice(0, 40), p: +String(c.p || '').replace(/\D/g, '') || 0 }; }).filter(function (c) { return c.n; });
      if (!t && !ch.length) return;
      if (!t) { bad = bad || 'Escribe la pregunta (ej.: ¿Qué bebida?).'; return; }
      if (ch.length < 2) { bad = bad || 'La pregunta «' + t + '» necesita mínimo 2 opciones.'; return; }
      out.push({ t: t, ch: ch.slice(0, 12) });
    });
    return { opts: out.slice(0, 4), bad: bad };
  }
  function optsParse(txt) {
    var out = [], bad = '';
    String(txt || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).forEach(function (l) {
      var i = l.indexOf(':'); if (i < 1) { bad = bad || l; return; }
      var ch = l.slice(i + 1).split(',').map(function (c) {
        c = c.trim(); if (!c) return null;
        var m = c.match(/^(.*?)\s*\+\s*\$?\s*([\d.]+)\s*$/);
        return m ? { n: m[1].trim().slice(0, 40), p: +m[2].replace(/\./g, '') } : { n: c.slice(0, 40), p: 0 };
      }).filter(Boolean);
      if (ch.length < 2) { bad = bad || l; return; }
      out.push({ t: l.slice(0, i).trim().slice(0, 30), ch: ch.slice(0, 12) });
    });
    return { opts: out.slice(0, 4), bad: bad };
  }

  // ---------- Cambios rápidos del día: abierto, pausa, minutos de más, agotado (dueño o empleado) ----------
  function restEstado(p) {
    var r = R(S.restId); if (!r) return Promise.resolve();
    if ('open' in p) { S.open[r.id] = r.open = !!p.open; r.pausaHasta = null; }
    if ('pausa_min' in p) r.pausaHasta = p.pausa_min ? now() + p.pausa_min * 60000 : null;
    if ('extra_min' in p) { r.extraMin = p.extra_min; r.extraHasta = p.extra_min ? now() + 3 * 3600000 : null; }
    if ('agotado' in p) r.dishes = r.dishes.map(function (d) { if (d.id !== p.agotado) return d; var x = Object.assign({}, d); if (p.on) x.agotado = hoyCo(); else delete x.agotado; return x; });
    save(); render();
    if (ONLINE) return CLOUD.restEstado(p);
    var fl = {};
    if ('open' in p) { fl.open = r.open; fl.pausaHasta = null; }
    if ('pausa_min' in p) fl.pausaHasta = r.pausaHasta;
    if ('extra_min' in p) { fl.extraMin = r.extraMin; fl.extraHasta = r.extraHasta; }
    if ('agotado' in p) fl.dishes = r.dishes;
    return restUpdate(fl);
  }
  function esStaff() { return ONLINE && S.restRole === 'staff'; }
  function hoyCard(r) {
    if (isShop(r)) return '';
    var off = r.dishes.filter(agotado), x = extraMin(r), pz = enPausa(r);
    return '<div class="hoy-card mt12">' +
      '<button class="hoy-btn' + (pz || x ? ' on' : '') + '" data-a="llenoSheet">' + ic('clock', 18) + '<span class="grow"><span class="b" style="display:block">' + (pz ? 'En pausa hasta las ' + hora(r.pausaHasta) : x ? '+' + x + ' min en tus tiempos' : 'Hora pico') + '</span><span class="xs muted">' + (pz || x ? 'Toca para cambiar' : 'Más tiempo o una pausa') + '</span></span>' + ic('right', 16) + '</button>' +
      '<button class="hoy-btn' + (off.length ? ' on' : '') + '" data-a="agotadoSheet">' + ic('utensils', 18) + '<span class="grow"><span class="b" style="display:block">' + (off.length ? off.length + (off.length > 1 ? ' agotados hoy' : ' agotado hoy') : 'Agotado hoy') + '</span><span class="xs muted">' + (off.length ? esc(off.map(function (d) { return d.name; }).join(', ')) : 'Apaga un plato por hoy') + '</span></span>' + ic('right', 16) + '</button></div>';
  }
  function llenoSheet() {
    var r = R(S.restId), x = extraMin(r), pz = enPausa(r);
    var b = function (a, v, t, s, on) { return '<button class="radio-row' + (on ? ' on' : '') + '" data-a="' + a + '" data-v="' + v + '"><span class="ring"></span><span class="grow"><span class="b" style="display:block">' + t + '</span><span class="small muted">' + s + '</span></span></button>'; };
    return '<div class="t-h2">Hora pico</div><div class="muted mt4 small">Los clientes ven el tiempo nuevo antes de pedir. Vuelve a lo normal solo en 3 horas, o cuando tú digas.</div><div class="mt12">' +
      b('llenoSet', 'x0', 'Todo normal', 'Tus tiempos de siempre: ' + esc(r.eta) + ' · recoger ' + esc(r.pickup || '15 min'), !x && !pz) +
      b('llenoSet', 'x15', '+15 minutos', 'Los clientes ven ' + esc(etaDe(Object.assign({}, r, { extraMin: 15, extraHasta: now() + 1e7 }))), x === 15 && !pz) +
      b('llenoSet', 'x30', '+30 minutos', 'Los clientes ven ' + esc(etaDe(Object.assign({}, r, { extraMin: 30, extraHasta: now() + 1e7 }))), x === 30 && !pz) +
      '<div class="label mt16">Pausa: no recibir pedidos un rato</div>' +
      b('llenoSet', 'p30', 'Pausa de 30 minutos', 'Vuelves solo a las ' + hora(now() + 30 * 60000), false) +
      b('llenoSet', 'p60', 'Pausa de 1 hora', 'Vuelves solo a las ' + hora(now() + 60 * 60000), false) +
      (pz ? b('llenoSet', 'p0', 'Quitar la pausa', 'Ahora en pausa hasta las ' + hora(r.pausaHasta), true) : '') + '</div>';
  }
  function agotadoSheet() {
    var r = R(S.restId);
    return '<div class="t-h2">Agotado hoy</div><div class="muted mt4 small">Apaga lo que se acabó. Los clientes lo ven como «Agotado hoy» y mañana vuelve solo.</div><div class="card flat mt12" style="padding:4px 12px">' +
      (r.dishes.length ? r.dishes.map(function (d) {
        var off = agotado(d);
        return '<div class="list-row">' + photo(d.img, 'thumb') + '<div class="grow"><div class="b ellipsis' + (off ? ' muted' : '') + '">' + esc(d.name) + '</div><div class="xs ' + (off ? 'red-txt b' : 'muted') + '">' + (off ? 'Agotado hoy' : 'Disponible hoy') + '</div></div>' +
          '<button class="toggle sm" data-a="agotadoSet" data-v="' + esc(d.id) + '" style="background:' + (off ? 'var(--track)' : 'var(--gtint)') + ';color:' + (off ? 'var(--muted)' : 'var(--green)') + '">' + (off ? 'No hay' : 'Hay') + '<span class="tr" style="background:' + (off ? '#C9C1B7' : 'var(--green)') + ';--k:' + (off ? '3px' : '19px') + '"></span></button></div>';
      }).join('') : '<div class="empty">Todavía no tienes platos.</div>') + '</div>';
  }

  // ---------- Recibo / comanda para imprimir ----------
  // Costos adicionales en recibo y comanda: una línea por costo (icopor 10 × $500) o el total si el pedido es viejo.
  function gastosL(o, L) { return !o.empaque ? '' : Array.isArray(o.gastos) && o.gastos.length ? o.gastos.map(function (l) { return L(esc(l.n) + (l.q > 1 ? ' (' + l.q + ' × ' + fmt(l.p) + ')' : ''), fmt(l.q * l.p)); }).join('') : L('Costos adicionales', fmt(o.empaque)); }
  function ticketHtml(o, paraCocina) {
    var r = R(o.restId), L = function (a, b, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + a + '</td><td class="r">' + b + '</td></tr>'; };
    return '<!doctype html><html><head><meta charset="utf-8"><title>Pedido #' + o.id + '</title><style>body{font:14px/1.35 -apple-system,Segoe UI,Roboto,Arial,sans-serif;width:72mm;margin:0 auto;padding:8px;color:#000}h1{font-size:18px;margin:0}h2{font-size:15px;margin:10px 0 4px}table{width:100%;border-collapse:collapse}td{padding:2px 0;vertical-align:top}.r{text-align:right;white-space:nowrap}.t td{border-top:1px dashed #000;font-weight:700;padding-top:6px}.big{font-size:22px;font-weight:800}.mut{color:#444;font-size:12px}hr{border:0;border-top:1px dashed #000}@media print{button{display:none}}</style></head><body>' +
      '<h1>' + esc(r.name) + '</h1><div class="mut">Pido y Ido · ' + new Date(o.createdAt || now()).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + '</div>' +
      '<div class="big">#' + o.id + '</div><div>' + (o.mode === 'rec' ? '<b>RECOGE EN EL LOCAL</b>' : '<b>DOMICILIO</b>') + (o.scheduledFor ? ' · para ' + esc(cuandoCo(o.scheduledFor)) : '') + '</div><hr>' +
      '<table>' + (o.wishLines ? o.wishLines.filter(function (x) { return x.st !== 'no'; }).map(function (x) { return L(esc(x.st === 'cambio' ? x.alt + ' (en vez de ' + x.t + ')' : x.t), paraCocina ? '' : fmt(x.p)); }).join('') : o.wish ? '<tr><td>' + esc(o.wish).replace(/\n/g, '<br>') + '</td></tr>' : (function () { var nums = unitNums(o.items); return o.items.map(function (i, k) { return L('<b>' + i.qty + '×</b> ' + (nums[k] ? '<b>' + nums[k] + '</b> ' : '') + esc(i.b || i.name) + lineSubTxt(i).map(function (t) { return '<br>&nbsp;&nbsp;&nbsp;' + esc(t); }).join('') + (i.qty > 1 && lineSubTxt(i).length ? '<br>&nbsp;&nbsp;&nbsp;<i>(igual en cada uno)</i>' : ''), paraCocina ? '' : fmt(i.qty * i.price)); }).join(''); })()) + '</table>' +
      (o.note ? '<h2>NOTA DEL CLIENTE</h2><div style="font-size:1.25em;font-weight:800;border:2px solid #000;padding:6px">' + esc(o.note) + '</div>' : '') +
      (paraCocina ? '' : '<hr><table>' + L('Productos', fmt(o.subtotal)) + (o.mode === 'dom' ? L('Domicilio' + (o.zona ? ' (' + esc(o.zona) + ')' : ''), o.fee ? fmt(o.fee) : 'Gratis') : '') + gastosL(o, L) +
        (o.discount ? L('Premio 5º pedido', '−' + fmt(o.discount)) : '') + (o.promoDesc ? L(esc(o.promoTxt || 'Promoción'), '−' + fmt(o.promoDesc)) : '') + L('Total', fmt(o.total), 't') + '</table>' +
        '<div>' + payTxt(o) + (o.pay === 'ef' && o.cashGiven > o.total ? ' · paga con ' + fmt(o.cashGiven) + ' · cambio ' + fmt(o.cashGiven - o.total) : '') + '</div>') +
      '<h2>Cliente</h2><div>' + esc(o.customer.name || '') + (o.customer.phone ? ' · ' + esc(phoneFmt(o.customer.phone)) : '') + '</div>' + (o.mode === 'dom' ? '<div>' + esc(o.customer.address || '') + '</div>' : '') +
      '<hr><div class="mut" style="text-align:center">¡Gracias por pedir con Pido y Ido!</div><button onclick="print()" style="margin-top:12px;width:100%;padding:10px;font-size:16px">Imprimir</button>' +
      '<script>setTimeout(function(){try{print()}catch(e){}},400)<\/script></body></html>';
  }
  function printTicket(o, cocina) {
    var w = window.open('', '_blank', 'width=420,height=640');
    if (!w) { toast('Tu navegador bloqueó la ventana. Permite ventanas emergentes para pidoyido.co'); return; }
    w.document.open(); w.document.write(ticketHtml(o, cocina)); w.document.close();
  }
  // Recibo para el cliente: verlo, guardarlo o compartirlo por WhatsApp.
  function reciboTxt(o) {
    var r = R(o.restId);
    return 'Recibo Pido y Ido · ' + r.name + '\nPedido #' + o.id + ' · ' + new Date(o.createdAt || now()).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) + '\n' +
      (o.wishLines ? o.wishLines.map(function (x) { return x.st === 'no' ? '✗ ' + x.t + ' (no había)' : (x.st === 'cambio' ? x.alt + ' (en vez de ' + x.t + ')' : x.t) + '  ' + fmt(x.p); }).join('\n') + '\n' : o.wish ? o.wish + '\n' : (function () { var nums = unitNums(o.items); return o.items.map(function (i, k) { return i.qty + '× ' + (nums[k] ? nums[k] + ' ' : '') + (i.b || i.name) + '  ' + fmt(i.qty * i.price) + lineSubTxt(i).map(function (t) { return '\n    ' + t; }).join('') + (i.qty > 1 && lineSubTxt(i).length ? '\n    (igual en cada uno)' : ''); }).join('\n'); })() + '\n') +
      (o.mode === 'dom' ? 'Domicilio: ' + (o.fee ? fmt(o.fee) : 'gratis') + '\n' : '') + (o.empaque ? (Array.isArray(o.gastos) && o.gastos.length ? o.gastos.map(function (l) { return l.n + (l.q > 1 ? ' ' + l.q + ' × ' + fmt(l.p) : '') + ': ' + fmt(l.q * l.p); }).join('\n') : 'Costos adicionales: ' + fmt(o.empaque)) + '\n' : '') + (o.discount ? 'Premio: −' + fmt(o.discount) + '\n' : '') + (o.promoDesc ? (o.promoTxt || 'Promoción') + ': −' + fmt(o.promoDesc) + '\n' : '') +
      'Total: ' + fmt(o.total) + ' · ' + payTxt(o);
  }
  function reciboSheet(o) {
    var r = R(o.restId), L = function (a, b, cls) { return '<div class="row between small' + (cls ? ' ' + cls : '') + '" style="padding:3px 0"><span>' + a + '</span><span>' + b + '</span></div>'; };
    return '<div class="row between"><div><div class="xs muted">Recibo · ' + new Date(o.createdAt || now()).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) + '</div><div class="t-h2">' + esc(r.name) + '</div></div><span class="b">#' + o.id + '</span></div>' +
      '<div class="card flat mt12">' + (o.wishLines ? wlLines(o) : o.wish ? '<div class="small">' + esc(o.wish) + '</div>' : '<div class="ol small">' + orderLines(o, true) + '</div>') +
      '<div class="divider dashed"></div>' + L('Productos', fmt(o.subtotal)) + (o.mode === 'dom' ? L('Domicilio', o.fee ? fmt(o.fee) : 'Gratis') : '') + gastosL(o, L) +
      (o.discount ? L('Premio 5º pedido', '−' + fmt(o.discount), 'green b') : '') + (o.promoDesc ? L(esc(o.promoTxt || 'Promoción'), '−' + fmt(o.promoDesc), 'green b') : '') +
      '<div class="divider dashed"></div><div class="row between"><span class="t-h3">Total</span><span class="num" style="font-size:18px">' + fmt(o.total) + '</span></div><div class="xs muted mt4">' + payTxt(o) + '</div></div>' +
      '<div class="xs muted mt8">Pagaste directo a ' + esc(r.name) + '. Si necesitas factura, pídesela al negocio.</div>' +
      '<div class="row mt12" style="gap:8px"><button class="btn btn-green grow" data-a="reciboShare" data-id="' + o.id + '">' + ic('share', 16) + ' Compartir</button><button class="btn btn-outline grow" data-a="reciboPrint" data-id="' + o.id + '">' + ic('download', 16) + ' Guardar / imprimir</button></div>';
  }

  // ---------- Compartir ----------
  function shareIt(title, text, url) {
    if (navigator.share) { navigator.share({ title: title, text: text, url: url }).catch(function () {}); return; }
    window.open(waLink('', text + (url ? ' ' + url : '')), '_blank', 'noopener');
  }
  function appUrl(path) { return webBase() + (path ? '#' + path : ''); }

  // ---------- Reseñas ----------
  function reviewsOf(rid) {
    ui.revs = ui.revs || {};
    var c = ui.revs[rid];
    if (!ONLINE) {
      var local = S.orders.filter(function (o) { return o.restId === rid && o.rating; }).map(function (o) { return { id: o.dbId || o.id, oid: o.id, stars: o.rating, review: o.review || '', reply: o.reviewReply || '', at: o.deliveredAt, nombre: first(o.customer.name || ''), tags: o.tags || [] }; });
      return local.concat((DEMO_REVIEWS[rid] || []));
    }
    if (!c || (now() - c.at > 120000 && !c.loading)) {
      ui.revs[rid] = { at: now(), loading: true, list: c ? c.list : null };
      CLOUD.restReviews(rid).then(function (l) { ui.revs[rid] = { at: now(), list: l || [] }; safeRender(); }, function () { ui.revs[rid] = { at: now(), list: c ? c.list : [] }; });
    }
    return (ui.revs[rid] && ui.revs[rid].list) || [];
  }
  var DEMO_REVIEWS = {
    llanero: [{ id: 'x1', stars: 5, review: 'La carne llegó caliente y la porción es grande. ¡Repetimos!', reply: '¡Gracias, Marcela! Los esperamos el fin de semana.', at: now() - 2 * 86400000, nombre: 'Marcela', tags: ['Llegó caliente'] },
      { id: 'x2', stars: 4, review: 'Muy rico, solo se demoró un poquito.', reply: '', at: now() - 5 * 86400000, nombre: 'Jhon', tags: [] }],
    plaza: [{ id: 'x3', stars: 5, review: 'La mejor pizza de Villanueva.', reply: '', at: now() - 3 * 86400000, nombre: 'Laura', tags: ['Bien empacado'] }]
  };
  function starsTxt(n) { var s = ''; for (var i = 1; i <= 5; i++) s += '<span style="color:' + (i <= n ? 'var(--orange)' : '#E2DBD2') + '">★</span>'; return s; }
  function reviewRow(x, canReply) {
    return '<div class="rev-row"><div class="row between"><span class="b small">' + esc(x.nombre || 'Cliente') + '</span><span class="xs">' + starsTxt(x.stars) + '</span></div>' +
      (x.review ? '<div class="small mt4">' + esc(x.review) + '</div>' : (x.tags && x.tags.length ? '<div class="xs muted mt4">' + esc(x.tags.join(' · ')) + '</div>' : '')) +
      (x.at ? '<div class="xs muted mt4">' + ago(typeof x.at === 'string' ? Date.parse(x.at) : x.at) + '</div>' : '') +
      (x.reply ? '<div class="rev-reply mt8"><div class="xs b">Respuesta del negocio</div><div class="small">' + esc(x.reply) + '</div></div>' : '') +
      (canReply && x.review ? '<button class="btn btn-ghost btn-xs mt8" data-a="revReply" data-id="' + esc(String(x.id)) + '">' + ic('msg', 14) + (x.reply ? ' Cambiar respuesta' : ' Responder') + '</button>' : '') + '</div>';
  }
  function reviewsBlock(r) {
    var l = reviewsOf(r.id); if (!l.length) return '';
    var withTxt = l.filter(function (x) { return x.review; });
    var show = (withTxt.length ? withTxt : l).slice(0, 2);
    return '<div class="row between mt24"><div class="t-h2">Reseñas</div>' + (l.length > 2 ? '<button class="link small b" data-a="revAll" data-r="' + r.id + '">Ver las ' + l.length + '</button>' : '') + '</div><div class="card mt12" style="padding:4px 14px">' + show.map(function (x) { return reviewRow(x, false); }).join('') + '</div>';
  }
  function scrRestResenas() {
    var r = R(S.restId), l = reviewsOf(r.id);
    return '<div class="screen has-tabs">' + topbar('Reseñas', '/rest', esc(r.name)) +
      '<div class="card row" style="gap:14px"><div class="num" style="font-size:32px">' + (restRating(r).count ? ratingTxt(r).split(' ')[0] : '—') + '</div><div class="grow"><div>' + starsTxt(Math.round(restRating(r).rating || 0)) + '</div><div class="xs muted">' + (restRating(r).count || 0) + ' calificaciones · ' + l.filter(function (x) { return x.review; }).length + ' con comentario</div></div></div>' +
      '<div class="note grey mt12 small">Responder con amabilidad, también a las malas, da confianza a los clientes nuevos. Todos ven tu respuesta.</div>' +
      (l.length ? '<div class="card mt12" style="padding:4px 14px">' + l.map(function (x) { return reviewRow(x, true); }).join('') + '</div>' : '<div class="empty"><div class="ic">' + ic('star', 26) + '</div>Todavía no hay reseñas. Llegan cuando tus clientes califican su pedido.</div>') +
      '</div>' + tabs('rest', 'pedidos');
  }

  // ---------- Cifras del negocio ----------
  function cifrasDemo(r, dias) {
    var os = S.orders.filter(function (o) { return o.restId === r.id && o.status === 'entregado' && o.createdAt > now() - dias * 86400000; });
    var pl = {}, hr = {}, dw = {}, cl = {};
    os.forEach(function (o) {
      (o.items || []).forEach(function (i) { var k = i.id; pl[k] = pl[k] || { id: k, name: String(i.b || i.name).replace(/ \(.*\)$/, ''), n: 0, monto: 0 }; pl[k].n += i.qty; pl[k].monto += i.qty * i.price; });
      var d = new Date(o.createdAt - CO_OFF); hr[d.getUTCHours()] = (hr[d.getUTCHours()] || 0) + 1; dw[d.getUTCDay()] = (dw[d.getUTCDay()] || 0) + 1;
      var c = o.customer.phone || o.customer.name; cl[c] = (cl[c] || 0) + 1;
    });
    // Demo con pocos pedidos: cifras de ejemplo para ver cómo se ve.
    if (os.length < 5) {
      var ds = r.dishes.slice(0, 6);
      return { dias: dias, pedidos: 96, ventas: 2856000, clientes: 61, vuelven: 23, estrellas: 4.7, rechazados: 3, ejemplo: true,
        platos: ds.map(function (d, i) { var n = [34, 27, 19, 14, 9, 6][i]; return { id: d.id, name: d.name, n: n, monto: n * d.price }; }),
        horas: { 11: 6, 12: 21, 13: 18, 14: 7, 17: 5, 18: 12, 19: 16, 20: 9, 21: 2 }, dias_semana: { 0: 19, 1: 9, 2: 10, 3: 11, 4: 12, 5: 16, 6: 19 } };
    }
    return { dias: dias, pedidos: os.length, ventas: os.reduce(function (a, o) { return a + o.subtotal; }, 0), clientes: Object.keys(cl).length, vuelven: Object.keys(cl).filter(function (k) { return cl[k] > 1; }).length,
      estrellas: null, rechazados: S.orders.filter(function (o) { return o.restId === r.id && (o.status === 'rechazado' || o.status === 'sin_respuesta'); }).length,
      platos: Object.keys(pl).map(function (k) { return pl[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8), horas: hr, dias_semana: dw };
  }
  function scrRestCifras(query) {
    var r = R(S.restId), dias = +(query && query.d) || 30;
    var key = r.id + ':' + dias, c = ui.cifras && ui.cifras.key === key ? ui.cifras : null;
    if (!c) {
      ui.cifras = c = { key: key, data: ONLINE ? null : cifrasDemo(r, dias) };
      if (ONLINE) CLOUD.restCifras(dias).then(function (d) { if (ui.cifras && ui.cifras.key === key) { ui.cifras.data = d; render(); } }, function (e) { if (ui.cifras && ui.cifras.key === key) { ui.cifras.err = errTxt(e); render(); } });
    }
    var h = '<div class="screen has-tabs">' + topbar('Tus cifras', '/rest', esc(r.name)) +
      '<div class="chips">' + [[7, '7 días'], [30, '30 días'], [90, '3 meses']].map(function (x) { return '<a class="chip' + (x[0] === dias ? ' on' : '') + '" href="#/rest/cifras?d=' + x[0] + '">' + x[1] + '</a>'; }).join('') + '</div>';
    if (c.err) return h + '<div class="note red mt12">' + esc(c.err) + '</div></div>' + tabs('rest', 'pedidos');
    if (!c.data) return h + '<div class="empty">Cargando…</div></div>' + tabs('rest', 'pedidos');
    var d = c.data, maxP = Math.max.apply(null, (d.platos || []).map(function (x) { return x.n; }).concat([1]));
    var hrs = []; for (var k = 6; k <= 23; k++) hrs.push([k, +(d.horas || {})[k] || 0]);
    var maxH = Math.max.apply(null, hrs.map(function (x) { return x[1]; }).concat([1]));
    var top = hrs.slice().sort(function (a, b) { return b[1] - a[1]; })[0];
    var dsem = [1, 2, 3, 4, 5, 6, 0].map(function (i) { return [i, +(d.dias_semana || {})[i] || 0]; }), maxD = Math.max.apply(null, dsem.map(function (x) { return x[1]; }).concat([1]));
    var topD = dsem.slice().sort(function (a, b) { return b[1] - a[1]; })[0];
    h += (d.ejemplo ? '<div class="note amber mt12 small">Demo: cifras de ejemplo para que veas cómo se ve.</div>' : '') +
      '<div class="stats mt12"><div class="stat"><div class="xs muted">Pedidos</div><div class="v">' + d.pedidos + '</div><div class="xs muted">entregados</div></div>' +
      '<div class="stat"><div class="xs muted">Ventas</div><div class="v">$' + (d.ventas >= 1e6 ? String(Math.round(d.ventas / 1e5) / 10).replace('.', ',') + ' M' : Math.round(d.ventas / 1000) + 'k') + '</div><div class="xs muted">COP</div></div>' +
      '<div class="stat"><div class="xs muted">Vuelven</div><div class="v">' + (d.clientes ? Math.round(d.vuelven / d.clientes * 100) : 0) + '%</div><div class="xs muted">' + d.vuelven + ' de ' + d.clientes + ' clientes</div></div></div>' +
      '<div class="t-h2 mt24">Lo más pedido</div><div class="card mt12">' + ((d.platos || []).length ? d.platos.map(function (x, i) {
        return '<div class="bar-row"><span class="bar-n">' + (i + 1) + '</span><div class="grow" style="min-width:0"><div class="row between small"><span class="ellipsis b">' + esc(x.name) + '</span><span class="muted">' + x.n + ' · ' + fmt(x.monto) + '</span></div><div class="bar"><i style="width:' + Math.round(x.n / maxP * 100) + '%"></i></div></div></div>';
      }).join('') : '<div class="small muted">Todavía no hay pedidos entregados en estos días.</div>') + '</div>' +
      '<div class="t-h2 mt24">¿A qué hora te piden?</div><div class="card mt12"><div class="hbars">' + hrs.map(function (x) { return '<div class="hb' + (top && x[0] === top[0] && x[1] ? ' top' : '') + '"><i style="height:' + Math.round(x[1] / maxH * 100) + '%"></i><span>' + (x[0] % 3 === 0 ? (x[0] > 12 ? x[0] - 12 : x[0]) : '') + '</span></div>'; }).join('') + '</div>' +
        (top && top[1] ? '<div class="small mt8">Tu hora más fuerte: <b>' + (top[0] > 12 ? top[0] - 12 : top[0]) + (top[0] >= 12 ? ' p. m.' : ' a. m.') + '</b> Ten todo listo un rato antes.</div>' : '') + '</div>' +
      '<div class="t-h2 mt24">Días de la semana</div><div class="card mt12">' + dsem.map(function (x) { return '<div class="bar-row"><span class="small" style="width:76px">' + capi(DIAS[x[0]]) + '</span><div class="grow"><div class="bar"><i style="width:' + Math.round(x[1] / maxD * 100) + '%"></i></div></div><span class="small muted" style="width:28px;text-align:right">' + x[1] + '</span></div>'; }).join('') +
        (topD && topD[1] ? '<div class="small mt8">Tu mejor día: <b>' + DIAS[topD[0]] + '</b>.</div>' : '') + '</div>' +
      '<div class="card mt12 row" style="gap:12px"><span class="pi">' + ic('star', 18) + '</span><div class="grow small">' + (d.estrellas ? 'Calificación promedio: <b>' + String(d.estrellas).replace('.', ',') + '</b>. ' : '') + (d.rechazados ? d.rechazados + ' pedidos rechazados o sin respuesta.' : 'Ningún pedido rechazado. ¡Bien!') + '</div></div>' +
      '<a class="btn btn-outline btn-block mt16" href="#/rest/mes">' + ic('chart', 16) + ' Ver el resumen del mes</a>';
    return h + '</div>' + tabs('rest', 'pedidos');
  }

  // ---------- Empleados ----------
  function scrRestEquipo() {
    var r = R(S.restId), eq = ui.equipo;
    if (!ONLINE) return '<div class="screen has-tabs">' + topbar('Tu equipo', '/rest') + '<div class="card"><div class="b">Empleados con su propia clave</div><div class="small muted mt4">En la app real, cada empleado entra con su número y su clave. Ve y maneja los pedidos, pero no cambia tu menú, tus precios ni tu facturación.</div></div><div class="note amber mt12 small">En la demo no se pueden invitar empleados.</div></div>' + tabs('rest', 'pedidos');
    if (!eq) { ui.equipo = eq = { list: null }; CLOUD.staffList().then(function (l) { ui.equipo.list = l || []; render(); }, function (e) { ui.equipo.list = []; ui.equipo.err = errTxt(e); render(); }); }
    var h = '<div class="screen has-tabs">' + topbar('Tu equipo', '/rest', esc(r.name)) +
      '<div class="card"><div class="b">Empleados con su propia clave</div><div class="small muted mt4">Cada empleado entra con su WhatsApp y su clave. Ve los pedidos, los acepta, elige domiciliario y marca «Agotado hoy» o «Hora pico». No puede cambiar tu menú, tus precios ni ver tu facturación.</div></div>';
    if (eq.code) h += '<div class="card mt12 center"><div class="xs muted">Código para tu empleado (sirve 2 días, una vez)</div><div class="num mt8" style="font-size:34px;letter-spacing:6px">' + esc(eq.code) + '</div>' +
      '<div class="small mt8" style="text-align:left">Tu empleado abre <b>pidoyido.co</b>, toca <b>Tengo un negocio</b> y después <b>Soy empleado de un negocio</b>. Ahí pone su WhatsApp, una clave y este código.</div>' +
      '<a class="btn btn-green btn-block mt12" target="_blank" rel="noopener" href="' + waLink('', 'Hola, te invito a ' + r.name + ' en Pido y Ido. Abre ' + appUrl('/empleado?c=' + eq.code) + ' , pon tu WhatsApp, una clave y el código ' + eq.code + '.') + '">' + ic('msg', 16) + ' Mandarle el código por WhatsApp</a></div>';
    else h += '<button class="btn btn-primary btn-block mt12" data-a="staffInvite"' + (ui.busy ? ' disabled' : '') + '>' + ic('plus', 18) + ' Invitar a un empleado</button>';
    h += '<div class="t-h2 mt24">Empleados</div>';
    if (!eq.list) h += '<div class="empty">Cargando…</div>';
    else if (!eq.list.length) h += '<div class="small muted mt8">Todavía no hay empleados. Solo tú entras al panel.</div>';
    else h += '<div class="card mt12" style="padding:4px 14px">' + eq.list.map(function (x) { return '<div class="list-row"><div class="avatar" style="width:40px;height:40px;font-size:14px">' + initials(x.name || '?') + '</div><div class="grow"><div class="b">' + esc(x.name || 'Empleado') + '</div><div class="xs muted">' + (x.phone ? phoneFmt(x.phone) + ' · ' : '') + 'desde ' + new Date(x.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + '</div></div><button class="btn btn-ghost btn-xs" data-a="staffRemove" data-v="' + esc(x.uid) + '">Quitar</button></div>'; }).join('') + '</div>';
    return h + '</div>' + tabs('rest', 'pedidos');
  }
  function scrEmpleado(query) {
    var f = ui.emp || (ui.emp = { phone: '', pass: '', name: '', code: (query && query.c) || '', err: '' });
    if (!ONLINE) return '<div class="screen">' + topbar('Soy empleado', '/') + '<div class="note amber">En la demo no hay cuentas de empleados.</div></div>';
    return '<div class="screen has-cta">' + topbar('Soy empleado de un negocio', '/rest/login') +
      '<div class="small muted">El dueño del negocio te da un código de 6 números. Con tu WhatsApp y una clave entras al panel de pedidos.</div><div class="card mt16">' +
      '<div class="field"><label class="label" for="em1">Tu nombre</label><input class="input" id="em1" data-m="ui.emp.name" value="' + esc(f.name) + '" autocomplete="name"></div>' +
      '<div class="field"><label class="label" for="em2">Tu WhatsApp</label><input class="input" id="em2" data-m="ui.emp.phone" inputmode="tel" value="' + esc(f.phone) + '" placeholder="300 123 4567"></div>' +
      '<div class="field"><label class="label" for="em3">Crea una clave</label><input class="input" id="em3" type="password" data-m="ui.emp.pass" value="' + esc(f.pass) + '" placeholder="Mínimo 6 letras o números"></div>' +
      '<div class="field" style="margin-bottom:0"><label class="label" for="em4">Código del negocio</label><input class="input" id="em4" data-m="ui.emp.code" inputmode="numeric" maxlength="6" value="' + esc(f.code) + '" placeholder="6 números"></div></div>' +
      (f.err ? '<div class="note red mt12">' + esc(f.err) + '</div>' : '') +
      '<div class="xs muted mt12">¿Ya tienes cuenta de empleado? <a class="b orange" href="#/rest/login">Entra aquí</a> con tu WhatsApp y tu clave.</div>' +
      '</div><div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="empDo"' + (ui.busy ? ' disabled' : '') + '>Entrar al panel</button></div>';
  }

  // ---------- Tu menú desde una foto: la IA lo lee, el negocio revisa ----------
  function menuFotoCard(r) {
    if (isShop(r)) return '';
    var n = (r.menuFotos || []).length, busy = ui.upBusy === 'ia';
    var fin = '<input type="file" accept="image/*" multiple data-file="menuIA" style="position:absolute;inset:0;opacity:0"' + (busy ? ' disabled' : '') + '>';
    var docIn = '<input type="file" accept="' + DOC_ACCEPT + '" data-file="menuDoc" style="position:absolute;inset:0;opacity:0"' + (busy ? ' disabled' : '') + '>';
    var ia = '<div class="card mt12 row" style="gap:12px;align-items:flex-start;border:2px solid var(--orange)"><span class="pi">' + ic(busy ? 'refresh' : 'star', 18) + '</span><div class="grow">' +
      (busy ? '<div class="b">Leyendo tu carta…</div><div class="xs muted mt4">La IA está sacando los platos y precios. Puede tardar hasta 1 minuto; no cierres la app.</div>'
        : '<div class="b">Sube tu carta: foto, PDF o Excel</div><div class="xs muted mt4">La IA lee los platos y precios en un minuto. Tú revisas todo antes de que salga en tu menú.</div>' +
          '<label class="btn btn-primary btn-sm mt8" style="position:relative;overflow:hidden">' + ic('camera', 15) + ' Subir foto de la carta' + fin + '</label>' +
          '<label class="btn btn-outline btn-sm mt8" style="position:relative;overflow:hidden">' + ic('list', 15) + ' Subir PDF o Excel' + docIn + '</label>' +
          '<div class="xs muted mt8">Puedes subir hasta 6 fotos a la vez (una por página), o tu carta en PDF o Excel.</div>') + '</div></div>';
    if (busy) return ia;
    var wl = (window.PYI_CONFIG || {}).soporteMenuLink || 'https://wa.me/message/GBW3YSWHVORYB1';
    var wa = '<a class="btn btn-outline btn-block mt12" href="' + esc(wl) + '" target="_blank" rel="noopener">' + ic('msg', 18) + ' Envíanos la foto de tu menú</a>' +
      '<div class="xs muted mt4 center">Se abre WhatsApp con servicio al cliente. Nuestro equipo monta tu menú.</div>';
    if (n) return ia + wa + '<div class="card mt8 row" style="gap:12px;align-items:flex-start"><span class="pi">' + ic('check', 18) + '</span><div class="grow"><div class="b">Recibimos ' + (n > 1 ? n + ' fotos' : 'la foto') + ' de tu carta</div><div class="xs muted mt4">Nuestro equipo arma tu menú y te escribe por WhatsApp cuando esté.</div></div></div>';
    return ia + wa;
  }
  function subirFotosCarta(files) {
    var list = Array.prototype.slice.call(files, 0, 6);
    return Promise.all(list.map(function (f) { return shrinkPhoto(f, 'list').then(function (x) { return CLOUD.uploadPhoto(x.blob); }); }));
  }
  function uploadMenuFotos(files) {
    var r = R(S.restId); if (!r) return;
    sheet(null);
    if (!ONLINE) { r.menuFotos = (r.menuFotos || []).concat(['demo']); restUpdate({ menuFotos: r.menuFotos }); render(); toast('Demo: en la app real nos llega tu foto'); return; }
    ui.upBusy = 'menu'; render();
    subirFotosCarta(files)
      .then(function (urls) {
        var all = (r.menuFotos || []).concat(urls).slice(-10);
        return CLOUD.updateRest({ menu_fotos: all, menu_fotos_at: new Date().toISOString() }).then(function () { r.menuFotos = all; });
      })
      .then(function () { ui.upBusy = null; render(); toast('¡Listo! Armamos tu menú y te avisamos'); sync(); },
        function (e) { ui.upBusy = null; render(); toast(errTxt(e)); });
  }
  var IA_ERR = {
    ia_limite: 'Ya usaste la lectura con IA 10 veces hoy. Inténtalo mañana, o mándanos la foto y lo hace nuestro equipo.',
    ia_no: 'La IA no encontró platos con precio en la foto. Prueba con una foto más cerca, derecha y con buena luz.',
    sin_fotos: 'No llegó la foto. Inténtalo otra vez.',
    muy_grande: 'El archivo es muy pesado (máximo 8 MB). Prueba con un PDF más liviano, o sube fotos de la carta.',
    xls_viejo: 'Ese Excel es de un formato viejo (.xls). Ábrelo y guárdalo como .xlsx, o sube un PDF o fotos de la carta.',
    nav_viejo: 'Este celular no puede abrir el Excel. Guárdalo como PDF, o sube fotos de la carta.',
    doc_vacio: 'No encontramos datos en ese archivo. Revisa que sea tu carta, o sube fotos.',
    doc_tipo: 'Ese tipo de archivo no lo leemos. Sube un PDF, un Excel (.xlsx o .csv) o fotos de la carta.',
    not_logged: 'Entra otra vez a tu panel y vuelve a intentarlo.'
  };
  function cartaIA(files) {
    var r = R(S.restId); if (!r || ui.upBusy) return;
    ui.upBusy = 'ia'; render();
    iaJob(ONLINE ? subirFotosCarta(files).then(function (urls) { return CLOUD.leerCarta(urls); }) : demoCarta());
  }
  // Carta en PDF o Excel/CSV: el PDF va entero a la IA; el Excel se lee en el celular y van las filas como texto.
  var DOC_ACCEPT = 'application/pdf,.pdf,.xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel';
  function cartaDoc(file) {
    var r = R(S.restId); if (!r || ui.upBusy || !file) return;
    var name = String(file.name || '').toLowerCase(), type = String(file.type || '');
    var kind = /\.pdf$/.test(name) || type === 'application/pdf' ? 'pdf' : /\.xlsx$/.test(name) || /spreadsheetml/.test(type) ? 'xlsx' : /\.csv$/.test(name) || /csv/.test(type) ? 'csv' : /\.xls$/.test(name) || type === 'application/vnd.ms-excel' ? 'xls' : '';
    if (!kind) { sheet(iaFallo('doc_tipo')); return; }
    if (kind === 'xls') { sheet(iaFallo('xls_viejo')); return; }
    if (kind === 'pdf' && file.size > 8 * 1024 * 1024) { sheet(iaFallo('muy_grande')); return; }
    ui.upBusy = 'ia'; render();
    var body = kind === 'pdf' ? fileB64(file).then(function (b) { return { pdf: b }; })
      : (kind === 'xlsx' ? xlsxRows(file) : file.text().then(csvRows)).then(function (rows) {
        var t = rowsTxt(rows); if (!t) throw new Error('doc_vacio'); return { texto: t };
      });
    iaJob(body.then(function (b) { return ONLINE ? CLOUD.leerCarta(b) : demoCarta(); }));
  }
  function fileB64(file) {
    return new Promise(function (ok, bad) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result).split(',')[1] || ''); }; fr.onerror = function () { bad(new Error('doc_vacio')); }; fr.readAsDataURL(file); });
  }
  // Filas -> texto con tabuladores; sin filas vacías; máx. 600 filas y 40.000 letras.
  function rowsTxt(rows) {
    var out = [], len = 0;
    for (var i = 0; i < rows.length && out.length < 600; i++) {
      var l = rows[i].map(function (c) { return String(c == null ? '' : c).replace(/[\t\r\n]+/g, ' ').trim(); });
      while (l.length && !l[l.length - 1]) l.pop();
      if (!l.join('')) continue;
      l = l.join('\t'); if (len + l.length > 40000) break; out.push(l); len += l.length + 1;
    }
    return out.join('\n');
  }
  function csvRows(txt) {
    txt = String(txt || '').replace(/^\uFEFF/, '');
    var first = txt.split('\n')[0] || '', sep = (first.split(';').length > first.split(',').length) ? ';' : (first.indexOf('\t') >= 0 ? '\t' : ',');
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < txt.length; i++) {
      var ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch !== '\r') cur += ch;
    }
    row.push(cur); rows.push(row);
    return rows;
  }
  // Lector mínimo de .xlsx (un zip con XML): todas las hojas, valores tal como se ven.
  function xlsxRows(file) {
    return file.arrayBuffer().then(function (buf) {
      var dv = new DataView(buf), u8 = new Uint8Array(buf), eocd = -1;
      for (var i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
      if (eocd < 0) throw new Error('doc_vacio');
      var n = dv.getUint16(eocd + 10, true), p = dv.getUint32(eocd + 16, true), files = {};
      for (var k = 0; k < n; k++) {
        if (dv.getUint32(p, true) !== 0x02014b50) break;
        var meth = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
        var nm = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
        files[nm] = { meth: meth, csize: csize, off: off };
        p += 46 + nl + el + cl;
      }
      function read(nm) {
        var f = files[nm]; if (!f) return Promise.resolve('');
        var start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), data = u8.subarray(start, start + f.csize);
        if (f.meth === 0) return Promise.resolve(new TextDecoder().decode(data));
        if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('nav_viejo'));
        return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      }
      var sheets = Object.keys(files).filter(function (x) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(x); }).sort(function (a, b) { return +a.replace(/\D/g, '') - +b.replace(/\D/g, ''); });
      if (!sheets.length) throw new Error('doc_vacio');
      return read('xl/sharedStrings.xml').then(function (ssx) {
        var P = new DOMParser(), ss = [];
        if (ssx) Array.prototype.forEach.call(P.parseFromString(ssx, 'application/xml').getElementsByTagName('si'), function (si) {
          ss.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join(''));
        });
        return Promise.all(sheets.slice(0, 5).map(read)).then(function (xs) {
          var rows = [];
          xs.forEach(function (x) {
            Array.prototype.forEach.call(P.parseFromString(x, 'application/xml').getElementsByTagName('row'), function (rw) {
              var row = [];
              Array.prototype.forEach.call(rw.getElementsByTagName('c'), function (c) {
                var ref = c.getAttribute('r') || '', col = 0, m = /^([A-Z]+)/.exec(ref);
                if (m) for (var j = 0; j < m[1].length; j++) col = col * 26 + m[1].charCodeAt(j) - 64; else col = row.length + 1;
                var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = v ? v.textContent : '';
                if (t === 's') val = ss[+val] || '';
                else if (t === 'inlineStr') val = Array.prototype.map.call(c.getElementsByTagName('t'), function (e) { return e.textContent; }).join('');
                else if (t === 'b') val = val === '1' ? 'sí' : 'no';
                else if (val && !t && /^-?\d+\.\d{6,}$/.test(val)) val = String(Math.round(+val * 100) / 100);
                while (row.length < col - 1) row.push('');
                row[col - 1] = val;
              });
              rows.push(row);
            });
          });
          return rows;
        });
      });
    });
  }
  function demoCarta() {
    return new Promise(function (ok) { setTimeout(function () { ok({ platos: [
          { nombre: 'Mamona con yuca', precio: 32000, descripcion: '350 g, yuca, papa criolla y guacamole', seccion: 'Platos' },
          { nombre: 'Pechuga a la plancha', precio: 22000, descripcion: 'Con arroz, ensalada y papa a la francesa', seccion: 'Platos' },
          { nombre: 'Caldo de costilla', precio: 9000, descripcion: '', seccion: 'Entradas' },
          { nombre: 'Jugo de maracuyá', precio: 5000, descripcion: 'En agua o en leche', seccion: 'Bebidas' },
          { nombre: 'Gaseosa 400 ml', precio: 3500, descripcion: '', seccion: 'Bebidas' }],
          dudas: 'Demo: estos platos son de ejemplo. En la app real salen los de tu carta.' }); }, 1500); });
  }
  function iaJob(job) {
    job.then(function (res) {
      ui.upBusy = null; render();
      var pl = (res && res.platos) || [];
      if (!pl.length) { sheet(iaFallo('ia_no')); return; }
      ui.ia = { platos: pl.map(function (p) { return { on: true, nombre: p.nombre, precio: p.precio, descripcion: p.descripcion || '', seccion: iaSec(p.seccion) }; }), dudas: res.dudas || '' };
      sheet(iaSheet());
    }, function (e) {
      ui.upBusy = null; render();
      sheet(iaFallo(String(e && e.message || '')));
    });
  }
  function iaSec(x) {
    x = String(x || '').trim(); if (!x) return 'Platos';
    if (/^platos?( fuertes?)?$/i.test(x)) return 'Platos';
    var same = SECS.filter(function (s) { return s.toLowerCase() === x.toLowerCase(); })[0];
    return same || x.slice(0, 30);
  }
  function iaFallo(code) {
    return '<h2 class="t-h2">No pudimos leer la carta</h2><p class="small muted mt8">' + esc(IA_ERR[code] || 'Algo falló al leer la foto. Inténtalo otra vez en un momento, o mándanos la foto y nuestro equipo arma tu menú.') + '</p>' +
      '<label class="btn btn-primary btn-block mt16" style="position:relative;overflow:hidden">' + ic('camera', 16) + ' Probar con otra foto<input type="file" accept="image/*" multiple data-file="menuIA" style="position:absolute;inset:0;opacity:0"></label>' +
      '<a class="btn btn-ghost btn-block mt8" href="' + esc((window.PYI_CONFIG || {}).soporteMenuLink || 'https://wa.me/message/GBW3YSWHVORYB1') + '" target="_blank" rel="noopener">' + ic('msg', 16) + ' Envíanos la foto de tu menú</a>';
  }
  function iaSheet() {
    var ia = ui.ia, on = ia.platos.filter(function (p) { return p.on; }).length;
    return '<h2 class="t-h2">La IA leyó ' + ia.platos.length + ' platos</h2><p class="small muted mt4">Revisa nombres y precios. Quita la marca de lo que no quieras agregar. Después puedes poner fotos y opciones a cada plato.</p>' +
      (ia.dudas ? '<div class="note amber mt8 small">' + esc(ia.dudas) + '</div>' : '') +
      '<div class="ia-list mt12">' + ia.platos.map(function (p, i) {
        return '<div class="ia-row' + (p.on ? '' : ' off') + '"><label class="ia-chk"><input type="checkbox" data-ia="' + i + '"' + (p.on ? ' checked' : '') + ' aria-label="Agregar ' + esc(p.nombre) + '"></label>' +
          '<div class="grow"><input class="input ia-n" id="iaN' + i + '" value="' + esc(p.nombre) + '" maxlength="60" aria-label="Nombre">' +
          '<div class="row mt4" style="gap:8px;align-items:center"><span class="small muted">$</span><input class="input ia-p" id="iaP' + i + '" inputmode="numeric" value="' + esc(String(p.precio)) + '" aria-label="Precio">' +
          '<span class="xs muted">' + esc(SEC_TXT[p.seccion] || p.seccion) + '</span></div>' +
          (p.descripcion ? '<div class="xs muted mt4">' + esc(p.descripcion) + '</div>' : '') + '</div></div>';
      }).join('') + '</div>' +
      '<div class="note red mt8 small" id="iaErr" style="display:none"></div>' +
      '<button class="btn btn-primary btn-xl btn-block mt16" data-a="iaAdd" id="iaGo"' + (on ? '' : ' disabled') + '>Agregar ' + on + (on === 1 ? ' plato' : ' platos') + ' al menú</button>' +
      '<button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Cancelar</button>';
  }
  function iaRead() {
    (ui.ia ? ui.ia.platos : []).forEach(function (p, i) {
      var n = document.getElementById('iaN' + i), pr = document.getElementById('iaP' + i);
      if (n) p.nombre = n.value.trim(); if (pr) p.precio = +String(pr.value).replace(/\D/g, '') || 0;
    });
  }
  // Admin: «Nombre | precio | descripción | sección», una línea por plato.
  function menuLines(txt) {
    var out = [], bad = [];
    String(txt || '').split('\n').forEach(function (l, i) {
      l = l.trim(); if (!l) return;
      var p = l.split('|').map(function (x) { return x.trim(); }), pr = +String(p[1] || '').replace(/\D/g, '');
      if (!p[0] || !pr) { bad.push(i + 1); return; }
      out.push({ id: 'd' + now().toString(36) + i, name: p[0].slice(0, 60), price: pr, desc: (p[2] || '').slice(0, 140), img: '', sec: p[3] || 'Platos' });
    });
    return { dishes: out, bad: bad };
  }
  function admMenus(A2) {
    if (!A2.menus && !A2.menLoading) { A2.menLoading = true; CLOUD.adminMenus(A2.key).then(function (l) { A2.menLoading = false; A2.menus = l || []; render(); }, function (e) { A2.menLoading = false; A2.menus = []; A2.menErr = errTxt(e); render(); }); }
    if (!A2.menus) return '<div class="empty">Cargando…</div>';
    if (A2.menErr) return '<div class="note red mt12">' + esc(A2.menErr) + '</div>';
    if (!A2.menus.length) return '<div class="empty">Ningún negocio ha mandado fotos de su carta.</div>';
    return A2.menus.map(function (x) {
      return '<div class="card mt12"><div class="b">' + esc(x.name) + '</div><div class="xs muted mt4">' + esc(x.town || '') + ' · ya tiene ' + x.dishes + ' platos' + (x.at ? ' · ' + ago(Date.parse(x.at)) : '') + '</div>' +
        '<div class="row mt8" style="gap:8px;flex-wrap:wrap">' + (x.fotos || []).map(function (u, i) { return '<a class="btn btn-soft btn-xs" target="_blank" rel="noopener" href="' + esc(u) + '">' + ic('camera', 14) + ' Foto ' + (i + 1) + '</a>'; }).join('') + '</div>' +
        '<button class="btn btn-primary btn-sm btn-block mt12" data-a="adminLeer" data-v="' + esc(x.id) + '"' + (A2.leyendo === x.id ? ' disabled' : '') + '>' + ic('star', 15) + (A2.leyendo === x.id ? ' Leyendo la carta… (hasta 1 min)' : ' Leer con IA') + '</button>' +
        (A2.leido && A2.leido[x.id] && A2.leido[x.id].dudas ? '<div class="note amber mt8 small">' + esc(A2.leido[x.id].dudas) + '</div>' : '') +
        (A2.leido && A2.leido[x.id] ? '<div class="xs green b mt8">La IA leyó ' + A2.leido[x.id].n + ' platos. Revisa nombres y precios antes de agregar.</div>' : '') +
        '<label class="label mt12" for="am' + esc(x.id) + '">Platos: una línea por plato</label><textarea class="input" id="am' + esc(x.id) + '" rows="' + (A2.leido && A2.leido[x.id] ? 14 : 6) + '" placeholder="Carne a la llanera | 25000 | 300 g, yuca y papa | Platos&#10;Limonada | 4000 | | Bebidas">' + esc((A2.amTxt || {})[x.id] || '') + '</textarea>' +
        '<div class="xs muted mt4">Nombre | precio | descripción (opcional) | sección (opcional: Entradas, Platos, Bebidas, Postres, Adicionales…)</div>' +
        '<button class="btn btn-green btn-sm btn-block mt8" data-a="adminMenuAdd" data-v="' + esc(x.id) + '">Agregar al menú y marcar como hecho</button></div>';
    }).join('');
  }

  // ---------- Avisos push (pedido nuevo aunque la app esté cerrada) ----------
  function vapidKey() { return (window.PYI_CONFIG || {}).vapidPublic || S.vapid || ''; }
  function pushOk() { if (NATIVE) return ONLINE && NATIVE.push; return ONLINE && (window.PYI_CONFIG || {}).avisosPush !== false && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function b64u(s) { var p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  // Los avisos no se activaron: explicar por qué y cómo arreglarlo, en vez de solo «No se pueden activar» (feedback 12-12).
  function pushFail(e) {
    var m = String((e && e.message) || e || ''), ios = /iPhone|iPad/.test(navigator.userAgent), inst = window.matchMedia && matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    var pasos = NATIVE ? ['Abre <b>Ajustes</b> del celular.', 'Busca <b>Pido y Ido</b> > <b>Notificaciones</b>.', 'Activa <b>Permitir notificaciones</b> y vuelve aquí.']
      : ios && !inst ? ['En Safari toca <b>Compartir</b> (el cuadrito con la flecha).', 'Elige <b>Agregar a inicio</b>.', 'Abre Pido y Ido desde el ícono nuevo y toca otra vez «Activar».']
      : /denied|permission/i.test(m) || (window.Notification && Notification.permission === 'denied') ? ['Toca el candado junto a la dirección de la página.', 'En <b>Notificaciones</b> elige <b>Permitir</b>.', 'Vuelve a cargar la página.']
      : ['Revisa que tengas internet.', 'Toca «Probar otra vez».', 'Si sigue igual, escríbenos y lo revisamos contigo.'];
    sheet('<div class="t-h2">Los avisos aún no están activos</div><div class="small muted mt4">Mientras tanto, con Pido y Ido abierto igual suena cada pedido nuevo.</div>' +
      '<ol class="small mt12" style="padding-left:20px;line-height:1.6">' + pasos.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>' +
      '<button class="btn btn-primary btn-block mt16" data-a="pushRetry">Probar otra vez</button>' +
      (supportWa() ? '<a class="btn btn-ghost btn-block mt8" target="_blank" rel="noopener" href="' + waLink(supportWa(), 'Hola, no me dejan activar los avisos de Pido y Ido (' + (NATIVE ? 'app ' + NATIVE.platform : ios ? 'iPhone navegador' : 'navegador') + ', ' + m.slice(0, 60) + ').') + '">' + ic('msg', 16) + ' Escribirnos</a>' : ''));
  }
  function pushSubscribe(quiet) {
    if (!pushOk() || Notification.permission !== 'granted' || !CLOUD.restUid()) return Promise.resolve(false);
    if (NATIVE) return NATIVE.getToken().then(function (t) { if (!t) throw new Error('no_token'); return CLOUD.pushNative(t, NATIVE.platform, true); }).then(function () { S.pushOn = S.restId; save(); if (!quiet) toast('Listo: te avisamos aunque la app esté cerrada'); return true; },
      function (e) { console.warn('push', e); if (!quiet) pushFail(e); return false; });
    return (vapidKey() ? Promise.resolve(vapidKey()) : CLOUD.pushKey().then(function (k) { if (!k) throw new Error('no_key'); S.vapid = k; save(); return k; })).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(vapidKey()) }); });
    }).then(function (sub) { return CLOUD.pushSave(sub.toJSON()); }).then(function () { S.pushOn = S.restId; save(); if (!quiet) toast('Listo: te avisamos aunque la app esté cerrada'); return true; },
      function (e) { console.warn('push', e); if (!quiet) pushFail(e); return false; });
  }

  // ---------- Cliente: varias direcciones guardadas ----------
  function addrList() { return (S.addrs || []).filter(function (a) { return a && a.address; }); }
  function addrSheet() {
    var l = addrList(), cur = (S.user.address || '').trim();
    return '<div class="t-h2">¿Dónde te lo llevamos?</div>' +
      '<button class="town-row mt8" data-a="goPueblo" style="border-bottom:0"><span class="town-ic live">' + ic('pin', 20, { sw: 2.2 }) + '</span><span class="grow"><span class="xs muted" style="display:block">Municipio</span><span class="b">' + esc(myTown()) + '</span></span><span class="link b">Cambiar</span></button>' +
      (l.length ? '<div class="label mt8">Tus direcciones</div>' + l.map(function (a, i) {
        var on = a.address === cur;
        return '<div class="addr-row' + (on ? ' on' : '') + '"><button class="grow row" style="gap:10px;text-align:left" data-a="addrPick" data-v="' + i + '"><span class="pi">' + ic(a.label === 'Casa' ? 'home' : a.label === 'Trabajo' ? 'store' : 'pin', 16) + '</span><span class="grow" style="min-width:0"><span class="b" style="display:block">' + esc(a.label || 'Dirección') + '</span><span class="xs muted ellipsis" style="display:block">' + esc(a.address) + '</span></span>' + (on ? ic('check', 16, { sw: 3 }) : '') + '</button>' +
          '<button class="icon-btn" style="width:34px;height:34px;box-shadow:none" data-a="addrDel" data-v="' + i + '" aria-label="Borrar">' + ic('x', 15) + '</button></div>';
      }).join('') : '') +
      '<label class="label mt12" for="addrS">' + (l.length ? 'Otra dirección' : 'Dirección en ' + esc(myTown())) + '</label><textarea class="input" id="addrS" rows="2" placeholder="Calle, número y barrio">' + esc(l.some(function (a) { return a.address === cur; }) ? '' : cur) + '</textarea>' +
      '<div class="label mt8">Guardarla como</div><div class="chips" id="addrLbl">' + ['Casa', 'Trabajo', 'Otra'].map(function (t) { return '<button class="chip sm' + ((ui.addrLbl || 'Casa') === t ? ' on' : '') + '" data-a="addrLbl" data-v="' + t + '">' + t + '</button>'; }).join('') + '</div>' +
      '<button class="btn btn-primary btn-block mt12" data-a="saveAddrSheet">Guardar dirección</button>';
  }
  function addrSave(address, label, geo) {
    address = String(address || '').trim(); if (!address) return;
    S.addrs = addrList().filter(function (a) { return a.address !== address && (label === 'Otra' || a.label !== label); });
    S.addrs.unshift({ label: label || 'Casa', address: address, geo: geo || null });
    S.addrs = S.addrs.slice(0, 6);
  }

  // ---------- Cliente: «Para ti» (según lo que ya pediste) ----------
  function paraTi(here) {
    var mine = S.orders.filter(function (o) { return o.mine && o.status === 'entregado'; });
    if (!mine.length) return [];
    var ya = {}, cats = {};
    mine.forEach(function (o) { ya[o.restId] = 1; var r = R(o.restId); if (r.id) catsOf(r).forEach(function (c) { cats[c] = (cats[c] || 0) + 1; }); });
    return here.filter(function (r) { return !ya[r.id] && !isShop(r); }).map(function (r) {
      var s = catsOf(r).reduce(function (a, c) { return a + (cats[c] || 0); }, 0) + (promoOn(r) ? 2 : 0) + (abierto(r) ? 1 : 0) + (restRating(r).rating >= 4.5 ? 1 : 0);
      return [s, r];
    }).filter(function (x) { return x[0] > 1; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 6).map(function (x) { return x[1]; });
  }
  // Filtros y orden en «Cerca de ti».
  var FILTROS = [['abierto', 'Abiertos ahora'], ['promo', 'Con promoción'], ['gratis', 'Domicilio gratis'], ['top', 'Mejor calificados'], ['rapido', 'Más rápidos']];
  function etaMin(r) { var m = String(etaDe(r) || '').match(/(\d+)/); return m ? +m[1] : 99; }
  function filtrar(list) {
    var f = ui.filt || {};
    var out = list.filter(function (r) { return (!f.abierto || abierto(r)) && (!f.promo || promoOn(r)) && (!f.gratis || !r.fee || (promoOn(r) && r.promo.tipo === 'envio')); });
    if (f.top) out.sort(function (a, b) { return (restRating(b).rating || 0) - (restRating(a).rating || 0); });
    else if (f.rapido) out.sort(function (a, b) { return etaMin(a) - etaMin(b); });
    return out;
  }
  function filtrosBar() {
    var f = ui.filt || {};
    return '<div class="chips scroll mt12">' + FILTROS.map(function (x) { return '<button class="chip sm' + (f[x[0]] ? ' on' : '') + '" data-a="filt" data-v="' + x[0] + '">' + (f[x[0]] ? ic('check', 12, { sw: 3 }) : '') + x[1] + '</button>'; }).join('') + '</div>';
  }

  // ---------- Domiciliario: «Mis domicilios de hoy» ----------
  function riderHoyList() {
    if (!S.myProfile) return null;
    if (!ONLINE) return S.orders.filter(function (o) { return o.riderId === S.myProfile && isToday(o.sentAt || o.createdAt) && ['en_camino', 'entregado'].indexOf(o.status) >= 0; }).map(function (o) {
      return { id: o.id, rest_name: R(o.restId).short, status: o.status, total: o.total, fee: o.fee, pay: o.pay, cash_given: o.cashGiven, barrio: (o.customer.address || '').split(',')[0], at: o.sentAt, delivered_at: o.deliveredAt };
    });
    var c = ui.rhoy;
    if (!c || (now() - c.at > 60000 && !c.loading)) {
      ui.rhoy = { at: now(), loading: true, list: c ? c.list : null };
      CLOUD.riderHoy().then(function (l) { ui.rhoy = { at: now(), list: l || [] }; safeRender(); }, function () { ui.rhoy = { at: now(), list: c ? c.list : [] }; });
    }
    return ui.rhoy.list;
  }
  function riderHoyCard() {
    var l = riderHoyList(); if (!l) return '';
    var done = l.filter(function (x) { return x.status === 'entregado'; }), cash = done.filter(function (x) { return x.pay === 'ef'; }).reduce(function (a, x) { return a + (+x.total || 0); }, 0);
    var dom = done.reduce(function (a, x) { return a + (+x.fee || 0); }, 0);
    return '<div class="t-h2 mt24">Mis domicilios de hoy</div><div class="card mt12">' +
      '<div class="stats" style="margin:0"><div class="stat"><div class="xs muted">Entregados</div><div class="v">' + done.length + '</div><div class="xs muted">de ' + l.length + '</div></div>' +
      '<div class="stat"><div class="xs muted">Efectivo</div><div class="v">$' + Math.round(cash / 1000) + 'k</div><div class="xs muted">que cobraste</div></div>' +
      '<div class="stat"><div class="xs muted">Domicilios</div><div class="v">$' + Math.round(dom / 1000) + 'k</div><div class="xs muted">cobrados</div></div></div>' +
      (l.length ? '<div class="mt12">' + l.map(function (x) {
        return '<div class="row between small" style="padding:7px 0;border-top:1px solid var(--divider)"><span class="grow" style="min-width:0"><b>#' + String(x.id).padStart(4, '0') + '</b> · ' + esc(x.rest_name) + '<span class="xs muted ellipsis" style="display:block">' + esc(x.barrio || '') + ' · ' + (x.pay === 'ef' ? 'efectivo ' + fmt(x.total) : 'pagado por app') + '</span></span><span class="badge ' + (x.status === 'entregado' ? 'green' : 'orange') + '">' + (x.status === 'entregado' ? 'Entregado' : 'En camino') + '</span></span></div>';
      }).join('') + '</div>' : '<div class="small muted mt12">Hoy todavía no llevas pedidos.</div>') +
      '<div class="xs muted mt8">Solo para tu control. El efectivo y el domicilio los arreglas con cada negocio.</div></div>';
  }
  function setPath(path, val) {
    var parts = path.split('.'), obj = parts[0] === 'ui' ? ui : S, i = parts[0] === 'ui' ? 1 : 0;
    for (; i < parts.length - 1; i++) obj = obj[parts[i]];
    obj[parts[parts.length - 1]] = val;
    if (path.indexOf('ui.') !== 0) save();
  }
  function addToCart(restId, dishId) {
    if (S.cart.restId && S.cart.restId !== restId && cartCount() > 0) {
      sheet('<div class="t-h2">¿Empezar un carrito nuevo?</div><div class="muted mt8">Tu carrito tiene productos de ' + R(S.cart.restId).name + '. Cada pedido es de un solo restaurante, porque cada uno te lo lleva con su propio domiciliario.</div>' +
        '<div class="note green mt12 small">¿Quieres de los dos? Pide primero en ' + esc(R(S.cart.restId).short) + ' y después aquí. Puedes tener varios pedidos en curso.</div>' +
        '<button class="btn btn-primary btn-block mt16" data-a="cartFirst">Pedir primero en ' + esc(R(S.cart.restId).short) + '</button><button class="btn btn-ghost btn-block mt8" data-a="newCart" data-r="' + restId + '" data-d="' + dishId + '">Vaciar y empezar aquí</button>');
      return;
    }
    if (S.cart.restId !== restId) S.cart = { restId: restId, items: {}, mode: S.cart.restId === restId ? S.cart.mode : 'dom' };
    S.cart.items[dishId] = (S.cart.items[dishId] || 0) + 1;
    save(); render();
  }
  var A = {
    closeSheet: function () { if (ui.opt && ui.opt.edit) ui.opt = null; sheet(null); },
    // ---------- 026 gemakken ----------
    optPick: function (el) { var r = R(el.dataset.r), d = r.dishes.filter(function (x) { return x.id === el.dataset.d; })[0]; if (!d) return; cfgOf(d).sel[+el.dataset.g] = +el.dataset.v; sheetKeep(dishSheet(r, d)); },
    // Marca o quita un adicional del plato que estás armando (no va al carrito hasta «Agregar»).
    xTog: function (el) { var r = R(el.dataset.r), d = r.dishes.filter(function (x) { return x.id === el.dataset.p; })[0]; if (!d) return; var u = cfgOf(d).u[+el.dataset.i || 0]; if (!u) return; var k = u.x.indexOf(el.dataset.d); if (k >= 0) u.x.splice(k, 1); else { u.x.push(el.dataset.d); u.none = false; } sheetKeep(dishSheet(r, d)); },
    xNone: function (el) { var r = R(el.dataset.r), d = r.dishes.filter(function (x) { return x.id === el.dataset.p; })[0]; if (!d) return; var u = cfgOf(d).u[+el.dataset.i || 0]; if (!u) return; u.none = !u.none; if (u.none) u.x = []; sheetKeep(dishSheet(r, d)); },
    xSame: function (el) { var r = R(el.dataset.r), d = r.dishes.filter(function (x) { return x.id === el.dataset.p; })[0]; if (!d) return; var c = cfgOf(d), a = c.u[0], u = c.u[+el.dataset.i]; if (!u) return; u.x = a.x.slice(); u.none = a.none; u.n = a.n; sheetKeep(dishSheet(r, d)); },
    cfgQty: function (el) { var r = R(el.dataset.r), d = r.dishes.filter(function (x) { return x.id === el.dataset.d; })[0]; if (!d) return; var c = cfgOf(d); c.qty = Math.max(1, Math.min(10, c.qty + (+el.dataset.v))); cfgOf(d); sheetKeep(dishSheet(r, d)); },
    optAdd: function (el) {
      var r = R(el.dataset.r), d = r.dishes.filter(function (x) { return x.id === el.dataset.d; })[0]; if (!d || agotado(d)) return;
      var c = cfgOf(d), sel = c.sel;
      var miss = optsOf(d).map(function (g, i) { return sel[i] >= 0 ? null : g.t; }).filter(Boolean);
      if (miss.length) { ui.optTry = d.id; sheet(dishSheet(r, d)); var m1 = document.querySelector('.sheet .req-miss'); if (m1) m1.scrollIntoView({ block: 'center', behavior: 'smooth' }); toast('Elige: ' + miss.join(' y ').toLowerCase()); return; }
      // Adicionales: cada plato debe tener los suyos o «Sin adicionales», para que nadie se olvide.
      if (extrasOf(r, d).length) {
        var falta = -1; c.u.forEach(function (u, i) { if (falta < 0 && !unitOk(u)) falta = i; });
        if (falta >= 0) { ui.optTry = d.id; sheetKeep(dishSheet(r, d)); var m2 = document.querySelector('.sheet .req-miss'); if (m2) m2.scrollIntoView({ block: 'center', behavior: 'smooth' }); toast(c.qty > 1 ? 'Elige los adicionales del #' + (falta + 1) + ' o marca «Sin adicionales»' : 'Elige adicionales o marca «Sin adicionales»'); return; }
      }
      if (c.edit) {
        var nk = lineKey(d.id, sel, c.u[0].x, c.u[0].n);
        // El plato cambiado se queda en su lugar (#2 sigue siendo #2).
        if (nk !== c.edit && S.cart.items[c.edit]) {
          var old = S.cart.items, ni = {};
          Object.keys(old).forEach(function (k) {
            if (k === nk) return;
            if (k === c.edit) { if (old[k] > 1) { ni[k] = old[k] - 1; } ni[nk] = (old[nk] || 0) + 1; return; }
            ni[k] = old[k];
          });
          S.cart.items = ni; save();
        }
        ui.opt = null; sheet(null); render(); toast('Listo, cambiado'); return;
      }
      var before = dishQty(r, d);
      addToCart(r.id, lineKey(d.id, sel, c.u[0].x, c.u[0].n));
      if (dishQty(r, d) > before) {
        for (var ui2 = 1; ui2 < c.qty; ui2++) { var kk = lineKey(d.id, sel, c.u[ui2].x, c.u[ui2].n); S.cart.items[kk] = (S.cart.items[kk] || 0) + 1; }
        save(); render(); ui.opt = null; ui.optTry = null; sheet(null); toast((c.qty > 1 ? c.qty + ' × ' : '') + d.name + ' en tu carrito');
      }
    },
    codeOk: function () { var i = document.getElementById('pcode'); if (i) S.co.codigo = i.value.trim().toUpperCase(); save(); render(); var r = R(S.cart.restId); toast(cartPromo() ? '¡Código aplicado!' : r && r.promo && S.co.codigo === String(r.promo.codigo || '').toUpperCase() ? 'Vale en pedidos desde ' + fmt(r.promo.min || 0) : 'Ese código no vale aquí'); },
    filt: function (el) { var k = el.dataset.v, f = ui.filt = ui.filt || {}; f[k] = !f[k]; if (k === 'top' && f.top) f.rapido = false; if (k === 'rapido' && f.rapido) f.top = false; saveFiltros(); render(); },
    filtClear: function () { ui.filt = {}; saveFiltros(); render(); },
    shareRest: function (el) { var r = R(el.dataset.r); shareIt(r.name, 'Mira ' + r.name + ' en Pido y Ido: pides a domicilio y pagas en efectivo, Nequi o Daviplata.', appUrl('/r/' + r.id)); },
    invitarAmigo: function () { shareIt('Pido y Ido', 'Te recomiendo Pido y Ido: pides comida y lo que necesites de los negocios de ' + myTown() + ', y te lo llevan a la casa. Pagas en efectivo al recibir, o Nequi y Daviplata.', appUrl('')); },
    recibo: function (el) { var o = order(el.dataset.id); if (o) sheet(reciboSheet(o)); },
    reciboShare: function (el) { var o = order(el.dataset.id); if (o) shareIt('Recibo #' + o.id, reciboTxt(o), ''); },
    reciboPrint: function (el) { var o = order(el.dataset.id); if (o) printTicket(o, false); },
    printTk: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      sheet('<div class="t-h2">Imprimir pedido #' + o.id + '</div><div class="muted small mt4">Se abre una hoja lista para la impresora (o para guardar como PDF).</div>' +
        '<button class="btn btn-primary btn-block mt16" data-a="printGo" data-id="' + o.id + '" data-v="cocina">' + ic('utensils', 17) + ' Comanda para la cocina (sin precios)</button>' +
        '<button class="btn btn-outline btn-block mt8" data-a="printGo" data-id="' + o.id + '" data-v="">' + ic('receipt', 17) + ' Recibo con precios</button>');
    },
    printGo: function (el) { var o = order(el.dataset.id); sheet(null); if (o) printTicket(o, el.dataset.v === 'cocina'); },
    llenoSheet: function () { sheet(llenoSheet()); },
    llenoSet: function (el) {
      var v = el.dataset.v, n = +v.slice(1), p = v[0] === 'x' ? { extra_min: n } : { pausa_min: n };
      if (v[0] === 'x' && enPausa(R(S.restId))) p.pausa_min = 0;
      sheet(null); push(restEstado(p));
      toast(v === 'x0' ? 'Listo: tus tiempos de siempre' : v[0] === 'x' ? 'Los clientes ven +' + n + ' min' : n ? 'Pausa hasta las ' + hora(now() + n * 60000) : 'Pausa quitada: ya recibes pedidos');
    },
    agotadoSheet: function () { sheet(agotadoSheet()); },
    agotadoSet: function (el) {
      var r = R(S.restId), d = r.dishes.filter(function (x) { return x.id === el.dataset.v; })[0]; if (!d) return;
      var on = !agotado(d), inSheet = !!el.closest('.sheet');
      push(restEstado({ agotado: d.id, on: on }));
      if (inSheet) sheet(agotadoSheet());
      toast(on ? d.name + ': agotado hoy' : d.name + ': otra vez disponible');
    },
    zonaAdd: function () {
      var r = R(S.restId), n = String((ui.zn && ui.zn.n) || '').replace(/\s+/g, ' ').trim().slice(0, 40), fee = +String((ui.zn && ui.zn.fee) || '').replace(/\D/g, '');
      if (n.length < 3) { toast('Escribe el nombre del barrio'); return; }
      if (fee > 50000) { toast('Revisa el precio del domicilio'); return; }
      var z = (r.zonas || []).filter(function (x) { return x.n.toLowerCase() !== n.toLowerCase(); }).concat([{ n: n, fee: fee }]);
      r.zonas = z; ui.zn = { n: '', fee: '' }; render(); push(restUpdate(ONLINE ? { zonas: z } : { zonas: z })); toast(n + ' guardado');
    },
    zonaDel: function (el) { var r = R(S.restId), z = (r.zonas || []).slice(); z.splice(+el.dataset.v, 1); r.zonas = z; render(); push(restUpdate({ zonas: z })); },
    promoTipo: function (el) { ui.pr.tipo = el.dataset.v; render(); },
    gastoForm: function (el) {
      var r = R(S.restId), i = el.dataset.v != null && el.dataset.v !== '' ? +el.dataset.v : -1, g = i >= 0 ? (r.gastos || [])[i] : { n: el.dataset.n || '', p: el.dataset.p || '', a: el.dataset.k || 'plato' };
      if (g) gastoSheet(g, i);
    },
    gastoA: function (el) { ui.gs.a = el.dataset.v; document.getElementById('gsA').innerHTML = gastoAHtml(); },
    gastoSave: function () {
      var r = R(S.restId), n = String(document.getElementById('gsN').value || '').replace(/\s+/g, ' ').trim().slice(0, 30), p = +String(document.getElementById('gsP').value || '').replace(/\D/g, ''), err = document.getElementById('gsErr');
      if (!n) { err.textContent = 'Escribe el nombre, ej.: Icopor.'; return; }
      if (!(p >= 50 && p <= 20000)) { err.textContent = 'Escribe el valor en pesos, entre $50 y $20.000.'; return; }
      var l = (r.gastos || []).slice(), g = { n: n, p: p, a: ui.gs.a, on: true };
      if (ui.gs.i >= 0) { g.on = l[ui.gs.i].on !== false; l[ui.gs.i] = g; } else l.push(g);
      A.gastosPut(l, (ui.gs.i >= 0 ? 'Guardado: ' : 'Agregado: ') + n); sheet(null);
    },
    gastoOn: function (el) { var r = R(S.restId), l = (r.gastos || []).slice(), i = +el.dataset.v; if (!l[i]) return; l[i] = Object.assign({}, l[i], { on: l[i].on === false }); A.gastosPut(l, l[i].n + (l[i].on ? ' activo' : ' apagado: no se cobra')); },
    gastoDel: function (el) { var r = R(S.restId), l = (r.gastos || []).slice(), i = +el.dataset.v, g = l[i]; if (!g) return; l.splice(i, 1); A.gastosPut(l, g.n + ' quitado'); },
    gastosPut: function (l, msg) {
      var r = R(S.restId), old = r.gastos; r.gastos = l; render();
      restUpdate({ gastos: l }).then(function () { toast(msg); }, function (e) { r.gastos = old; render(); toast(/gastos/.test(String(e && e.message)) ? 'Falta un paso en la base de datos (050-gastos.sql).' : errTxt(e)); });
    },
    promoSave: function () {
      var r = R(S.restId), p = ui.pr, out = null;
      if (p.tipo) {
        var v = +String(p.valor || '').replace(/\D/g, ''), min = +String(p.min || '').replace(/\D/g, '');
        if (p.tipo === 'pct' && (v < 5 || v > 50)) { toast('El porcentaje va de 5 a 50'); return; }
        if (p.tipo === 'monto' && (v < 1000 || v > 50000)) { toast('Escribe el descuento en pesos, ej.: 3000'); return; }
        if (p.tipo === 'monto' && min && min < v * 2) { toast('El pedido mínimo debe ser al menos el doble del descuento'); return; }
        out = { tipo: p.tipo, valor: p.tipo === 'envio' ? 0 : v, min: min, codigo: String(p.codigo || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 16), hasta: p.hasta || '' };
      }
      r.promo = out; ui.pr = null; render();
      var pr = restUpdate({ promo: out }); push(pr); toast(out ? 'Promoción guardada: ' + promoTxt(r, true) : 'Promoción quitada');
      if (out) Promise.resolve(pr).then(function () { setTimeout(function () { avisarSeg('oferta', promoTxt(r)); }, 2500); }, function () {});
    },
    cdAdd: function () { var d = ui.cd || ((document.getElementById('cdIn') || {}).value); if (!d || d < hoyCo()) { toast('Elige una fecha'); return; } A.cdSet(d, true); ui.cd = ''; },
    cdHoy: function () { A.cdSet(hoyCo(), true); },
    cdDel: function (el) { A.cdSet(el.dataset.v, false); },
    cdSet: function (d, on) {
      var r = R(S.restId), l = (r.cerradoDias || []).filter(function (x) { return x !== d && x >= hoyCo(); });
      if (on) l.push(d); l.sort(); r.cerradoDias = l; render();
      push(restUpdate(ONLINE ? { cerrado_dias: l } : { cerradoDias: l })); toast(on ? (d === hoyCo() ? 'Hoy sales como «Cerrado hoy»' : 'Cerrado el ' + diaCorto(d)) : 'Abres el ' + diaCorto(d));
    },
    revAll: function (el) { var r = R(el.dataset.r); sheet('<div class="t-h2">Reseñas de ' + esc(r.short || r.name) + '</div><div class="small muted mt4"><span style="color:var(--orange)">★</span> ' + ratingTxt(r) + '</div><div class="mt12">' + reviewsOf(r.id).map(function (x) { return reviewRow(x, false); }).join('') + '</div>'); },
    revReply: function (el) {
      var x = reviewsOf(S.restId).filter(function (y) { return String(y.id) === el.dataset.id; })[0]; if (!x) return;
      sheet('<div class="t-h2">Responder a ' + esc(x.nombre || 'tu cliente') + '</div><div class="card flat mt12"><div class="xs">' + starsTxt(x.stars) + '</div><div class="small mt4">' + esc(x.review) + '</div></div>' +
        '<textarea class="input mt12" id="revRep" rows="3" maxlength="400" placeholder="Gracias por tu pedido…">' + esc(x.reply || '') + '</textarea><div class="xs muted mt4">Todos los clientes ven tu respuesta.</div>' +
        '<button class="btn btn-primary btn-block mt12" data-a="revReplySave" data-id="' + esc(String(x.id)) + '">Publicar respuesta</button>');
    },
    revReplySave: function (el) {
      var t = (document.getElementById('revRep') || {}).value || '', id = el.dataset.id;
      var l = reviewsOf(S.restId), x = l.filter(function (y) { return String(y.id) === id; })[0]; if (x) x.reply = t.trim();
      if (!ONLINE) { var o = S.orders.filter(function (y) { return String(y.dbId || y.id) === id; })[0]; if (o) { o.reviewReply = t.trim(); save(); } }
      sheet(null); render();
      if (ONLINE) push(CLOUD.restReply(+id, t.trim()).then(function () { delete ui.revs[S.restId]; }));
      toast('Respuesta publicada');
    },
    staffInvite: function () {
      if (ui.busy) return; ui.busy = true; render();
      CLOUD.staffInvite().then(function (c) { ui.busy = false; ui.equipo.code = c; render(); }, function (e) { ui.busy = false; render(); toast(errTxt(e)); });
    },
    staffRemove: function (el) {
      var uid = el.dataset.v;
      CLOUD.staffRemove(uid).then(function () { ui.equipo.list = ui.equipo.list.filter(function (x) { return x.uid !== uid; }); render(); toast('Ya no puede entrar a tu panel'); }, function (e) { toast(errTxt(e)); });
    },
    empDo: function () {
      var f = ui.emp, ph = String(f.phone || '').replace(/\D/g, '').slice(-10);
      if ((f.name || '').trim().length < 2) { f.err = 'Escribe tu nombre.'; render(); return; }
      if (ph.length !== 10) { f.err = 'Escribe tu WhatsApp (10 números).'; render(); return; }
      if (String(f.pass || '').length < 6) { f.err = 'La clave debe tener mínimo 6 letras o números.'; render(); return; }
      if (!/^\d{6}$/.test(String(f.code || '').trim())) { f.err = 'El código del negocio tiene 6 números.'; render(); return; }
      ui.busy = true; f.err = ''; render();
      CLOUD.staffJoin(ph, f.pass, f.name.trim(), String(f.code).trim()).then(function () { ui.busy = false; ui.emp = null; sync(true).then(function () { go('/rest'); toast('¡Bienvenido! Ya ves los pedidos del negocio'); }); },
        function (e) { ui.busy = false; f.err = errTxt(e); render(); });
    },
    adminGratis: function (el) {
      var A2 = ui.admin, id = el.getAttribute('data-v') || '', r = id ? (A2.list || []).filter(function (x) { return x.id === id; })[0] : null;
      if (!A2) return;
      sheet('<div class="t-h2">Ampliar el periodo sin comisión</div><div class="muted mt4 small">' + (r ? esc(r.name) + (r.gratis_hasta ? ' · ahora hasta el ' + fechaLarga(String(r.gratis_hasta).slice(0, 10)) : '') : 'Todos los negocios (' + (A2.list || []).length + '). A cada uno se le suma desde su propia fecha.') + '</div>' +
        '<div class="stack mt16" style="gap:8px">' + [[1, '+1 mes'], [2, '+2 meses'], [3, '+3 meses'], [6, '+6 meses']].map(function (x) { return '<button class="btn btn-outline btn-block" data-a="adminGratisGo" data-v="' + esc(id) + '" data-mm="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<label class="label mt16" for="ghFecha">O una fecha exacta (último día sin comisión)</label><input class="input" type="date" id="ghFecha">' +
        '<button class="btn btn-green btn-block mt8" data-a="adminGratisGo" data-v="' + esc(id) + '" data-mm="0">Guardar fecha</button>' +
        '<div class="xs muted mt12">El negocio ve en Facturación cuántos días le quedan.</div>');
    },
    adminGratisGo: function (el) {
      var A2 = ui.admin, id = el.getAttribute('data-v') || null, m = +el.getAttribute('data-mm') || 0, f = m ? null : ((document.getElementById('ghFecha') || {}).value || '');
      if (!m && !/^\d{4}-\d{2}-\d{2}$/.test(f)) { toast('Elige una fecha'); return; }
      el.disabled = true;
      CLOUD.adminGratis(A2.key, id, m, f).then(function (n) {
        sheet(null); A2.list = null; A2.loading = false; render(); toast(id ? 'Listo: periodo ampliado' : 'Listo: ampliado para ' + n + ' negocios');
      }, function (e) { el.disabled = false; toast(errTxt(e)); });
    },
    adminLeer: function (el) {
      var A2 = ui.admin, id = el.getAttribute('data-v'), ta = document.getElementById('am' + id);
      if (!A2 || A2.leyendo) return;
      A2.amTxt = A2.amTxt || {}; if (ta) A2.amTxt[id] = ta.value;
      A2.leyendo = id; render();
      CLOUD.adminLeerCarta(A2.key, id).then(function (d) {
        A2.leyendo = null; A2.leido = A2.leido || {}; A2.leido[id] = { n: d.n || 0, dudas: d.dudas || '' };
        var prev = (A2.amTxt[id] || '').trim(); A2.amTxt[id] = (prev ? prev + '\n' : '') + (d.lineas || '');
        render(); toast(d.n ? 'Listo: ' + d.n + ' platos para revisar' : 'La IA no encontró platos en las fotos');
      }, function (e) {
        A2.leyendo = null; render();
        toast({ ia_sin_clave: 'Falta la clave de la IA en Supabase (ANTHROPIC_API_KEY)', sin_fotos: 'Este negocio ya no tiene fotos', not_admin: 'Clave de administración incorrecta', ia_no: 'La IA no pudo leer estas fotos' }[e.message] || 'La IA no pudo leer la carta. Inténtalo otra vez o escríbela a mano.');
      });
    },
    adminMenuAdd: function (el) {
      var id = el.dataset.v, ta = document.getElementById('am' + id), m = menuLines(ta && ta.value);
      if (m.bad.length) { toast('Revisa la línea ' + m.bad.join(', ') + ': nombre | precio'); return; }
      if (!m.dishes.length) { toast('Escribe al menos un plato'); return; }
      el.disabled = true;
      CLOUD.adminMenuAdd(ui.admin.key, id, m.dishes).then(function (n) { ui.admin.menus = null; if (ui.admin.amTxt) delete ui.admin.amTxt[id]; if (ui.admin.leido) delete ui.admin.leido[id]; render(); toast(n + ' platos agregados'); }, function (e) { el.disabled = false; toast(errTxt(e)); });
    },
    pushOn: function () { pushSubscribe(false).then(render); },
    pushHow: function () { pushFail(new Error('ios')); },
    pushTest: function () {
      if (!ONLINE) return;
      if (!pushOk() || Notification.permission !== 'granted' || S.pushOn !== S.restId) { pushSubscribe(false).then(function (ok) { render(); if (ok) toast('Avisos activos. Toca otra vez para probar.'); }); return; }
      sheet('<div class="t-h2">Enviando el aviso de prueba…</div><div class="small muted mt4">Sal de Pido y Ido o apaga la pantalla. En unos segundos debe sonar tu celular.</div>');
      CLOUD.probarAviso().then(function (n) {
        if (!n) { sheet('<div class="t-h2">No encontramos este celular</div><div class="small muted mt4">Los avisos no quedaron guardados. Los activamos otra vez.</div><button class="btn btn-primary btn-block mt16" data-a="pushRetry">Activar otra vez</button>'); S.pushOn = null; save(); return; }
        sheet('<div class="t-h2">¿Te llegó el aviso?</div><div class="small muted mt4">Lo enviamos a ' + (n > 1 ? 'los ' + n + ' celulares' : 'este celular') + ' de tu negocio. Debe salir arriba, con sonido, en menos de 10 segundos.</div>' +
          '<button class="btn btn-green btn-block btn-xl mt16" data-a="pushTestOk">' + ic('check', 18) + ' Sí, me llegó</button><button class="btn btn-ghost btn-block mt8" data-a="pushHow">No me llegó</button>');
      }, function () { sheet(null); toast('No se pudo enviar la prueba. Revisa tu internet.'); });
    },
    pushTestOk: function () { S.pushTest = S.restId; save(); sheet(null); render(); toast('Perfecto: así te avisamos cada pedido'); },
    adminPushOn: function () {
      var A2 = ui.admin || {}, ok = function () { S.adminPush = 1; save(); render(); toast('Listo: te avisamos si un negocio no responde en 5 minutos'); }, mal = function (e) { console.warn('admin push', e); pushFail(e); };
      if (!pushOk()) { pushFail(new Error(/iPhone|iPad/.test(navigator.userAgent) ? 'ios' : 'no_push')); return; }
      Promise.resolve(Notification.permission === 'granted' ? 'granted' : Notification.requestPermission()).then(function (p) {
        if (p !== 'granted') throw new Error('denied');
        if (NATIVE) return NATIVE.getToken().then(function (t) { if (!t) throw new Error('no_token'); return CLOUD.adminPushSave(A2.key, null, t, NATIVE.platform); });
        return (vapidKey() ? Promise.resolve(vapidKey()) : CLOUD.pushKey().then(function (k) { if (!k) throw new Error('no_key'); S.vapid = k; save(); return k; })).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
          return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(vapidKey()) }); });
        }).then(function (sub) { return CLOUD.adminPushSave(A2.key, sub.toJSON(), '', ''); });
      }).then(ok, mal);
    },
    notifIosOk: function () { S.notifIosOk = 1; save(); render(); },
    pushRetry: function () { sheet(null); if (window.Notification && Notification.permission !== 'granted') A.notifOn(); else pushSubscribe(false).then(render); },
    cartFirst: function () { sheet(null); go('/confirmar'); },
    waGo: function (el) { window.open(el.href, '_blank', 'noopener'); sheet(null); },
    cat: function (el) { ui.cat = el.dataset.v || null; if (ui.cat === ui._lastCat) ui.cat = null; ui._lastCat = ui.cat; saveFiltros(); render(); },
    qset: function (el) { ui.q = el.dataset.v; render(); },
    add: function (el) { addToCart(el.dataset.r, el.dataset.d); },
    // Cambiar los adicionales de UN plato del carrito (abre la hoja con lo que tenía).
    cfgEdit: function (el) {
      var r = R(S.cart.restId), l = r && lineOf(r, el.dataset.d); if (!l) return;
      ui.opt = { d: l.id, sel: l.sel.slice(), qty: 1, u: [{ x: l.x.map(function (x) { return x.id; }), n: l.n || '', none: !l.x.length }], edit: l.key };
      sheet(dishSheet(r, l.d));
    },
    dishView: function (el) { if (ui.opt && ui.opt.edit) ui.opt = null; var r = R(el.dataset.r), d = r && r.dishes.filter(function (x) { return x.id === el.dataset.d; })[0]; if (d && isCatalog(r) && prodChoices(d).length) { ui.pq = null; ui.pqR = r.id; sheet(prodSheet(r, d)); } else if (d) sheet(dishSheet(r, d)); },
    pqPick: function (el) { var r = R(el.dataset.r), d = dishById(r, el.dataset.d); if (!d) return; var s = pqOf(d); if (s.c !== +el.dataset.v) { s.c = +el.dataset.v; s.q = (prodChoices(d)[s.c] || {}).k === '5' ? 40 : 1; } pqOf(d); sheetKeep(prodSheet(r, d)); },
    pqQty: function (el) { var r = R(el.dataset.r), d = dishById(r, el.dataset.d); if (!d) return; var s = pqOf(d), v = +el.dataset.v; s.q = Math.abs(v) === 10 ? (v > 0 ? Math.floor(s.q / 10) * 10 + 10 : Math.ceil(s.q / 10) * 10 - 10) : s.q + v; pqOf(d); sheetKeep(prodSheet(r, d)); },
    pqG: function (el) { var r = R(el.dataset.r), d = dishById(r, el.dataset.d); if (!d) return; pqOf(d).q = +el.dataset.v / 5; pqOf(d); sheetKeep(prodSheet(r, d)); },
    pqAdd: function (el) {
      var r = R(el.dataset.r), d = dishById(r, el.dataset.d); if (!d || agotado(d)) return;
      var s = pqOf(d), ch = prodChoices(d), key = lineKey(d.id, optsOf(d).length ? [s.c] : []), before = dishQty(r, d);
      addToCart(r.id, key);
      if (dishQty(r, d) > before) { S.cart.items[key] += s.q - 1; save(); ui.pq = null; sheet(null); render(); toast(cantTxt(ch[s.c], s.q) + ' de ' + d.name.toLowerCase() + ' en tu carrito'); }
    },
    dishSheetAdd: function (el) {
      var r = R(el.dataset.r), d = r.dishes.filter(function (x) { return x.id === el.dataset.d; })[0], before = dishQty(r, d);
      addToCart(r.id, d.id);
      if (dishQty(r, d) > before) { sheet(null); toast(d.name + ' en tu carrito'); }
    },
    xAdd: function (el) { var r = R(el.dataset.r), p = r.dishes.filter(function (x) { return x.id === el.dataset.p; })[0]; addToCart(r.id, el.dataset.d); if (p && S.cart.restId === r.id) sheet(dishSheet(r, p)); },
    xDec: function (el) { A.dec(el); var r = R(el.dataset.r), p = r.dishes.filter(function (x) { return x.id === el.dataset.p; })[0]; if (p) sheet(dishSheet(r, p)); },
    dishSheetDec: function (el) { A.dec(el); var r = R(el.dataset.r), d = r.dishes.filter(function (x) { return x.id === el.dataset.d; })[0]; if (d) sheet(dishSheet(r, d)); },
    rmJump: function (el) { rmJumpTo(el.dataset.v, true); },
    secGo: function (el) {
      var t = document.getElementById('sec' + el.dataset.v), bar = document.getElementById('secTabs');
      if (!t) return;
      window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0) - 4, behavior: 'smooth' });
      secMark(+el.dataset.v);
    },
    dec: function (el) { var d = el.dataset.d; S.cart.items[d] = Math.max(0, (S.cart.items[d] || 0) - 1); if (!S.cart.items[d]) delete S.cart.items[d]; if (!cartCount()) S.cart.restId = null; save(); render(); },
    newCart: function (el) { S.cart = { restId: el.dataset.r, items: {}, mode: 'dom' }; sheet(null); addToCart(el.dataset.r, el.dataset.d); },
    mode: function (el) { if (S.cart.restId !== el.dataset.r) { if (cartCount()) { toast('Primero termina o vacía tu carrito actual'); return; } S.cart = { restId: el.dataset.r, items: {}, mode: el.dataset.v }; } else S.cart.mode = el.dataset.v; save(); render(); },
    fav: function (el) {
      var id = el.dataset.id, r = R(id); if (!id || !r) return;
      S.favs = S.favs || {};
      if (S.favs[id]) { seguirSheet(r, false); return; }
      S.favs[id] = now(); save(); render();
      if (ONLINE) CLOUD.seguir(id, true).catch(function () { ui.segSynced = false; });
      seguirSheet(r, true);
    },
    segDejar: function (el) {
      var id = el.dataset.id; if (!S.favs) return;
      delete S.favs[id]; S.segMudos = (S.segMudos || []).filter(function (x) { return x !== id; }); save(); sheet(null); render();
      if (ONLINE) CLOUD.seguir(id, false).catch(function () { ui.segSynced = false; });
      toast('Ya no sigues a ' + ((R(id) || {}).short || 'este negocio'));
    },
    segMudo: function (el) {
      var id = el.dataset.id, mudo = !segMudo(id);
      S.segMudos = (S.segMudos || []).filter(function (x) { return x !== id; }); if (mudo) S.segMudos.push(id); save();
      if (ONLINE) CLOUD.seguirAvisos(id, !mudo).catch(function () {});
      seguirSheet(R(id), false); toast(mudo ? 'Avisos apagados. Lo sigues viendo en tu Inicio.' : 'Avisos activados');
    },
    segAvisos: function (el) {
      var r = R(el.dataset.id);
      if (!ONLINE) { S.demoAvisos = true; save(); seguirSheet(r, true); toast('Listo: te avisamos de sus ofertas'); return; }
      custWebPush().then(function () { seguirSheet(r, true); toast('Listo: te avisamos de sus ofertas'); }, function (e) { pushFail(e); });
    },
    pay: function (el) { S.co.pay = el.dataset.v; save(); render(); },
    waOk: function () { S.user.waOk = !S.user.waOk; save(); render(); },
    legalOk: function () { S.legalOk = Date.now(); ui.legalErr = false; save(); render(); },
    edadOk: function () { ui.edadOk = !ui.edadOk; ui.edadErr = false; render(); },
    entEdad: function () { if (ui.ent) { ui.ent.edad = !ui.ent.edad; ui.ent.msg = ''; render(); } },
    regLegal: function () { ui.reg = ui.reg || {}; ui.reg.legal = !ui.reg.legal; if (ui.regErr) ui.regErr.legal = 0; render(); },
    notifOn: function () {
      try { Notification.requestPermission().then(function (p) { render(); if (p === 'granted' && pushOk()) { pushSubscribe(false); return; } if (p === 'granted') toast('Listo: te avisamos cada pedido nuevo'); else pushFail(new Error('denied')); }); } catch (e) {}
    },
    probarSonido: function () { beep('nuevo'); toast('Así suena un pedido nuevo. Sube el volumen del celular.'); },
    setupHide: function (el) { (S.setupHide = S.setupHide || {})[el.dataset.v] = 1; save(); render(); },
    aprobOk: function (el) { if (S.aprobNuevo) delete S.aprobNuevo[el.dataset.v]; save(); render(); },
    reviewInfo: function () {
      var sup = supportWa();
      sheet('<div class="t-h3">Los clientes todavía no ven tu negocio</div><div class="small muted mt8">Pido y Ido revisa los negocios nuevos, o ocultó el tuyo por quejas o datos que no coinciden. Escríbenos y lo vemos contigo. Mientras tanto puedes seguir con tu menú, fotos y mapa.</div>' +
        (sup ? '<a class="btn btn-green btn-block mt16" target="_blank" rel="noopener" href="' + waLink(sup, 'Hola, mi negocio ' + (R(S.restId) || {}).name + ' todavía no aparece en Pido y Ido.') + '">' + ic('msg', 18) + ' Escribirle a Pido y Ido</a>' : '') +
        '<button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Entendido</button>');
    },
    recoveryNew: function () {
      if (!ONLINE || ui.busy) return;
      CLOUD.newRecoveryCode().then(function (code) {
        S.hasRecovery = true;
        sheet('<div class="t-h3">Tu código para recuperar la clave</div><div class="small muted mt8">Guárdalo en un lugar seguro: anótalo o tómale una foto. Lo vas a necesitar si olvidas tu clave. No se lo des a nadie.</div>' +
          '<div class="num center mt16" style="font-size:30px;letter-spacing:4px;padding:14px;border-radius:14px;background:var(--soft)">' + esc(code) + '</div>' +
          '<div class="xs muted center mt8">Solo te lo mostramos esta vez. Si lo pierdes, crea uno nuevo desde tu panel.</div>' +
          '<button class="btn btn-primary btn-block mt16" data-a="closeSheet">Ya lo guardé</button>');
        render();
      }, function (e) { toast(/not_allowed/.test(String(e && e.message)) ? 'Inicia sesión con tu negocio.' : errTxt(e)); });
    },
    adminFind: function () { render(); },
    admVivoPer: function (el) { if (ui.admin) ui.admin.opPer = el.dataset.v; render(); },
    admVivoAct: function () { if (ui.admin) ui.admin.opAt = 0; render(); },
    admVivoTip: function (el) { toast(el.dataset.v); },
    admVivoPed: function (el) { var o = ((ui.admin && ui.admin.op || {}).pedidos || []).filter(function (x) { return String(x.id) === el.dataset.v; })[0]; if (o) vSheetPedido(o); },
    admBorrar: function (el) {
      var t = el.dataset.t, n = el.dataset.n || '', p = +el.dataset.p || 0;
      sheet('<div class="t-h2">¿Eliminar ' + (t === 'rider' ? 'a ' : '') + esc(n) + '?</div>' +
        '<div class="note red mt12"><b>No se puede deshacer.</b> ' + (t === 'rider' ? 'Se borran su perfil, su foto y sus documentos, y desaparece de la lista de todos los negocios.' :
          'Se borran el negocio, su menú, sus fotos' + (p ? ' y sus <b>' + p + ' pedido' + (p === 1 ? '' : 's') + '</b> (también del historial de los clientes)' : '') + '. Si solo quieres que no salga en la app, usa «Ocultar».') + '</div>' +
        '<button class="btn btn-block mt16" style="background:#C0392B;color:#fff" data-a="admBorrarSi" data-t="' + esc(t) + '" data-v="' + esc(el.dataset.v) + '" data-n="' + esc(n) + '">Sí, eliminar</button>' +
        '<button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Cancelar</button>');
    },
    admBorrarSi: function (el) {
      var A2 = ui.admin, t = el.dataset.t, id = el.dataset.v, n = el.dataset.n; if (!A2 || ui.busy) return;
      ui.busy = true; el.disabled = true; el.textContent = 'Eliminando…';
      CLOUD.adminBorrar(A2.key, t, id).then(function () {
        ui.busy = false; sheet('');
        if (t === 'rider') A2.domis = (A2.domis || []).filter(function (d) { return d.id !== id; });
        else { A2.list = (A2.list || []).filter(function (r) { return r.id !== id; }); for (var i = RESTAURANTS.length - 1; i >= 0; i--) if (RESTAURANTS[i].id === id) RESTAURANTS.splice(i, 1); }
        A2.op = null; render(); toast(n + ' quedó eliminado');
      }, function (e) { ui.busy = false; sheet(''); toast(/not_admin/.test(String(e && e.message)) ? 'Solo la administración puede eliminar.' : 'No se pudo eliminar: ' + errTxt(e)); });
    },
    admDomF: function (el) { if (ui.admin) ui.admin.domF = el.dataset.v; render(); },
    adminTab: function (el) { if (ui.admin) { ui.admin.tab = el.dataset.v; ui.admin.cli = null; if (el.dataset.v === 'dom') ui.admin.domis = null; if (el.dataset.v === 'pag') ui.admin.pagOp = null; } render(); },
    adminCli: function (el) { if (ui.admin) { ui.admin.cli = el.dataset.v; ui.admin.det = null; } render(); window.scrollTo(0, 0); },
    adminCliBack: function () { if (ui.admin) { ui.admin.cli = null; ui.admin.det = null; ui.admin.cl = null; } render(); },
    adminNeed: function () {
      var A2 = ui.admin; if (!A2 || ui.busy) return;
      ui.busy = true;
      CLOUD.adminSetNeedPhone(A2.key, !A2.need).then(function () { ui.busy = false; A2.need = !A2.need; render(); toast(A2.need ? 'Ahora se pide número confirmado para pedir' : 'Ya no se pide número confirmado'); },
        function (e) { ui.busy = false; toast(errTxt(e)); });
    },
    adminBlock: function () {
      var A2 = ui.admin, d = A2 && A2.det; if (!d || ui.busy) return;
      var on = !d.bloqueo, why = '';
      if (on) { why = window.prompt('¿Por qué lo bloqueas? (lo ves solo tú)', 'No pagó'); if (why === null) return; }
      ui.busy = true;
      CLOUD.adminBlock(A2.key, d.phone, on, why).then(function () { ui.busy = false; d.bloqueo = on ? { reason: why, at: new Date().toISOString() } : null; A2.cl = null; render(); toast(on ? 'Número bloqueado' : 'Número desbloqueado'); },
        function (e) { ui.busy = false; toast(errTxt(e)); });
    },
    datosTel: function () {
      var f = ui.datos; if (!f || ui.busy) return;
      var phone = fullPhone(S.user.phone, S.user.cc);
      if (!phone) { f.msg = (S.user.cc || '57') === '57' ? 'Escribe tu celular de 10 números.' : 'Revisa tu número de celular.'; render(); var pe = document.getElementById('ph'); if (pe) pe.focus(); return; }
      if (loginOn() && (phone.length !== 10 || phone[0] !== '3')) { f.msg = 'Por ahora confirmamos solo celulares de Colombia (empiezan por 3).'; render(); return; }
      f.msg = ''; S.legalOk = S.legalOk || Date.now(); save();
      var toName = function () { f.step = 'name'; render(); setTimeout(function () { var n = document.getElementById('nm'); if (n && !n.value) n.focus(); }, 60); };
      if (!loginOn() || S.custPhone === phone) return toName();
      if (f.sentAt && now() - f.sentAt < 60000 && f.phone === phone) { f.step = 'code'; render(); return; }
      f.phone = phone; ui.busy = true; render();
      CLOUD.sendCode(phone).then(function () { ui.busy = false; f.step = 'code'; f.code = ''; f.sentAt = now(); render(); setTimeout(function () { var c = document.getElementById('dCode'); if (c) c.focus(); }, 60); },
        function (e) { ui.busy = false; f.msg = codeErr(e); render(); });
    },
    datosReenviar: function () { var f = ui.datos; if (!f) return; f.sentAt = 0; A.datosTel(); },
    datosPegar: function () {
      navigator.clipboard.readText().then(function (t) {
        var d = String(t || '').replace(/\D/g, '').slice(0, 6); if (!ui.datos) return;
        if (d.length !== 6) { toast('No encontramos un código de 6 números'); return; }
        ui.datos.code = d; render(); A.datosCode();
      }, function () { toast('Escribe el código a mano'); });
    },
    datosCode: function () {
      var f = ui.datos; if (!f || ui.busy) return;
      var el = document.getElementById('dCode'); if (el) f.code = el.value.replace(/\D/g, '').slice(0, 6);
      if (String(f.code || '').length !== 6) { f.msg = 'El código tiene 6 números.'; render(); return; }
      f.msg = ''; ui.busy = true; render();
      CLOUD.verifyCode(f.phone, f.code).then(function () {
        ui.busy = false; S.custPhone = f.phone; S.user.phone = f.phone; S.user.cc = '57'; f.step = 'name'; f.code = ''; save();
        render(); setTimeout(function () { var n = document.getElementById('nm'); if (n && !n.value) n.focus(); }, 60);
        sync(true).then(render, function () {});
      }, function (e) { ui.busy = false; f.code = ''; f.msg = codeErr(e); render(); });
    },
    datosAtras: function () {
      var f = ui.datos; if (!f) return;
      if (f.step === 'name' && loginOn() && S.custPhone) { ui.datosEdit = false; go('/r/' + S.cart.restId); return; }
      f.step = 'tel'; f.msg = ''; render();
    },
    datosListo: function () {
      var f = ui.datos || {}, nm = String(S.user.name || '').replace(/\s+/g, ' ').trim();
      if (nm.length < 2) { f.msg = 'Escribe tu nombre.'; render(); var n = document.getElementById('nm'); if (n) n.focus(); return; }
      S.user.name = nm; S.datosOk = Date.now(); ui.datos = null; ui.datosEdit = false; save(); render();
      try { window.scrollTo(0, 0); } catch (e) {}
      toast('¡Listo, ' + first(nm) + '! Ya puedes pedir.');
    },
    datosCancelar: function () { ui.datos = null; ui.datosEdit = false; render(); },
    datosCambiar: function () { ui.datosEdit = true; ui.datos = { step: loginOn() && S.custPhone ? 'name' : 'tel', msg: '' }; render(); },
    cuentaEnviar: function () {
      var f = ui.cuenta; if (!f || ui.busy) return;
      var ph = String(f.phone || '').replace(/\D/g, '').slice(-10);
      if (ph.length !== 10 || ph[0] !== '3') { f.msg = 'Escribe tu celular de 10 números (empieza por 3).'; render(); return; }
      if (f.sentAt && now() - f.sentAt < 60000 && f.phone === f.sentTo) { f.step = 2; render(); return; }
      f.phone = ph; f.msg = ''; ui.busy = true; render();
      CLOUD.sendCode(ph).then(function () { ui.busy = false; f.step = 2; f.code = ''; f.sentAt = now(); f.sentTo = ph; render(); setTimeout(function () { var c = document.getElementById('cu2'); if (c) c.focus(); }, 50); },
        function (e) { ui.busy = false; f.msg = codeErr(e); render(); });
    },
    cuentaCambiar: function () { if (ui.cuenta) { ui.cuenta.step = 1; ui.cuenta.msg = ''; } render(); },
    cuentaVerificar: function (el) {
      var f = ui.cuenta; if (!f || ui.busy) return;
      var code = String(f.code || '').replace(/\D/g, '');
      if (code.length !== 6) { f.msg = 'El código tiene 6 números.'; render(); return; }
      var next = (el && el.dataset && el.dataset.next) || (parse().query.next) || '/perfil';
      f.msg = ''; ui.busy = true; render();
      CLOUD.verifyCode(f.phone, code).then(function (moved) {
        ui.busy = false; S.custPhone = f.phone; S.user.phone = f.phone; ui.cuenta = null; save();
        return sync(true).then(function () { go(next); toast(moved ? '¡Listo! Tu número quedó confirmado y tus pedidos quedaron guardados.' : '¡Listo! Tu número quedó confirmado.'); });
      }, function (e) { ui.busy = false; f.msg = codeErr(e); render(); });
    },
    cuentaSalir: function () {
      if (ui.busy) return;
      ui.busy = true;
      CLOUD.custLogout().then(function () { ui.busy = false; S.custPhone = ''; S.orders = S.orders.filter(function (o) { return !o.mine; }); S.reward = null; save(); return sync(true); }).then(function () { go('/perfil'); toast('Saliste de tu cuenta'); });
    },
    adminAuto: function () {
      var A2 = ui.admin; if (!A2 || ui.busy) return;
      ui.busy = true;
      CLOUD.adminSetAuto(A2.key, !A2.auto).then(function () { ui.busy = false; A2.auto = !A2.auto; render(); toast(A2.auto ? 'Los negocios nuevos salen de una vez' : 'Los negocios nuevos esperan tu aprobación'); },
        function (e) { ui.busy = false; toast(errTxt(e)); });
    },
    adminKind: function (el) {
      var A2 = ui.admin, r = A2 && A2.list && A2.list.filter(function (x) { return x.id === el.dataset.v; })[0]; if (!r) return;
      sheet('<div class="t-h2">Tipo de ' + esc(r.name) + '</div><div class="xs muted mt4">Los de Comida tienen menú; las tiendas reciben una lista.</div>' +
        kindGroups(r.kind || 'restaurante', 'adminKindSet').replace(/data-a="adminKindSet"/g, 'data-a="adminKindSet" data-r="' + esc(r.id) + '"'));
    },
    adminKindSet: function (el) {
      var A2 = ui.admin, r = A2 && A2.list && A2.list.filter(function (x) { return x.id === el.dataset.r; })[0];
      if (!r || ui.busy) return;
      ui.busy = true;
      CLOUD.adminSetKind(A2.key, r.id, el.dataset.v).then(function () { ui.busy = false; r.kind = el.dataset.v; sheet(''); render(); toast(r.name + ': ' + kindOf(r).t); },
        function (e) { ui.busy = false; toast(errTxt(e)); });
    },
    adminToggle: function (el) {
      var A2 = ui.admin, r = A2 && A2.list && A2.list.filter(function (x) { return x.id === el.dataset.v; })[0];
      if (!r || ui.busy) return;
      ui.busy = true;
      CLOUD.adminSet(A2.key, r.id, !r.visible).then(function () { ui.busy = false; r.visible = !r.visible; if (r.visible) (A2.recien = A2.recien || {})[r.id] = 1; render(); toast(r.visible ? r.name + ' aprobado: ya está Activo' : r.name + ' quedó oculto'); },
        function (e) { ui.busy = false; toast(errTxt(e)); });
    },
    claveDo: function () {
      var f = ui.clave || {}, ph = String(f.phone || '').replace(/\D/g, '');
      if (ph.length !== 10) { ui.claveMsg = 'Escribe el WhatsApp del negocio (10 números).'; render(); return; }
      if (String(f.code || '').trim().length < 6) { ui.claveMsg = 'Escribe tu código de recuperación.'; render(); return; }
      if (String(f.pass || '').length < 6) { ui.claveMsg = 'La clave nueva debe tener mínimo 6 letras o números.'; render(); return; }
      if (ui.busy) return;
      ui.busy = true; ui.claveMsg = ''; render();
      CLOUD.resetClave(ph, f.code, f.pass).then(function (r) {
        ui.busy = false;
        var msg = { incorrecto: 'Ese código no es correcto.', bloqueado: 'Demasiados intentos. Escríbele a Pido y Ido para que te ayudemos.', sin_codigo: 'Este negocio no tiene código guardado. Escríbele a Pido y Ido.', no_existe: 'No hay ningún negocio con ese número.', clave_corta: 'La clave nueva debe tener mínimo 6 letras o números.' }[r];
        if (msg) { ui.claveMsg = msg; render(); return; }
        ui.login = { phone: f.phone, pass: '' }; ui.clave = null; go('/rest/login'); toast('Listo. Entra con tu clave nueva.');
      }, function (e) { ui.busy = false; ui.claveMsg = errTxt(e); render(); });
    },
    markPaid: function (el) {
      var o = order(el.dataset.id); if (!o || o.paidClaimAt) return;
      o.paidClaimAt = now(); S.payOut = null; save(); sheet(null); render();
      if (ONLINE) push(CLOUD.markPaid(o.dbId));
      celebrate(o, 'paid');
    },
    copyPay: function (el) { copyTxt(el.dataset.v, 'Número copiado: ' + el.dataset.v); },
    // No existe un enlace público de Nequi/Daviplata que abra el pago con número y valor, ni que regrese solo a la app.
    // Copiamos el número, abrimos la app (Android) y al volver preguntamos si ya transfirió.
    payApp: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      var ct = contactFor(o), num = payDigits(ct), nq = o.pay === 'nequi';
      S.payOut = { id: o.id, at: now() }; save();
      copyTxt(num, 'Número copiado. Pégalo en ' + (nq ? 'Nequi' : 'Daviplata') + ' y transfiere ' + fmt(o.total));
      var pkg = nq ? 'com.nequi.MobileApp' : 'com.davivienda.daviplataapp';
      if (/android/i.test(navigator.userAgent)) setTimeout(function () { location.href = 'intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=' + pkg + ';end'; }, 350);
      else sheet('<div class="t-h2">Abre ' + (nq ? 'Nequi' : 'Daviplata') + '</div><div class="muted mt8">Ya copiamos el número <b>' + esc(ct.nequi) + '</b>. Abre la app, toca <b>Enviar</b>, pega el número y transfiere <b>' + fmt(o.total) + '</b>.</div><div class="muted mt8">Cuando vuelvas aquí te preguntamos si ya pagaste.</div><button class="btn btn-primary btn-block mt16" data-a="closeSheet">Entendido</button>');
    },
    payNotYet: function () { S.payOut = null; save(); sheet(null); },
    cash: function (el) { S.co.cash = el.dataset.v; save(); render(); },
    coDel: function (el) { delete S.cart.items[el.dataset.d]; if (!cartCount()) S.cart.restId = null; save(); render(); },
    coAdd: function (el) { S.cart.items[el.dataset.d] = (S.cart.items[el.dataset.d] || 0) + 1; save(); render(); },
    coDec: function (el) {
      var d = el.dataset.d, n = (S.cart.items[d] || 0) - 1;
      if (n > 0) { S.cart.items[d] = n; save(); render(); return; }
      if (cartLines().length === 1) { sheet('<div class="t-h2">¿Quitar el último plato?</div><div class="muted mt8">Tu carrito queda vacío.</div><button class="btn btn-primary btn-block mt16" data-a="coDecOk" data-d="' + esc(d) + '">Sí, quitarlo</button><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">No, dejarlo</button>'); return; }
      delete S.cart.items[d]; save(); render(); toast('Quitado del pedido');
    },
    coDecOk: function (el) { delete S.cart.items[el.dataset.d]; sheet(null); A.clearCart(); },
    billAdd: function (el) { var b = S.co.bills = S.co.bills || {}; b[el.dataset.v] = Math.min(9, (b[el.dataset.v] || 0) + 1); S.co.cash = 'bills'; save(); render(); },
    billDec: function (el) { var b = S.co.bills = S.co.bills || {}; b[el.dataset.v] = Math.max(0, (b[el.dataset.v] || 0) - 1); if (!b[el.dataset.v]) delete b[el.dataset.v]; save(); render(); },
    whenNow: function () { S.co.later = false; save(); render(); },
    whenLater: function () { S.co.later = true; save(); render(); },
    whenDay: function (el) { S.co.day = +el.dataset.v; S.co.when = null; save(); render(); },
    whenPick: function (el) { S.co.when = +el.dataset.v; S.co.later = true; save(); render(); },
    clearCart: function () { if (S.cart.addTo) return A.addQuit(); ui.again = null; S.cart = { restId: null, items: {}, mode: 'dom' }; save(); go('/inicio'); },
    geo: function () {
      if (ONLINE) {
        var r = R(S.cart.restId);
        openMap({ title: '¿Dónde está tu casa?', sub: 'Mueve el mapa hasta que el pin quede encima de tu casa.', start: S.co.geo || (hasLoc(r) ? r : null),
          zone: hasLoc(r) ? r : null, onPick: function (g) { S.co.geo = g; save(); render(); toast('Casa marcada'); } });
        return;
      }
      if (!navigator.geolocation) { toast('Tu celular no permite ubicación'); return; }
      toast('Buscando tu ubicación…');
      navigator.geolocation.getCurrentPosition(function (p) { S.co.geo = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }; save(); render(); toast('Ubicación guardada'); },
        function () { toast('No pudimos ver tu ubicación. Igual llega con la dirección escrita.'); }, { enableHighAccuracy: true, timeout: 10000 });
    },
    placeOrder: function () {
      var lines = cartLines(), shop = cartShop();
      if (shop && !wishHas()) { toast('Escribe lo que necesitas'); go('/r/' + S.cart.restId); return; }
      if (!lines.length && !shop) return;
      if (!S.legalOk) { ui.legalErr = true; render(); toast('Marca la casilla para autorizar el uso de tus datos'); return; }
      if (kindOf(R(S.cart.restId)).id === 'licorera' && !ui.edadOk) { ui.edadErr = true; render(); toast('Confirma que eres mayor de 18 años'); return; }
      var r = R(S.cart.restId);
      var addr = (S.user.address || '').trim(), phone = fullPhone(S.user.phone, S.user.cc);
      if (S.cart.mode === 'dom' && addr.length < 6) { toast('Escribe tu dirección para que te encuentren'); var a = document.getElementById('addr'); if (a) { a.classList.add('err'); a.focus(); } return; }
      if (ONLINE && S.cart.mode === 'dom' && !S.co.geo) { toast('Marca tu casa en el mapa'); A.geo(); return; }
      if (ONLINE && S.cart.mode === 'dom' && tooFar(r, S.co.geo)) { toast('Estás fuera de la zona de entrega. Elige Recoger.'); return; }
      var when = wantsLater(r) ? S.co.when : null;
      if (wantsLater(r) && (!when || when < now() + 45 * 60000)) { S.co.when = null; render(); toast('Elige a qué hora lo quieres'); return; }
      if (!(S.user.name || '').trim()) { toast('Escribe tu nombre'); return; }
      if (loginOn() && S.custPhone) phone = S.custPhone;
      if (!phone) { toast((S.user.cc || '57') === '57' ? 'Escribe tu celular (10 números)' : 'Revisa tu número de celular'); var pe = document.getElementById('ph'); if (pe) { pe.classList.add('err'); pe.focus(); } return; }
      if (needLogin() && phone.length !== 10) { toast('Por ahora confirmamos solo celulares de Colombia'); return; }
      if (needLogin()) { ui.cuenta = { phone: phone.slice(-10), code: '', step: 1, msg: '' }; save(); go('/cuenta?next=/confirmar'); toast('Confirma tu número una vez y listo'); return; }
      if (lines.some(function (l) { return l.off; })) { toast('Quita lo que está agotado hoy'); return; }
      var sub = cartSubtotal(), fee = cartFee(), emp = cartEmp(), disc = cartDiscount(), prm = cartPromo(), total = Math.max(sub + fee + emp - disc - prm, 0);
      var bills = S.co.pay === 'ef' && S.co.cash === 'bills' ? billsSum() : 0;
      if (bills && !shop && bills < total) { toast('Con esos billetes te faltan ' + fmt(total - bills)); return; }
      var o = {
        id: String(S.nextId++).padStart(4, '0'), restId: r.id, mine: true,
        customer: { name: S.user.name.trim(), phone: phone, address: S.cart.mode === 'dom' ? addr : 'Recoge en el local', wa: !!S.user.waOk && waOn() },
        items: lines.map(function (l) { var it = { id: l.dishId || l.id, name: l.name, price: l.price, qty: l.qty, o: l.sel || [] }, pl = prodLine(r, l);
          // Gramos: una sola línea «Pechuga de pollo (750 g)» (igual que el servidor); q5 = cuántos de 5 g se mandan.
          if (pl && pl.g5) { it.name = pl.name + ' (' + pl.cant + ')'; it.price = l.price * l.qty; it.qty = 1; it.q5 = l.qty; } if ((l.x || []).length || l.n) { it.b = l.b; it.x = (l.x || []).map(function (x) { return { id: x.id, n: x.n, p: x.p }; }); it.n = l.n || ''; } return it; }),
        subtotal: sub, fee: fee, empaque: emp, gastos: gastosLines(r, lines), total: total, discount: disc, promoDesc: prm, promoTxt: prm ? promoTxt(r, true) : '', zona: S.cart.mode === 'dom' && zonaFee(r) != null ? S.co.zona : '', mode: S.cart.mode, note: S.co.note, pay: S.co.pay,
        cashGiven: S.co.pay === 'ef' ? (bills || (shop ? 0 : total)) : 0, cashBills: bills ? billsTxt(S.co.bills) : '',
        pin: randPin(), status: 'recibido', createdAt: now(), geo: S.co.geo, scheduledFor: when,
        ref: S.ref && S.ref.restId === r.id ? { slug: S.ref.slug } : null
      };
      if (shop) { o.wish = String(S.cart.wish || '').trim().slice(0, 1000) || '(Ver la foto)'; o.wishImg = S.cart.wishImg || ''; }
      var finish = function () {
        if (o.mode === 'dom' && o.customer.address) addrSave(o.customer.address, (addrList().filter(function (a) { return a.address === o.customer.address; })[0] || {}).label || (addrList().some(function (a) { return a.label === 'Casa'; }) ? 'Otra' : 'Casa'), o.geo);
        S.orders.unshift(o); ui.again = null; S.co.codigo = '';
        S.cart = { restId: null, items: {}, mode: 'dom' }; S.co.note = ''; S.co.cash = 'exact'; S.co.bills = {}; S.co.later = false; S.co.when = null; S.co.day = 0; if (!ONLINE) S.co.geo = null;
        save(); go('/pedido/' + o.id); celebrate(o, 'placed'); custPush(true);
      };
      if (!ONLINE) return finish();
      if (ui.busy) return;
      ui.busy = true; render();
      CLOUD.placeOrder({ rest_id: r.id, items: o.items.map(function (i) { return { id: i.id, qty: i.q5 || i.qty, o: i.o, x: (i.x || []).map(function (x) { return x.id; }), n: i.n || '' }; }), codigo: S.co.codigo || undefined, zona: o.zona || undefined, mode: o.mode, note: o.note, pay: o.pay, cash_given: o.cashGiven,
        customer: o.customer, geo: o.geo, ref_slug: o.ref ? o.ref.slug : null, wish: shop ? o.wish : undefined, wish_img: shop ? o.wishImg : undefined, scheduled_for: when ? new Date(when).toISOString() : undefined })
        .then(function (res) { ui.busy = false; o.dbId = res.id; o.id = String(res.id).padStart(4, '0'); o.pin = res.pin; if (res.total != null) { o.total = res.total + (res.empaque == null ? emp : 0); if (res.empaque != null) o.empaque = res.empaque; o.discount = res.discount || 0; o.promoDesc = res.promo || 0; if (res.fee != null) o.fee = res.fee; } else { o.total = sub + fee + emp; o.discount = 0; } finish(); sync(); CLOUD.avisarPush(res.id); },
          function (e) { ui.busy = false; render(); toast(errTxt(e)); sync(); });
    },
    // ---------- Agregar algo a un pedido en curso ----------
    addStart: function (el) {
      var o = order(el.dataset.id); if (!addOk(o)) { toast('Ya no se puede agregar a este pedido'); return; }
      if (!S.cart.addTo && S.cart.restId && cartCount()) S.cartStash = S.cart;
      S.cart = { restId: o.restId, items: {}, mode: o.mode || 'dom', addTo: o.id }; S.co.cash = 'exact'; S.co.bills = {};
      save(); go('/r/' + o.restId); toast('Elige lo que quieres agregar');
    },
    addQuit: function () {
      var id = S.cart.addTo; S.cart = S.cartStash || { restId: null, items: {}, mode: 'dom' }; S.cartStash = null; sheet(null);
      save(); go(id && order(id) ? '/pedido/' + id : '/pedidos');
    },
    placeAdd: function () {
      var o = addTarget(), r = R(S.cart.restId); if (!o || !addOk(o)) { render(); return; }
      var lines = cartLines(); if (!lines.length || ui.busy) return;
      if (lines.some(function (l) { return l.off; })) { toast('Quita lo que está agotado hoy'); return; }
      var sub = cartSubtotal(), tot = addTotal(o, sub), n = (o.agregados || []).length + 1;
      var bills = o.pay === 'ef' && S.co.cash === 'bills' ? billsSum() : 0;
      if (bills && bills < tot) { toast('Con esos billetes te faltan ' + fmt(tot - bills)); return; }
      var cash = o.pay === 'ef' ? (bills || (S.co.cash === 'exact' && o.cashGiven >= tot ? o.cashGiven : tot)) : 0;
      var its = lines.map(function (l) { var it = { id: l.dishId || l.id, name: l.name, price: l.price, qty: l.qty, o: l.sel || [], add: n }; if ((l.x || []).length || l.n) { it.b = l.b; it.x = l.x || []; it.n = l.n || ''; } return it; });
      var done = function (estado) {
        S.cart = S.cartStash || { restId: null, items: {}, mode: 'dom' }; S.cartStash = null; S.co.cash = 'exact'; S.co.bills = {};
        save(); go('/pedido/' + o.id);
        toast(estado === 'ok' ? 'Listo, se sumó a tu pedido' : 'Le preguntamos a ' + r.short + '. Te avisamos aquí.');
      };
      var local = function (estado) {
        if (o.pay === 'ef') o.cashBills = bills ? billsTxt(S.co.bills) : cash === tot ? '' : o.cashBills;
        if (estado === 'ok') { addMerge(o, its, sub, cash); o.agregados = (o.agregados || []).concat([{ n: n, sub: sub, estado: 'ok', at: now(), directo: true }]); }
        else o.agregar = { n: n, lines: its, sub: sub, cash: cash, at: now() };
      };
      if (!ONLINE) { var est = o.status === 'recibido' ? 'ok' : 'pendiente'; local(est); return done(est); }
      ui.busy = true; render();
      CLOUD.addToOrder(o.dbId, { items: its.map(function (i) { return { id: i.id, qty: i.qty, o: i.o, x: (i.x || []).map(function (x) { return x.id; }), n: i.n || '' }; }), cash_given: cash })
        .then(function (res) { ui.busy = false; local(res.estado); if (res.estado !== 'ok') CLOUD.avisarAgregar(o.dbId); done(res.estado); sync(); },
          function (e) { ui.busy = false; render(); toast(errTxt(e)); sync(); });
    },
    addCancelAsk: function (el) { sheet('<div class="t-h2">¿Ya no lo quieres?</div><div class="muted mt8">Quitamos lo que agregaste. Tu pedido sigue como estaba.</div><button class="btn btn-primary btn-block mt16" data-a="addCancel" data-id="' + esc(el.dataset.id) + '">Sí, quitarlo</button><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">No, dejarlo</button>'); },
    addCancel: function (el) {
      var o = order(el.dataset.id); sheet(null); if (!o || !o.agregar) return;
      o.agregar = null; addPrev = null; save(); render(); toast('Listo, tu pedido sigue como estaba');
      if (ONLINE) push(CLOUD.addCancel(o.dbId));
    },
    addSi: function (el) {
      var o = order(el.dataset.id); if (!o || !o.agregar) return; var a = o.agregar;
      addMerge(o, a.lines, a.sub, a.cash); o.agregados = (o.agregados || []).concat([{ n: a.n, sub: a.sub, estado: 'ok', at: now() }]); o.agregar = null;
      save(); render(); toast('Agregado al pedido #' + o.id);
      if (ONLINE) push(CLOUD.restAgregar(o.dbId, true, ''));
    },
    addNoAsk: function (el) {
      var id = esc(el.dataset.id);
      sheet('<div class="t-h2">¿Por qué no se puede?</div><div class="muted mt8">El cliente lo ve en su app. Su pedido sigue igual.</div>' +
        ['Ya está casi listo', 'Se nos acabó', 'Ahora no alcanzamos'].map(function (m) { return '<button class="btn btn-outline btn-block mt8" data-a="addNo" data-id="' + id + '" data-v="' + m + '">' + m + '</button>'; }).join('') +
        '<button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Volver</button>');
    },
    addNo: function (el) {
      var o = order(el.dataset.id); sheet(null); if (!o || !o.agregar) return; var a = o.agregar;
      o.agregados = (o.agregados || []).concat([{ n: a.n, sub: a.sub, lines: a.lines, estado: 'no', motivo: el.dataset.v, at: now() }]); o.agregar = null;
      save(); render(); toast('Le avisamos al cliente');
      if (ONLINE) push(CLOUD.restAgregar(o.dbId, false, el.dataset.v));
    },
    cancelOrder: function (el) { var o = order(el.dataset.id); if (o && (o.status === 'recibido' || (o.wish && o.status === 'preparando'))) { o.status = 'cancelado'; save(); go('/pedidos'); toast('Pedido cancelado'); if (ONLINE) push(CLOUD.cancelOrder(o.dbId)); } },
    reorder: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      var r = R(o.restId), c = againCheck(o);
      // Mismos datos de la vez pasada: dirección, pin en el mapa, forma de pago y nota.
      if (o.mode === 'dom' && o.customer && o.customer.address && o.customer.address !== 'Recoge en el local') S.user.address = o.customer.address;
      if (o.mode === 'dom' && o.geo) S.co.geo = o.geo;
      if (o.pay) S.co.pay = o.pay;
      S.co.note = o.note || ''; S.co.cash = 'exact'; S.co.bills = {}; S.co.later = false; S.co.when = null;
      if (o.wish) { S.cart = { restId: o.restId, items: {}, mode: o.mode || 'dom', wish: o.wish === '(Ver la foto)' ? '' : o.wish, wishImg: '' }; ui.again = { id: o.id, rest: o.restId, shop: true }; save(); go('/r/' + o.restId); return; }
      if (!c.ok.length) { toast('Esos platos ya no están en el menú de ' + r.short); go('/r/' + o.restId); return; }
      S.cart = { restId: o.restId, items: {}, mode: o.mode || 'dom' };
      c.ok.forEach(function (i) { S.cart.items[i.id] = i.qty; });
      ui.again = { id: o.id, rest: o.restId, gone: c.gone, changed: c.changed, at: o.createdAt };
      save(); go('/confirmar');
    },
    star: function (el) { ui.rate.stars = +el.dataset.v; render(); },
    tag: function (el) { ui.rate.tags[el.dataset.v] = !ui.rate.tags[el.dataset.v]; render(); },
    sendRating: function (el) {
      var o = order(el.dataset.id); if (!o || !ui.rate.stars) return;
      o.rating = ui.rate.stars; o.tags = Object.keys(ui.rate.tags).filter(function (k) { return ui.rate.tags[k]; }); o.review = String(ui.rate.txt || '').trim().slice(0, 400);
      var r = R(o.restId), cur = restRating(r);
      S.ratings[r.id] = { rating: (cur.rating * cur.count + o.rating) / (cur.count + 1), count: cur.count + 1 };
      if (ONLINE) push(CLOUD.rateOrder(o.dbId, o.rating, o.tags, o.review)); if (ui.revs) delete ui.revs[o.restId];
      ui.rate = null; save(); go('/inicio'); toast('¡Gracias por calificar!');
    },
    editAddressOld: function () {
      sheet('<div class="t-h2">¿Dónde te lo llevamos?</div>' +
        '<button class="town-row mt8" data-a="goPueblo" style="border-bottom:0"><span class="town-ic live">' + ic('pin', 20, { sw: 2.2 }) + '</span><span class="grow"><span class="xs muted" style="display:block">Municipio</span><span class="b">' + esc(myTown()) + '</span></span><span class="link b">Cambiar</span></button>' +
        '<label class="label mt8" for="addrS">Dirección en ' + esc(myTown()) + '</label><textarea class="input" id="addrS" rows="3" placeholder="Calle, número y barrio">' + esc(S.user.address) + '</textarea><button class="btn btn-primary btn-block mt12" data-a="saveAddrSheet">Guardar dirección</button>');
    },
    editAddress: function () { ui.addrLbl = addrList().some(function (a) { return a.label === 'Casa'; }) ? 'Otra' : 'Casa'; sheet(addrSheet()); },
    saveAddrSheet: function () { var v = document.getElementById('addrS').value.trim(); if (v) { S.user.address = v; S.co.geo = null; addrSave(v, ui.addrLbl || 'Casa', null); save(); toast('Dirección guardada'); } sheet(null); render(); },
    addrPick: function (el) { var a = addrList()[+el.dataset.v]; if (!a) return; S.user.address = a.address; S.co.geo = a.geo || null; save(); sheet(null); render(); toast('Te lo llevamos a ' + (a.label || 'esa dirección').toLowerCase()); },
    addrDel: function (el) { var l = addrList(); l.splice(+el.dataset.v, 1); S.addrs = l; save(); sheet(addrSheet()); },
    addrLbl: function (el) { ui.addrLbl = el.dataset.v; var v = document.getElementById('addrS'), keep = v ? v.value : ''; sheet(addrSheet()); var n = document.getElementById('addrS'); if (n) n.value = keep; },
    saveProfile: function () { save(); render(); toast('Datos guardados'); },
    // Eliminar mi cuenta (lo piden Apple y Google; también Ley 1581). 030-app-movil.sql
    cuentaAsk: function () {
      sheet('<div class="t-h2">¿Eliminar tu cuenta?</div><div class="muted mt8">Borramos tu nombre, celular, direcciones y el punto del mapa de tus pedidos, tus premios y tus avisos. Esto no se puede deshacer.</div>' +
        '<div class="xs muted mt8">Los negocios guardan solo el valor de los pedidos ya entregados, para sus cuentas.</div>' +
        '<button class="btn btn-primary btn-block mt16" style="background:#A1291B" data-a="cuentaDel">Sí, eliminar mi cuenta</button><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Cancelar</button>');
    },
    cuentaAskRest: function () {
      sheet('<div class="t-h2">¿Eliminar la cuenta de tu negocio?</div><div class="muted mt8">Tu negocio deja de salir en Pido y Ido de inmediato y ya no recibe pedidos. Borramos tus datos de contacto y Pido y Ido termina de borrar la cuenta en máximo 15 días hábiles.</div>' +
        '<div class="xs muted mt8">Las facturas y pedidos se guardan el tiempo que exige la ley (ver Privacidad).</div>' +
        '<button class="btn btn-primary btn-block mt16" style="background:#A1291B" data-a="cuentaDel" data-v="rest">Sí, eliminar mi negocio</button><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Cancelar</button>');
    },
    cuentaDel: function (el) {
      if (ui.busy) return; ui.busy = true;
      var asRest = el && el.dataset && el.dataset.v === 'rest';
      CLOUD.cuentaEliminar(asRest).then(function (r) {
        ui.busy = false;
        if (r === 'abiertos') { sheet(null); toast('Tienes un pedido en curso. Espera a que termine y vuelve a intentarlo.'); return; }
        try { localStorage.removeItem(KEY); } catch (e) {}
        sheet('<div class="t-h2">Listo</div><div class="muted mt8">' + (r === 'negocio' ? 'Tu negocio ya no sale en Pido y Ido. Terminamos de borrar la cuenta en máximo 15 días hábiles.' : 'Eliminamos tu cuenta y tus datos.') + '</div><button class="btn btn-primary btn-block mt16" onclick="location.hash=\'#/\';location.reload()">Cerrar</button>');
      }, function () { ui.busy = false; toast('No se pudo eliminar. Revisa tu internet e inténtalo otra vez.'); });
    },
    resetAsk: function () {
      sheet('<div class="t-h2">¿Reiniciar la demo?</div><div class="muted mt8">Se borran los pedidos, domiciliarios y cambios que hiciste en este celular, y vuelven los datos de ejemplo.</div><button class="btn btn-primary btn-block mt16" data-a="reset">Sí, reiniciar</button><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Cancelar</button>');
    },
    demoAprobar: function () { var r = R(S.restId); if (!nuevoDemo(r)) return; r.aprobado = true; save(); render(); },
    demoEjemplo: function () { ui.reg = null; S.restId = 'llanero'; S.role = 'rest'; save(); go('/rest'); },
    reset: function () { for (var i = RESTAURANTS.length - 1; i >= 0; i--) if (RESTAURANTS[i].demoNew) RESTAURANTS.splice(i, 1); S = seed(); ui.rate = null; ui.signup = null; ui.choose = {}; save(); sheet(null); go('/'); toast('Demo reiniciada'); },
    rolePick: function (el) { ui.rolePick = el.dataset.v; render(); },
    // Portada: un toque en la opción entra directo (antes: marcar y luego el botón).
    startGo: function (el) {
      var r = roleById(el.dataset.v), firstTime = !(S.seen || {})[r.id];
      S.role = r.id; S.seen = S.seen || {}; S.seen[r.id] = true; ui.rolePick = null; save();
      // Demo: «Tengo un negocio» empieza con el registro, hasta que registras uno propio (después vas a su panel).
      if (!ONLINE && r.id === 'rest' && !el.dataset.to) { var mio = (S.demoNew || [])[(S.demoNew || []).length - 1]; if (mio) { S.restId = mio.id; save(); go('/rest'); } else go('/rest/registro'); return; }
      go(el.dataset.to || (firstTime && r.first && !(r.id === 'rider' && S.myProfile) ? r.first : r.home));
    },
    roleGo: function () {
      if (!ui.rolePick && !S.role) { toast('Elige una opción'); return; }
      var r = roleById(ui.rolePick || S.role), firstTime = !(S.seen || {})[r.id];
      S.role = r.id; S.seen = S.seen || {}; S.seen[r.id] = true; ui.rolePick = null; save();
      go(firstTime && r.first && !(r.id === 'rider' && S.myProfile) ? r.first : r.home);
    },
    login: function () { toast('En la demo no necesitas cuenta. Elige cómo quieres usar la app.'); },
    regDo: function () { return regLive(); },
    install: function () {
      var e = ui.installEvt; if (!e) return render();
      ui.installEvt = null;
      try { e.prompt(); } catch (x) { return render(); }
      e.userChoice.then(function (c) { if (c && c.outcome === 'accepted') { try { localStorage.setItem('pyi-installed', '1'); } catch (x) {} toast('¡Listo! Pido y Ido queda en tu pantalla de inicio.'); } safeRender(); }, function () { safeRender(); });
    },
    installOpen: function () { location.href = 'intent://' + location.host + location.pathname + location.search + location.hash + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(location.href) + ';end'; },
    installCopy: function () { copyTxt(webBase(), 'Enlace copiado'); },
    // restaurant
    // Menú de la cuenta (botón arriba a la derecha): datos, cambiar de rol y cerrar sesión.
    restAcct: function () {
      var r = R(S.restId);
      var row = function (href, a, icon, t, s2, red) { return (href ? '<a class="acct-row" href="' + href + '">' : '<button class="acct-row" data-a="' + a + '">') + '<span class="pi"' + (red ? ' style="background:#FDECEA;color:#A1291B"' : '') + '>' + ic(icon, 18) + '</span><span class="grow"><span class="b" style="display:block' + (red ? ';color:#A1291B' : '') + '">' + t + '</span>' + (s2 ? '<span class="xs muted">' + s2 + '</span>' : '') + '</span>' + (href ? '</a>' : '</button>'); };
      // «Mi perfil» del negocio (feedback 12-12: no quedaba claro para qué sirve). Secciones con título y una línea de explicación.
      var hd = function (t, s2) { return '<div class="acct-h">' + t + (s2 ? '<span>' + s2 + '</span>' : '') + '</div>'; };
      var verif = !real(r) ? '' : r.aprobado === false ? '<span class="badge amber">En revisión</span>' : '<span class="badge green">Activo</span>';
      sheet('<div class="t-h2">Mi perfil</div><div class="xs muted mt4">Tu cuenta, tu negocio y la ayuda, en un solo lugar.</div>' +
        '<div class="card flat mt12 row" style="gap:12px">' + cover(r, 'thumb s44') + '<div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(r.name) + '</div><div class="xs muted">' + (ONLINE ? 'Entras con el WhatsApp ' + phoneFmt(r.phone) + (esStaff() ? ' · empleado' : ' · dueño') : 'Demo') + '</div></div>' + verif + '</div>' +
        (esStaff() ? '' : hd('Mi negocio', 'Lo que ven tus clientes') +
          (real(r) ? row(madeRest(r) ? '#/rest/negocio' : '#/rest/menu', '', 'store', isShop(r) ? 'Mi tienda' : 'Mi negocio', 'Fotos, datos, domicilios, horario, promoción') : '') +
          (ONLINE ? '' : row('', 'pickRestList', 'swap', 'Ver otro negocio de la demo', '') + row('#/rest/registro', '', 'plus', 'Registrar un negocio nuevo', 'Haz todo el camino desde el principio')) +
          row('#/rest/qr', '', 'qr', 'Mi código QR', 'Para tus mesas, tus bolsas y WhatsApp') +
          row('#/kit/' + r.id, '', 'megaphone', 'Kit para redes', 'Imágenes para Instagram, Facebook y un póster') +
          row('#/rest/equipo', '', 'users', 'Tu equipo', 'Empleados con su propia clave')) +
        hd('Mis números', 'Cómo te va') +
        row('#/rest/cifras', '', 'chart', 'Tus cifras', 'Lo más pedido, horas y clientes que vuelven') +
        row('#/rest/resenas', '', 'star', 'Reseñas', 'Lo que dicen tus clientes; respóndeles') +
        (esStaff() ? '' : row('#/rest/facturacion', '', 'wallet', 'Facturación', 'Tu plan, tus facturas y cómo pagarlas')) +
        hd('Ayuda') +
        (supportWa() ? row(waLink(supportWa(), 'Hola Pido y Ido, necesito ayuda con mi negocio ' + (r.name || '')) + '" target="_blank" rel="noopener', '', 'msg', 'Escríbenos por WhatsApp', 'Dudas, errores o cambios que no puedes hacer tú') : '') +
        row('', 'probarSonido', 'bell', 'Probar el sonido de pedidos', 'Escucha cómo suena un pedido nuevo') +
        row('#/legal/negocios', '', 'receipt', 'Términos para negocios', 'Comisión, pagos y reglas') +
        hd('Sesión') +
        row('', 'restRole', 'swap', 'Usar la app como cliente o domiciliario', 'Vuelve al inicio sin cerrar sesión') +
        (ONLINE ? row('', 'restLogout', 'logout', 'Cerrar sesión', 'Tu número queda guardado; solo escribes tu clave', true) : '') +
        (ONLINE && !esStaff() ? row('', 'cuentaAskRest', 'x', 'Eliminar mi cuenta', 'Tu negocio sale de Pido y Ido', true) : ''));
    },
    factVer: function (el) {
      var r = R(S.restId), f = factOf(r, el.dataset.v, factPagos()); if (!f) return;
      var e = FACT_EST[f.est], st = f.st, ms = payMethods();
      ui.fpay = { ym: f.ym, metodo: (f.pago && f.pago.metodo) || (ms[0] && ms[0].id) || 'otro', total: f.total };
      var line = function (a, b, cls) { return '<div class="row between small mt8' + (cls ? ' ' + cls : '') + '"><span>' + a + '</span><span>' + b + '</span></div>'; };
      var h = '<div class="row between"><div><div class="xs muted">Factura ' + f.num + '</div><div class="t-h2">' + capi(ymTxt(f.ym)) + ' ' + f.ym.slice(0, 4) + '</div></div><span class="badge ' + e[0] + '">' + e[1] + '</span></div>' +
        '<div class="card flat mt12">' + line('Pedidos entregados', st.pedidos) + line('Ventas por la app', fmt(st.ventas)) + line(f.pct ? 'Comisión (' + pctTxt(f.pct) + ')' : 'Comisión (primeros 3 meses)', f.pct ? fmt(f.com) : '$0') +
        (st.premios && f.com ? line('Premios de tus clientes (los paga Pido y Ido)', '−' + fmt(st.premios), 'green') : '') +
        '<div class="divider dashed"></div><div class="row between"><span class="t-h3">Total a pagar</span><span class="num" style="font-size:20px">' + fmt(f.total) + '</span></div>' +
        '<div class="xs muted mt4">' + factFechas(f) + '.</div>' + '</div>';
      if (f.est === 'pagada') h += '<div class="note green mt12">' + ic('check', 14) + ' Pagada. ¡Gracias!</div>';
      else if (f.est === 'revision') h += '<div class="note amber mt12">Nos avisaste que pagaste por ' + esc(({ nequi: 'Nequi', banco: 'transferencia', breb: 'Bre-B', otro: 'otro medio' })[f.pago.metodo] || '') + (f.pago.referencia ? ' (comprobante ' + esc(f.pago.referencia) + ')' : '') + '. Lo estamos revisando.</div>';
      else if (f.total) {
        if (f.est === 'nollego') h += '<div class="note red mt12">No encontramos tu pago. Revisa el comprobante y avísanos otra vez.</div>';
        h += '<div class="t-h3 mt16">1. Paga ' + fmt(f.total) + '</div><div class="mt8">' + payMethodsHtml() + '</div>' +
          '<div class="t-h3 mt16">2. Avísanos</div><div class="label mt8">¿Cómo pagaste?</div><div class="chips" id="fpM">' + factMethodChips() + '</div>' +
          '<label class="label mt12" for="fpRef">Número del comprobante (opcional)</label><input class="input" id="fpRef" maxlength="60" placeholder="Ej.: M1234567" autocomplete="off">' +
          '<div id="fpErr" class="err-msg"></div><button class="btn btn-primary btn-block btn-xl mt16" data-a="factPagado">' + ic('check', 18) + ' Ya pagué</button>';
      }
      sheet(h);
    },
    factMetodo: function (el) { ui.fpay.metodo = el.dataset.v; document.getElementById('fpM').innerHTML = factMethodChips(); },
    factPagado: function (el) {
      var fp = ui.fpay; if (!fp) return;
      var ref = ((document.getElementById('fpRef') || {}).value || '').trim().slice(0, 60);
      var ok = function () { sheet(null); ui.fact = null; render(); toast('Gracias. Revisamos tu pago y te confirmamos'); };
      if (!ONLINE) { S.fpagos = S.fpagos || {}; S.fpagos[fp.ym] = { mes: fp.ym, metodo: fp.metodo, monto: fp.total, referencia: ref, estado: 'enviado' }; save(); ok(); return; }
      el.disabled = true;
      CLOUD.factPagar(fp.ym, fp.metodo, fp.total, ref).then(ok, function (e) {
        el.disabled = false; var t = document.getElementById('fpErr');
        if (t) t.textContent = /factura|function|schema/i.test(String(e && e.message)) ? 'Esto se activa muy pronto. Mientras tanto mándanos el comprobante por WhatsApp.' : errTxt(e);
      });
    },
    adminPago: function (el) {
      var A2 = ui.admin; if (!A2) return; el.disabled = true;
      CLOUD.adminFacturaSet(A2.key, el.dataset.r, el.dataset.ym, el.dataset.v).then(function () { A2.pagos = null; render(); toast(el.dataset.v === 'pagado' ? 'Marcado como pagado' : 'Marcado: no llegó'); }, function (e) { el.disabled = false; toast(errTxt(e)); });
    },
    alertGo: function (ev) {
      var w = waitingOrders(), ad = addWaiting(), id = w.length ? w[0].id : ad.length ? ad[0].id : null, pre = w.length ? 'ord-' : 'add-';
      markSeen(); ui.rtab = w.length ? 'nuevos' : ui.rtab;
      if (location.hash === '#/rest') render(); else go('/rest');
      var n = 0;
      (function irA() {
        var el = id != null && document.getElementById(pre + id);
        if (!el) { if (++n < 20) return setTimeout(irA, 80); return window.scrollTo({ top: 0, behavior: 'smooth' }); }
        var top = 0, tb = document.querySelector('.topbar, header');
        var na = document.getElementById('newAlert');
        if (tb && getComputedStyle(tb).position.match(/fixed|sticky/)) top += tb.offsetHeight;
        if (na && getComputedStyle(na).position.match(/fixed|sticky/) && na.getBoundingClientRect().top < 200) top += na.offsetHeight;
        window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - top - 12), behavior: 'smooth' });
        el.classList.remove('ord-hi'); void el.offsetWidth; el.classList.add('ord-hi');
      })();
    },
    alertMute: function () { ui.muted = (ui.muted || []).concat(waitingOrders().map(function (o) { return o.id; })).concat(addWaiting().map(function (o) { return 'a' + o.id; })); render(); toast('Sin sonido para estos pedidos. El aviso sigue arriba.'); },
    toBolsa: function () { var b = document.getElementById('bolsa'); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    restRole: function () { sheet(null); S.role = null; save(); go('/'); },
    pickRestList: function () { sheet(null); A.pickRest(); },
    pickRest: function () {
      if (ONLINE) { A.restAcct(); return; }
      sheet('<div class="t-h2">¿Qué negocio eres?</div><div class="small muted mt4">En la demo puedes ver el panel de cualquiera.</div><a class="btn btn-primary btn-block mt12" href="#/rest/registro" data-a="closeSheet">' + ic('plus', 18) + 'Registrar un negocio nuevo</a><div class="mt12">' + RESTAURANTS.map(function (r) {
        return '<button class="radio-row' + (S.restId === r.id ? ' on' : '') + '" data-a="setRest" data-v="' + esc(r.id) + '">' + cover(r, 'thumb s44') + '<span class="grow b">' + esc(r.name) + (nuevoDemo(r) ? ' <span class="badge ' + (r.aprobado === false ? 'amber">En revisión' : 'green">Tuyo') + '</span>' : '') + '</span><span class="ring"></span></button>';
      }).join('') + '</div>');
    },
    setRest: function (el) { S.restId = el.dataset.v; save(); sheet(null); render(); },
    toggleOpen: function () {
      if (real(R(S.restId)) && R(S.restId).aprobado === false) { toast('Podrás abrir cuando Pido y Ido verifique tu negocio'); return; }
      if (real(R(S.restId)) && !S.open[S.restId] && isShop(R(S.restId)) && !hasLoc(R(S.restId))) { toast('Primero marca tu tienda en el mapa'); go('/rest/menu'); return; }
      if (real(R(S.restId)) && !S.open[S.restId] && !isShop(R(S.restId)) && R(S.restId).dishes.length < MIN_DISHES) { toast('Agrega mínimo ' + MIN_DISHES + ' platos para salir en la app'); go('/rest/menu'); return; }
      var nv = !S.open[S.restId];
      if (ONLINE && R(S.restId).gemOk) { push(restEstado({ open: nv })); toast(nv ? 'Abierto: ya recibes pedidos' : 'Cerrado: no recibes pedidos'); return; }
      S.open[S.restId] = nv; R(S.restId).open = nv; R(S.restId).pausaHasta = null; save(); render(); toast(nv ? 'Abierto: ya recibes pedidos' : 'Cerrado: no recibes pedidos');
      if (ONLINE) push(CLOUD.updateRest({ open: nv })); else restUpdate({ open: nv, pausaHasta: null });
    },
    rtab: function (el) { ui.rtab = el.dataset.v; render(); },
    etaPick: function (el) { ui.choose['eta' + el.dataset.id] = +el.dataset.v; render(); },
    accept: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      if (o.wish) return acceptPriced(o);
      o.status = 'preparando'; o.etaMin = o.scheduledFor ? Math.max(5, Math.round((o.scheduledFor - now()) / 60000)) : etaElegida(o); o.acceptedAt = now(); save();
      if (ONLINE) push(CLOUD.updateOrder(o.dbId, { status: 'preparando', eta_min: o.etaMin, accepted_at: new Date().toISOString() }));
      ui.rtab = 'preparando'; render(); toast(o.scheduledFor ? 'Aceptado para ' + cuandoCo(o.scheduledFor) + ' · queda en Preparando' : 'Aceptado. ' + first(o.customer.name) + ' ya lo ve en su pedido');
    },
    reject: function (el) {
      var id = el.dataset.id, ro = order(id);
      sheet('<div class="t-h2">¿Por qué no puedes aceptarlo?</div><div class="mt12">' + (ro && ro.scheduledFor ? ['No abrimos a esa hora', 'Ya tenemos muchos pedidos a esa hora', 'No llegamos a esa dirección', ro.wish ? 'No tenemos esos productos' : 'Se acabó un producto'] : ro && ro.wish ? ['No tenemos esos productos', 'Estamos muy llenos ahora', 'No llegamos a esa dirección', 'Ya vamos a cerrar'] : ['Estamos muy llenos ahora', 'Se acabó un producto', 'No llegamos a esa dirección', 'Ya vamos a cerrar']).map(function (x) {
        return '<button class="radio-row" data-a="rejectDo" data-id="' + id + '" data-v="' + x + '"><span class="ring"></span><span class="grow">' + x + '</span></button>';
      }).join('') + '</div><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Volver</button>');
    },
    rejectDo: function (el) { var o = order(el.dataset.id); if (!o) return; o.status = 'rechazado'; o.rejectReason = el.dataset.v + '.'; save(); if (ONLINE) push(CLOUD.updateOrder(o.dbId, { status: 'rechazado', reject_reason: o.rejectReason })); sheet(null); render(); toast('Pedido rechazado. Le avisamos al cliente.'); },
    ready: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      // Ya hay quien lo lleve: "yo" sale de una vez; un domiciliario avisado ya viene en camino al local.
      if (o.mode === 'dom' && o.riderId === 'yo') {
        o.status = 'en_camino'; o.sentAt = now(); save();
        if (ONLINE) push(CLOUD.updateOrder(o.dbId, { status: 'en_camino', sent_at: new Date().toISOString() }));
        ui.rtab = 'camino'; render(); toast('En camino. Al entregar, pide el código al cliente.'); return;
      }
      o.status = 'listo'; save();
      if (ONLINE) push(CLOUD.updateOrder(o.dbId, { status: 'listo' }));
      if (o.mode === 'dom' && riderOf(o)) { render(); toast(callName(riderOf(o).name) + ' ya viene por él'); return; }
      if (o.mode === 'dom') go('/rest/enviar/' + o.id); else { render(); toast('Le avisamos que ya puede recogerlo'); }
    },
    pickT: function (el) { ui.choose['t' + el.dataset.id] = +el.dataset.v; render(); },
    goneOut: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      o.status = 'en_camino'; o.sentAt = now(); save();
      if (ONLINE) push(CLOUD.updateOrder(o.dbId, { status: 'en_camino', sent_at: new Date().toISOString() }));
      ui.rtab = 'camino'; render(); toast('En camino');
    },
    payOk: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      var ok = el.dataset.v === '1';
      o.payOk = ok; save(); render(); toast(ok ? 'Pago marcado como recibido' : 'Le avisamos al cliente que no ves el pago');
      if (ONLINE) push(CLOUD.payOk(o.dbId, ok));
    },
    issueAsk: function (el) {
      var id = el.dataset.id; ui.issue = { id: id, kind: null };
      sheet('<div class="t-h2">¿Qué salió mal?</div><div class="small muted mt4">Le avisamos al negocio para que lo arregle contigo.</div><div class="mt12" id="issueList">' + ISSUES.map(function (x) {
        return '<button class="radio-row" data-a="issuePick" data-v="' + x + '"><span class="ring"></span><span class="grow">' + x + '</span></button>';
      }).join('') + '</div><label class="label mt12" for="issueNote">Cuéntanos un poco más (opcional)</label><textarea class="input" id="issueNote" rows="2" maxlength="300" placeholder="Ej.: faltó el jugo de maracuyá"></textarea>' +
        '<div class="err-msg" id="issueErr"></div><button class="btn btn-primary btn-block mt12" data-a="issueSend">Enviar</button><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Cancelar</button>');
    },
    issuePick: function (el) {
      if (!ui.issue) return; ui.issue.kind = el.dataset.v;
      var er = document.getElementById('issueErr'); if (er) er.textContent = '';
      var rows = document.querySelectorAll('#issueList .radio-row'); for (var k = 0; k < rows.length; k++) rows[k].classList.toggle('on', rows[k] === el);
    },
    issueSend: function (el) {
      var q = ui.issue, o = q && order(q.id); if (!o) return;
      if (!q.kind) { document.getElementById('issueErr').textContent = 'Elige qué pasó.'; return; }
      var note = (document.getElementById('issueNote').value || '').trim().slice(0, 300);
      var done = function () { o.issue = q.kind; o.issueNote = note; o.issueAt = now(); ui.issue = null; save(); sheet(null); render(); toast('Listo, le avisamos a ' + R(o.restId).short); };
      if (!ONLINE) { done(); return; }
      el.disabled = true;
      CLOUD.reportIssue(o.dbId, q.kind, note).then(function (res) {
        if (res === 'ok' || res === 'ya') { done(); sync(); return; }
        el.disabled = false; document.getElementById('issueErr').textContent = res === 'tarde' ? 'Ya pasaron más de 24 horas. Escríbele directamente al negocio.' : 'No se pudo enviar.';
      }, function (err) { el.disabled = false; document.getElementById('issueErr').textContent = /report_issue|function/i.test(String(err && err.message)) ? 'Falta un paso en la base de datos (016-reclamo.sql).' : errTxt(err); });
    },
    issueDone: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      o.issueDoneAt = now(); save(); render(); toast('Reclamo marcado como resuelto');
      if (ONLINE) push(CLOUD.issueDone(o.dbId));
    },
    noEntAsk: function (el) {
      var id = el.dataset.id, o = order(id); if (!o) return;
      var rs = (o.pay === 'ef' ? ['El cliente no pagó', 'El cliente no estaba o no contestó'] : ['El pago no llegó', 'El cliente no estaba o no contestó']).concat(['La dirección estaba mal', 'Tuvimos que cancelarlo']);
      sheet('<div class="t-h2">¿Qué pasó con el pedido #' + o.id + '?</div><div class="small muted mt4">Se cierra sin comisión. El cliente ve el motivo.</div><div class="mt12">' + rs.map(function (x) {
        return '<button class="radio-row" data-a="noEntDo" data-id="' + id + '" data-v="' + x + '"><span class="ring"></span><span class="grow">' + x + '</span></button>';
      }).join('') + '</div><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Volver, sí se entregó</button>');
    },
    noEntDo: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      o.status = 'no_entregado'; o.rejectReason = el.dataset.v + '.'; save();
      if (ONLINE) push(CLOUD.notDelivered(o.dbId, o.rejectReason));
      sheet(null); ui.rtab = 'hechos'; render(); toast('Pedido #' + o.id + ' cerrado sin entregar');
    },
    choose: function (el) { ui.choose['r' + el.dataset.id] = el.dataset.v; render(); },
    sendRider: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      var sel = ui.choose['r' + o.id] || 'yo';
      var snap = sel === 'yo' ? null : S.riders[sel];
      var riderRow = snap ? { name: snap.name, phone: snap.phone, vehicle: snap.vehicle || 'Moto' } : null;
      var early = o.status === 'preparando';
      o.riderId = sel; o.rider = riderRow;
      if (early) {
        // Avisar mientras se cocina: sigue en "Preparando", con la hora para recoger.
        o.readyAt = ui.choose['t' + o.id] || now();
        if (ONLINE) push(CLOUD.updateOrder(o.dbId, { rider_id: sel, rider: riderRow, ready_at: new Date(o.readyAt).toISOString() }));
        if (sel === 'yo') { save(); ui.rtab = 'preparando'; go('/rest'); toast('Listo. Cuando esté, toca «Listo, sale ya».'); return; }
      } else {
        o.status = 'en_camino'; o.sentAt = now();
        if (ONLINE) push(CLOUD.updateOrder(o.dbId, { status: 'en_camino', rider_id: sel, rider: riderRow, sent_at: new Date().toISOString() }));
        if (sel === 'yo') { save(); ui.rtab = 'camino'; go('/rest'); toast('En camino. Al entregar, pide el código al cliente.'); return; }
      }
      var rd = S.riders[sel];
      S.chats[o.id] = S.chats[o.id] || [];
      save(); ui.rtab = early ? 'preparando' : 'camino';
      var msg = riderMsg(o);
      sheet('<div class="t-h2">' + (early ? 'Avisa a ' + esc(rd.name) + ': recoge ' + aLasCo(o.readyAt) : 'Pedido listo para ' + esc(rd.name)) + '</div><div class="small muted mt4">Así le llega por WhatsApp:</div>' +
        '<div class="note grey mt12" style="white-space:pre-line;color:var(--text);font-size:13px">' + esc(msg) + '</div>' +
        '<a class="btn btn-green btn-block mt16" target="_blank" rel="noopener" href="' + waLink(rd.phone, msg) + '">' + ic('msg', 18) + ' Enviar por WhatsApp</a>' +
        (ONLINE ? '' : '<a class="btn btn-outline btn-block mt8" href="#/wa/' + o.id + '">Ver como domiciliario (demo)</a>') +
        '<a class="btn btn-ghost btn-block mt8" href="#/rest">Volver al panel</a>' +
        '<div class="xs muted center mt8">' + (ONLINE ? 'Se abre tu WhatsApp con el mensaje listo; solo toca enviar.' : 'Cuando la app esté en marcha, este mensaje se envía solo desde el número de Pido y Ido.') + '</div>');
    },
    pinAsk: function (el) {
      var id = el.dataset.id;
      sheet('<div class="t-h2">Confirmar entrega</div><div class="muted mt8">Pídele al cliente el código de 4 números.</div><input class="input mt12 center num" id="pinIn" inputmode="numeric" maxlength="4" placeholder="• • • •" style="font-size:28px;letter-spacing:12px">' +
        '<div id="pinErr" class="err-msg center"></div><button class="btn btn-primary btn-block mt12" data-a="pinCheck" data-id="' + id + '">Confirmar</button>');
    },
    pinCheck: function (el) {
      var o = order(el.dataset.id), v = (document.getElementById('pinIn').value || '').trim();
      if (!o) return;
      if (ONLINE) {
        el.disabled = true;
        CLOUD.deliver(o.dbId, v, true).then(function (res) {
          el.disabled = false;
          if (res === 'ok' || res === 'ya_entregado') { deliver(o, 'negocio'); sheet(null); ui.rtab = 'hechos'; render(); toast('Pedido #' + o.id + ' entregado'); sync(); return; }
          var e = document.getElementById('pinErr'); if (e) e.textContent = PIN_TXT[res] || 'No se pudo confirmar.';
        }, function (err) { el.disabled = false; toast(errTxt(err)); });
        return;
      }
      if (v !== o.pin) { document.getElementById('pinErr').textContent = 'Código incorrecto. Revisa con el cliente.'; return; }
      deliver(o, 'negocio'); sheet(null); ui.rtab = 'hechos'; render(); toast('Pedido #' + o.id + ' entregado');
    },
    gotIt: function (el) {
      sheet('<div class="t-h2">¿Ya tienes tu pedido?</div><div class="muted mt8">Toca solo si ya lo tienes en la mano. Así ' + esc(R((order(el.dataset.id) || {}).restId).short || 'el negocio') + ' sabe que llegó bien.</div>' +
        '<button class="btn btn-green btn-block mt16" data-a="gotItDo" data-id="' + el.dataset.id + '">' + ic('check', 18) + ' Sí, ya lo recibí</button><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Todavía no</button>');
    },
    gotItDo: function (el) {
      var o = order(el.dataset.id); if (!o || ui.busy) return;
      var done = function () { deliver(o, 'cliente'); save(); sheet(null); go('/calificar/' + o.id); };
      if (!ONLINE) { done(); return; }
      ui.busy = true; el.disabled = true;
      CLOUD.confirmReceived(o.dbId).then(function (res) {
        ui.busy = false;
        if (res === 'ok' || res === 'ya_entregado') { done(); sync(); return; }
        el.disabled = false; toast(res === 'cerrado' ? 'Este pedido todavía no ha salido.' : 'No se pudo confirmar.');
      }, function (err) { ui.busy = false; el.disabled = false; toast(/confirm_received|function/i.test(String(err && err.message)) ? 'Falta un paso en la base de datos (014-entrega.sql).' : errTxt(err)); });
    },
    riderHoy: function (el) { var id = el.dataset.v, on = !hoyTrabaja(id); metaSet(id, { hoy: on ? hoyCo() : null }); toast(on ? first(riderNm(S.riders[id])) + ' trabaja hoy' : first(riderNm(S.riders[id])) + ' no trabaja hoy'); },
    riderCuenta: function (el) {
      var id = el.dataset.v, rd = S.riders[id], hoy = hoyCo(), semana = now() - 7 * 864e5;
      var os = S.orders.filter(function (o) { return o.riderId === id && o.restId === S.restId && o.status === 'entregado' && (o.deliveredAt || o.createdAt) >= semana; });
      var k = riderCuentas(id), txt = 'Hola ' + first(riderNm(rd)) + ', tus domicilios de ' + R(S.restId).name + ':\nHoy: ' + k.hoy.n + ' (' + fmt(k.hoy.fee) + ' en domicilios)\nÚltimos 7 días: ' + k.semana.n + ' (' + fmt(k.semana.fee) + ')';
      sheet('<div class="t-h2">Cuentas con ' + esc(riderNm(rd)) + '</div><div class="small muted mt4">Pedidos que le mandaste y se entregaron. Para que cuadren cuentas entre ustedes: el pago lo acuerdan entre ustedes.</div>' +
        '<div class="stats mt12"><div class="stat"><div class="xs muted">Hoy</div><div class="v">' + k.hoy.n + '</div><div class="xs muted">' + fmt(k.hoy.fee) + '</div></div><div class="stat"><div class="xs muted">7 días</div><div class="v">' + k.semana.n + '</div><div class="xs muted">' + fmt(k.semana.fee) + '</div></div></div>' +
        '<div class="card flat mt12" style="padding:4px 12px">' + (os.length ? os.map(function (o) { var t = o.deliveredAt || o.createdAt; return '<div class="row between small" style="padding:8px 0;border-bottom:1px solid var(--divider)"><span><b>#' + o.id + '</b> · ' + (hoyCo(t) === hoy ? 'hoy ' : diaCorto(hoyCo(t)) + ' ') + hora(t) + '<span class="xs muted" style="display:block">' + esc(o.customer.address || '') + '</span></span><span class="b">' + fmt(o.fee || 0) + '</span></div>'; }).join('') : '<div class="empty">Sin domicilios entregados en los últimos 7 días.</div>') + '</div>' +
        '<a class="btn btn-green btn-block mt12" target="_blank" rel="noopener" href="' + waLink(rd.phone, txt) + '">' + ic('msg', 17) + ' Mandarle el resumen por WhatsApp</a>' +
        '<div class="xs muted mt8 center">Cuenta los pedidos de las últimas semanas que tiene la app en este celular.</div>');
    },
    riderEditForm: function (el) {
      var id = el.dataset.v, rd = S.riders[id], m = rmeta(id), propio = !ONLINE || (!rd.board && rd.owner === CLOUD.restUid());
      ui.rv = rd.vehicle || 'Moto';
      sheet('<div class="t-h2">Editar domiciliario</div>' +
        '<label class="label mt12" for="ren">Nombre</label><input class="input" id="ren" maxlength="60" value="' + esc(riderNm(rd)) + '">' +
        (propio ? '<label class="label mt12" for="rep">WhatsApp</label><input class="input" id="rep" inputmode="tel" value="' + esc(phoneFmt(rd.phone)) + '">' +
          '<div class="label mt12">Vehículo</div><div class="chips">' + ['Moto', 'Bicicleta', 'A pie'].map(function (v) { return '<button class="chip' + (ui.rv === v ? ' on' : '') + '" data-a="rv" data-v="' + v + '">' + v + '</button>'; }).join('') + '</div>'
          : '<div class="xs muted mt4">Tiene perfil en la bolsa: su número lo cambia él. El nombre de aquí solo lo ves tú.</div>') +
        verifBtn(id) +
        ((rd.docs || []).length ? '<button class="btn btn-ghost btn-sm btn-block mt8" data-a="verDocs" data-v="' + id + '">' + ic('receipt', 15) + ' Ver los documentos que subió</button>' : '') +
        '<label class="label mt12" for="reno">Nota (solo tú la ves)</label><textarea class="input" id="reno" rows="2" maxlength="200" placeholder="Ej.: solo en la tarde · Nequi 310 000 0000">' + esc(m.nota || '') + '</textarea>' +
        '<div id="reErr" class="err-msg"></div><button class="btn btn-primary btn-block mt16" data-a="riderEditSave" data-v="' + id + '">Guardar</button>' +
        '<button class="btn btn-ghost btn-block mt8" data-a="removeRider" data-v="' + id + '" style="color:#A1291B">Quitar de mi lista</button>');
    },
    riderEditSave: function (el) {
      var id = el.dataset.v, rd = S.riders[id], propio = !ONLINE || (!rd.board && rd.owner === CLOUD.restUid());
      var n = document.getElementById('ren').value.trim().slice(0, 60), nota = document.getElementById('reno').value.trim().slice(0, 200), err = document.getElementById('reErr');
      if (!n) { err.textContent = 'Escribe el nombre.'; return; }
      if (propio) {
        var p = (document.getElementById('rep').value || '').replace(/\D/g, ''); if (p.length === 12 && p.indexOf('57') === 0) p = p.slice(2);
        if (p.length !== 10) { err.textContent = 'El WhatsApp debe tener 10 números.'; return; }
        var row = { name: n, phone: p, vehicle: ui.rv || 'Moto' };
        Object.assign(rd, row); metaSet(id, { nota: nota, alias: null });
        if (ONLINE) push(CLOUD.riderEdit(id, row));
      } else metaSet(id, { nota: nota, alias: n === rd.name ? null : n });
      sheet(null); render(); toast('Guardado');
    },
    addRiderForm: function () {
      sheet('<div class="t-h2">Guardar un domiciliario</div><div class="small muted mt4">Alguien de confianza que te hace domicilios. Solo tú ves esta lista.</div>' +
        '<label class="label mt12" for="rn">Nombre</label><input class="input" id="rn" placeholder="Don Jairo" autocomplete="off">' +
        '<label class="label mt12" for="rp">WhatsApp</label><input class="input" id="rp" inputmode="tel" placeholder="312 000 0000">' +
        '<div class="label mt12">Vehículo</div><div class="chips"><button class="chip on" data-a="rv" data-v="Moto">Moto</button><button class="chip" data-a="rv" data-v="Bicicleta">Bicicleta</button><button class="chip" data-a="rv" data-v="A pie">A pie</button></div>' +
        '<div id="rErr" class="err-msg"></div><button class="btn btn-primary btn-block mt16" data-a="addRider">Guardar</button>');
      ui.rv = 'Moto';
    },
    rv: function (el) { ui.rv = el.dataset.v; el.parentNode.querySelectorAll('.chip').forEach(function (c) { c.classList.toggle('on', c === el); }); },
    addRider: function () {
      var n = document.getElementById('rn').value.trim(), p = document.getElementById('rp').value.replace(/\D/g, '');
      if (p.length === 12 && p.indexOf('57') === 0) p = p.slice(2);
      if (!n) { document.getElementById('rErr').textContent = 'Escribe el nombre.'; return; }
      if (p.length !== 10) { document.getElementById('rErr').textContent = 'El WhatsApp debe tener 10 números (ej.: 312 000 0000).'; return; }
      var tel = function (x) { var d = String(x || '').replace(/\D/g, ''); return d.length === 12 && d.indexOf('57') === 0 ? d.slice(2) : d; };
      var mine = S.myRiders[S.restId] || [];
      if (mine.some(function (id) { return S.riders[id] && tel(S.riders[id].phone) === p; })) { document.getElementById('rErr').textContent = 'Ese número ya está en tu lista.'; return; }
      var keep = function (rd) {
        S.riders[rd.id] = rd;
        (S.myRiders[S.restId] = S.myRiders[S.restId] || []).push(rd.id);
        var rt = parse(), enviar = rt.parts[1] === 'enviar'; if (enviar) ui.choose['r' + rt.parts[2]] = rd.id;
        save(); sheet(null); render(); toast(first(rd.name) + ' guardado en tu lista');
        if (!enviar) riderSavedSheet(rd);
      };
      // ¿Ya tiene perfil en la bolsa con ese número? Lo guardo a él (así lo ve en su app) en vez de hacer una copia.
      var enBolsa = Object.keys(S.riders).map(function (k) { return S.riders[k]; }).filter(function (rd) { return rd.board && tel(rd.phone) === p; })[0];
      if (enBolsa) {
        if (!ONLINE) return keep(enBolsa);
        return CLOUD.linkRider(enBolsa.id).then(function () { keep(enBolsa); }, function (e) { var x = document.getElementById('rErr'); if (x) x.textContent = errTxt(e); });
      }
      if (!ONLINE) return keep({ id: 'r' + now().toString(36), name: n, phone: p, vehicle: ui.rv || 'Moto', barrio: '' });
      CLOUD.addMyRider({ name: n, phone: p, vehicle: ui.rv || 'Moto' }).then(keep, function (e) { var x = document.getElementById('rErr'); if (x) x.textContent = errTxt(e); });
    },
    removeRider: function (el) {
      var id = el.dataset.v, rd = S.riders[id], l = S.myRiders[S.restId] || [];
      S.myRiders[S.restId] = l.filter(function (x) { return x !== id; }); save(); sheet(null); render(); toast('Quitado de tu lista');
      if (ONLINE) push(CLOUD.unlinkRider(id, !!(rd && !rd.board && rd.owner === CLOUD.restUid())));
    },
    saveRider: function (el) {
      var l = S.myRiders[S.restId] = S.myRiders[S.restId] || [], id = el.dataset.v, i = l.indexOf(id);
      if (i >= 0) { l.splice(i, 1); toast('Quitado de tu lista'); } else { l.push(id); toast('Guardado en Mis domiciliarios'); }
      if (ONLINE) push(i >= 0 ? CLOUD.unlinkRider(id, false) : CLOUD.linkRider(id));
      save(); render();
      if (i < 0 && S.riders[id]) riderSavedSheet(S.riders[id]);
    },
    bf: function (el) { ui.bf[el.dataset.v] = !ui.bf[el.dataset.v]; render(); },
    // rider
    veh: function (el) { ui.signup.vehicle = el.dataset.v; render(); },
    hrs: function (el) { var h = ui.signup.hours, i = h.indexOf(el.dataset.v); if (i >= 0) h.splice(i, 1); else h.push(el.dataset.v); render(); },
    modal: function (el) { ui.signup.modalidad = el.dataset.v; if (ui.signupErr) delete ui.signupErr.modalidad; render(); },
    hor: function (el) {
      var p = el.dataset.v.split('|'), h = ui.signup.horario, l = h[p[0]] = h[p[0]] || [], i = l.indexOf(p[1]);
      if (i >= 0) l.splice(i, 1); else l.push(p[1]);
      if (ui.signupErr) delete ui.signupErr.horario; render();
    },
    horDia: function (el) {
      var h = ui.signup.horario, d = el.dataset.v, all = FRANJAS.every(function (x) { return (h[d] || []).indexOf(x[0]) >= 0; });
      h[d] = all ? [] : FRANJAS.map(function (x) { return x[0]; });
      if (ui.signupErr) delete ui.signupErr.horario; render();
    },
    boardTog: function () { ui.signup.board = !ui.signup.board; render(); },
    publish: function () {
      var f = ui.signup, err = {}, ph = String(f.phone || '').replace(/\D/g, '');
      if (ph.length === 12 && ph.indexOf('57') === 0) ph = ph.slice(2);
      var req = docReq(f.vehicle).filter(function (k) { return f.docs[k]; }); // Documentos opcionales (13-12): solo los que subió.
      if (!f.foto) err.foto = 'Sube tu foto de perfil.';
      if (!f.name.trim()) err.name = 'Escribe tu nombre.';
      if (ph.length !== 10) err.phone = err.phone || 'El WhatsApp debe tener 10 números.';
      if (!f.barrio.trim()) err.barrio = 'Escribe tu barrio.';
      if (!f.modalidad) err.modalidad = 'Elige tiempo completo o por horas.';
      if (!horarioN(f.horario)) err.horario = 'Marca al menos un día y una hora.';
      ui.signupErr = err;
      if (Object.keys(err).length) { render(); toast('Revisa los datos marcados'); return; }
      var hor = {}; DIAS_DOM.forEach(function (d) { var l = FRANJAS.map(function (x) { return x[0]; }).filter(function (x) { return (f.horario[d[0]] || []).indexOf(x) >= 0; }); if (l.length) hor[d[0]] = l; });
      var prev = S.myProfile && S.riders[S.myProfile];
      var docPaths = {}; req.forEach(function (k) { docPaths[k] = f.docs[k].path; });
      var prof = { name: f.name.trim(), phone: ph, barrio: f.barrio.trim(), vehicle: f.vehicle, modalidad: f.modalidad, horario: hor, hours: riderHours({ horario: hor }),
        docs: req.map(function (k) { return DOCN[k]; }), foto: f.foto.path, docPaths: docPaths, board: f.board !== false };
      var keep = function (rd) {
        rd.fotoUrl = f.foto.url;
        if (!ONLINE) { rd.fotoData = f.foto.url; rd.docData = {}; req.forEach(function (k) { rd.docData[k] = f.docs[k].url; }); }
        S.riders[rd.id] = Object.assign(S.riders[rd.id] || {}, rd); S.myProfile = rd.id; ui.signup = null; ui.editProfile = false; ui.signupErr = null;
        save(); render(); toast(rd.board ? '¡Tu perfil ya está en la bolsa!' : 'Perfil guardado');
      };
      if (!ONLINE) { prof.id = S.myProfile || ('me' + now().toString(36)); return keep(prof); }
      if (ui.busy) return;
      ui.busy = true;
      CLOUD.saveProfile(S.myProfile, prof).then(function (rd) {
        ui.busy = false;
        // Fotos viejas que ya no se usan: se borran.
        if (prev) { var old = [prev.foto].concat(Object.keys(prev.docPaths || {}).map(function (k) { return prev.docPaths[k]; })), now2 = [prof.foto].concat(Object.keys(docPaths).map(function (k) { return docPaths[k]; })); CLOUD.removeDomis(old.filter(function (x) { return x && now2.indexOf(x) < 0; })); }
        keep(rd);
      }, function (e) { ui.busy = false; toast(errTxt(e)); });
    },
    editRiderProfile: function () { ui.editProfile = true; ui.signup = null; render(); },
    unpublish: function () {
      if (!ui.unpubAsk) { ui.unpubAsk = true; toast('Toca otra vez para borrar tu perfil, tu foto y tus documentos'); setTimeout(function () { ui.unpubAsk = false; }, 4000); return; }
      ui.unpubAsk = false;
      var id = S.myProfile, rd = id && S.riders[id];
      if (id && ONLINE) push(CLOUD.deleteProfile(id, rd ? [rd.foto].concat(Object.keys(rd.docPaths || {}).map(function (k) { return rd.docPaths[k]; })) : []));
      if (id) { delete S.riders[id]; Object.keys(S.myRiders).forEach(function (k) { S.myRiders[k] = S.myRiders[k].filter(function (x) { return x !== id; }); }); }
      S.myProfile = null; ui.signup = null; ui.editProfile = false; save(); render(); toast('Perfil borrado');
    },
    verDocs: function (el) {
      var rd = S.riders[el.dataset.v]; if (!rd) return;
      if (!ONLINE) { var m = {}, dp = {}; Object.keys(rd.docData || {}).forEach(function (k) { dp[k] = 'demo:' + k; m['demo:' + k] = rd.docData[k]; }); return docsSheet(Object.assign({}, rd, { docPaths: dp }), m); }
      var paths = Object.keys(rd.docPaths || {}).map(function (k) { return rd.docPaths[k]; }).filter(Boolean);
      if (!paths.length) return docsSheet(rd, {});
      CLOUD.domiUrls(paths).then(function (m) { docsSheet(rd, m); }, function (e) { toast(errTxt(e)); });
    },
    riderVerifTog: function (el) {
      var id = el.dataset.v, on = !rmeta(id).verificado;
      Object.assign(rmeta(id), { verificado: on }); save();
      if (ONLINE) push(CLOUD.riderVerif(id, on).then(function () { sync(true); }));
      el.outerHTML = verifBtn(id); render(); toast(on ? 'Marcado: viste sus documentos' : 'Quitaste la verificación');
    },
    riderLink: function (el) {
      var rd = S.riders[el.dataset.v], r = R(S.restId); if (!rd) return;
      var txt = vincTxt(rd, r ? r.name : 'mi negocio');
      sheet('<div class="t-h2">Enlace para ' + esc(first(riderNm(rd))) + '</div><div class="small muted mt4">Con este enlace completa su registro: foto y horario (documentos opcionales).</div><div class="wa-preview mt16">' + esc(txt) + '</div>' +
        '<a class="btn btn-green btn-block mt16" target="_blank" rel="noopener" data-a="waGo" href="' + waLink(rd.phone, txt) + '">' + ic('msg', 18) + ' Mandar por WhatsApp</a><button class="btn btn-ghost btn-block mt8" data-a="closeSheet">Cerrar</button>');
    },
    buscaForm: function () {
      var b = myBusca();
      sheet('<div class="t-h2">Buscamos domiciliarios</div><div class="small muted mt4">Los domiciliarios con perfil completo ven tu aviso. Si les interesa, aparecen en tu lista y tú decides a quién escribir.</div>' +
        '<label class="row mt16" style="gap:10px"><input type="checkbox" id="bAct"' + (b.activo ? ' checked' : '') + ' style="width:20px;height:20px"><span class="b">Mostrar mi aviso</span></label>' +
        '<label class="label mt12" for="bZon">Zonas o barrios</label><input class="input" id="bZon" maxlength="120" value="' + esc(b.zonas) + '" placeholder="Ej.: El Centro, Los Libertadores">' +
        '<label class="label mt12" for="bHor">Días y horas</label><input class="input" id="bHor" maxlength="120" value="' + esc(b.horario) + '" placeholder="Ej.: viernes a domingo, de 6 a 10 de la noche">' +
        '<label class="label mt12" for="bNot">Algo más (opcional)</label><textarea class="input" id="bNot" rows="2" maxlength="200" placeholder="Ej.: pagamos por domicilio, el mismo día">' + esc(b.nota) + '</textarea>' +
        '<div class="xs muted mt8">No pongas tu número: el domiciliario no lo ve. Tú le escribes si te sirve.</div>' +
        '<button class="btn btn-primary btn-block mt16" data-a="buscaSave">Guardar</button>');
    },
    buscaSave: function () {
      var g = function (id) { return (document.getElementById(id) || {}).value || ''; };
      var b = { restId: S.restId, activo: !!(document.getElementById('bAct') || {}).checked, zonas: g('bZon').trim(), horario: g('bHor').trim(), nota: g('bNot').trim() };
      var done = function () { sheet(null); render(); toast(b.activo ? 'Tu aviso está publicado' : 'Aviso apagado'); };
      if (!ONLINE) { buscas(); S.buscas = S.buscas.filter(function (x) { return x.restId !== S.restId; }).concat([b]); save(); return done(); }
      if (ui.busy) return; ui.busy = true;
      CLOUD.saveBusca(b).then(function (x) { ui.busy = false; S.myBusca = x; save(); done(); sync(true); }, function (e) { ui.busy = false; toast(/rest_busca|schema|relation/i.test(String(e && e.message)) ? 'Falta un paso en la base de datos (031-domiciliarios.sql).' : errTxt(e)); });
    },
    interes: function (el) {
      var rest = el.dataset.v, l = myInteres().slice(), i = l.indexOf(rest), on = i < 0;
      if (on) l.push(rest); else l.splice(i, 1);
      if (!ONLINE) { S.demoInteres = S.demoInteres || {}; S.demoInteres[S.myProfile] = l; save(); render(); return toast(on ? 'Listo. El negocio ve tu perfil.' : 'Quitado'); }
      S.myInteres = l; save(); render();
      CLOUD.interes(rest, S.myProfile, on).then(function () { toast(on ? 'Listo. El negocio ve tu perfil.' : 'Quitado'); }, function (e) { S.myInteres = l.filter(function (x) { return x !== rest; }).concat(on ? [] : [rest]); render(); toast(errTxt(e)); });
    },
    interesQuitar: function (el) {
      var id = el.dataset.v;
      if (!ONLINE) { var l = (S.demoInteres || {})[id] || []; S.demoInteres[id] = l.filter(function (x) { return x !== S.restId; }); }
      else { S.interesados = (S.interesados || []).filter(function (x) { return x.riderId !== id; }); push(CLOUD.interesQuitar(id)); }
      save(); render();
    },
    joinGo: function () {
      var j = ui.join; if (!j || !j.info || ui.busy) return;
      var fin = function (id) { S.role = 'rider'; S.seen = S.seen || {}; S.seen.rider = true; S.myProfile = id; ui.join = null; ui.editProfile = true; ui.signup = null; save(); go('/dom/perfil'); };
      if (!ONLINE) return fin(j.tok);
      ui.busy = true;
      CLOUD.joinRider(j.tok).then(function (id) { ui.busy = false; return sync(true).then(function () { fin(id); }); }, function (e) { ui.busy = false; toast(/link_invalido/.test(String(e && e.message)) ? 'Este enlace ya no sirve.' : errTxt(e)); });
    },
    // promoter
    promoRest: function (el) { S.promo.restId = el.dataset.v; save(); render(); },
    mapGps: function () {
      if (!navigator.geolocation) { toast('Tu celular no permite ubicación'); return; }
      toast('Buscando tu ubicación…');
      navigator.geolocation.getCurrentPosition(function (p) { if (ui.map) ui.map.setView([p.coords.latitude, p.coords.longitude], 18); },
        function () { toast('No pudimos ver tu ubicación. Mueve el mapa con el dedo.'); }, { enableHighAccuracy: true, timeout: 10000 });
    },
    mapFind: function () {
      var ad = document.getElementById('mapAddr'), msg = document.getElementById('mapMsg'), o = ui.mapPick;
      if (!ad || !o || !ui.map) return;
      var v = ad.value.replace(/\s+/g, ' ').trim();
      if (v.length < 5) { toast('Escribe la dirección completa'); ad.focus(); return; }
      if (msg) msg.innerHTML = 'Buscando la dirección…';
      geocode(v, o.addr.town).then(function (g) {
        if (!ui.map || ui.mapPick !== o) return;
        var msg2 = document.getElementById('mapMsg');
        if (!g) { if (msg2) msg2.innerHTML = '<b style="color:#B02E1D">No encontramos la dirección.</b> Mueve el mapa hasta tu local.'; return; }
        ui.map.setView([g.lat, g.lng], g.level === 'exact' ? 18 : g.level === 'street' ? 17 : 15);
        if (msg2) msg2.innerHTML = g.level === 'exact' ? '<b style="color:var(--green)">Encontramos la dirección.</b> Revisa que el pin quede justo encima de tu local.'
          : g.level === 'street' ? '<b>Encontramos la calle.</b> Mueve el mapa hasta que el pin quede encima de tu local.'
            : '<b>Te llevamos al municipio.</b> Mueve el mapa hasta tu local: la dirección exacta no está en el mapa.';
      });
    },
    mapOk: function () {
      if (!ui.map || !ui.mapPick) return;
      var c = ui.map.getCenter(), g = { lat: +c.lat.toFixed(5), lng: +c.lng.toFixed(5) }, cb = ui.mapPick.onPick;
      var ad = document.getElementById('mapAddr'), addr = ad ? ad.value.replace(/\s+/g, ' ').trim() : null;
      if (ui.mapPick.addr && (!addr || addr.length < 5)) { toast('Escribe la dirección de tu negocio'); if (ad) ad.focus(); return; }
      ui.map.remove(); ui.map = null; ui.mapPick = null; sheet(null); cb(g, addr); return;
      ui.map.remove(); ui.map = null; ui.mapPick = null; sheet(null); cb(g);
    },
    rmLoc: function () {
      var f = ui.rm;
      var r = R(S.restId);
      openMap({ title: '¿Dónde está tu negocio?', sub: 'Escribe tu dirección o mueve el mapa hasta que el pin quede encima de tu local.', start: hasLoc(f) ? f : null,
        addr: { value: f.address, town: townOf(r) }, confirm: 'Revisa bien: los domiciliarios y los clientes llegan a este punto.', okTxt: 'Sí, mi negocio está aquí',
        onPick: function (g, addr) { f.lat = g.lat; f.lng = g.lng; if (addr) f.address = addr; render(); toast('Ubicación confirmada.'); if (typeof autoSave === 'function') autoSave(); } });
    },
    // online: restaurant account, menu, rider delivery link
    restLoginDo: function () {
      var f = ui.login || {}, ph = String(f.phone || '').replace(/\D/g, '');
      if (ph.length !== 10) { ui.loginMsg = 'Escribe el WhatsApp del negocio (10 números).'; render(); return; }
      if (!f.pass) { ui.loginMsg = 'Escribe tu clave.'; render(); return; }
      if (ui.busy) return;
      ui.busy = true; ui.loginMsg = ''; render();
      CLOUD.restLogin(ph, f.pass).then(function () { return sync(true); }).then(function () {
        ui.busy = false; ui.login = null; S.role = 'rest'; S.lastRestPhone = ph; S.seen = S.seen || {}; S.seen.rest = true; save(); go('/rest');
      }, function (e) { ui.busy = false; ui.loginMsg = /invalid/i.test(e.message) ? 'Número o clave incorrectos.' : errTxt(e); render(); });
    },
    restLogout: function () {
      // Al cerrar sesión vuelve al inicio (elegir qué hacer), sin nada marcado. Desde ahí: «¿Tienes negocio? Iniciar sesión».
      var rp = R(S.restId); if (rp && rp.phone) S.lastRestPhone = String(rp.phone).replace(/\D/g, '').slice(-10);
      CLOUD.restLogout().then(function () { S.restId = null; S.role = null; S.myRiders = {}; S.orders = S.orders.filter(function (o) { return o.mine; }); ui.rm = null; ui.rolePick = null; ui.fact = null; ui.mes = null; save(); sheet(null); go('/'); toast('Cerraste sesión. ¡Hasta pronto!'); sync(true); });
    },
    rmSet: function (el) { var k = el.dataset.k; ui.rm[k] = (k === 'fee' || k === 'min' || k === 'radius') ? +el.dataset.v : el.dataset.v; render(); },
    rmCatAdd: function () {
      var f = ui.rm, t = String(f.catNew || '').replace(/\s+/g, ' ').trim().slice(0, 20);
      if (t.length < 3) { toast('Escribe la categoría (mínimo 3 letras)'); return; }
      t = t.charAt(0).toUpperCase() + t.slice(1);
      var same = CATS.map(function (c) { return c[0]; }).concat(f.cats).filter(function (c) { return c.toLowerCase() === t.toLowerCase(); })[0];
      if (same) { if (f.cats.indexOf(same) < 0) f.cats.push(same); }
      else if (ownCats(f).length >= 3) { toast('Máximo 3 categorías propias'); return; }
      else f.cats.push(t);
      f.catNew = ''; render();
    },
    regCatAdd: function () {
      var f = ui.reg || {}, c = f.cats || (f.cats = []), t = String(f.catNew || '').replace(/\s+/g, ' ').trim().slice(0, 20);
      if (t.length < 3) { toast('Escribe el tipo de comida (mínimo 3 letras)'); return; }
      t = t.charAt(0).toUpperCase() + t.slice(1);
      var same = CATS.map(function (x) { return x[0]; }).concat(c).filter(function (x) { return x.toLowerCase() === t.toLowerCase(); })[0];
      if (same) { if (c.indexOf(same) < 0) c.push(same); }
      else if (ownCats(f).length >= 3) { toast('Máximo 3 tipos propios'); return; }
      else c.push(t);
      f.catNew = ''; render();
    },
    rmCat: function (el) { var c = ui.rm.cats, i = c.indexOf(el.dataset.v); if (i >= 0) c.splice(i, 1); else c.push(el.dataset.v); render(); },
    rmImg: function (el) { ui.rm.img = el.dataset.v; render(); },
    rmLogoDel: function () { ui.rm.logo = ''; render(); },
    horDay: function (el) {
      var h = ui.rm.hor, i = +el.dataset.v;
      if (h[i]) h[i] = null;
      else { var prev = [1, 2, 3, 4, 5, 6, 0].map(function (j) { return h[j]; }).filter(function (d) { return d; })[0]; h[i] = prev ? prev.slice() : [abreDe(ui.rm), cierraDe(ui.rm)]; }
      render();
    },
    horCopy: function () { var h = ui.rm.hor, mon = h[1] || [abreDe(ui.rm), cierraDe(ui.rm)]; for (var i = 0; i < 7; i++) if (h[i]) h[i] = mon.slice(); render(); toast('Mismo horario todos los días abiertos'); },
    rmPk: function (el) { var v = el.dataset.v.split('-'); ui.rm.pkA = +v[0]; ui.rm.pkB = +v[1]; render(); },
    rmEta: function (el) { var v = el.dataset.v.split('-'); ui.rm.etaA = +v[0]; ui.rm.etaB = +v[1]; render(); },
    rmSave: function () { if (ui.rm && !rmDirty(R(S.restId), ui.rm)) { toast('Todo está guardado'); return; } rmSaveDo(); },
    // Primera vez: guarda todo, revisa que no falte nada y abre el negocio.
    crearNegocio: function () {
      var r = R(S.restId), f = ui.rm, shop = isShop(f || r);
      if (!f || ui.busy) return;
      var falta = !String(f.name || '').trim() ? 'Escribe el nombre de tu negocio' : String(f.address || '').trim().length < 5 ? 'Escribe la dirección' : !hasLoc(f) ? 'Marca tu ' + (shop ? 'tienda' : 'restaurante') + ' en el mapa' : !shop && !(f.cats || []).length && !autoCats(r.dishes).length ? 'Elige qué tipo de comida vendes' : !shop && r.dishes.length < MIN_DISHES ? 'Agrega ' + (MIN_DISHES - r.dishes.length) + (MIN_DISHES - r.dishes.length === 1 ? ' plato más' : ' platos más') + ' (mínimo ' + MIN_DISHES + ')' : '';
      if (falta) { toast(falta); return; }
      if (real(r) && r.aprobado === false) {
        var rev = function () { S.made = S.made || {}; S.made[r.id] = true; save(); go('/rest'); setTimeout(function () { toast('¡Listo! Tu negocio está en revisión. Te avisamos cuando esté Activo.'); }, 200); };
        if (rmDirty(r, f)) rmSaveDo(rev); else rev(); return;
      }
      var open = function () {
        S.made = S.made || {}; S.made[r.id] = true; S.open[r.id] = true; r.open = true; save();
        if (ONLINE) push(CLOUD.updateRest({ open: true }));
        go('/rest'); setTimeout(function () { toast('¡Listo! ' + r.name + ' ya está en Pido y Ido y abierto'); confetti(); }, 200);
      };
      if (rmDirty(r, f)) rmSaveDo(open); else open();
    },
    dishForm: function (el) {
      var r = R(S.restId), d = el && el.dataset && el.dataset.v ? r.dishes.filter(function (x) { return x.id === el.dataset.v; })[0] : null;
      d = d || {};
      if (isCatalog(r)) { prodForm(d); return; }
      var sec = d.id ? secOf(d) : 'Platos', more = !!(d.ing || algKnown(d));
      ui.dish = { id: d.id || '', img: d.img || '', fotos: Array.isArray(d.fotos) ? d.fotos.slice(0, FOTOS_MAS) : [], ilus: !!d.ilus, sec: sec, alg: algKnown(d) ? d.alg.slice() : [], algNone: algKnown(d) && !d.alg.length, opts: optsOf(d).map(function (g) { return { t: g.t, ch: g.ch.map(function (c) { return { n: c.n, p: +c.p ? String(c.p) : '' }; }) }; }) };
      sheet('<div class="t-h2">' + (d.id ? 'Editar plato' : 'Agregar un plato') + '</div>' +
        '<div class="label mt12">1. Categoría' + REQ + '</div><div class="chips" id="dSec">' + secChips(sec, 'dishSecPick') + '</div><div class="xs muted mt4" id="dSecHint">' + (SEC_HINT[sec] || '') + '</div>' +
        '<label class="label mt12" for="dn">2. Nombre' + REQ + '</label><input class="input" id="dn" placeholder="Carne a la llanera" autocomplete="off" value="' + esc(d.name || '') + '">' +
        '<label class="label mt12" for="dd">3. Descripción (opcional)</label><input class="input" id="dd" placeholder="300 g, yuca, papa y ají" autocomplete="off" value="' + esc(d.desc || '') + '">' +
        '<label class="label mt12" for="dp">4. Precio' + REQ + '</label><input class="input" id="dp" inputmode="numeric" placeholder="25000" value="' + (d.id ? esc(d.price) : '') + '">' +
        '<div class="label mt12">5. Fotos del plato</div><div id="dishPh">' + dishPick() + '</div><div class="xs muted mt4">Una foto propia vende más. Tómala con buena luz, de cerca. El cliente desliza para ver todas.</div>' +
        '<details class="more-box mt16"' + (more ? ' open' : '') + '><summary><span class="grow"><b>6. Ingredientes y alérgenos</b><span class="xs muted" style="display:block">Opcional. Ayuda a quien tiene alergias a pedir tranquilo.</span></span>' + ic('down', 18) + '</summary>' +
          '<label class="label mt12" for="di">Ingredientes</label><textarea class="input" id="di" rows="2" maxlength="300" placeholder="Carne de res, yuca, papa criolla, ají, sal">' + esc(d.ing || '') + '</textarea>' +
          '<div class="label mt12">¿Contiene alguno de estos?</div><div class="chips" id="dAlg">' + algChips() + '</div><div class="xs muted mt4">Gluten = trigo, cebada, avena (pan, apanado, pasta). Lácteos = leche, queso, crema, mantequilla.</div>' +
        '</details>' +
        '<details class="more-box mt12"' + (optsOf(d).length ? ' open' : '') + '><summary><span class="grow"><b>7. Opciones que el cliente elige</b><span class="xs muted" style="display:block">Opcional. Ej.: sopa o seco, la bebida del almuerzo, el sabor.</span></span>' + ic('down', 18) + '</summary>' +
          '<ol class="xs muted mt8" style="padding-left:18px;margin:8px 0 0">' +
            '<li>Escribe la pregunta. Ej.: ¿Qué bebida?</li>' +
            '<li>Agrega mínimo 2 opciones. Ej.: Limonada, Jugo de mora.</li>' +
            '<li>Si una opción cuesta más, escribe cuánto de más en +$.</li>' +
            '<li>El cliente debe elegir 1 opción de cada pregunta para agregar el plato.</li></ol>' +
          '<div id="dOpts">' + optsEd() + '</div>' +
          '</details>' +

        '<div id="dErr" class="err-msg"></div><button class="btn btn-primary btn-block mt16" data-a="dishAdd">' + (d.id ? 'Guardar cambios' : 'Agregar al menú') + '</button>');
    },
    optGrAdd: function () { optsSync(); ui.dish.opts.push({ t: '', ch: [{ n: '', p: '' }, { n: '', p: '' }] }); optsRedraw('.oq[data-g="' + (ui.dish.opts.length - 1) + '"]'); },
    optGrDel: function (el) { optsSync(); ui.dish.opts.splice(+el.dataset.g, 1); optsRedraw(); },
    optChAdd: function (el) { optsSync(); var g = ui.dish.opts[+el.dataset.g]; g.ch.push({ n: '', p: '' }); optsRedraw('.ocn[data-g="' + el.dataset.g + '"][data-c="' + (g.ch.length - 1) + '"]'); },
    optChDel: function (el) { optsSync(); ui.dish.opts[+el.dataset.g].ch.splice(+el.dataset.c, 1); optsRedraw(); },
    dishAlg: function (el) {
      var k = el.dataset.v, a = ui.dish.alg;
      if (k === '_none') { ui.dish.alg = []; ui.dish.algNone = !ui.dish.algNone; }
      else { ui.dish.algNone = false; var i = a.indexOf(k); if (i >= 0) a.splice(i, 1); else a.push(k); }
      document.getElementById('dAlg').innerHTML = algChips();
    },
    avoidForm: function () { ui.avoid = (S.avoid || []).slice(); sheet(avoidSheet()); },
    avoidPick: function (el) { var a = ui.avoid, i = a.indexOf(el.dataset.v); if (i >= 0) a.splice(i, 1); else a.push(el.dataset.v); sheet(avoidSheet()); },
    avoidSave: function () { S.avoid = ui.avoid.slice(); save(); sheet(null); render(); toast(S.avoid.length ? 'Te avisamos en los platos que lo tengan' : 'Listo, sin alergias marcadas'); },
    dishImg: function (el) { ui.dish.img = el.dataset.v; refreshPick('dish'); },
    dishFotoDel: function (el) { ui.dish.fotos.splice(+el.dataset.v, 1); refreshPick('dish'); },
    secNew: function (el) {
      el.outerHTML = '<span class="sec-new"><input class="input" id="secNewIn" maxlength="24" placeholder="Ej.: Hamburguesas" data-enter="secNewOk"><button class="btn btn-primary btn-sm" data-a="secNewOk" data-act="' + esc(el.dataset.act) + '"' + (el.dataset.d ? ' data-d="' + esc(el.dataset.d) + '"' : '') + '>Crear</button></span>';
      var i = document.getElementById('secNewIn'); if (i) i.focus();
    },
    secNewOk: function (el) {
      var b = el.dataset && el.dataset.act ? el : document.querySelector('[data-a="secNewOk"]'); if (!b) return;
      var t = String((document.getElementById('secNewIn') || {}).value || '').replace(/\s+/g, ' ').trim().slice(0, 24);
      if (t.length < 3) { toast('Escribe el nombre de la sección (mínimo 3 letras)'); return; }
      t = t.charAt(0).toUpperCase() + t.slice(1);
      var r = R(S.restId), same = allSecs(r && r.dishes, ui.newSecs).concat(['Platos fuertes']).filter(function (x) { return x.toLowerCase() === t.toLowerCase(); })[0];
      if (same === 'Platos fuertes') same = 'Platos';
      t = same || t; ui.newSecs = (ui.newSecs || []).concat(same ? [] : [t]);
      if (b.dataset.act === 'dishSecSet') { A.dishSecSet({ dataset: { d: b.dataset.d, v: t } }); return; }
      A.dishSecPick({ dataset: { v: t } });
    },
    dishSecPick: function (el) { ui.dish.sec = el.dataset.v; document.getElementById('dSec').innerHTML = secChips(ui.dish.sec, 'dishSecPick'); var hn = document.getElementById('dSecHint'); if (hn) hn.textContent = SEC_HINT[ui.dish.sec] || ''; },
    dishSec: function (el) {
      var r = R(S.restId), d = r.dishes.filter(function (x) { return x.id === el.dataset.v; })[0]; if (!d) return;
      sheet('<div class="t-h2">¿En qué sección va?</div><div class="muted mt4">' + esc(d.name) + '</div><div class="chips mt16">' + secChips(secOf(d), 'dishSecSet', d.id) + '</div><div class="xs muted mt12">Tus clientes ven el menú separado por secciones y pueden saltar directo a Bebidas, Adicionales, etc.</div>');
    },
    dishSecSet: function (el) {
      var r = R(S.restId), dishes = r.dishes.map(function (x) { return x.id === el.dataset.d ? Object.assign({}, x, { sec: el.dataset.v }) : x; });
      r.dishes = dishes; sheet(null); render(); push(restUpdate({ dishes: dishes })); toast('Guardado en ' + secTxt(el.dataset.v));
    },
    iaAdd: function () {
      var r = R(S.restId); if (!r || !ui.ia) return;
      iaRead();
      var sel = ui.ia.platos.filter(function (p) { return p.on; }), bad = sel.filter(function (p) { return !p.nombre || !p.precio || p.precio < 500; });
      if (bad.length) { var e = document.getElementById('iaErr'); e.style.display = ''; e.textContent = 'Revisa ' + bad.map(function (p) { return '«' + (p.nombre || 'sin nombre') + '»'; }).join(', ') + ': falta el nombre o el precio (mínimo $500).'; return; }
      var t = now().toString(36), first = !r.dishes.length;
      var nuevos = sel.map(function (p, i) { return { id: 'd' + t + i, name: p.nombre.slice(0, 60), price: p.precio, desc: String(p.descripcion || '').slice(0, 140), img: '', sec: p.seccion || 'Platos', top: first && i < 3 }; });
      var dishes = r.dishes.concat(nuevos), b = document.getElementById('iaGo'); if (b) b.disabled = true;
      restUpdate({ dishes: dishes }).then(function () { r.dishes = dishes; ui.ia = null; sheet(null); render(); toast('¡Listo! ' + nuevos.length + (nuevos.length === 1 ? ' plato agregado' : ' platos agregados') + ' a tu menú'); sync(); },
        function (e) { if (b) b.disabled = false; toast(errTxt(e)); });
    },
    prodSec: function (el) { prodSync(); ui.prod.sec = el.dataset.v; document.getElementById('pSec').innerHTML = prodSecChips(); },
    prodSecNew: function (el) { el.outerHTML = '<span class="sec-new"><input class="input" id="pSecIn" maxlength="24" placeholder="Ej.: Pescado" data-enter="prodSecOk"><button class="btn btn-primary btn-sm" data-a="prodSecOk">Crear</button></span>'; var i = document.getElementById('pSecIn'); if (i) i.focus(); },
    prodSecOk: function () { var i = document.getElementById('pSecIn'), v = i ? i.value.trim().slice(0, 24) : ''; if (!v) return; prodSync(); ui.prod.sec = v.charAt(0).toUpperCase() + v.slice(1); document.getElementById('pSec').innerHTML = prodSecChips(); },
    prodHowSet: function (el) { prodSync(); ui.prod.how = el.dataset.v; document.getElementById('pHow').innerHTML = prodHow(); },
    prodMed: function (el) { prodSync(); var m = ui.prod.med, i = m.indexOf(el.dataset.v); if (i >= 0) { if (m.length > 1) m.splice(i, 1); } else m.push(el.dataset.v); ui.prod.med = MED.map(function (x) { return x[0]; }).filter(function (k) { return m.indexOf(k) >= 0; }); document.getElementById('pHow').innerHTML = prodHow(); },
    bpOpen: function () { bpOpen(); },
    bpTab: function (el) {
      var b = ui.bp; if (!b) return;
      var t = document.getElementById('bpTxt'); if (t) b.txt = t.value;
      var pc = document.getElementById('bpPct'); if (pc) b.pct = String(bpNum(pc.value) || '');
      b.tab = el.dataset.v; sheet(bpHtml());
    },
    bpDir: function (el) { var pc = document.getElementById('bpPct'); if (pc) ui.bp.pct = String(bpNum(pc.value) || ''); ui.bp.dir = el.dataset.v; sheetKeep(bpHtml()); },
    bpPctSet: function (el) { ui.bp.pct = el.dataset.v; sheetKeep(bpHtml()); },
    bpSec: function (el) {
      var b = ui.bp, pc = document.getElementById('bpPct'), v = el.dataset.v; if (pc) b.pct = String(bpNum(pc.value) || '');
      if (!v) b.secs = []; else { var i = b.secs.indexOf(v); if (i >= 0) b.secs.splice(i, 1); else b.secs.push(v); }
      sheetKeep(bpHtml());
    },
    bpNo: function (el) { var b = ui.bp, pc = document.getElementById('bpPct'); if (pc) b.pct = String(bpNum(pc.value) || ''); b.no[el.dataset.v] = !b.no[el.dataset.v]; sheetKeep(bpHtml()); },
    bpLeer: function () { var t = document.getElementById('bpTxt'); if (t) ui.bp.txt = t.value; bpLeer(); sheetKeep(bpHtml()); },
    bpCopiar: function () {
      var r = R(S.restId);
      copyTxt(r.dishes.map(function (d) { return bpFields(d).map(function (x) { return d.name + (x.f === 'und' && bpFields(d).length > 1 ? ' unidad' : '') + '\t' + x.v; }).join('\n'); }).join('\n'), 'Lista copiada. Cambia los precios y pégala aquí.');
    },
    bpSave: function (el) {
      var r = R(S.restId), b = ui.bp; if (!b) return;
      if (b.tab === 'pct') { var pc = document.getElementById('bpPct'); if (pc) b.pct = String(bpNum(pc.value) || ''); }
      var pend = bpPend(r); if (!pend.length || bpBad(pend).length) return;
      var by = {}; pend.forEach(function (m) { (by[m.d.id] = by[m.d.id] || {})[m.f] = m.nu; });
      var dishes = r.dishes.map(function (d) {
        var c = by[d.id]; if (!c) return d;
        var pv = pvOf(d);
        if (!pv) return Object.assign({}, d, { price: c.price });
        var npv = Object.assign({}, pv); if (c.kg) npv.kg = c.kg; if (c.und) npv.und = c.und;
        var bb = prodBuild(npv), nd = Object.assign({}, d, { pv: npv, price: bb.price });
        if (bb.opts.length) nd.opts = bb.opts; else delete nd.opts;
        return nd;
      });
      var n = Object.keys(by).length;
      el.disabled = true;
      restUpdate({ dishes: dishes }).then(function () { r.dishes = dishes; ui.bp = null; sheet(null); render(); toast(n + (n === 1 ? ' precio actualizado' : ' precios actualizados')); sync(); },
        function (e) { el.disabled = false; toast(errTxt(e)); });
    },
    prodSave: function (el) {
      prodSync();
      var p = ui.prod, err = document.getElementById('dErr'), num = function (v) { return +String(v || '').replace(/\D/g, ''); };
      var n = String(p.name || '').trim(), kg = p.how !== 'und' ? num(p.kg) : 0, und = p.how !== 'peso' ? num(p.und) : 0;
      if (!n) { err.textContent = 'Escribe el nombre del producto.'; return; }
      if (p.how !== 'und' && kg < 500) { err.textContent = 'Escribe el precio por kilo en pesos (ej.: 18000).'; return; }
      if (p.how !== 'peso' && und < 100) { err.textContent = 'Escribe el precio por unidad en pesos (ej.: 25000).'; return; }
      var pv = {}; if (kg) { pv.kg = kg; pv.med = p.med.slice(); } if (und) { pv.und = und; var ul = String(p.ul || '').trim().slice(0, 40); if (ul) pv.ul = ul; }
      var b = prodBuild(pv), r = R(S.restId), old = p.id ? dishById(r, p.id) : null;
      var nd = Object.assign({}, old || { id: 'd' + now().toString(36) }, { name: n.slice(0, 60), desc: String(p.desc || '').trim().slice(0, 120), price: b.price, img: ui.dish.img, sec: p.sec || 'Otros', pv: pv });
      if (b.opts.length) nd.opts = b.opts; else delete nd.opts;
      var il2 = document.getElementById('dIlus'); if (il2) ui.dish.ilus = il2.checked;
      var fts = ui.dish.img ? (ui.dish.fotos || []).filter(Boolean).slice(0, FOTOS_MAS) : [];
      if (fts.length) nd.fotos = fts; else delete nd.fotos;
      if (ui.dish.img && ui.dish.ilus) nd.ilus = true; else delete nd.ilus;
      var dishes = old ? r.dishes.map(function (x) { return x.id === old.id ? nd : x; }) : r.dishes.concat([nd]);
      el.disabled = true;
      restUpdate({ dishes: dishes }).then(function () { r.dishes = dishes; ui.prod = null; sheet(null); render(); toast(n + (old ? ' guardado' : ' agregado')); sync(); },
        function (e) { el.disabled = false; err.textContent = errTxt(e); });
    },
    dishAdd: function (el) {
      var n = document.getElementById('dn').value.trim(), d = document.getElementById('dd').value.trim(), pr = +String(document.getElementById('dp').value).replace(/\D/g, '');
      if (!n) { document.getElementById('dErr').textContent = 'Escribe el nombre del plato.'; return; }
      var free = ui.dish.sec === 'Adicionales' && String(document.getElementById('dp').value).trim() === '0';
      if (!free && (!pr || pr < 500)) { document.getElementById('dErr').textContent = ui.dish.sec === 'Adicionales' ? 'Escribe el precio en pesos (ej.: 3000), o 0 si es gratis (una salsa, por ejemplo).' : 'Escribe el precio en pesos (ej.: 25000).'; return; }
      var r = R(S.restId), old = ui.dish.id ? r.dishes.filter(function (x) { return x.id === ui.dish.id; })[0] : null;
      var nd = Object.assign({}, old || { id: 'd' + now().toString(36), top: !r.dishes.length }, { name: n, desc: d, price: pr, img: ui.dish.img, sec: ui.dish.sec || 'Platos' });
      var il2 = document.getElementById('dIlus'); if (il2) ui.dish.ilus = il2.checked;
      var fts = ui.dish.img ? (ui.dish.fotos || []).filter(Boolean).slice(0, FOTOS_MAS) : [];
      if (fts.length) nd.fotos = fts; else delete nd.fotos;
      if (ui.dish.img && ui.dish.ilus) nd.ilus = true; else delete nd.ilus;
      // Opcional: ingredientes y alérgenos. Lo que se deja en blanco no se guarda.
      var ing = ((document.getElementById('di') || {}).value || '').trim().slice(0, 300);
      if (ing) nd.ing = ing; else delete nd.ing;
      if (ui.dish.alg.length) nd.alg = ALG.map(function (x) { return x[0]; }).filter(function (k) { return ui.dish.alg.indexOf(k) >= 0; }); else if (ui.dish.algNone) nd.alg = []; else delete nd.alg;
      var op = optsFrom();
      if (op.bad) { document.getElementById('dErr').textContent = op.bad; return; }
      if (op.opts.length) nd.opts = op.opts; else delete nd.opts;
      var dishes = old ? r.dishes.map(function (x) { return x.id === old.id ? nd : x; }) : r.dishes.concat([nd]);
      el.disabled = true;
      restUpdate({ dishes: dishes }).then(function () { r.dishes = dishes; sheet(null); render(); toast(n + (old ? ' guardado' : ' agregado')); sync(); },
        function (e) { el.disabled = false; document.getElementById('dErr').textContent = errTxt(e); });
    },
    dishDel: function (el) {
      var r = R(S.restId), dishes = r.dishes.filter(function (d) { return d.id !== el.dataset.v; });
      r.dishes = dishes; render(); push(restUpdate({ dishes: dishes })); toast('Plato quitado');
    },
    wlSt: function (el) { var o = order(el.dataset.id), x = o && wlOf(o)[+el.dataset.i]; if (!x) return; x.st = el.dataset.v; render(); },
    wlAdd: function (el) {
      var o = order(el.dataset.id); if (!o) return;
      var l = wlOf(o); if (l.length >= 40) { toast('Máximo 40 productos'); return; }
      // Lista solo en foto con un total ya escrito: ese total pasa al primer producto.
      var p0 = !l.length ? String(ui.choose['p' + o.id] || '') : '';
      l.push({ t: '', st: 'ok', alt: '', p: p0, nuevo: 1 }); render();
      setTimeout(function () { var ins = document.querySelectorAll('[data-wl^="' + o.id + '|' + (l.length - 1) + '|t"]'); if (ins[0]) ins[0].focus(); }, 30);
    },
    wlDel: function (el) { var o = order(el.dataset.id); if (!o) return; wlOf(o).splice(+el.dataset.v, 1); render(); },
    rxOk: function (el) { ui.choose['rx' + el.dataset.id] = !ui.choose['rx' + el.dataset.id]; render(); },
    entregaDo: function () {
      var e = ui.ent, v = ((document.getElementById('entPin') || {}).value || '').trim();
      if (!e || ui.busy) return;
      if (!/^\d{4}$/.test(v)) { e.msg = 'Escribe los 4 números.'; render(); return; }
      if (e.info && e.info.kind === 'licorera' && !e.edad) { e.msg = 'Primero mira la cédula y marca la casilla.'; render(); return; }
      ui.busy = true; render();
      riderApi().deliver(e.id, v, false, e.key).then(function (res) {
        ui.busy = false;
        if (res === 'ok' || res === 'ya_entregado') { e.done = true; e.msg = ''; } else e.msg = PIN_TXT[res] || 'No se pudo confirmar.';
        render();
      }, function (err) { ui.busy = false; e.msg = errTxt(err); render(); });
    },
    entregaAns: function (el) {
      var e = ui.ent, ok = el.dataset.v === '1';
      if (!e || ui.busy) return;
      ui.busy = true; render();
      riderApi().riderAnswer(e.id, e.key, ok).then(function (res) {
        ui.busy = false;
        if (res === 'ok' && e.info) { e.info.rider_ok = ok ? 'si' : 'no'; e.msg = ''; toast(ok ? 'Listo, el restaurante ya sabe que vas' : 'Gracias, le avisamos al restaurante'); }
        else e.msg = PIN_TXT[res] || 'No se pudo guardar.';
        render();
      }, function (err) { ui.busy = false; e.msg = errTxt(err); render(); });
    },
    entregaPick: function () {
      var e = ui.ent;
      if (!e || ui.busy) return;
      ui.busy = true; render();
      riderApi().riderPicked(e.id, e.key).then(function (res) {
        ui.busy = false;
        if (res === 'ok' && e.info) { e.info.picked_at = new Date().toISOString(); e.info.status = 'en_camino'; e.msg = ''; toast('Listo. Buen viaje.'); }
        else e.msg = PIN_TXT[res] || 'No se pudo guardar.';
        render();
      }, function (err) { ui.busy = false; e.msg = /rider_picked|function/i.test(String(err && err.message)) ? 'Falta un paso en la base de datos (014-entrega.sql).' : errTxt(err); render(); });
    },
    kitDl: function (el) { kitDownload(R(el.dataset.r), el.dataset.v); },
    kitCopy: function (el) { copyTxt(kitCaption(R(el.dataset.r)), 'Texto copiado'); },
    rqCopy: function () { copyTxt(restLink(R(S.restId)), 'Enlace copiado'); },
    rqDl: function (el) {
      var k = el.dataset.v, r = R(S.restId); toast('Preparando la imagen…');
      rqMake(k).then(function (c) { rqDeliver(c, 'pidoyido-' + k + '-' + (String(r.name).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || r.id) + '.png'); }, function () { toast('No se pudo crear la imagen'); });
    },
    copyLink: function () {
      var link = promoLink(S.promo.restId);
      var done = function () { toast('Enlace copiado'); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(link).then(done, fallback); else fallback();
      function fallback() { var t = document.createElement('textarea'); t.value = link; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast(link); } t.remove(); }
    },
    downloadQR: function () { downloadQR(); },
    pctEdit: function () {
      sheet('<div class="t-h2">Comisión del promotor</div><div class="small muted mt4">Aún no está decidida. Cámbiala para ver cómo se ve.</div><div class="chips mt12">' + [3, 5, 8, 10].map(function (p) { return '<button class="chip' + (S.promo.pct === p ? ' on' : '') + '" data-a="pct" data-v="' + p + '">' + p + '%</button>'; }).join('') + '</div>');
    },
    pct: function (el) { S.promo.pct = +el.dataset.v; save(); sheet(null); render(); },
    // shops
    prontoAll: function () { ui.prontoAll = true; render(); },
    goPueblo: function () { sheet(null); go('/pueblo'); },
    pickTown: function (el) { setTown(el.dataset.v); ui.home = null; go('/inicio'); },
    townGeo: function () {
      if (!navigator.geolocation) { toast('Tu celular no comparte la ubicación. Elige el municipio de la lista.'); return; }
      toast('Buscando tu ubicación…');
      navigator.geolocation.getCurrentPosition(function (pos) {
        var best = null, bd = 1e9, me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        Object.keys(TOWN_GEO).forEach(function (t) { var d = km(me, { lat: TOWN_GEO[t][0], lng: TOWN_GEO[t][1] }); if (d < bd) { bd = d; best = t; } });
        if (best && bd <= 25) { setTown(best); ui.home = null; go('/inicio'); toast('Estás en ' + best); }
        else toast('No estás cerca de nuestros municipios. Elige uno de la lista.');
      }, function () { toast('No pudimos ver tu ubicación. Elige el municipio de la lista.'); }, { timeout: 10000, maximumAge: 600000 });
    },
    ptown: function (el) { ui.ptown = el.dataset.v; ui.prontoAll = false; try { localStorage.setItem('pyi-town', ui.ptown); } catch (e) {} render(); if (ONLINE) sync(); },
    sugKind: function (el) { ui.sug.kind = el.dataset.v; render(); },
    sugAgain: function () { ui.sug = null; ui.sugDone = null; render(); },
    sugSend: function () {
      var f = ui.sug; if (!f || ui.sugBusy) return;
      var name = String(f.name || '').replace(/\s+/g, ' ').trim(), town = String(f.town || '').replace(/\s+/g, ' ').trim();
      if (name.length < 3 || /\d{6,}|https?:|www\./i.test(name)) { ui.sugErr = 'name'; render(); toast('Escribe el nombre del negocio, sin teléfonos ni enlaces.'); return; }
      if (town.length < 3) { ui.sugErr = 'town'; render(); toast('¿En qué municipio queda?'); return; }
      var tipo = needsTipo(f.kind) ? String(f.tipo || '').replace(/\s+/g, ' ').trim().slice(0, 40) : '';
      if (needsTipo(f.kind) && tipo.length < 3) { ui.sugErr = 'tipo'; render(); toast('Escribe qué tipo de negocio es (ej.: Papelería).'); return; }
      ui.sugErr = '';
      if (name === name.toLowerCase()) name = name.replace(/(^|\s)(\S)/g, function (m, a, c) { return a + c.toUpperCase(); });
      town = town.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      for (var i = 0; i < RESTAURANTS.length; i++) if (townOf(RESTAURANTS[i]).toLowerCase() === town.toLowerCase() && shown().indexOf(RESTAURANTS[i]) >= 0 && sameBiz(name, RESTAURANTS[i].name)) { toast('¡Ya está en Pido y Ido! Le puedes pedir aquí.'); go('/r/' + RESTAURANTS[i].id); return; }
      var known = allPronto().filter(function (p) { return p.town.toLowerCase() === town.toLowerCase() && sameBiz(name, p.name); })[0];
      if (known) { vote(known.id); ui.sug = null; toast('Ya estaba en la lista. Sumamos tu voto.'); go('/negocio/' + known.id); return; }
      var id = (slug(name) + (town.toLowerCase() !== 'villanueva' ? '-' + slug(town) : '')).slice(0, 80).replace(/-$/, '');
      if (id.length < 2) { ui.sugErr = 'name'; render(); return; }
      var row = { slug: id, name: name, kind: f.kind, tipo: tipo, town: town, note: String(f.note || '').trim().slice(0, 300) };
      if (!ONLINE) {
        try { var l = JSON.parse(localStorage.getItem(SK) || '[]') || []; l.push(row); localStorage.setItem(SK, JSON.stringify(l)); } catch (e) {}
        EXTRA.push(extraFrom(row)); vote(id); ui.sug = null; toast('¡Gracias! En la demo aparece de una vez.'); go('/negocio/' + id); return;
      }
      ui.sugBusy = true; render();
      CLOUD.suggestBiz(row).then(function (res) {
        ui.sugBusy = false;
        if (res === 'limite') { render(); toast('Ya enviaste varias sugerencias hoy. Intenta mañana.'); return; }
        myV[id] = 1; try { localStorage.setItem(VK, JSON.stringify(myV)); } catch (e) {}
        ui.sugDone = name; ui.sug = null; votes.at = 0; render();
      }, function () { ui.sugBusy = false; render(); toast('No se pudo enviar. Revisa tu internet.'); });
    },
    vote: function (el) { vote(el.dataset.v); render(); toast('¡Gracias! Ahora invítalo por WhatsApp.'); },
    pidelo: function (el) { pideloSheet(el.dataset.v); setTimeout(function () { if (!document.querySelector('.sheet-bg')) safeRender(); }, 0); },
    igStory: function (el) { var p = prontoById(el.dataset.v); if (!p) return; logInvite(p.id, 'ig'); shareStory(p); },
    copyPronto: function (el) { var p = prontoById(el.dataset.v); if (!p) return; logInvite(p.id, 'link'); copyTxt(friendsText(p), 'Enlace copiado. Pégalo donde quieras.'); },
    rankAll: function (el) { ui.rankAll = !!el.dataset.v; render(); },
    vecSave: function () { var n = String(ui.vecNombre != null ? ui.vecNombre : (S.vecino && S.vecino.nombre) || nombreCorto(S.user.name)).trim(); setVecino(n, S.vecino && S.vecino.oculto); ui.vecNombre = null; RANK = {}; render(); toast('Listo. Así sales en el ranking.'); },
    vecHide: function () { var v = S.vecino || {}; setVecino(v.nombre || nombreCorto(S.user.name), !v.oculto); RANK = {}; render(); toast(S.vecino.oculto ? 'Ya no sales en el ranking.' : 'Vuelves a salir en el ranking.'); },
    printHoja: function () { window.print(); },
    goSheet: function (el) { sheet(null); go(el.dataset.v); },
    admPidF: function (el) { ui.admin.pidF = el.dataset.v; render(); },
    admRetoSave: function () {
      var A2 = ui.admin, at = parseInt(A2.pidAt, 10), mt = parseInt(A2.pidMeta, 10);
      CLOUD.adminSetReto(A2.key, isNaN(at) ? null : at, isNaN(mt) ? null : mt, A2.pidPremio != null ? A2.pidPremio : null).then(function () { A2.pid = null; A2.pidAt = A2.pidMeta = A2.pidPremio = null; META.at = 0; render(); toast('Guardado'); }, function (e) { toast(errTxt(e)); });
    },
    adminName: function (el) {
      var t = el.dataset.t;
      sheet('<div class="t-h2">Cambiar el nombre</div><div class="xs muted mt4">' + (t === 'pid' ? 'Así sale en la lista «Pronto» y en la invitación. Déjalo vacío para volver al nombre original.' : 'Así lo ven los clientes en la app.') + '</div>' +
        '<input class="input mt12" id="adm-nombre" maxlength="80" value="' + esc(el.dataset.n || '') + '" data-enter="adminNameSave">' +
        '<button class="btn btn-green btn-block mt12" data-a="adminNameSave" data-t="' + esc(t) + '" data-v="' + esc(el.dataset.v) + '">Guardar</button>');
      setTimeout(function () { var i = document.getElementById('adm-nombre'); if (i) { i.focus(); i.select(); } }, 60);
    },
    adminNameSave: function (el) {
      var A2 = ui.admin, inp = document.getElementById('adm-nombre'); if (!A2 || !inp || ui.busy) return;
      var b = inp.parentNode.querySelector('[data-a="adminNameSave"][data-v]') || el, t = b.dataset.t, id = b.dataset.v, n = inp.value.trim();
      if (t === 'neg' && n.length < 2) { toast('Escribe el nombre.'); return; }
      ui.busy = true;
      var done = function () { ui.busy = false; sheet(''); render(); toast(n ? 'Nombre: ' + n : 'Volvió al nombre original'); };
      var fail = function (e) { ui.busy = false; toast(/function|schema|does not exist/i.test(String(e && e.message)) ? 'Falta correr el paso 040 en Supabase.' : errTxt(e)); };
      if (t === 'neg') CLOUD.adminSetName(A2.key, id, n).then(function () {
        (A2.list || []).forEach(function (r) { if (r.id === id) r.name = n; }); var rr = R(id); if (rr) rr.name = n; A2.op = null; done(); }, fail);
      else CLOUD.adminProntoName(A2.key, id, n).then(function () {
        META.names = META.names || {}; if (n) META.names[id] = n; else delete META.names[id]; META.at = 0; A2.pid = null; done(); }, fail);
    },
    admPidKind: function (el) {
      sheet('<div class="t-h2">Tipo de ' + esc(el.dataset.n || '') + '</div><div class="xs muted mt4">Si no es un restaurante (por ejemplo una droguería), elige aquí lo que es. Cambia en toda la app.</div>' +
        kindGroups(el.dataset.k || 'restaurante', 'admPidKindSet').replace(/data-a="admPidKindSet"/g, 'data-a="admPidKindSet" data-s="' + esc(el.dataset.v) + '" data-n="' + esc(el.dataset.n || '') + '"'));
    },
    admPidKindSet: function (el) {
      var A2 = ui.admin, slug = el.dataset.s, k = el.dataset.v; if (!A2 || !slug || ui.busy) return;
      ui.busy = true;
      CLOUD.adminProntoKind(A2.key, slug, k).then(function () {
        ui.busy = false; (META.kinds = META.kinds || {})[slug] = k; META.at = 0; A2.pid = null; sheet(''); render(); toast((el.dataset.n || 'Listo') + ': ' + kindOf({ kind: k }).t);
      }, function (e) { ui.busy = false; toast(/function|schema|does not exist/i.test(String(e && e.message)) ? 'Falta correr el paso 039 en Supabase.' : errTxt(e)); });
    },
    admPidSet: function (el) {
      var A2 = ui.admin, k = el.dataset.k, v = el.dataset.x;
      CLOUD.adminProntoSet(A2.key, el.dataset.v, null, k === 'rest' ? v : null, k === 'sug' ? v : null).then(function () { A2.pid = null; META.at = 0; votes.at = 0; render(); toast('Listo'); }, function (e) { toast(errTxt(e)); });
    },
    claim: function (el) {
      var p = prontoById(el.dataset.v); if (!p) return;
      ui.reg = { kind: p.kind, name: p.name, phone: '', addr: '', pass: '', town: p.town, pslug: p.id };
      go('/rest/registro');
    },
    homeTab: function (el) { ui.home = el.dataset.v; ui.kind = null; ui.cat = null; ui.fk = null; saveFiltros(); render(); },
    fkPick: function (el) { ui.fk = el.dataset.v && ui.fk !== el.dataset.v ? el.dataset.v : null; saveFiltros(); render(); window.scrollTo(0, 0); },
    kindPick: function (el) { ui.kind = el.dataset.v && ui.kind !== el.dataset.v ? el.dataset.v : null; render(); },
    kgTab: function (el) { (ui.kgTab = ui.kgTab || {})[el.dataset.k] = el.dataset.v; if (ui.kgOpen) delete ui.kgOpen[el.dataset.k]; kgRefresh(el); },
    kgOpen: function (el) { (ui.kgOpen = ui.kgOpen || {})[el.dataset.k] = el.dataset.v === '1'; kgRefresh(el); },
    regKind: function (el) { ui.reg = ui.reg || { name: '', phone: '', addr: '', pass: '' }; ui.reg.kind = el.dataset.v; if (!ONLINE) demoFill(ui.reg); render(); },
    regCat: function (el) { var f = ui.reg, c = f.cats || (f.cats = []), i = c.indexOf(el.dataset.v); if (i >= 0) c.splice(i, 1); else c.push(el.dataset.v); render(); },
    wishImgDel: function () { S.cart.wishImg = ''; ui.wishPrev = null; save(); render(); }
  };
  // Shop sets the price of a free order and accepts it.
  function acceptPriced(o) {
    var wl = wlOf(o), lines = null;
    if (wl.length) {
      wl = wl.filter(function (x) { return String(x.t || '').trim(); });
      var bad = wl.filter(function (x) { return x.st !== 'no' && !(+x.p > 0); })[0];
      if (bad) { toast('Pon el precio de «' + String(bad.t).slice(0, 30) + '» o márcalo «No hay»'); return; }
      var sinAlt = wl.filter(function (x) { return x.st === 'cambio' && !String(x.alt || '').trim(); })[0];
      if (sinAlt) { toast('Escribe qué mandas en lugar de «' + String(sinAlt.t).slice(0, 30) + '»'); return; }
      if (!wl.length) { toast('Escribe al menos un producto con su precio'); return; }
      if (!wl.some(function (x) { return x.st !== 'no'; })) { toast('No tienes nada de la lista. Toca «Rechazar» y elige «No tenemos esos productos».'); return; }
      lines = wl.map(function (x) { return { t: String(x.t).trim(), st: x.st, alt: x.st === 'cambio' ? String(x.alt).trim() : '', p: x.st === 'no' ? 0 : +x.p }; });
      ui.choose['p' + o.id] = String(wlSum(lines));
    }
    if (kindOf(R(o.restId)).id === 'drogueria' && !ui.choose['rx' + o.id]) { toast('Confirma que revisaste la fórmula médica'); return; }
    var amount = +String(ui.choose['p' + o.id] || '').replace(/\D/g, ''), eta = o.scheduledFor ? Math.min(240, Math.max(5, Math.round((o.scheduledFor - now()) / 60000))) : etaElegida(o);
    if (!amount || amount < 500) { toast('Escribe el valor de los productos (ej.: 23000)'); var x = document.getElementById('wp' + o.id); if (x) { x.classList.add('err'); x.focus(); } return; }
    var apply = function () {
      o.subtotal = amount; o.total = amount + (o.fee || 0); o.status = 'preparando'; o.etaMin = eta; o.acceptedAt = now(); if (lines) o.wishLines = lines;
      delete ui.choose['wl' + o.id]; delete ui.choose['rx' + o.id];
      if (o.pay === 'ef' && o.cashGiven < o.total) o.cashGiven = o.total;
      delete ui.choose['p' + o.id]; ui.rtab = 'preparando'; save(); render(); toast('Aceptado por ' + fmt(o.total) + '. ' + first(o.customer.name) + ' ya ve el precio');
    };
    if (!ONLINE) return apply();
    if (ui.busy) return;
    ui.busy = true;
    CLOUD.priceOrder(o.dbId, amount, eta, lines).then(function (res) {
      ui.busy = false;
      if (res === 'ok') { apply(); sync(); return; }
      toast(res === 'cerrado' ? 'Este pedido ya no está esperando (¿lo cancelaron?).' : res === 'monto' ? 'Revisa el valor.' : res === 'lista' ? 'Revisa la lista: cada producto que hay necesita precio.' : 'No se pudo aceptar.'); sync(true);
    }, function (e) { ui.busy = false; toast(/price_order|function/i.test(String(e && e.message)) ? 'Falta un paso en la base de datos (004-tiendas.sql).' : errTxt(e)); });
  }
  // by: 'cliente' (Ya lo recibí), 'domiciliario' (enlace + código) o 'negocio' (panel + código).
  function deliver(o, by) {
    o.status = 'entregado'; o.deliveredAt = now(); o.deliveredBy = by || o.deliveredBy || '';
  }
  function porTxt(o) {
    return { cliente: 'lo confirmó el cliente', domiciliario: 'lo confirmó el domiciliario con el código', negocio: 'lo confirmaste con el código', auto: 'se cerró solo después de ' + AUTO_H + ' horas' }[o.deliveredBy] || '';
  }

  // ---------- Online sync ----------
  var PIN_TXT = { incorrecto: 'Código incorrecto. Revisa con el cliente.', bloqueado: 'Demasiados intentos. El restaurante debe llamar al cliente.', cerrado: 'Este pedido ya no está en camino.', no_existe: 'No encontramos este pedido.' };
  function errTxt(e) {
    var m = String((e && (e.message || e.error_description)) || e || '');
    if (/sesion_red|Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sin conexión por un momento. Seguimos intentando; tu sesión sigue abierta.';
    if (/ya_salio/.test(m)) return 'Tu pedido ya salió o se cerró. Ya no se puede agregar.';
    if (/ya_pendiente/.test(m)) return 'Ya le preguntaste por algo que agregaste. Espera su respuesta.';
    if (/max_agregar/.test(m)) return 'Ya agregaste 3 veces a este pedido. Haz un pedido nuevo.';
    if (/paused/.test(m)) return 'El restaurante tiene mucho trabajo y pausó los pedidos un rato. Intenta en unos minutos.';
    if (/dish_off/.test(m)) return 'Algo de tu carrito se agotó hoy. Revisa tu carrito.';
    if (/\bopts\b/.test(m)) return 'Falta elegir una opción de un plato. Revisa tu carrito.';
    if (/\bzona\b/.test(m)) return 'Ese barrio ya no está en la lista del restaurante. Elige otro.';
    if (/staff_codigo/.test(m)) return 'Ese código no sirve o ya venció. Pídele uno nuevo al dueño del negocio.';
    if (/staff_es_dueno/.test(m)) return 'Ese número ya es dueño de un negocio. Usa otro número para entrar como empleado.';
    if (/closed/.test(m)) return 'El restaurante acaba de cerrar. Intenta más tarde.';
    if (/below_min/.test(m)) return 'No alcanza el pedido mínimo.';
    if (/too_soon|too_late|out_of_hours/.test(m)) return 'Esa hora ya no se puede programar. Elige otra.';
    if (/too_far/.test(m)) return 'Estás fuera de la zona de entrega. Elige Recoger.';
    if (/not_approved/.test(m)) return 'Este negocio todavía no está activo en Pido y Ido.';
    if (/rest_busy/.test(m)) return 'Este negocio tiene muchos pedidos nuevos en este momento. Intenta en unos minutos.';
    if (/too_many_open/.test(m)) return 'Ya tienes 3 pedidos en curso. Espera a que llegue uno para pedir otro.';
    if (/too_many/.test(m)) return 'Hiciste muchos pedidos en poco tiempo. Intenta en un rato.';
    if (/need_phone/.test(m)) return 'Confirma tu número con el código que te mandamos por ' + canalTxt() + ' para pedir.';
    if (/blocked/.test(m)) return 'Este número no puede hacer pedidos. Escríbele a Pido y Ido.';
    if (/order_closed/.test(m)) return 'Este pedido ya está cerrado y no se puede cambiar.';
    if (/no_geo/.test(m)) return 'Marca tu casa en el mapa.';
    if (/dish_gone/.test(m)) return 'Un plato ya no está en el menú. Revisa tu carrito.';
    if (/exists_wrong_pass/.test(m)) return 'Ese número ya tiene cuenta y la clave no coincide. Inicia sesión o recupera tu clave.';
    if (/already registered|already_exists|duplicate key.*users/i.test(m)) return 'Ese número ya tiene cuenta. Inicia sesión.';
    if (/confirm_email_on/.test(m)) return 'Falta un ajuste: en Supabase apaga "Confirm email".';
    if (/anonymous/i.test(m)) return 'Falta un ajuste: en Supabase activa "Anonymous sign-ins".';
    if (/fetch|network|Failed|Load failed/i.test(m)) return 'Sin conexión. Revisa tu internet e intenta otra vez.';
    return 'No se pudo guardar (' + m.slice(0, 80) + ')';
  }
  // Errores del código por SMS o WhatsApp (Supabase Auth).
  function codeErr(e) {
    var m = String((e && (e.message || e.error_description || e.code)) || e || '');
    if (/expired|invalid|otp_expired|Token has expired/i.test(m)) return 'Ese código no sirve o ya venció. Revisa los números o pide uno nuevo.';
    if (/rate|seconds|too many|over_sms_send_rate_limit/i.test(m)) return 'Espera un minuto antes de pedir otro código.';
    if (/phone_provider_disabled|Unsupported phone provider|provider/i.test(m)) return 'El código por ' + canalTxt() + ' todavía no está activo. Intenta más tarde.';
    if (/configurado|hook/i.test(m)) return 'No pudimos mandar el código. Intenta más tarde.';
    if (/fetch|network|Failed|Load failed/i.test(m)) return 'Sin conexión. Revisa tu internet e intenta otra vez.';
    return 'No se pudo (' + m.slice(0, 80) + ')';
  }
  function push(p) { if (p && p.then) p.then(function () { sync(); }, function (e) { console.warn(e); toast(errTxt(e)); sync(true); }); }
  function shortName(n) { return String(n || '').trim().replace(/^(asadero|restaurante|pizzería|pizzeria|cafetería|cafeteria|droguería|drogueria|farmacia|minimercado|supermercado|tienda|licorera|floristería|floristeria|ferretería|ferreteria)\s+/i, ''); }
  // Demo (15 dic): todo viene lleno con un ejemplo, para pasar por el registro solo tocando. Al cambiar el tipo cambia el nombre de ejemplo.
  function demoFill(f) {
    var k = kindOf(f);
    var ej = (needsTipo(f.kind) ? 'Mi negocio' : k.t) + ' de prueba';
    if (!f.name || f.name === f.demoFill) f.name = ej;
    f.demoFill = ej;
    if (!f.phone) f.phone = '3101234567';
    if (!f.town) f.town = 'Villanueva';
    if (!f.addr) f.addr = 'Calle 10 # 8-24, El Centro';
    if (!f.pass) f.pass = 'demo123';
    if (needsTipo(f.kind) && !f.tipo) f.tipo = f.kind === 'otro' ? 'Papelería' : 'Comida china';
    f.legal = true;
  }
  var DEMO_PLATOS = {
    polleria: [['Pollo asado entero', 'Con papa salada, arepa y guacamole', 38000, IMG.pollo], ['Medio pollo asado', 'Con papa salada y arepa', 21000, IMG.pollo], ['Cuarto de pollo broaster', 'Con papas a la francesa', 13000, IMG.pollo], ['Jugo de maracuyá', 'En agua o en leche', 5000, IMG.jugo]],
    asadero: [['Carne a la llanera', '300 g a la brasa, yuca y ají', 28000, IMG.carne], ['Mamona por libra', 'Ternera a la llanera', 32000, IMG.asado], ['Empanadas x3', 'De carne, con ají', 9000, IMG.emp]],
    comida_rapida: [['Hamburguesa sencilla', 'Carne, queso, lechuga y papas', 16000, IMG.burger], ['Perro caliente', 'Salchicha, queso y papita', 10000, IMG.burger], ['Salchipapa', 'Para compartir', 14000, IMG.burger]],
    pizzeria: [['Pizza hawaiana mediana', 'Jamón y piña', 32000, IMG.pizza], ['Pizza pepperoni mediana', 'Con mucho queso', 34000, IMG.pizza], ['Lasaña de carne', 'Con pan de ajo', 22000, IMG.pizza]],
    heladeria: [['Copa de helado', '3 bolas con salsa y galleta', 12000, IMG.jugo], ['Malteada de fresa', 'Con crema', 11000, IMG.jugo], ['Postre de tres leches', 'Porción', 7000, IMG.jugo]],
    panaderia: [['Pandebonos x6', 'Recién horneados', 7200, IMG.emp], ['Almojábanas x4', 'Calientitas', 6000, IMG.emp], ['Torta de chocolate', 'Porción', 6500, IMG.emp]],
    cafeteria: [['Jugo de mango', 'En agua o en leche', 5000, IMG.jugo], ['Café con leche', 'Grande', 3500, IMG.jugo], ['Desayuno con arepa', 'Huevos, arepa y chocolate', 12000, IMG.arepa]],
    restaurante: [['Almuerzo del día', 'Sopa, seco, jugo y postre', 15000, IMG.almuerzo], ['Bandeja llanera', 'Carne, arroz, maduro y huevo', 24000, IMG.carne], ['Pescado frito', 'Con patacón y ensalada', 26000, IMG.pescado]]
  };
  // Demo: el negocio nuevo se guarda en este celular, «En revisión» y cerrado, como en la app real.
  function demoCrear(d) {
    var r = Object.assign({ kind: 'restaurante', tipo: '', logo: '', rating: 0, count: 0, eta: '30–40 min', pickup: '15 min', min: 0, fee: 0, radius: 3, lat: null, lng: null,
      pagos: ['nequi'], davi: '', zonas: [], cerradoDias: [], promo: null, menuFotos: [] }, d, { demoNew: true, aprobado: false, open: false, createdAt: now() });
    // Ejemplo para pasar rápido: ubicación en el centro, «qué vendes» y, si es de comida, unos platos (los puedes cambiar).
    var k = kindOf(r), pl = k.food ? (DEMO_PLATOS[r.kind] || DEMO_PLATOS.restaurante) : [];
    if (!hasLoc(r)) { r.lat = TOWN.lat + (Math.random() - 0.5) * 0.004; r.lng = TOWN.lng + (Math.random() - 0.5) * 0.004; }
    if (!r.sub) r.sub = k.sub;
    if (!r.dishes.length) r.dishes = pl.map(function (x, i) { return { id: 'ej' + i, name: x[0], desc: x[1], price: x[2], img: x[3] }; });
    S.demoNew = (S.demoNew || []).concat([r]);
    RESTAURANTS.unshift(r);
    S.open[r.id] = false; S.restId = r.id; S.myRiders = S.myRiders || {}; S.myRiders[r.id] = ['jairo']; save();
    return Promise.resolve({});
  }
  function regLive() {
    var f = ui.reg || {}, logged = ONLINE && !!CLOUD.restUid(), err = {}, ph = String(f.phone || '').replace(/\D/g, '');
    if (!String(f.name || '').trim()) err.name = 1;
    if (needsTipo(f.kind) && String(f.tipo || '').trim().length < 3) err.tipo = 1;
    if (!logged && ph.length !== 10) err.phone = 1;
    if (String(f.addr || '').trim().length < 5) err.addr = 1;
    if (String(f.town || '').trim().length < 3) err.town = 1;
    if (!logged && String(f.pass || '').length < 6) err.pass = 1;
    if (!f.legal) err.legal = 1;
    ui.regErr = err;
    ui.regMsg = err.tipo ? 'Escribe qué tipo de negocio es (ej.: Papelería).' : err.name ? 'Escribe el nombre del negocio.' : err.cats ? 'Elige qué tipo de comida vendes.' : err.phone ? 'El WhatsApp debe tener 10 números.' : err.addr ? 'Escribe la dirección.' : err.town ? '¿En qué municipio queda tu negocio?' : err.pass ? 'La clave debe tener mínimo 6 letras o números.' : err.legal ? 'Para seguir, acepta los términos y la política de datos.' : '';
    if (ui.regMsg || ui.busy) {
      render();
      // Lleva al primer dato que falta (en el celular el formulario es largo).
      var firstErr = ['tipo', 'name', 'cats', 'phone', 'addr', 'town', 'pass', 'legal'].filter(function (k) { return err[k]; })[0];
      var el = firstErr && document.getElementById({ tipo: 'tipoOtro', name: 'rg1', cats: 'rgCats', phone: 'rg2', addr: 'rg3', town: 'rgT', pass: 'rg4', legal: 'rgLegal' }[firstErr]);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (el.tagName === 'INPUT') setTimeout(function () { el.focus(); }, 350); }
      return;
    }
    var name = f.name.trim();
    var slug = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) + '-' + Math.random().toString(36).slice(2, 6);
    var shop = isShop(f);
    var data = { id: slug, name: name, short: shortName(name), sub: '', img: '', cats: shop ? [] : (f.cats || []).slice(), address: f.addr.trim(), phone: ph, nequi: ph ? phoneFmt(ph) : '', dishes: [], open: false };
    var tw = String(f.town || '').replace(/\s+/g, ' ').trim(), known = allTowns().filter(function (t) { return t.toLowerCase() === tw.toLowerCase(); })[0];
    data.town = known || tw.replace(/(^|\s)(\S)/g, function (m, a, c) { return a + c.toUpperCase(); });
    if ((f.kind || 'restaurante') !== 'restaurante') data.kind = f.kind;
    if (needsTipo(f.kind)) data.tipo = String(f.tipo || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    // Sin el paso 021 la base no conoce «polleria» / «carniceria»: se guarda con el tipo de antes.
    var create = function (d) { return !ONLINE ? demoCrear(d) : CLOUD.restUid() ? CLOUD.createRest(d) : CLOUD.restSignup(ph, f.pass, d); };
    var withOld = function (e) {
      if (!/kind/.test(String(e && e.message)) || !OLD_KIND[data.kind]) throw e;
      var d = Object.assign({}, data, { kind: OLD_KIND[data.kind] }); if (d.kind === 'restaurante') delete d.kind;
      if (data.kind === 'carniceria') d.sub = 'Carnicería';
      return create(d);
    };
    ui.busy = true; render();
    var res;
    var pslug = f.pslug;
    create(data).catch(withOld).then(function (r) { res = r; if (ONLINE && pslug && !(r && r.existing)) CLOUD.prontoLink(pslug).catch(function () {}); return sync(true); }).then(function () {
      ui.busy = false; ui.reg = null; ui.regErr = null; ui.regExists = false; S.role = 'rest'; if (String(f.phone || '').replace(/\D/g, '').length >= 10) S.lastRestPhone = String(f.phone).replace(/\D/g, '').slice(-10); S.seen = S.seen || {}; S.seen.rest = true; save();
      // Ya tenía cuenta y negocio con ese número: entra directo a su panel.
      if (res && res.existing) { go('/rest'); toast('Ya tenías cuenta con este número. Entraste a tu negocio.'); return; }
      go('/rest/menu'); toast(!ONLINE ? '¡Listo! Llenamos un ejemplo. Baja y toca «Crear mi negocio».' : shop ? '¡Bienvenido! Ahora marca tu tienda en el mapa.' : '¡Bienvenido! Ahora agrega tus primeros ' + MIN_DISHES + ' platos.');
      if (!logged && ONLINE) setTimeout(function () { A.recoveryNew(); }, 600);
    }, function (e) { ui.busy = false; ui.regExists = /exists_wrong_pass/.test(String(e && e.message)); ui.regMsg = /kind/.test(String(e && e.message)) ? 'Las tiendas se activan muy pronto. Escríbele a Pido y Ido.' : errTxt(e); render(); });
  }
  var syncing = null, lastSig = '', seenNew = null;
  // Demo: la misma regla que close_stale() en 015-cierre.sql.
  function closeStaleLocal() {
    if (ONLINE) return false;
    var t = now(), ch = false;
    S.orders.forEach(function (o) {
      if (o.status === 'recibido' && t > noRespAt(o)) { o.status = 'sin_respuesta'; o.rejectReason = 'No respondieron a tiempo.'; ch = true; }
      else if (['preparando', 'listo', 'en_camino'].indexOf(o.status) >= 0 && t > autoAt(o)) {
        if (o.payOk === false) { o.status = 'no_entregado'; o.rejectReason = 'El pago no llegó.'; } else deliver(o, 'auto');
        ch = true;
      }
    });
    if (ch) save();
    return ch;
  }
  // Aviso del sistema (también con la app en segundo plano, mientras siga abierta).
  function notifyNew(text, body) {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      var opt = { body: body || 'Ábrelo en Pido y Ido para aceptarlo.', icon: ((document.querySelector('link[sizes="192x192"]') || {}).href || ''), tag: 'pyi-nuevo', renotify: true, vibrate: [300, 150, 300] };
      var plain = function () { try { new Notification(text, opt); } catch (e) {} };
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (reg) { if (reg) reg.showNotification(text, opt); else plain(); }, plain);
      else plain();
    } catch (e) {}
  }
  // La pantalla no se apaga mientras el panel del negocio está abierto (si el celular lo permite).
  var wakeLock = null;
  function keepAwake(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock && document.visibilityState === 'visible') {
        wakeLock = 1;
        navigator.wakeLock.request('screen').then(function (w) { wakeLock = w; w.addEventListener('release', function () { wakeLock = null; }); }, function () { wakeLock = null; });
      } else if (!on && wakeLock && wakeLock.release) { wakeLock.release(); wakeLock = null; }
    } catch (e) {}
  }
  // ---------- Pedido nuevo: aviso fijo arriba hasta que el negocio lo acepte o lo rechace ----------
  // Suena otra vez cada RING_S segundos mientras haya pedidos esperando (como la tablet de las apps grandes). «Silenciar» lo calla para esos pedidos.
  var RING_S = 15;
  function waitingOrders() { return S.restId ? S.orders.filter(function (o) { return o.restId === S.restId && o.status === 'recibido'; }).sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); }) : []; }
  function newOrderBanner() {
    var w = waitingOrders();
    if (!w.length) {
      var ad = addWaiting(); if (!ad.length) return '';
      var mutedA = ad.every(function (x) { return (ui.muted || []).indexOf('a' + x.id) >= 0; });
      return '<div class="new-alert" id="newAlert" role="alert"><button class="na-main" data-a="alertGo"><span class="na-bell">' + ic('bell', 20, { sw: 2.4 }) + '</span><span class="grow"><span class="na-t">' + (ad.length > 1 ? ad.length + ' clientes quieren agregar algo' : 'Pedido #' + esc(ad[0].id) + ': quieren agregar algo') + '</span>' +
        '<span class="na-s">' + esc(first((ad[0].customer || {}).name || 'Cliente')) + ' · + ' + fmt(ad[0].agregar.sub) + ' · acepta o di que no se puede</span></span><span class="na-go">Ver</span></button>' +
        '<button class="na-mute" data-a="alertMute" aria-label="' + (mutedA ? 'Sonido apagado' : 'Silenciar') + '">' + ic(mutedA ? 'x' : 'bell', 16) + '<span>' + (mutedA ? 'Mudo' : 'Silenciar') + '</span></button></div>';
    }
    var o = w[0], mins = Math.max(0, Math.floor((now() - (o.createdAt || now())) / 60000)), left = Math.max(1, Math.ceil((noRespAt(o) - now()) / 60000));
    var muted = w.every(function (x) { return (ui.muted || []).indexOf(x.id) >= 0; });
    return '<div class="new-alert" id="newAlert" role="alert"><button class="na-main" data-a="alertGo"><span class="na-bell">' + ic('bell', 20, { sw: 2.4 }) + '</span><span class="grow"><span class="na-t">' + (w.length > 1 ? w.length + ' pedidos nuevos esperando' : '¡Pedido nuevo #' + esc(o.id) + '!') + '</span>' +
      '<span class="na-s">' + (o.scheduledFor ? 'Programado para ' + cuandoCo(o.scheduledFor) : (mins ? 'Hace ' + mins + ' min' : 'Ahora') + ' · ' + esc(first((o.customer || {}).name || 'Cliente')) + ' · ' + fmt(o.total) + ' · responde en ' + left + ' min') + '</span></span><span class="na-go">Ver</span></button>' +
      '<button class="na-mute" data-a="alertMute" aria-label="' + (muted ? 'Sonido apagado' : 'Silenciar') + '">' + ic(muted ? 'x' : 'bell', 16) + '<span>' + (muted ? 'Mudo' : 'Silenciar') + '</span></button></div>';
  }
  setInterval(function () {
    var w = waitingOrders(), ad = addWaiting(); if (!w.length && !ad.length) return;
    var loud = unseenOrders().some(function (x) { return (ui.muted || []).indexOf(x.id) < 0; }) || ad.some(function (x) { return (ui.muted || []).indexOf('a' + x.id) < 0; });
    if (loud && /^#\/rest/.test(location.hash) && document.visibilityState === 'visible') beep();
    var el = document.getElementById('newAlert'); if (el) { var tmp = document.createElement('div'); tmp.innerHTML = newOrderBanner(); if (tmp.firstChild) el.replaceWith(tmp.firstChild); }
  }, RING_S * 1000);
  // Sonido propio de Pido y Ido (feedback 12-12: más fuerte y distinto). kind: 'nuevo' (pedido nuevo), 'si' (domiciliario aceptó), 'no' (no puede), 'ok'.
  // El volumen del sistema del celular no se puede subir desde una app; aquí suena al máximo que permite.
  var TONOS = { pre: [[1175, 0], [1568, 0.12]], nuevo: [[784, 0], [988, 0.16], [1175, 0.32], [1568, 0.5], [784, 0.9], [988, 1.06], [1175, 1.22], [1568, 1.4]], si: [[880, 0], [1320, 0.14]], no: [[660, 0], [440, 0.2], [330, 0.4]], ok: [[1047, 0], [1319, 0.12], [1568, 0.24]] };
  function audioCtx() {
    // iPhone (Safari 16.4+): sonar también con el celular en silencio, como una alarma de pedido.
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
    var A2 = window.AudioContext || window.webkitAudioContext; if (!A2) return null;
    var c = beep.c || (beep.c = new A2());
    if (c.state === 'suspended' && c.resume) c.resume().catch(function () {});
    return c;
  }
  // iPhone: el sonido solo se desbloquea con un toque del usuario.
  document.addEventListener('pointerdown', function () { try { audioCtx(); } catch (e) {} }, { capture: true, passive: true });
  // Voz «¡Pido!» con cada pedido nuevo (persona, 12-12: voz de mujer). Si config.js tiene sonidoPedido (un archivo grabado), suena ese;
  // si no, la voz en español del propio celular, eligiendo una voz de mujer cuando el celular la tiene.
  var VOCES_MUJER = /paulina|m[oó]nica|helena|laura|lucia|luc[ií]a|elvira|sabina|marisol|dalia|salom[eé]|camila|paloma|esperanza|female|mujer|femenin|google espa/i;
  function vozMujer() {
    var vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [], es = vs.filter(function (v) { return /^es/i.test(v.lang); });
    var pref = function (l) { return l.filter(function (v) { return VOCES_MUJER.test(v.name); })[0]; };
    return pref(es.filter(function (v) { return /CO|MX|US|419/i.test(v.lang); })) || pref(es) || es.filter(function (v) { return /CO|MX|419|US/i.test(v.lang); })[0] || es[0] || null;
  }
  // «¡Pido!»: archivo grabado (img/pido.mp3, voz de mujer) que suena por el mismo canal que el tono (Web Audio),
  // así funciona igual en iPhone y Android una vez desbloqueado con el primer toque. Sin archivo: la voz del celular.
  var pidoBuf = null, pidoCarga = null;
  function pidoUrl() { var f = (window.PYI_CONFIG || {}).sonidoPedido; return f === '' ? '' : f || BASE + 'img/pido.mp3'; }
  function cargaPido() {
    var c = audioCtx(), u = pidoUrl(); if (!c || !u || pidoBuf || pidoCarga) return;
    pidoCarga = fetch(u).then(function (r) { if (!r.ok) throw new Error('pido'); return r.arrayBuffer(); })
      .then(function (ab) { return new Promise(function (ok, ko) { var pr = c.decodeAudioData(ab, ok, ko); if (pr && pr.then) pr.then(ok, ko); }); })
      .then(function (b) { pidoBuf = b; }, function () { pidoCarga = null; });
  }
  function sayPido() {
    try {
      var c = audioCtx();
      if (c && pidoBuf) {
        var src = c.createBufferSource(), g = c.createGain(); src.buffer = pidoBuf; g.gain.value = 1.6;
        var comp = c.createDynamicsCompressor(); comp.threshold.value = -8; comp.ratio.value = 10;
        src.connect(g); g.connect(comp); comp.connect(c.destination); src.start(); return true;
      }
      cargaPido();
      if (pidoUrl() || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
      var u = new SpeechSynthesisUtterance('¡Pido!'), v = vozMujer();
      if (v) u.voice = v; u.lang = v ? v.lang : 'es-CO'; u.volume = 1; u.pitch = 1.25;
      speechSynthesis.cancel(); speechSynthesis.speak(u); return true;
    } catch (e) { return false; }
  }
  // iPhone/Android: el sonido solo se desbloquea con un primer toque; ahí mismo cargamos «¡Pido!».
  document.addEventListener('pointerdown', function voz1() {
    document.removeEventListener('pointerdown', voz1, true);
    try { audioCtx(); if ((window.PYI_CONFIG || {}).vozPido === true) cargaPido(); } catch (e) {}
    try { if ((window.PYI_CONFIG || {}).vozPido === true && !pidoUrl() && window.speechSynthesis && window.SpeechSynthesisUtterance) { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
  }, true);
  setTimeout(function () { try { if ((window.PYI_CONFIG || {}).vozPido === true) cargaPido(); } catch (e) {} }, 1500);
  function beep(kind) {
    // La voz «¡Pido!» está apagada (persona, 12-12: «hou het zoals het is»). Se enciende con vozPido: true en config.js.
    if ((!kind || kind === 'nuevo') && (window.PYI_CONFIG || {}).vozPido === true) {
      // Pedido nuevo: tono corto y después «¡Pidoooo!» dos veces.
      beepTono('pre');
      setTimeout(function () { if (sayPido()) setTimeout(sayPido, 1800); else beepTono('nuevo'); }, 350);
      try { navigator.vibrate && navigator.vibrate([400, 150, 400, 150, 400]); } catch (e) {}
      return;
    }
    beepTono(kind);
  }
  function beepTono(kind) {
    try {
      var c = audioCtx(); if (!c) return;
      var comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 12; comp.connect(c.destination);
      (TONOS[kind] || TONOS.nuevo).forEach(function (n) {
        var t = c.currentTime + n[1];
        [['square', 0.5], ['triangle', 0.9]].forEach(function (w) {
          var o = c.createOscillator(), g = c.createGain(); o.type = w[0]; o.frequency.value = n[0]; o.connect(g); g.connect(comp);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(w[1], t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
          o.start(t); o.stop(t + 0.17);
        });
      });
    } catch (e) {}
    if (kind !== 'pre' && kind !== 'nuevo') try { navigator.vibrate && navigator.vibrate(kind === 'si' || kind === 'ok' ? [200] : [400, 150, 400]); } catch (e) {}
  }
  // Aviso grande de color arriba (domiciliario aceptó / no puede). Se cierra solo o con un toque.
  function bigAlert(text, sub, kind) {
    var el = document.createElement('button'); el.className = 'big-alert ' + (kind || 'ok');
    el.innerHTML = '<span class="ba-ic">' + ic(kind === 'no' ? 'alert' : 'check', 22, { sw: 2.6 }) + '</span><span class="grow"><b>' + esc(text) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</span>';
    el.onclick = function () { el.remove(); };
    document.body.appendChild(el); setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 400); }, 9000);
  }
  // Pedidos nuevos que el negocio todavía no vio: la pantalla parpadea y suena. Al verlos, se calla y se quitan los avisos.
  function unseenOrders() { var v = S.vistos || []; return waitingOrders().filter(function (o) { return v.indexOf(o.id) < 0 && !o.vistoAt; }); }
  function flashUpd() { try { document.body.classList.toggle('flash-new', !!(S.restId && S.role === 'rest' && /^#\/rest/.test(location.hash) && unseenOrders().length)); } catch (e) {} }
  function markSeen() {
    var u = unseenOrders(); if (!u.length) return;
    S.vistos = (S.vistos || []).concat(u.map(function (o) { return o.id; })).slice(-60); save();
    u.forEach(function (o) { o.vistoAt = now(); if (ONLINE && o.dbId) CLOUD.restVisto(o.dbId).catch(function () {}); });
    clearNotifs(); flashUpd();
  }
  function clearNotifs() {
    try { if (NATIVE && NATIVE.clearAll) NATIVE.clearAll(); } catch (e) {}
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (reg) {
        if (reg && reg.getNotifications) reg.getNotifications().then(function (ns) { ns.forEach(function (n) { if (/^pyi-(nuevo|\d)/.test(n.tag || '')) n.close(); }); });
      }).catch(function () {});
    } catch (e) {}
  }
  // Tocar la pantalla de pedidos = el negocio ya vio los pedidos nuevos.
  document.addEventListener('pointerdown', function () { if (location.hash === '#/rest' || location.hash === '#/rest/') setTimeout(markSeen, 0); }, { capture: true, passive: true });
  function applyCloud(d) {
    Array.prototype.splice.apply(RESTAURANTS, [0, RESTAURANTS.length].concat(d.restaurants));
    S.restCache = d.restaurants;
    S.open = {}; d.restaurants.forEach(function (r) { S.open[r.id] = r.open; });
    S.ratings = {};
    S.orders = d.orders;
    S.riders = d.riders;
    S.myRiders = {}; if (d.myRest) S.myRiders[d.myRest] = d.myRiders;
    S.rmeta = S.rmeta || {}; if (d.myRest && d.riderMeta) S.rmeta[d.myRest] = d.riderMeta;
    S.myProfile = d.myProfile;
    S.hist = d.hist || []; if (d.myHist) S.myHist = d.myHist;
    S.seguidores = d.seguidores || null; segSync();
    S.verif = d.verif || {}; S.buscas = d.buscas || []; S.myBusca = d.myBusca || null; S.interesados = d.interesados || []; S.myInteres = d.myInteres || [];
    // Un negocio nuevo me guardó: aviso (notificación del celular + mensaje en pantalla).
    var prevR = S.riderRests;
    S.riderRests = d.riderRests || null;
    if (prevR && S.riderRests) {
      var nuevosR = S.riderRests.filter(function (x) { return !prevR.some(function (y) { return y.restId === x.restId; }); });
      if (nuevosR.length) { var tr = nuevosR[0].name + ' te guardó como domiciliario'; toast(tr); notifyNew(tr, 'Te escriben por WhatsApp cuando tengan un pedido para ti.'); }
    }
    S.reward = d.reward || null;
    S.custPhone = d.custPhone || '';
    S.hasRecovery = d.hasRecovery;
    S.restId = d.myRest; S.restRole = d.restRole || null;
    save();
    if (d.myRest && pushOk() && Notification.permission === 'granted' && S.pushOn !== d.myRest && !ui.pushTried) { ui.pushTried = true; pushSubscribe(true); }
    // new order sound for the restaurant
    var fresh = d.orders.filter(function (o) { return o.restId === d.myRest && o.status === 'recibido'; }).map(function (o) { return o.id; });
    if (seenNew) {
      var nuevos = fresh.filter(function (id) { return seenNew.indexOf(id) < 0; });
      if (nuevos.length) { var nt = nuevos.length > 1 ? nuevos.length + ' pedidos nuevos' : '¡Pedido nuevo #' + nuevos[0] + '!'; beep('nuevo'); toast(nt); notifyNew(nt); }
    }
    seenNew = d.myRest ? fresh : null;
    // Un domiciliario respondió «No puedo»: aviso una vez por pedido.
    if (d.myRest) d.orders.forEach(function (o) {
      if (o.restId !== d.myRest || riderAns(o) !== 'no') return;
      var k = o.id + ':' + o.riderId; S.noSeen = S.noSeen || [];
      if (S.noSeen.indexOf(k) >= 0) return; S.noSeen.push(k); save();
      var rd = riderOf(o), nt = (rd ? first(rd.name) : 'El domiciliario') + ' no puede llevar el #' + o.id; beep('no'); bigAlert(nt, 'Elige otro domiciliario.', 'no'); notifyNew(nt, 'Elige otro domiciliario en Pido y Ido.');
    });
    // Un domiciliario respondió «Acepto»: sonido + aviso verde, una vez por pedido.
    if (d.myRest) d.orders.forEach(function (o) {
      if (o.restId !== d.myRest || riderAns(o) !== 'si') return;
      var k = o.id + ':' + o.riderId; S.siSeen = S.siSeen || [];
      if (S.siSeen.indexOf(k) >= 0) return; S.siSeen.push(k); S.siSeen = S.siSeen.slice(-80); save();
      var rd = riderOf(o), nt = (rd ? first(rd.name) : 'El domiciliario') + ' aceptó llevar el #' + o.id; beep('si'); bigAlert(nt, 'Ya va por el pedido.', 'si'); notifyNew(nt, 'Ya va por el pedido.');
    });
    // Cliente: el restaurante ya vio mi pedido.
    d.orders.forEach(function (o) {
      if (!o.mine || o.status !== 'recibido' || !o.vistoAt) return;
      S.vistoAv = S.vistoAv || []; if (S.vistoAv.indexOf(o.id) >= 0) return; S.vistoAv.push(o.id); S.vistoAv = S.vistoAv.slice(-40); save();
      var rr = R(o.restId); toast((rr ? rr.short || rr.name : 'El restaurante') + ' recibió tu pedido');
    });
    flashUpd();
    document.title = fresh.length ? '(' + fresh.length + ') Pido y Ido' : 'Pido y Ido';
  }
  function sync(force) {
    if (!ONLINE) return Promise.resolve();
    if (syncing) { if (force) syncing.again = true; return syncing; }
    syncing = CLOUD.fetchAll({ force: !!force, town: myTown(), need: needRests() }).then(function (d) {
      var sig = JSON.stringify(d);
      var first = !ui.synced;
      ui.synced = true; ui.offline = false;
      if (sig !== lastSig || force || first || ui.pendingRender) { lastSig = sig; applyCloud(d); safeRender(); }
    }, function (e) {
      console.warn('sync', e);
      if (!ui.offline) { ui.offline = true; toast(errTxt(e)); }
    }).then(function () {
      var again = syncing && syncing.again; syncing = null;
      if (again) return sync(true);
    });
    return syncing;
  }
  // Negocios cuyo menú hace falta aunque sean de otro municipio: el que estoy viendo, el del carrito y mis favoritos.
  function needRests() {
    var n = [], rt = parse(), p = rt.parts || [];
    if ((p[0] === 'r' || p[0] === 'negocio' || p[0] === 'kit' || p[0] === 'hoja') && p[1]) n.push(p[1]);
    if (S.cart && S.cart.restId) n.push(S.cart.restId);
    if (S.ref && S.ref.restId) n.push(S.ref.restId);
    Object.keys(S.favs || {}).forEach(function (k) { n.push(k); });
    if (S.restId) n.push(S.restId);
    return n.filter(function (x) { return /^[a-z0-9-]{2,80}$/.test(String(x)); }).slice(0, 40);
  }
  function safeRender() {
    var a = document.activeElement;
    if (document.querySelector('.sheet-bg') || (a && /INPUT|TEXTAREA/.test(a.tagName))) { ui.pendingRender = true; return; }
    render();
  }

  // ---------- Deslizar desde el borde izquierdo = volver (feedback 12-12) ----------
  (function () {
    var x0 = 0, y0 = 0, on = false, tip = null;
    document.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; on = e.touches.length === 1 && t.clientX < 28 && !(e.target.closest && e.target.closest('.leaflet-container,input,textarea,select'));
      if (on) { x0 = t.clientX; y0 = t.clientY; }
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!on) return; var t = e.touches[0], dx = t.clientX - x0, dy = Math.abs(t.clientY - y0);
      if (dy > 60) { on = false; if (tip) { tip.remove(); tip = null; } return; }
      if (dx > 20) { if (!tip) { tip = document.createElement('div'); tip.className = 'swipe-tip'; tip.innerHTML = ic('back', 22); document.body.appendChild(tip); } tip.style.transform = 'translate(' + Math.min(dx, 90) / 1.5 + 'px,-50%)'; tip.style.top = t.clientY + 'px'; tip.classList.toggle('ready', dx > 80); }
    }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (!on) return; on = false;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = Math.abs(t.clientY - y0);
      if (tip) { tip.remove(); tip = null; }
      if (dx < 80 || dy > 60) return;
      if (document.querySelector('.sheet-bg')) { sheet(null); return; }
      var b = document.querySelector('#app a.icon-btn[aria-label="Volver"], #app a.back, #app .hero .back');
      if (b && b.getAttribute('href')) { location.hash = b.getAttribute('href').replace(/^#/, ''); return; }
      if (history.length > 1) history.back();
    }, { passive: true });
  })();

  // ---------- Events ----------
  // ---------- Estados de los negocios (042-estados.sql, pedido de Fecleron 2026-12-13) ----------
  // Un negocio sube un video corto (máx. 15 s), una foto con oferta o solo un texto. Sale arriba en el inicio
  // de los clientes (círculos, como los estados de WhatsApp) durante 24 horas. Máximo 3 a la vez.
  var HIST_MAX = 3, HIST_SEG = 15, HIST_MB = 15, HIST_FOTO_MS = 6000;
  var HIST_TIPOS = ['video/mp4', 'video/quicktime', 'video/webm'];
  var FONDOS = [['naranja', 'linear-gradient(160deg,#FF9A5C 0%,#FF6B2C 50%,#D9480F 100%)'], ['verde', 'linear-gradient(160deg,#3D7A5E 0%,#1F4D3A 100%)'], ['rojo', 'linear-gradient(160deg,#F0604D 0%,#B5261C 100%)'], ['oscuro', 'linear-gradient(160deg,#3A3A3A 0%,#111 100%)']];
  function fondoCss(f) { for (var i = 0; i < FONDOS.length; i++) if (FONDOS[i][0] === f) return FONDOS[i][1]; return FONDOS[0][1]; }
  function demoHistSeed() {
    var t = now(), H = 3600000;
    return [
      { id: 'd1', restId: 'llanero', tipo: 'foto', media: IMG.asado, texto: '¡Hoy mamona al carbón! Porción con yuca y papa salada', precio: 25000, at: t - 2 * H, hasta: t + 22 * H, vistas: 41 },
      { id: 'd2', restId: 'plaza', tipo: 'texto', texto: '2x1 en pizzas medianas todo el martes 🍕', fondo: 'naranja', at: t - 5 * H, hasta: t + 19 * H, vistas: 63 },
      { id: 'd3', restId: 'crispy', tipo: 'foto', media: IMG.pollo, texto: 'Combo familiar: pollo entero + papas + gaseosa 1,5 L', precio: 39900, at: t - 1 * H, hasta: t + 23 * H, vistas: 18 },
      { id: 'd4', restId: 'cocofrio', tipo: 'texto', texto: 'Llegó el helado de arequipe. Pídelo ya, que vuela', fondo: 'verde', at: t - 8 * H, hasta: t + 16 * H, vistas: 27 }
    ];
  }
  function histSrc() {
    if (ONLINE) return S.hist || [];
    if (!S.demoHist) { S.demoHist = demoHistSeed(); save(); }
    if (!ui.histHyd) { ui.histHyd = true; S.demoHist = S.demoHist.filter(function (h) { return !h.tmp; }); }
    return S.demoHist;
  }
  function histVig(h) { return h && !h.oculto && h.hasta > now(); }
  function histDe(rid) { return histSrc().filter(function (h) { return h.restId === rid && histVig(h); }).sort(function (a, b) { return a.at - b.at; }); }
  function histVisto(h) { return !!(S.histV && S.histV[h.id]); }
  function histNuevo(rid) { return histDe(rid).some(function (h) { return !histVisto(h); }); }
  // Negocios de mi municipio con estado: los que tienen algo nuevo primero, luego el más reciente.
  function histRests() {
    return shownHere().filter(function (r) { return histDe(r.id).length; }).sort(function (a, b) {
      var na = histNuevo(a.id) ? 1 : 0, nb = histNuevo(b.id) ? 1 : 0;
      if (na !== nb) return nb - na;
      var la = histDe(a.id), lb = histDe(b.id);
      return lb[lb.length - 1].at - la[la.length - 1].at;
    });
  }
  function histAvatar(r, cls) { return '<span class="hist-ring' + (histNuevo(r.id) ? '' : ' seen') + (cls ? ' ' + cls : '') + '"><span class="hist-in">' + cover(r, 'thumb', 'width:100%;height:100%') + '</span></span>'; }
  function histRow() {
    var rs = histRests(); if (!rs.length) return '';
    return '<div class="hist-row mt16">' + rs.map(function (r) {
      return '<button class="hist-it" data-a="histOpen" data-v="' + esc(r.id) + '">' + histAvatar(r) + '<span class="hist-n">' + esc(r.short || r.name) + '</span></button>';
    }).join('') + '</div>';
  }
  // Pastilla en la tarjeta del negocio y en su menú.
  function histOver(r) { return histDe(r.id).length ? '<span class="over hist-over' + (histNuevo(r.id) ? '' : ' seen') + '">' + ic('play', 11, { fill: 1, sw: 0 }) + 'Estado</span>' : ''; }
  function histPill(r) {
    var l = histDe(r.id); if (!l.length) return '';
    return '<button class="hist-pill mt12" data-a="histOpen" data-v="' + esc(r.id) + '" data-solo="1">' + histAvatar(r, 'sm') + '<span class="grow"><b>Mira su estado de hoy</b><span class="xs muted" style="display:block">' + esc(histDesc(l[l.length - 1])) + '</span></span>' + ic('right', 18) + '</button>';
  }
  function histDesc(h) { return h.texto ? h.texto : h.tipo === 'video' ? 'Un video nuevo' : 'Una foto nueva'; }
  function histMedia(h, preview) {
    if (h.tipo === 'video') return '<video class="hv-vid" src="' + esc(h.media) + '" playsinline webkit-playsinline preload="auto"' + (preview ? ' muted loop autoplay' : '') + '></video>';
    if (h.tipo === 'foto') return '<div class="hv-photo" style="background-image:url(\'' + esc(imgSrc(h.media, 900)).replace(/'/g, '%27') + '\')"></div><img class="hv-img" src="' + esc(imgSrc(h.media, 900)) + '" alt="">';
    return '<div class="hv-text" style="background:' + fondoCss(h.fondo) + '"><div class="hv-tt">' + esc(h.texto) + '</div>' + (h.precio ? '<div class="hv-price big">' + fmt(h.precio) + '</div>' : '') + '</div>';
  }
  function histCaption(h) {
    if (h.tipo === 'texto') return '';
    return (h.texto ? '<div class="hv-cap">' + esc(h.texto) + '</div>' : '') + (h.precio ? '<div class="hv-price">Hoy ' + fmt(h.precio) + '</div>' : '');
  }

  // ---- Visor a pantalla completa ----
  var HV = null;
  function histOpen(rid, solo) {
    var list = solo ? [rid] : histRests().map(function (r) { return r.id; });
    if (list.indexOf(rid) < 0) list = [rid];
    var hs = histDe(rid); if (!hs.length) return;
    var i0 = 0; for (var k = 0; k < hs.length; k++) if (!histVisto(hs[k])) { i0 = k; break; }
    HV = { list: list, ri: list.indexOf(rid), i: i0, paused: false, el: document.createElement('div'), muted: false };
    HV.el.id = 'hist-view'; HV.el.className = 'hv-bg';
    document.body.appendChild(HV.el); document.body.classList.add('hv-open');
    histBind(HV.el); histShow();
  }
  function histClose() {
    if (!HV) return;
    cancelAnimationFrame(HV.raf); var v = HV.el.querySelector('video'); if (v) try { v.pause(); } catch (e) {}
    HV.el.remove(); document.body.classList.remove('hv-open'); HV = null; safeRender();
  }
  function histCur() { return HV ? histDe(HV.list[HV.ri])[HV.i] : null; }
  function histShow() {
    var h = histCur(); if (!h) return histClose();
    var r = R(h.restId), all = histDe(r.id);
    S.histV = S.histV || {}; if (!S.histV[h.id]) { S.histV[h.id] = now(); save(); if (ONLINE && CLOUD.histVisto && h.restId !== S.restId) CLOUD.histVisto(h.id); }
    HV.el.innerHTML = '<div class="hv">' + '<div class="hv-media">' + histMedia(h) + '</div><div class="hv-shade"></div>' +
      '<div class="hv-top"><div class="hv-bars">' + all.map(function (x, k) { return '<i><b style="width:' + (k < HV.i ? 100 : 0) + '%"></b></i>'; }).join('') + '</div>' +
      '<div class="hv-head"><a class="hv-who" href="#/r/' + esc(r.id) + '" data-a="histPedir">' + cover(r, 'thumb', 'width:36px;height:36px;border-radius:50%') + '<span><b>' + esc(r.name) + '</b><span>' + ago(h.at) + '</span></span></a>' +
      (h.tipo === 'video' ? '<button class="hv-btn" data-a="histMute" aria-label="Sonido">' + ic(HV.muted ? 'mute' : 'vol', 20) + '</button>' : '') +
      '<button class="hv-btn" data-a="histClose" aria-label="Cerrar">' + ic('x', 24, { sw: 2.4 }) + '</button></div></div>' +
      '<div class="hv-bot">' + histCaption(h) +
      '<a class="btn btn-primary btn-xl btn-block mt12" href="#/r/' + esc(r.id) + '" data-a="histPedir">' + ic('bag', 19) + (isShop(r) ? ' Pedir aquí' : ' Ver menú y pedir') + '</a>' +
      '<button class="hv-rep" data-a="histReport">Reportar este estado</button></div></div>';
    HV.t0 = performance.now(); HV.dur = h.tipo === 'video' ? (h.dur || HIST_SEG) * 1000 : HIST_FOTO_MS; HV.acc = 0;
    var v = HV.el.querySelector('video');
    if (v) {
      v.muted = HV.muted;
      var p = v.play(); if (p && p.catch) p.catch(function () { v.muted = true; HV && (HV.muted = true); var b = HV && HV.el.querySelector('[data-a="histMute"]'); if (b) b.innerHTML = ic('mute', 20); v.play().catch(function () {}); });
      v.addEventListener('ended', function () { histNext(); });
      v.addEventListener('loadedmetadata', function () { if (HV && isFinite(v.duration)) HV.dur = v.duration * 1000; });
    }
    cancelAnimationFrame(HV.raf); histTick();
  }
  function histTick() {
    if (!HV) return;
    var bar = HV.el.querySelectorAll('.hv-bars b')[HV.i], v = HV.el.querySelector('video'), f;
    if (v) f = v.duration ? v.currentTime / v.duration : 0;
    else { if (!HV.paused) { HV.acc += performance.now() - HV.t0; } HV.t0 = performance.now(); f = HV.acc / HV.dur; if (f >= 1) return histNext(); }
    if (bar) bar.style.width = Math.min(100, f * 100) + '%';
    HV.raf = requestAnimationFrame(histTick);
  }
  function histNext() {
    if (!HV) return;
    var all = histDe(HV.list[HV.ri]);
    if (HV.i < all.length - 1) { HV.i++; return histShow(); }
    if (HV.ri < HV.list.length - 1) { HV.ri++; HV.i = 0; var hs = histDe(HV.list[HV.ri]); for (var k = 0; k < hs.length; k++) if (!histVisto(hs[k])) { HV.i = k; break; } return histShow(); }
    histClose();
  }
  function histPrev() {
    if (!HV) return;
    if (HV.i > 0) { HV.i--; return histShow(); }
    if (HV.ri > 0) { HV.ri--; HV.i = Math.max(0, histDe(HV.list[HV.ri]).length - 1); return histShow(); }
    histShow();
  }
  function histPause(on) {
    if (!HV) return; HV.paused = on; var v = HV.el.querySelector('video');
    if (v) try { on ? v.pause() : v.play().catch(function () {}); } catch (e) {}
    HV.el.classList.toggle('hv-held', on);
  }
  // Tocar a la izquierda = anterior, a la derecha = siguiente, dejar el dedo = pausa, deslizar hacia abajo = cerrar.
  function histBind(el) {
    var x0, y0, t0, held, tm;
    el.addEventListener('pointerdown', function (ev) {
      if (ev.target.closest('a,button')) return;
      x0 = ev.clientX; y0 = ev.clientY; t0 = now(); held = false;
      clearTimeout(tm); tm = setTimeout(function () { held = true; histPause(true); }, 220);
    });
    el.addEventListener('pointerup', function (ev) {
      clearTimeout(tm); if (x0 == null) return;
      var dx = ev.clientX - x0, dy = ev.clientY - y0; x0 = null;
      if (held) { histPause(false); if (dy > 90) histClose(); return; }
      if (dy > 90) return histClose();
      if (Math.abs(dx) > 60) return dx < 0 ? histNext() : histPrev();
      var w = el.getBoundingClientRect().width; (ev.clientX - el.getBoundingClientRect().left) < w * 0.3 ? histPrev() : histNext();
    });
    el.addEventListener('pointercancel', function () { clearTimeout(tm); x0 = null; if (held) histPause(false); });
  }
  document.addEventListener('keydown', function (ev) { if (!HV) return; if (ev.key === 'Escape') histClose(); else if (ev.key === 'ArrowRight') histNext(); else if (ev.key === 'ArrowLeft') histPrev(); });
  window.addEventListener('hashchange', function () { if (HV) histClose(); });

  // ---- Panel del negocio: Mi negocio > Tu estado ----
  function histMine() {
    var rid = S.restId;
    if (ONLINE) return (S.myHist || []).filter(function (h) { return h.restId === rid; });
    return histSrc().filter(function (h) { return h.restId === rid; });
  }
  // 056: seguidores del negocio. Demo: números de ejemplo.
  function segDe() { return ONLINE ? S.seguidores : { total: 37, semana: 5, avisos: 29, ultimo: null }; }
  function segTxt(n) { return n + (n === 1 ? ' seguidor' : ' seguidores'); }
  function avisarSeg(tipo, texto) {
    if (!ONLINE) { var d = segDe(); toast('Le avisamos a tus ' + segTxt(d.avisos) + ' (demo).'); return; }
    CLOUD.avisarSeguidores(tipo, texto).then(function (x) {
      if (x && x.seguidores) toast('Le avisamos a ' + segTxt(x.seguidores) + '.');
      else if (x && x.motivo === 'ya_hoy') toast('Tus seguidores ya recibieron un aviso hoy. Lo ven igual en Inicio.');
    });
  }
  function histHubTxt(r) {
    var act = histMine().filter(histVig), v = act.reduce(function (a, h) { return a + (h.vistas || 0); }, 0);
    return act.length ? '<b style="color:var(--green)">' + act.length + (act.length === 1 ? ' activo' : ' activos') + '</b> · ' + v + (v === 1 ? ' vista' : ' vistas') : 'Ninguno hoy. Muestra un video corto o la oferta del día';
  }
  function histThumb(h) {
    if (h.tipo === 'video') return '<div class="hs-th"><video src="' + esc(h.media) + '#t=0.5" muted playsinline preload="metadata"></video><span class="hs-play">' + ic('play', 14, { fill: 1, sw: 0 }) + '</span></div>';
    if (h.tipo === 'foto') return '<div class="hs-th">' + photo(h.media, '', 'width:100%;height:100%', 200) + '</div>';
    return '<div class="hs-th hs-tx" style="background:' + fondoCss(h.fondo) + '"><span>' + esc(h.texto) + '</span></div>';
  }
  function quedan(t) { var m = Math.max(0, Math.round((t - now()) / 60000)); return m >= 60 ? 'quedan ' + Math.round(m / 60) + ' h' : 'quedan ' + m + ' min'; }
  function scrHistRest() {
    var r = R(S.restId);
    if (ui.hc) return scrHistNuevo(r);
    var act = histMine().filter(histVig).sort(function (a, b) { return b.at - a.at; }), lleno = act.length >= HIST_MAX;
    var h = '<div class="screen has-tabs">' + topbar('Tu estado', '/rest/negocio', esc(r.name));
    h += '<div class="hs-intro mt8"><div class="hs-demo">' + histAvatar(r) + '</div><div class="grow"><div class="b">Sale arriba en el inicio de Pido y Ido</div><div class="small muted mt4">Como un estado de WhatsApp: los clientes de ' + esc(townOf(r) || myTown()) + ' lo ven por <b>24 horas</b> y después se borra solo. Máximo ' + HIST_MAX + ' a la vez.</div>' +
      (function () { var d = segDe(); return d && d.total ? '<div class="xs b mt8 row" style="gap:4px;color:var(--green)">' + ic('bell', 13) + 'Tus ' + segTxt(d.total) + ' reciben un aviso (máximo 1 al día).</div>' : ''; })() + '</div></div>';
    if (act.length) h += '<div class="neg-h">Activos ahora</div><div class="card neg-list">' + act.map(function (x) {
      return '<div class="hs-item">' + histThumb(x) + '<div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(x.texto || (x.tipo === 'video' ? 'Video' : 'Foto')) + '</div>' +
        '<div class="xs muted mt4">' + { video: 'Video', foto: 'Foto', texto: 'Texto' }[x.tipo] + (x.precio ? ' · ' + fmt(x.precio) : '') + ' · ' + quedan(x.hasta) + '</div>' +
        '<div class="xs b mt4 row" style="gap:4px;color:var(--green)">' + ic('eye', 13) + (x.vistas || 0) + ((x.vistas || 0) === 1 ? ' persona lo vio' : ' personas lo vieron') + '</div></div>' +
        '<div class="col" style="gap:6px"><button class="btn btn-soft btn-sm" data-a="histVer" data-v="' + esc(x.id) + '">Ver</button><button class="btn btn-ghost btn-sm red-txt" data-a="histBorrar" data-v="' + esc(x.id) + '">Borrar</button></div></div>';
    }).join('') + '</div>';
    h += '<div class="neg-h">' + (act.length ? 'Agregar otro' : 'Publica tu primer estado') + '</div>';
    if (lleno) h += '<div class="note amber">Ya tienes ' + HIST_MAX + ' estados activos. Borra uno o espera a que se venza.</div>';
    else h += '<div class="hs-new">' +
      '<label class="hs-opt">' + '<span class="hs-ic" style="background:#FFE9DE;color:var(--cta)">' + ic('video', 24) + '</span><b>Video</b><span>Hasta ' + HIST_SEG + ' segundos</span><input type="file" accept="video/mp4,video/quicktime,video/webm,video/*" data-file="histVideo"></label>' +
      '<label class="hs-opt">' + '<span class="hs-ic" style="background:#E3EFE8;color:var(--green)">' + ic('camera', 24) + '</span><b>Foto + oferta</b><span>El plato del día, un combo</span><input type="file" accept="image/*" data-file="histFoto"></label>' +
      '<button class="hs-opt" data-a="histTexto"><span class="hs-ic" style="background:#FFF1E0;color:#C9521F">' + ic('edit', 24) + '</span><b>Solo texto</b><span>Un aviso rápido</span></button></div>';
    h += '<div class="card flat mt16 small"><div class="b">Ideas que funcionan</div><ul class="hs-tips"><li>El plato del día con su precio</li><li>«2x1 hasta las 8 pm» o «domicilio gratis hoy»</li><li>Un video de la parrilla, el horno o la fruta fresca</li><li>«Volvimos a abrir» o «hoy cerramos temprano»</li></ul>' +
      '<div class="xs muted mt8">Solo fotos y videos tuyos, sin groserías y sin mostrar a nadie sin su permiso. Pido y Ido puede quitar un estado que no cumpla.</div></div>';
    return h + '</div>' + tabs('rest', 'negocio');
  }
  function histPreview(c) {
    var h = { tipo: c.tipo, media: c.url, texto: (c.texto || '').trim() || (c.tipo === 'texto' ? 'Escribe tu aviso…' : ''), precio: +String(c.precio || '').replace(/\D/g, '') || null, fondo: c.fondo };
    var r = R(S.restId);
    return '<div class="hv-media">' + histMedia(h, true) + '</div><div class="hv-shade"></div>' +
      '<div class="hv-top"><div class="hv-bars"><i><b style="width:35%"></b></i></div><div class="hv-head"><span class="hv-who">' + cover(r, 'thumb', 'width:30px;height:30px;border-radius:50%') + '<span><b>' + esc(r.name) + '</b><span>ahora</span></span></span></div></div>' +
      '<div class="hv-bot">' + histCaption(h) + '<span class="btn btn-primary btn-block mt8" style="height:40px;font-size:14px">' + ic('bag', 16) + ' Ver menú y pedir</span></div>';
  }
  function scrHistNuevo(r) {
    var c = ui.hc, busy = !!ui.hcBusy;
    var h = '<div class="screen has-cta">' + topbar(c.tipo === 'video' ? 'Nuevo video' : c.tipo === 'foto' ? 'Nueva foto con oferta' : 'Nuevo aviso', null, 'Así lo ven tus clientes', '<button class="icon-btn" data-a="histCancel" aria-label="Cancelar">' + ic('x', 22) + '</button>');
    h += '<div class="hs-phone mt8"><div class="hv" id="hcPrev">' + histPreview(c) + '</div></div>';
    h += '<div class="label mt16">' + (c.tipo === 'texto' ? 'Tu aviso' : 'Texto (opcional)') + '</div><textarea class="input" rows="2" maxlength="120" data-m="ui.hc.texto" data-hc="1" placeholder="' + (c.tipo === 'texto' ? 'Ej.: ¡Hoy domicilio gratis hasta las 8 pm!' : 'Ej.: Mamona al carbón con yuca y papa') + '">' + esc(c.texto || '') + '</textarea>' +
      '<div class="xs muted mt4" id="hcN">' + (c.texto || '').length + ' / 120</div>';
    h += '<div class="label mt12">Precio de la oferta (opcional)</div><input class="input" inputmode="numeric" data-m="ui.hc.precio" data-hc="1" placeholder="Ej.: 25000" value="' + esc(c.precio || '') + '">';
    if (c.tipo === 'texto') h += '<div class="label mt12">Color</div><div class="row mt8" style="gap:10px">' + FONDOS.map(function (f) { return '<button class="hs-sw' + ((c.fondo || 'naranja') === f[0] ? ' on' : '') + '" style="background:' + f[1] + '" data-a="histFondo" data-v="' + f[0] + '" aria-label="' + f[0] + '"></button>'; }).join('') + '</div>';
    if (c.tipo === 'video') h += '<div class="xs muted mt12">' + ic('clock', 12) + ' ' + Math.round(c.dur || 0) + ' segundos · ' + (c.size / 1048576).toFixed(1).replace('.', ',') + ' MB</div>';
    h += '<div class="cta-wrap"><button class="btn btn-primary btn-xl btn-block" data-a="histPublicar"' + (busy ? ' disabled' : '') + '>' + (busy ? ic('refresh', 19) + (c.tipo === 'video' ? ' Subiendo el video…' : ' Publicando…') : ic('send', 19) + ' Publicar por 24 horas') + '</button></div>';
    return h + '</div>';
  }
  function histRefreshPrev() {
    var p = document.getElementById('hcPrev'); if (p && ui.hc) p.innerHTML = histPreview(ui.hc);
    var n = document.getElementById('hcN'); if (n && ui.hc) n.textContent = (ui.hc.texto || '').length + ' / 120';
  }
  function histPickVideo(file) {
    var type = file.type || (/\.mov$/i.test(file.name) ? 'video/quicktime' : /\.webm$/i.test(file.name) ? 'video/webm' : 'video/mp4');
    if (HIST_TIPOS.indexOf(type) < 0) return toast('Ese tipo de video no sirve. Grábalo con la cámara del celular (MP4 o MOV).');
    if (file.size > HIST_MB * 1048576) return toast('El video pesa ' + Math.round(file.size / 1048576) + ' MB. Máximo ' + HIST_MB + ' MB: grábalo más corto.');
    var url = URL.createObjectURL(file), v = document.createElement('video');
    v.preload = 'metadata'; v.muted = true;
    v.onloadedmetadata = function () {
      var d = v.duration;
      if (!isFinite(d) || d > HIST_SEG + 0.6) { URL.revokeObjectURL(url); return toast(isFinite(d) ? 'El video dura ' + Math.round(d) + ' segundos. Máximo ' + HIST_SEG + ': recórtalo en tu celular y súbelo otra vez.' : 'No pudimos leer ese video. Prueba con otro.'); }
      ui.hc = { tipo: 'video', file: file, type: type, url: url, dur: d, size: file.size, texto: '', precio: '' }; render(); scrollTo(0, 0);
    };
    v.onerror = function () { URL.revokeObjectURL(url); toast('Este celular no puede abrir ese video. Prueba grabarlo de nuevo.'); };
    v.src = url;
  }
  function histPickFoto(file) {
    shrinkPhoto(file, 'list').then(function (x) { ui.hc = { tipo: 'foto', blob: x.blob, url: x.dataUrl, texto: '', precio: '' }; render(); scrollTo(0, 0); }, function () { toast('No pudimos abrir esa foto.'); });
  }
  function histErr(e) {
    var m = String(e && e.message || '');
    if (/max_estados/.test(m)) return 'Ya tienes ' + HIST_MAX + ' estados activos. Borra uno primero.';
    if (/estados|bucket|not found|relation|schema cache|row-level|policy/i.test(m)) return 'Los estados se activan muy pronto. Inténtalo más tarde.';
    if (/size|exceeded|too large|413/i.test(m)) return 'El archivo es muy pesado. Máximo ' + HIST_MB + ' MB.';
    return 'No se pudo publicar. Revisa tu internet e inténtalo otra vez.';
  }
  function histPublicar() {
    var c = ui.hc; if (!c || ui.hcBusy) return;
    var texto = String(c.texto || '').trim().slice(0, 120), precio = +String(c.precio || '').replace(/\D/g, '') || null;
    if (c.tipo === 'texto' && !texto) return toast('Escribe tu aviso');
    if (precio && precio > 5000000) return toast('Revisa el precio');
    var row = { tipo: c.tipo, texto: texto, precio: precio, fondo: c.tipo === 'texto' ? (c.fondo || 'naranja') : '', dur: c.tipo === 'video' ? Math.round(c.dur * 10) / 10 : null, media: '', path: '' };
    ui.hcBusy = true; render();
    var up = !ONLINE ? Promise.resolve({ url: c.url, path: '' })
      : c.tipo === 'video' ? CLOUD.histUpload(c.file, c.type === 'video/quicktime' ? 'mov' : c.type === 'video/webm' ? 'webm' : 'mp4', c.type)
      : c.tipo === 'foto' ? CLOUD.histUpload(c.blob, 'jpg', 'image/jpeg') : Promise.resolve({ url: '', path: '' });
    up.then(function (m) {
      row.media = m.url; row.path = m.path;
      if (!ONLINE) { var t = now(); return Object.assign({ id: 'd' + t, restId: S.restId, at: t, hasta: t + 24 * 3600000, vistas: 0, tmp: c.tipo === 'video' }, row); }
      return CLOUD.histAdd(row);
    }).then(function (h) {
      ui.hcBusy = false; ui.hc = null;
      if (ONLINE) { S.myHist = [h].concat(S.myHist || []); S.hist = (S.hist || []).concat([h]); } else S.demoHist.push(h);
      save(); go('/rest/negocio/estado'); render(); toast('¡Publicado! Tus clientes lo ven arriba en el inicio por 24 horas.');
      setTimeout(function () { avisarSeg('estado', row.texto); }, 2500);
    }, function (e) { ui.hcBusy = false; render(); toast(histErr(e)); });
  }
  function histBorrar(id) {
    var h = histMine().filter(function (x) { return String(x.id) === String(id); })[0]; if (!h) return;
    if (!confirmSheetOk(id)) return;
    var done = function () {
      if (ONLINE) { S.myHist = (S.myHist || []).filter(function (x) { return x.id !== h.id; }); S.hist = (S.hist || []).filter(function (x) { return x.id !== h.id; }); }
      else S.demoHist = S.demoHist.filter(function (x) { return x.id !== h.id; });
      save(); sheet(null); render(); toast('Estado borrado');
    };
    if (!ONLINE) return done();
    CLOUD.histDel(h).then(done, function () { toast('No se pudo borrar. Revisa tu internet.'); });
  }
  // Borrar pide una segunda confirmación (sin ventanas del navegador).
  function confirmSheetOk(id) {
    if (ui.histDelOk === String(id)) { ui.histDelOk = null; return true; }
    ui.histDelOk = String(id);
    sheet('<div class="t-h2">¿Borrar este estado?</div><div class="small muted mt8">Los clientes ya no lo van a ver.</div><div class="row mt16" style="gap:8px"><button class="btn btn-ghost grow" data-a="closeSheet">No</button><button class="btn btn-primary grow" data-a="histBorrar" data-v="' + esc(id) + '">Sí, borrar</button></div>');
    return false;
  }

  // ---- Beheer: pestaña Estados ----
  function admEstados(A2) {
    if (!A2.est && !A2.estLoading) { A2.estLoading = true; CLOUD.adminEstados(A2.key).then(function (l) { A2.estLoading = false; A2.est = l || []; render(); }, function (e) { A2.estLoading = false; A2.est = []; A2.estErr = /admin_estados|schema cache|function/i.test(String(e && e.message)) ? 'Falta el paso 042-estados.sql en la base de datos.' : errTxt(e); render(); }); }
    if (!A2.est) return '<div class="empty">Cargando…</div>';
    var h = A2.estErr ? '<div class="note red mt12">' + esc(A2.estErr) + '</div>' : '';
    h += '<div class="xs muted mt8">Estados de las últimas 48 horas. «Quitar» lo esconde enseguida para todos los clientes.</div>';
    if (!A2.est.length) return h + '<div class="empty">Ningún negocio ha publicado un estado todavía.</div>';
    return h + A2.est.map(function (x) {
      var vig = x.hasta > now();
      return '<div class="card mt12 hs-item" style="padding:12px">' + histThumb(x) + '<div class="grow" style="min-width:0"><div class="b ellipsis">' + esc(x.restName || '') + '</div>' +
        '<div class="small clamp2">' + esc(x.texto || (x.tipo === 'video' ? 'Video sin texto' : 'Foto sin texto')) + (x.precio ? ' · ' + fmt(x.precio) : '') + '</div>' +
        '<div class="xs muted mt4">' + ago(x.at) + ' · ' + (x.oculto ? '<b class="red-txt">Quitado</b>' : vig ? quedan(x.hasta) : 'vencido') + ' · ' + x.vistas + ' vistas' + (x.media ? ' · <a href="' + esc(x.media) + '" target="_blank" rel="noopener" style="text-decoration:underline">abrir</a>' : '') + '</div></div>' +
        '<button class="btn btn-sm ' + (x.oculto ? 'btn-soft' : 'btn-ghost red-txt') + '" data-a="admEstado" data-v="' + x.id + '" data-on="' + (x.oculto ? '0' : '1') + '">' + (x.oculto ? 'Mostrar' : 'Quitar') + '</button></div>';
    }).join('');
  }
  Object.assign(A, {
    histOpen: function (el) { histOpen(el.dataset.v, !!el.dataset.solo); },
    histClose: function () { histClose(); },
    histPedir: function (el) { var h = histCur(); var rid = h ? h.restId : null; histClose(); if (rid) go('/r/' + rid); },
    histMute: function (el) { if (!HV) return; HV.muted = !HV.muted; var v = HV.el.querySelector('video'); if (v) { v.muted = HV.muted; if (!HV.muted) v.play().catch(function () {}); } el.innerHTML = ic(HV.muted ? 'mute' : 'vol', 20); },
    histReport: function () { var h = histCur(); if (!h) return; var r = R(h.restId); histPause(true); window.open(waLink(supportWa(), 'Hola Pido y Ido, quiero reportar un estado de ' + r.name + ' (n.º ' + h.id + ').'), '_blank'); },
    histTexto: function () { ui.hc = { tipo: 'texto', texto: '', precio: '', fondo: 'naranja' }; render(); scrollTo(0, 0); },
    histFondo: function (el) { if (!ui.hc) return; ui.hc.fondo = el.dataset.v; document.querySelectorAll('.hs-sw').forEach(function (b) { b.classList.toggle('on', b === el); }); histRefreshPrev(); },
    histCancel: function () { if (ui.hc && ui.hc.tipo === 'video' && ui.hc.url) try { URL.revokeObjectURL(ui.hc.url); } catch (e) {} ui.hc = null; ui.hcBusy = false; render(); },
    histPublicar: function () { histPublicar(); },
    histVer: function (el) { var h = histMine().filter(function (x) { return String(x.id) === el.dataset.v; })[0]; if (!h) return; HV = null; histOpen(h.restId, true); if (HV) { var l = histDe(h.restId); for (var k = 0; k < l.length; k++) if (l[k].id === h.id) { HV.i = k; histShow(); } } },
    histBorrar: function (el) { histBorrar(el.dataset.v); },
    admEstado: function (el) { var A2 = ui.admin; if (!A2) return; CLOUD.adminEstadoOcultar(A2.key, +el.dataset.v, el.dataset.on === '1').then(function () { A2.est = null; render(); toast(el.dataset.on === '1' ? 'Estado quitado' : 'Estado visible otra vez'); }, function (e) { toast(errTxt(e)); }); }
  });
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-a]');
    if (!el) return;
    if (el.dataset.a === 'closeSheet' && ev.target.closest('[data-stop]') && el.classList.contains('sheet-bg')) return;
    var fn = A[el.dataset.a];
    if (fn) { ev.preventDefault(); fn(el, ev); }
  });
  document.addEventListener('click', function (ev) {
    var v = ev.target.closest('[data-vote]'); if (v) { vote(v.dataset.vote); setTimeout(safeRender, 400); }
    var iv = ev.target.closest('[data-inv]'); if (iv) { logInvite(iv.dataset.inv, iv.dataset.via || 'wa'); setTimeout(safeRender, 400); }
    var av = ev.target.closest('[data-adminv]'); if (av && ui.admin) { CLOUD.adminProntoSet(ui.admin.key, av.dataset.adminv, true, null, null).then(function () { ui.admin.pid = null; safeRender(); }, function () {}); }
  });
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.dataset.m) { setPath(t.dataset.m, t.value); t.classList.remove('err'); if (ui.signupErr && /^ui\.signup\./.test(t.dataset.m)) delete ui.signupErr[t.dataset.m.slice(10)]; }
    if (t.dataset.pin) { var bx = t.parentNode.querySelectorAll('.pin-boxes i'); t.value = t.value.replace(/\D/g, '').slice(0, bx.length || 4); for (var k = 0; k < bx.length; k++) { bx[k].textContent = t.value[k] || ''; bx[k].className = k === t.value.length ? 'cur' : ''; } if (t.dataset.full && t.value.length === bx.length) A[t.dataset.full](t); }
    if (t.dataset.hc) histRefreshPrev();
    if (t.dataset.price) { ui.choose['p' + t.dataset.price] = t.value.replace(/\D/g, ''); t.classList.remove('err'); }
    if (t.dataset.wl) {
      var wp = t.dataset.wl.split('|'), wo = order(wp[0]), wx = wo && wlOf(wo)[+wp[1]];
      if (wx) { wx[wp[2]] = wp[2] === 'p' ? t.value.replace(/\D/g, '') : t.value; if (wp[2] === 'p') { var tt = document.getElementById('wlt' + wo.id); if (tt) tt.innerHTML = wlTotIn(wo); } }
    }
    if (t.dataset.wish) {
      var wr = t.dataset.wish;
      if (S.cart.restId !== wr) { ensureWishCart(wr); var nt = t.parentNode.querySelector('.note.amber'); if (nt) nt.remove(); }
      S.cart.wish = t.value; save();
      var cb = document.getElementById('cbar'); if (cb) cb.innerHTML = cartBar(false);
    }
    // Solo cuenta como cambio si el valor de verdad es distinto de lo guardado (escribir y borrar = sin cambios).
    if (t.dataset.dirty) { var sb = document.getElementById('saveBar'), rd0 = R(S.restId), dz = !!(ui.rm && rd0 && rmDirty(rd0, ui.rm)); if (sb && !ui.busy) sb.innerHTML = saveBtn(dz); if (dz) autoSave(); else clearTimeout(autoSave.t); }
    if (t.dataset.live === 'q') { ui.q = t.value; var res = document.getElementById('results'); if (res) res.innerHTML = searchResults(); }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.dataset.aChange === 'zona') { S.co.zona = t.value; save(); render(); return; }
    if (t.dataset.file === 'histVideo' && t.files && t.files[0]) { histPickVideo(t.files[0]); t.value = ''; return; }
    if (t.dataset.file === 'histFoto' && t.files && t.files[0]) { histPickFoto(t.files[0]); t.value = ''; return; }
    if (t.dataset.file === 'menuFoto' && t.files && t.files.length) { uploadMenuFotos(t.files); t.value = ''; return; }
    if (t.dataset.file === 'menuDoc' && t.files && t.files.length) { sheet(null); cartaDoc(t.files[0]); t.value = ''; return; }
    if (t.dataset.file === 'menuIA' && t.files && t.files.length) { sheet(null); cartaIA(t.files); t.value = ''; return; }
    if (t.dataset.ia != null && ui.ia) { iaRead(); ui.ia.platos[+t.dataset.ia].on = t.checked; var row = t.closest('.ia-row'); if (row) row.classList.toggle('off', !t.checked); var on = ui.ia.platos.filter(function (p) { return p.on; }).length, b = document.getElementById('iaGo'); if (b) { b.disabled = !on; b.textContent = 'Agregar ' + on + (on === 1 ? ' plato' : ' platos') + ' al menú'; } return; }
    if (t.dataset.aChange === 'cc') { S.user.cc = t.value; save(); render(); var pi = document.getElementById('ph'); if (pi) pi.focus(); return; }
    if (t.dataset.file === 'wish' && t.files && t.files[0]) { uploadWish(t.files[0], t.dataset.r); t.value = ''; return; }
    if (t.dataset.file === 'dishMas' && t.files && t.files.length) { uploadDishMas(Array.prototype.slice.call(t.files)); t.value = ''; return; }
    if ((t.dataset.file === 'restImg' || t.dataset.file === 'dishImg' || t.dataset.file === 'logoImg') && t.files && t.files[0]) { uploadOwnPhoto(t.files[0], t.dataset.file === 'dishImg' ? 'dish' : t.dataset.file === 'logoImg' ? 'logo' : 'rest'); t.value = ''; return; }
    if ((t.dataset.file === 'dfoto' || t.dataset.file === 'ddoc') && t.files && t.files[0]) { uploadDomiFile(t.files[0], t.dataset.file === 'dfoto' ? 'foto' : t.dataset.k); t.value = ''; return; }
    if (t.dataset.file && t.files && t.files[0]) { (t.dataset.file === 'menu' ? ui.reg : ui.signup)[t.dataset.file] = true; render(); toast('Foto agregada'); }
  });
  // Formularios largos en el celular: el campo con el cursor queda en el centro (no detrás del teclado ni del botón),
  // y «Siguiente» en el teclado salta al próximo campo.
  document.addEventListener('focusin', function (ev) {
    var t = ev.target;
    if (!t || !/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.type === 'file' || !t.closest('.auth-body,.screen.has-cta')) return;
    setTimeout(function () { try { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }, 320);
  });
  document.addEventListener('keydown', function (ev) {
    var t = ev.target;
    if (ev.key === 'Enter' && t.tagName === 'INPUT' && !t.dataset.enter && t.closest('.auth-body')) {
      var all = Array.prototype.slice.call(t.closest('.auth-body').querySelectorAll('input:not([type=file]):not([type=hidden])')), nx = all[all.indexOf(t) + 1];
      if (nx) { ev.preventDefault(); nx.focus(); return; }
    }
    if (ev.key === 'Enter' && t.dataset && t.dataset.enter) { ev.preventDefault(); A[t.dataset.enter](t); }
  });
  function secMark(k) {
    // Por data-v (no por posición): el chip de Bebidas no sale en la fila cuando está el botón fijo naranja.
    var bs = document.querySelectorAll('#secTabs .chip, #secTabs .bev-pin'), on = null;
    for (var i = 0; i < bs.length; i++) { var m = +bs[i].dataset.v === k; bs[i].classList.toggle('on', m); if (m && bs[i].classList.contains('chip')) on = bs[i]; }
    if (on && on.parentNode.scrollTo) on.parentNode.scrollTo({ left: on.offsetLeft - 16, behavior: 'smooth' });
  }
  window.addEventListener('scroll', function () {
    var bar = document.getElementById('secTabs'); if (!bar) return;
    var blocks = document.querySelectorAll('.sec-block'), lim = bar.getBoundingClientRect().bottom + 24, k = 0;
    for (var i = 0; i < blocks.length; i++) if (blocks[i].getBoundingClientRect().top <= lim) k = i;
    if (k !== secMark.last) { secMark.last = k; secMark(k); }
  }, { passive: true });
  // ---------- Celebración: confeti cuando el pedido quedó listo (efectivo) o pagado (Nequi / Daviplata), y la tarjeta de sellos en el 5º pedido ----------
  function confetti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var c = document.createElement('canvas'), x = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    c.className = 'confetti'; c.width = W * dpr; c.height = H * dpr; x.scale(dpr, dpr); document.body.appendChild(c);
    var cols = ['#FF6B2C', '#1F4D3A', '#FFC93C', '#FFFFFF', '#F2994A', '#3FA16B'], ps = [];
    function burst(ox, oy, n, spread) { for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * spread, v = 7 + Math.random() * 9; ps.push({ x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6.28, vr: (Math.random() - .5) * .4, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, c: cols[i % cols.length], round: Math.random() < .25 }); } }
    burst(W * .15, H * .95, 70, 1.2); burst(W * .85, H * .95, 70, 1.2);
    setTimeout(function () { burst(W / 2, H * .55, 90, 6.28); }, 380);
    var t0 = performance.now();
    (function tick(t) {
      x.clearRect(0, 0, W, H);
      ps.forEach(function (p) { p.vy += .32; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.globalAlpha = Math.max(0, 1 - (t - t0) / 3600);
        if (p.round) { x.beginPath(); x.arc(0, 0, p.w / 2, 0, 6.28); x.fill(); } else x.fillRect(-p.w / 2, -p.h / 4, p.w, p.h / 2 * (0.4 + Math.abs(Math.cos(p.r * 2))));
        x.restore(); });
      if (t - t0 < 3600) requestAnimationFrame(tick); else c.remove();
    })(t0);
  }
  // App de iPhone/Android: avisos al cliente cuando cambia su pedido (aceptado, en camino…).
  function custPush(ask) {
    if (!NATIVE || !NATIVE.push || !ONLINE) return;
    var p = Notification.permission;
    if (p === 'denied' || (p !== 'granted' && !ask)) return;
    (p === 'granted' ? Promise.resolve(p) : Notification.requestPermission()).then(function (q) {
      if (q !== 'granted') return;
      return NATIVE.getToken().then(function (t) { if (t && S.custPushTok !== t) return CLOUD.pushNative(t, NATIVE.platform, false).then(function () { S.custPushTok = t; save(); }); });
    }).catch(function () {});
  }
  if (NATIVE) {
    setTimeout(function () { custPush(false); }, 2500);
    window.addEventListener('pyi-push', function () { if (ONLINE) sync(); });
  }
  function celebrate(o, kind) {
    var r = R(o.restId), fifth = kind === 'placed' && o.discount > 0, cash = o.pay === 'ef';
    var title = fifth ? '¡Es tu 5º pedido!' : kind === 'paid' ? '¡Pago avisado!' : o.scheduledFor ? '¡Pedido programado!' : '¡Pedido enviado!';
    var sub = fifth ? 'Llenaste tu tarjeta de sellos: este pedido tiene <b>' + fmt(o.discount) + ' de descuento</b>. Ya está restado del total.'
      : kind === 'paid' ? 'Le avisamos a ' + esc(r.short) + ' que transferiste ' + fmt(o.total) + '. Ellos lo confirman en su ' + (o.pay === 'nequi' ? 'Nequi' : 'Daviplata') + '.'
      : o.scheduledFor ? esc(r.short) + ' lo tiene para ' + cuandoCo(o.scheduledFor) + '.' + (cash ? ' Pagas en efectivo al recibir.' : '')
      : cash ? 'Le llegó a ' + esc(r.short) + '. Pagas ' + fmt(o.total) + ' en efectivo al recibir. ¡Todo listo!' : 'Le llegó a ' + esc(r.short) + '. Cuando lo acepte, aquí te mostramos el número para pagar.';
    var art = fifth ? '<div class="stamps big cel-stamps">' + [0, 1, 2, 3].map(function (i) { return '<i class="on" style="animation-delay:' + (i * 140) + 'ms">' + ic('check', 18, { sw: 3 }) + '</i>'; }).join('') + '<i class="gift on" style="animation-delay:640ms">' + ic('gift', 22) + '</i></div><div class="cel-save">−' + fmt(o.discount) + '</div>'
      : '<div class="cel-masc">' + masc('pido-y-ido', 150) + '<span class="cel-ok">' + ic('check', 22, { sw: 3.2 }) + '</span></div><div class="cel-thanks">¡Gracias por pedir con Pido y Ido!</div>';
    var d = document.createElement('div'); d.className = 'celebrate' + (fifth ? ' fifth' : '');
    d.innerHTML = '<div class="cel-card" role="dialog" aria-live="polite">' + art + '<div class="t-title mt16" style="font-size:26px">' + title + '</div><div class="muted mt8">' + sub + '</div><button class="btn btn-primary btn-block btn-xl mt20" data-cel="1">Ver mi pedido</button></div>';
    document.body.appendChild(d);
    var close = function () { d.classList.add('out'); setTimeout(function () { d.remove(); }, 250); };
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-cel]')) close(); });
    if (fifth || kind === 'paid' || cash) setTimeout(confetti, fifth ? 700 : 120);
    if (navigator.vibrate) try { navigator.vibrate(fifth ? [60, 60, 60, 60, 160] : [40, 50, 80]); } catch (e) {}
  }
  function copyTxt(txt, msg) {
    var done = function () { toast(msg || 'Copiado'); };
    function fallback() { var t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast(txt); } t.remove(); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
  }
  // Al volver de Nequi / Daviplata: preguntar si ya transfirió.
  function payBack() {
    var po = S.payOut; if (!po || now() - po.at > 30 * 60000 || now() - po.at < 3000) return;
    var o = order(po.id); if (!o || o.paidClaimAt || o.payOk === true || ['preparando', 'listo', 'en_camino'].indexOf(o.status) < 0) { S.payOut = null; save(); return; }
    if (parse().path !== '/pedido/' + o.id) go('/pedido/' + o.id);
    sheet('<div class="center"><div class="big-check" style="margin-top:0">' + ic('wallet', 36) + '</div><div class="t-h2 mt12">¿Ya transferiste ' + fmt(o.total) + '?</div><div class="muted mt4">Así le avisamos a ' + esc(R(o.restId).short) + ' para que lo revise.</div></div>' +
      '<button class="btn btn-green btn-block btn-xl mt16" data-a="markPaid" data-id="' + o.id + '">' + ic('check', 18) + ' Sí, ya transferí</button><button class="btn btn-ghost btn-block mt8" data-a="payNotYet">Todavía no</button>');
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') setTimeout(payBack, 400); });
  window.addEventListener('hashchange', render);
  if (!ONLINE) window.addEventListener('storage', function (e) { if (e.key === KEY) { S = load(); render(); } });
  if (ONLINE) {
    CLOUD.live(function () { sync(); });
    setInterval(function () { if (document.visibilityState !== 'hidden') sync(); }, 10000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { sync(); keepAwake(parse().parts[0] === 'rest' && !!S.restId); } });
    window.addEventListener('online', function () { sync(); });
  }
  // En computador (ratón) las filas que se deslizan de lado se mueven también con la rueda.
  document.addEventListener('wheel', function (e) {
    var row = e.target.closest && e.target.closest('.pick-row,.chips.scroll,.cats,.again-row,.chips');
    if (!row || row.scrollWidth <= row.clientWidth + 2 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    var max = row.scrollWidth - row.clientWidth, x = row.scrollLeft;
    if ((e.deltaY < 0 && x <= 0) || (e.deltaY > 0 && x >= max - 1)) return;
    row.scrollLeft = x + e.deltaY; e.preventDefault();
  }, { passive: false });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ui.installEvt = e; try { localStorage.removeItem('pyi-installed'); } catch (x) {} if (document.getElementById('pyi-install')) safeRender(); });
  window.addEventListener('appinstalled', function () { ui.installEvt = null; try { localStorage.setItem('pyi-installed', '1'); } catch (x) {} if (document.getElementById('pyi-install')) safeRender(); });
  closeStaleLocal();
  setInterval(function () {
    if (closeStaleLocal()) safeRender();
    var p = parse().parts[0];
    if (p === 'admin' && ui.admin && (ui.admin.tab || 'vivo') === 'vivo' && document.visibilityState === 'visible' && !document.querySelector('.sheet-bg') && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) render();
    if ((p === 'pedido' || p === 'rest') && !document.querySelector('.sheet-bg') && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) render();
  }, 20000);

  // ---------- Splash + first route ----------
  (function boot() {
    try { var ng = new URLSearchParams(location.search).get('negocio'); if (ng && /^[a-z0-9-]{2,80}$/.test(ng) && !location.hash.replace(/^#\/?/, '')) history.replaceState(null, '', location.pathname + '#/negocio/' + ng); } catch (e) {}
    var h = location.hash.replace(/^#/, '');
    if ((!h || h === '/') && S.role) location.replace('#' + roleById(S.role).home);
    var sp = document.createElement('div');
    sp.className = 'splash';
    sp.innerHTML = '<div class="splash-mid">' + logo(104, 'white') + '<span>Pido y Ido</span></div><span class="splash-foot">¡SI LO QUIERES, LO TIENES!</span>';
    document.body.appendChild(sp);
    setTimeout(function () { sp.classList.add('out'); setTimeout(function () { sp.remove(); }, 400); }, 1500);
  })();
  render();
  sync();
  setTimeout(payBack, 2500);
})();
