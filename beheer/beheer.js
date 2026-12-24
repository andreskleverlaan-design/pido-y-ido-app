/* Pido y Ido · beheer op de computer (13-12-2026).
   Zelfde opzet als de operatie-demo van 22-11, maar met echte gegevens uit Supabase.
   Alles gaat via de admin_*-functies; de database controleert bij elke vraag of je beheerder bent (admin_ok).
   Bezorgers: alleen informatie. Elke zaak kiest zijn eigen bezorgers; Pido y Ido wijst niet toe, betaalt niet en beoordeelt niet. */
(() => {
'use strict';
const cfg = window.PYI_CONFIG || {};
const $ = id => document.getElementById(id);
/* ---------- taal: Español / English / Nederlands (knop rechtsboven) ---------- */
// De teksten staan in het Nederlands in de code; I18N.en / I18N.es geven de vertaling. Ontbreekt er een, dan blijft het Nederlands.
let LANG = 'es';
try { LANG = localStorage.getItem('pyi-beheer-lang') || ((navigator.language || '').startsWith('nl') ? 'nl' : (navigator.language || '').startsWith('en') ? 'en' : 'es'); } catch (e) {}
const LOC = () => ({ nl: 'nl-NL', en: 'en-GB', es: 'es-CO' }[LANG]);
function L(s, v, lang) { lang = lang || LANG; let t = lang === 'nl' ? s : ((window.I18N || {})[lang] || {})[s] || s; if (v) t = t.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m); return t; }
const TX = (h, lang) => String(h).replace(/\{\{(.+?)\}\}/g, (m, k) => L(k, null, lang));
const TXel = el => { if (el && el.innerHTML.indexOf('{{') >= 0) el.innerHTML = TX(el.innerHTML); };
const TH = a => a.map(x => x[0] === '>' ? `<th class="r">${L(x.slice(1))}</th>` : `<th>${L(x)}</th>`).join('');
// Vaste teksten in index.html: bewaar het Nederlands één keer en vertaal bij elke taalwissel.
function staticI18n() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const skip = ['board', 'att', 'kpis', 'rest-t', 'all-t', 'z-t', 'k-t', 'b-t', 'z-kpis', 'k-kpis', 'z-set', 'drawer', 'toast', 'dom', 'speed', 'legend', 'trend', 'hours', 'f-st', 'f-r', 'f-chips', 'town', 'stack'];
  for (let n; (n = w.nextNode());) {
    if (n.parentNode.closest && n.parentNode.closest(skip.map(x => '#' + x).join(','))) continue;
    if (n.__nl == null) { if (!n.nodeValue.trim()) continue; n.__nl = n.nodeValue; }
    const raw = n.__nl, core = raw.trim(); n.nodeValue = raw.replace(core, L(core));
  }
  document.querySelectorAll('[placeholder],[aria-label]').forEach(el => ['placeholder', 'aria-label'].forEach(a => { if (!el.hasAttribute(a) || el.closest('#drawer')) return; const k = '__nl_' + a; if (el[k] == null) el[k] = el.getAttribute(a); el.setAttribute(a, L(el[k])); }));
  document.documentElement.lang = LANG; document.title = 'Pido y Ido · ' + L('Beheer');
  document.querySelectorAll('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === LANG));
}
const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { storageKey: 'pyi-admin', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });

/* ---------- toegang: sleutel uit de link (#k=…) of e-mailsessie (037) ---------- */
let KEY = '';
// De clave vieja ya no sirve (037b, 18 dic): se borra lo guardado y solo se entra con correo + código.
try { localStorage.removeItem('pyi-beheer-k'); sessionStorage.removeItem('pyi-beheer-k'); } catch (e) {}
function takeKey(s) {
  s = String(s || '').trim(); const m = /#\/?admin\/([^\/?#\s]+)/.exec(s) || /[#&]k=([^&\s]+)/.exec(s);
  return m ? decodeURIComponent(m[1]) : (/^[\w-]{6,}$/.test(s) ? s : '');
}
{ const k = takeKey(location.hash); if (k) history.replaceState(null, '', location.pathname); }
$('toApp').href = '../#/admin';
async function rpc(fn, args) {
  const r = await db.rpc(fn, Object.assign({ p_key: KEY || '' }, args || {}));
  if (r.error) throw new Error(r.error.message || 'error');
  return r.data;
}

/* ---------- helpers ---------- */
const MIN = 60000, H = 60 * MIN, D = 24 * H, CO = -5 * H; // Colombia = UTC-5
const now = () => Date.now();
const coDay = t => Math.floor((t + CO) / D);
const coMonth = t => { const d = new Date(t + CO); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
const coWeek = t => Math.floor((coDay(t) + 3) / 7);
const ts = x => x ? new Date(x).getTime() : null;
const money = n => '$' + Math.round(n || 0).toLocaleString('es-CO');
const moneyK = n => n >= 1e6 ? '$' + (n / 1e6).toLocaleString(LOC(), { maximumFractionDigits: 1 }) + ' mln' : n >= 1e4 ? '$' + Math.round(n / 1000) + 'k' : money(n);
const fmtT = t => new Date(t).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' });
const fmtD = (t, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString(LOC(), Object.assign({}, o, { timeZone: 'America/Bogota' }));
const mins = ms => Math.max(0, Math.round(ms / MIN));
const dur = ms => { const m = mins(ms); return m < 60 ? m + ' min' : m < 48 * 60 ? Math.floor(m / 60) + ' u ' + String(m % 60).padStart(2, '0') : Math.floor(m / 1440) + ' d'; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const median = a => { a = a.filter(x => x > 0 && x < 12 * H); if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const phoneFmt = p => { p = String(p || '').replace(/\D/g, '').slice(-10); return p.length === 10 ? p.slice(0, 3) + ' ' + p.slice(3, 6) + ' ' + p.slice(6) : p; };
const wa = (p, txt) => 'https://wa.me/57' + String(p || '').replace(/\D/g, '').slice(-10) + (txt ? '?text=' + encodeURIComponent(txt) : '');
const PAY = { ef: 'Efectivo', nequi: 'Nequi', davi: 'Daviplata' };
const KINDS = [['restaurante', 'Restaurante'], ['comida_rapida', 'Comida rápida'], ['asadero', 'Asadero'], ['polleria', 'Pollería'], ['pizzeria', 'Pizzería'], ['heladeria', 'Heladería'], ['panaderia', 'Panadería'], ['cafeteria', 'Cafetería y jugos'], ['carniceria', 'Carnicería'], ['drogueria', 'Droguería'], ['minimercado', 'Minimercado'], ['licorera', 'Licorera'], ['floristeria', 'Floristería'], ['ferreteria', 'Ferretería'], ['otro', 'Otro negocio']];
const kindT = k => (KINDS.find(x => x[0] === k) || [0, k || 'Restaurante'])[1];
const isShop = k => ['carniceria', 'drogueria', 'minimercado', 'licorera', 'floristeria', 'ferreteria', 'otro'].includes(k);
let tt; function toast(m) { const el = $('toast'); el.textContent = TX(String(m)); el.hidden = false; clearTimeout(tt); tt = setTimeout(() => el.hidden = true, 2200); }
const errTxt = e => /not_admin/.test(String(e && e.message)) ? L('Geen toegang. Log in met je e-mail van Pido y Ido.') : L('Er ging iets mis: ') + (e && e.message || e);

/* ---------- data ---------- */
let orders = [], RESTS = [], REST = {}, BYID = {}, DOM = {}, loadedAt = 0, loadErr = '';
let FALLOS = [];
let LIST = null, SET = null, CLI = null, FACT = null, DOMS = null; // zaken / instellingen / klanten / betalingen
function mapOrder(x) {
  const lista = (x.lista || []).length ? x.lista : [{ n: x.wish ? L('Boodschappenlijst (winkel)') : L('Producten'), q: 1, p: x.subtotal || 0 }];
  return {
    id: x.id, rest: x.rest_id, cust: x.cliente || L('Klant'), barrio: x.zona || '', items: lista, sub: x.subtotal || 0, fee: x.fee || 0, disc: x.discount || 0, total: x.total || 0,
    pay: PAY[x.pay] || x.pay || '', payOk: x.pay_ok, mode: x.mode === 'rec' ? 'recoger' : 'domicilio', created: ts(x.created_at), seen: ts(x.visto_at),
    accepted: ts(x.accepted_at), ready: ts(x.ready_at), sent: ts(x.sent_at), picked: ts(x.picked_at) || ts(x.sent_at), delivered: ts(x.delivered_at), closed: ts(x.closed_at) || ts(x.delivered_at),
    status: x.status, eta: x.eta_min || 30, rider: x.rider, riderOk: x.rider_ok, by: x.delivered_by, reason: x.reject_reason, issue: x.issue, issueAt: ts(x.issue_at), issueDone: ts(x.issue_done_at),
    sched: ts(x.scheduled_for), rating: x.rating, wish: x.wish,
  };
}
async function loadOp() {
  try {
    const d = await rpc('admin_operacion', { p_dias: 130 });
    RESTS = (d.negocios || []).map(r => Object.assign({}, r, { pct: +r.comision_pct || 0, gratisTot: r.gratis_hasta ? ts(r.gratis_hasta + 'T00:00:00-05:00') + D : 0 }));
    REST = Object.fromEntries(RESTS.map(r => [r.id, r]));
    orders = (d.pedidos || []).map(mapOrder).sort((a, b) => a.created - b.created);
    BYID = Object.fromEntries(orders.map(o => [o.id, o]));
    DOM = d.domiciliarios || {};
    FALLOS = await rpc('admin_fallos').catch(() => FALLOS) || []; // 086: fouten in de app
    loadedAt = now(); loadErr = '';
    return true;
  } catch (e) { loadErr = errTxt(e); throw e; }
}
const rName = id => (REST[id] || {}).name || id;
const town = () => $('town').value;
const inTown = o => !town() || (REST[o.rest] || {}).town === town();
const OS = () => orders.filter(inTown);
const com = o => { const r = REST[o.rest] || {}; return o.status === 'entregado' && r.pct && (!r.gratisTot || o.created >= r.gratisTot) ? (o.sub - o.disc) * r.pct / 100 : 0; };

/* ---------- statussen + vastlopen (zelfde regels als de app) ---------- */
const OPEN = ['recibido', 'preparando', 'listo', 'en_camino'];
const ST = {
  recibido: { l: 'Recibido', get nl() { return L('Nieuw, zaak moet accepteren'); }, c: 'var(--orange)', bg: 'var(--orange-soft)', fg: 'var(--orange-ink)' },
  preparando: { l: 'Preparando', get nl() { return L('Zaak maakt het klaar'); }, c: 'var(--amber)', bg: 'var(--amber-soft)', fg: 'var(--warn)' },
  listo: { l: 'Listo', get nl() { return L('Klaar, wacht op bezorger of klant'); }, c: 'var(--green)', bg: 'var(--green-soft)', fg: 'var(--green)' },
  en_camino: { l: 'En camino', get nl() { return L('Onderweg naar de klant'); }, c: 'var(--purple)', bg: 'var(--purple-soft)', fg: 'var(--purple)' },
  entregado: { l: 'Entregado', c: 'var(--good)', bg: 'var(--good-soft)', fg: 'var(--good)' },
  rechazado: { l: 'Rechazado', c: 'var(--neutral)', bg: 'var(--neutral-soft)', fg: 'var(--muted)' },
  cancelado: { l: 'Cancelado', c: '#B8AFA4', bg: 'var(--neutral-soft)', fg: 'var(--muted)' },
  sin_respuesta: { l: 'Sin respuesta', c: 'var(--warn)', bg: 'var(--amber-soft)', fg: 'var(--warn)' },
  no_entregado: { l: 'No entregado', c: 'var(--bad)', bg: 'var(--bad-soft)', fg: 'var(--bad)' },
};
const chip = s => { const x = ST[s] || { l: s, bg: 'var(--neutral-soft)', fg: 'var(--muted)' }; return `<span class="chip" style="background:${x.bg};color:${x.fg}">${x.l}</span>`; };
function stuck(o, t = now()) {
  const res = [];
  if (o.status === 'recibido') { const base = o.sched && o.sched - H > o.created ? o.sched - H : o.created; const a = mins(t - base); if (t >= base) { if (a >= 10) res.push(['bad', L('Zaak reageert niet ({d})', { d: dur(t - base) }) + (o.seen ? L(', wel gezien') : L(', nog niet gezien'))]); else if (a >= 5) res.push(['warn', L('{a} min zonder antwoord', { a })]); } }
  if (o.status === 'preparando') { const a = mins(t - (o.accepted || o.created)); if (o.sched && o.sched > t) {} else if (a > o.eta + 10) res.push(['bad', L('{d} bezig, beloofd was {e} min', { d: dur(t - (o.accepted || o.created)), e: o.eta })]); else if (a > o.eta) res.push(['warn', L('Over de beloofde {e} min', { e: o.eta })]); }
  if (o.status === 'listo' && o.mode === 'domicilio') { const a = mins(t - (o.ready || o.accepted || o.created)); if (a >= 15) res.push(['bad', L('{d} klaar, nog niet opgehaald', { d: dur(t - (o.ready || o.accepted || o.created)) })]); else if (a >= 8) res.push(['warn', L('{a} min klaar', { a })]); }
  if (o.status === 'en_camino') { const a = mins(t - (o.picked || o.created)); if (a >= 45) res.push(['bad', L('{d} onderweg', { d: dur(t - (o.picked || o.created)) })]); else if (a >= 25) res.push(['warn', L('{a} min onderweg', { a })]); }
  if (o.payOk === false) res.push(['bad', L('{p}-betaling niet binnen', { p: o.pay })]);
  return res;
}
const level = o => { const s = stuck(o); return s.some(x => x[0] === 'bad') ? 'bad' : s.length ? 'warn' : ''; };
const stageStart = o => ({ recibido: o.created, preparando: o.accepted, listo: o.ready || o.accepted, en_camino: o.picked }[o.status] || o.created);

/* ---------- state ---------- */
let per = 'dag', met = 'n', rp = 'm', tab = 'op';
let filt = { q: '', st: '', r: '', from: null, to: null, label: '', stuck: false };
let shown = 25;

/* ---------- KPI ---------- */
function renderKpis() {
  const t = now(), td = coDay(t), all = OS();
  const openO = all.filter(o => OPEN.includes(o.status));
  const stk = openO.filter(o => level(o) === 'bad');
  const tO = all.filter(o => coDay(o.created) === td);
  const lwO = all.filter(o => coDay(o.created) === td - 7 && o.created <= t - 7 * D);
  const tDel = tO.filter(o => o.status === 'entregado');
  const m = coMonth(t), mO = all.filter(o => coMonth(o.created) === m), mc = mO.reduce((s, o) => s + com(o), 0);
  const mOm = mO.filter(o => o.status === 'entregado').reduce((s, o) => s + o.sub - o.disc, 0);
  const gratis = RESTS.filter(r => r.visible && (!r.pct || (r.gratisTot && r.gratisTot > t))).length;
  const diff = tO.length - lwO.length;
  const k = [
    { id: 'open', lab: L('Nu open'), val: openO.length, foot: L('{a} onderweg · {b} wachten op zaak', { a: openO.filter(o => o.status === 'en_camino').length, b: openO.filter(o => o.status === 'recibido').length }) },
    { id: 'stuck', lab: L('Hangt'), val: stk.length, foot: stk.length ? L('Klik om ze te zien') : L('Alles loopt'), cls: stk.length ? 'alert' : '' },
    { id: 'today', lab: L('Bestellingen vandaag'), val: tO.length, foot: `<span class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '+' : ''}${diff}</span> ` + L('vs. vorige {d}', { d: fmtD(t, { weekday: 'long' }) }) },
    { id: 'otoday', lab: L('Verkocht vandaag'), val: money(tDel.reduce((s, o) => s + o.total, 0)), foot: L('{n} afgeleverd', { n: tDel.length }), cls: 'money' },
    { id: 'cmonth', lab: L('Commissie') + ' ' + fmtD(t, { month: 'long' }), val: moneyK(mc), foot: mc ? L('van {o} omzet afgeleverd', { o: moneyK(mOm) }) : L('{g} zaken nog in gratis periode · omzet {o}', { g: gratis, o: moneyK(mOm) }), cls: 'money' },
  ];
  $('kpis').innerHTML = k.map(x => `<button class="kpi ${x.cls || ''}" data-k="${x.id}"><span class="lab">${x.lab}</span><span class="val num">${x.val}</span><span class="foot">${x.foot}</span></button>`).join('');
}
$('kpis').addEventListener('click', e => {
  const b = e.target.closest('.kpi'); if (!b) return; const k = b.dataset.k, t = now();
  if (k === 'open') { $('h-live').scrollIntoView({ behavior: 'smooth' }); return; }
  if (k === 'stuck') setFilter({ stuck: true, label: L('Hangt nu') });
  if (k === 'today' || k === 'otoday') { const s = coDay(t) * D - CO; setFilter({ from: s, to: s + D, label: L('Vandaag'), st: k === 'otoday' ? 'entregado' : '' }); }
  if (k === 'cmonth') { const d = new Date(t + CO); const s = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - CO; setFilter({ from: s, to: t + 1, label: fmtD(t, { month: 'long' }), st: 'entregado' }); }
});

/* ---------- live bord ---------- */
function renderBoard() {
  const t = now(), openO = OS().filter(o => OPEN.includes(o.status));
  $('live-sub').textContent = L('{n} open · bijgewerkt {t}', { n: openO.length, t: fmtT(loadedAt || t) });
  $('board').innerHTML = OPEN.map(s => {
    const list = openO.filter(o => o.status === s).sort((a, b) => (level(b) === 'bad') - (level(a) === 'bad') || stageStart(a) - stageStart(b));
    return `<div class="col"><div class="col-h"><span class="stage-dot" style="background:${ST[s].c}"></span><div><b>${ST[s].l}</b><div class="who">${ST[s].nl}</div></div><span class="cnt num">${list.length}</span></div>
      ${list.map(o => { const lv = level(o), st = stuck(o); return `<button class="oc ${lv === 'bad' ? 'stuck' : lv}" data-id="${o.id}">
        <div class="r1"><span class="id">#${o.id}</span><span class="age num" title="${L('tijd in deze fase')}">${dur(t - stageStart(o))}</span></div>
        <div class="rest">${esc(rName(o.rest))}</div>
        <div class="meta">${esc(o.cust)} · ${o.mode === 'recoger' ? L('ophalen') : esc(o.barrio || L('bezorgen'))} · ${money(o.total)}${o.pay !== 'Efectivo' ? ' · ' + esc(o.pay) : ''}</div>
        ${o.sched ? `<div class="flag w">${L('Gepland voor')} ${fmtD(o.sched, { weekday: 'short' })} ${fmtT(o.sched)}</div>` : ''}
        ${o.status === 'preparando' && o.riderOk === 'si' ? '<div class="flag g">✓ ' + L('Bezorger zei ja') + '</div>' : o.riderOk === 'no' ? '<div class="flag w">' + L('Bezorger kan niet') + '</div>' : ''}
        ${st.map(x => `<div class="flag ${x[0] === 'warn' ? 'w' : ''}">${x[0] === 'bad' ? '⚠' : '◷'} ${esc(x[1])}</div>`).join('')}
      </button>`; }).join('') || '<div class="empty">' + L('Niets in deze fase') + '</div>'}
    </div>`;
  }).join('');
}
$('board').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) openOrder(+b.dataset.id); });

/* ---------- aandacht ---------- */
let attItems = [];
const FALLO_T = { pantalla: 'Een scherm crasht', carga: 'Gegevens laden niet', base: 'De database weigert iets', js: 'Losse fout', lento: 'Blijft laden' };
function openFallo(f) {
  openDrawer(`<h2>${L(FALLO_T[f.tipo] || 'Fout in de app')}</h2><p>${esc(f.mensaje)}</p><p class="muted">${[f.pantalla, f.donde, f.version, f.plataforma].filter(Boolean).map(esc).join(' · ')}</p>
    <p>${L('Telefoons: {n} · {v}×', { n: f.celulares, v: f.veces })} · ${fmtD(ts(f.ultima))} ${fmtT(ts(f.ultima))}</p><p class="muted">{{Geef dit door aan Claude om te repareren. Er staan geen klantgegevens in.}}</p><button class="btn-p" id="falloOk">{{Opgelost}}</button>`);
  $('falloOk').onclick = async () => { try { await rpc('admin_fallo_listo', { p_id: f.id }); FALLOS = FALLOS.filter(x => x.id !== f.id); closeDrawer(); renderAtt(); toast('{{Opgelost}}'); } catch (e) { toast(errTxt(e)); } };
}
function renderAtt() {
  const t = now(), all = OS(), items = [];
  FALLOS.forEach(f => items.push({ lv: 'bad', fallo: f, t: L('Fout in de app') + ': ' + L(FALLO_T[f.tipo] || 'Fout in de app') + (f.pantalla ? ' · ' + f.pantalla : ''), s: L('Telefoons: {n} · {v}×', { n: f.celulares, v: f.veces }) + ' · ' + f.mensaje }));
  all.filter(o => OPEN.includes(o.status)).forEach(o => stuck(o).forEach(x => items.push({ lv: x[0], o, t: `#${o.id} · ${rName(o.rest)}`, s: x[1] })));
  all.filter(o => !OPEN.includes(o.status) && o.payOk === false && t - (o.closed || o.created) < 3 * D).forEach(o => items.push({ lv: 'warn', o, t: `#${o.id} · ` + L('{p} niet binnen', { p: o.pay }), s: rName(o.rest) }));
  all.filter(o => o.issue && !o.issueDone).forEach(o => items.push({ lv: 'warn', o, t: `#${o.id} · ` + L('Klacht') + `: ${o.issue}`, s: rName(o.rest) + ' · ' + (o.issueAt ? L('gemeld {w}, nog niet opgelost', { w: fmtD(o.issueAt) + ' ' + fmtT(o.issueAt) }) : L('Nog niet opgelost.')) }));
  all.filter(o => o.status === 'no_entregado' && t - (o.closed || o.created) < 2 * D).forEach(o => items.push({ lv: 'warn', o, t: `#${o.id} · ` + L('Niet afgeleverd'), s: `${rName(o.rest)} · ${o.reason || ''}` }));
  const sr = {}; all.filter(o => o.status === 'sin_respuesta' && coDay(o.created) >= coDay(t) - 6).forEach(o => sr[o.rest] = (sr[o.rest] || 0) + 1);
  Object.entries(sr).filter(([, n]) => n >= 2).forEach(([r, n]) => items.push({ lv: 'warn', rest: r, t: L('{z} reageert soms niet', { z: rName(r) }), s: L('{n}× “sin respuesta” in 7 dagen. Even bellen?', { n }) }));
  RESTS.filter(r => r.visible && (!town() || r.town === town())).forEach(r => {
    if (!r.push) items.push({ lv: 'warn', zaak: r.id, t: L('{z} krijgt geen meldingen', { z: r.name }), s: L('Meldingen op de telefoon staan niet aan. Nieuwe bestellingen kunnen gemist worden.') });
    else if (!isShop(r.kind) && !r.riders) items.push({ lv: 'warn', zaak: r.id, t: L('{z} heeft geen eigen bezorgers', { z: r.name }), s: L('Nog geen bezorger opgeslagen. Misschien helpen met de bolsa?') });
  });
  items.sort((a, b) => (a.lv === 'bad' ? 0 : 1) - (b.lv === 'bad' ? 0 : 1));
  attItems = items;
  $('att-sub').textContent = L('{a} dringend · {b} opvolgen', { a: items.filter(i => i.lv === 'bad').length, b: items.filter(i => i.lv !== 'bad').length });
  $('att').innerHTML = items.slice(0, 12).map((x, i) => `<button data-i="${i}"><span class="ic ${x.lv}">${x.lv === 'bad' ? '!' : '?'}</span><span><div class="t">${esc(x.t)}</div><div class="s">${esc(x.s)}</div></span><span class="go">${L('Openen')}</span></button>`).join('') || '<div class="empty">' + L('Niets dat aandacht nodig heeft.') + '</div>';
}
$('att').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const x = attItems[+b.dataset.i]; if (x.fallo) openFallo(x.fallo); else if (x.o) openOrder(x.o.id); else if (x.zaak) openZaak(x.zaak); else setFilter({ r: String(x.rest), st: 'sin_respuesta' }); };

/* ---------- grafieken ---------- */
const tip = host => { let el = host.querySelector('.tip'); if (!el) { el = document.createElement('div'); el.className = 'tip'; el.hidden = true; host.appendChild(el); } return el; };
function buckets() {
  const t = now(), out = [], all = OS();
  if (per === 'dag') { const td = coDay(t); for (let d = td - 29; d <= td; d++) { const s = d * D - CO; out.push({ s, e: s + D, lab: fmtD(s, { day: 'numeric' }), full: fmtD(s, { weekday: 'long', day: 'numeric', month: 'long' }), cur: d === td }); } }
  if (per === 'week') { const tw = coWeek(t); for (let w = tw - 11; w <= tw; w++) { const s = (w * 7 - 3) * D - CO; out.push({ s, e: s + 7 * D, lab: fmtD(s, { day: 'numeric', month: 'short' }), full: L('Week van') + ' ' + fmtD(s, { day: 'numeric', month: 'long' }), cur: w === tw }); } }
  if (per === 'maand') { const tm = coMonth(t); for (let m = tm - 3; m <= tm; m++) { const s = Date.UTC(Math.floor(m / 12), m % 12, 1) - CO, e = Date.UTC(Math.floor((m + 1) / 12), (m + 1) % 12, 1) - CO; out.push({ s, e, lab: fmtD(s, { month: 'short' }), full: fmtD(s, { month: 'long', year: 'numeric' }), cur: m === tm }); } }
  out.forEach(b => { const os = all.filter(o => o.created >= b.s && o.created < b.e); b.n = os.length; b.del = os.filter(o => o.status === 'entregado'); b.omzet = b.del.reduce((s, o) => s + o.sub - o.disc, 0); b.com = b.del.reduce((s, o) => s + com(o), 0); b.v = met === 'n' ? b.n : met === 'omzet' ? b.omzet : b.com; });
  return out;
}
function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function barChart(host, data, { h = 230, color = '', fmt = v => v, tipHtml, onClick, labelEvery = 1, intY = false }) {
  const W = Math.max(280, host.clientWidth || 600), PL = 50, R = 6, T = 10, B = 24, ih = h - T - B, iw = W - PL - R;
  let max = niceMax(Math.max(...data.map(d => d.v)) * 1.05); if (intY) max = Math.max(4, Math.ceil(max / 4) * 4);
  const n = data.length, step = iw / n, bw = Math.max(3, Math.min(44, step - 2));
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = max * i / 4, y = T + ih - ih * i / 4; g += `<line class="gl" x1="${PL}" x2="${W - R}" y1="${y}" y2="${y}"/><text x="${PL - 6}" y="${y + 4}" text-anchor="end">${fmt(v)}</text>`; }
  data.forEach((d, i) => {
    const x = PL + i * step + (step - bw) / 2, bh = d.v > 0 ? Math.max(2, ih * d.v / max) : 0, y = T + ih - bh, r = Math.min(4, bw / 2, bh);
    const path = bh ? `M${x},${T + ih}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${T + ih}Z` : '';
    g += `<rect class="hit" data-i="${i}" x="${PL + i * step}" y="${T}" width="${step}" height="${ih}"/>`;
    if (path) g += `<path class="bar ${color} ${d.cur ? 'dim' : ''}" data-i="${i}" d="${path}"/>`;
    if (i % labelEvery === 0 || d.cur) g += `<text x="${x + bw / 2}" y="${h - 6}" text-anchor="middle">${d.lab}</text>`;
  });
  host.innerHTML = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${L('staafgrafiek')}">${g}</svg>`;
  const tp = tip(host), svg = host.querySelector('svg');
  svg.addEventListener('pointermove', e => { const el = e.target.closest('[data-i]'); if (!el) { tp.hidden = true; return; } const i = +el.dataset.i, d = data[i]; tp.innerHTML = tipHtml(d); tp.hidden = false; const x = (PL + i * step + step / 2) / W * host.clientWidth, y = (T + ih - ih * d.v / max) / h * host.clientHeight; tp.style.left = Math.min(Math.max(x, 90), host.clientWidth - 90) + 'px'; tp.style.top = Math.max(y, 50) + 'px'; });
  svg.addEventListener('pointerleave', () => tp.hidden = true);
  if (onClick) svg.addEventListener('click', e => { const el = e.target.closest('[data-i]'); if (el) onClick(data[+el.dataset.i]); });
}
function renderTrend() {
  const data = buckets();
  const f = met === 'n' ? v => Math.round(v) : v => moneyK(v);
  const tot = data.reduce((s, d) => s + d.v, 0), prev = data.slice(0, -1), avg = prev.reduce((s, d) => s + d.v, 0) / Math.max(prev.length, 1);
  const unit = L({ dag: 'per dag', week: 'per week', maand: 'per maand' }[per]);
  $('big-v').textContent = met === 'n' ? (Math.round(avg * 10) / 10).toLocaleString(LOC()) : money(avg);
  $('big-l').textContent = L('gemiddeld {u} (afgeronde periodes) · totaal {t} in deze grafiek · lichte staaf = loopt nog', { u: unit, t: met === 'n' ? tot.toLocaleString(LOC()) + ' ' + L('bestellingen') : money(tot) }) + (met === 'com' && !tot ? ' · ' + L('alle zaken zitten nog in hun gratis periode') : '');
  barChart($('trend'), data, {
    fmt: f, intY: met === 'n', color: met === 'com' ? 'g' : '', labelEvery: per === 'dag' ? 5 : 1,
    tipHtml: d => `<b>${d.full}</b><br>` + L('{n} bestellingen · {a} afgeleverd', { n: d.n, a: d.del.length }) + '<br>' + L('Omzet') + ` ${money(d.omzet)} · ` + L('Commissie') + ` ${money(d.com)}`,
    onClick: d => setFilter({ from: d.s, to: d.e, label: d.full }),
  });
}
const segs = (id, set) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; [...e.currentTarget.children].forEach(x => x.setAttribute('aria-pressed', x === b)); set(b.dataset.v); });
segs('seg-per', v => { per = v; renderTrend(); });
segs('seg-met', v => { met = v; renderTrend(); });
segs('seg-rp', v => { rp = v; renderRests(); });

function renderEnd() {
  const t = now(), os = OS().filter(o => o.created > t - 30 * D && !OPEN.includes(o.status));
  const keys = ['entregado', 'rechazado', 'cancelado', 'sin_respuesta', 'no_entregado'];
  const cnt = keys.map(k => [k, os.filter(o => o.status === k).length]);
  $('stack').innerHTML = cnt.filter(c => c[1]).map(([k, n]) => `<span style="flex:${n};background:${ST[k].c}" title="${ST[k].l}: ${n}"></span>`).join('');
  const nl = { entregado: L('Afgeleverd'), rechazado: L('Afgewezen door zaak'), cancelado: L('Geannuleerd'), sin_respuesta: L('Zaak reageerde niet'), no_entregado: L('Niet afgeleverd') };
  $('legend').innerHTML = cnt.map(([k, n]) => `<button data-s="${k}"><i style="background:${ST[k].c}"></i><span>${nl[k]} <span style="color:var(--faint);font-size:12px">${ST[k].l}</span></span><b class="num">${n}</b><span class="pc num">${os.length ? (n / os.length * 100).toLocaleString(LOC(), { maximumFractionDigits: 1 }) : 0}%</span></button>`).join('');
  $('legend').onclick = e => { const b = e.target.closest('[data-s]'); if (b) setFilter({ st: b.dataset.s, from: t - 30 * D, to: t + 1, label: L('Laatste 30 dagen') }); };
  const del = os.filter(o => o.status === 'entregado' && o.by !== 'auto');
  const acc = median(os.filter(o => o.accepted).map(o => o.accepted - o.created));
  const prep = median(del.filter(o => o.ready && o.accepted).map(o => o.ready - o.accepted));
  const road = median(del.filter(o => o.picked && o.delivered).map(o => o.delivered - o.picked));
  const total = median(del.filter(o => o.mode === 'domicilio' && !o.sched && o.delivered).map(o => o.delivered - o.created));
  $('speed').innerHTML = [[acc, L('zaak accepteert (mediaan)')], [prep, L('klaarmaken')], [road, L('onderweg')], [total, L('bestellen → aan de deur')]]
    .map(x => `<div><b class="num">${x[0] ? dur(x[0]) : '–'}</b><span>${x[1]}</span></div>`).join('');
}
function renderHours() {
  const t = now(), os = OS().filter(o => o.created > t - 30 * D);
  const data = []; for (let h = 6; h <= 23; h++) { const n = os.filter(o => new Date(o.created + CO).getUTCHours() === h).length; data.push({ h, v: n, n, lab: h + L('u'), full: `${h}:00 – ${h + 1}:00` }); }
  barChart($('hours'), data, { h: 200, color: 'g', intY: true, fmt: v => Math.round(v), labelEvery: 2, tipHtml: d => `<b>${d.full}</b><br>` + L('{n} bestellingen in 30 dagen', { n: d.n }) });
  const top = data.filter(d => d.n).sort((a, b) => b.n - a.n).slice(0, 2).map(d => d.full);
  $('hour-hint').textContent = top.length ? L('Piek: {p}. Handig om met zaken af te spreken wanneer hun eigen bezorgers klaarstaan.', { p: top.join(' ' + L('en') + ' ') }) : L('Nog geen bestellingen in de laatste 30 dagen.');
}

/* ---------- per zaak ---------- */
let restRows = [];
function renderRests() {
  const t = now(); let s, e, lab; const d = new Date(t + CO);
  if (rp === '7') { s = t - 7 * D; e = t + 1; lab = L('laatste 7 dagen'); }
  if (rp === 'm') { s = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - CO; e = t + 1; lab = fmtD(t, { month: 'long' }) + ' ' + L('tot nu'); }
  if (rp === 'pm') { e = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - CO; s = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1) - CO; lab = fmtD(s, { month: 'long' }); }
  restRows = RESTS.filter(r => !town() || r.town === town()).map(r => {
    const os = orders.filter(o => o.rest === r.id && o.created >= s && o.created < e), del = os.filter(o => o.status === 'entregado');
    const decided = os.filter(o => o.status !== 'cancelado' && o.status !== 'recibido'), acc = decided.filter(o => o.accepted).length;
    return { r, n: os.length, del: del.length, omzet: del.reduce((a, o) => a + o.sub - o.disc, 0), com: del.reduce((a, o) => a + com(o), 0), accR: decided.length ? acc / decided.length : null,
      accT: median(os.filter(o => o.accepted).map(o => o.accepted - o.created)), iss: os.filter(o => o.issue).length, sr: os.filter(o => o.status === 'sin_respuesta').length, s, e };
  }).sort((a, b) => b.n - a.n || b.r.visible - a.r.visible || String(a.r.name).localeCompare(b.r.name));
  const maxO = Math.max(...restRows.map(x => x.omzet), 1);
  $('rest-sub').textContent = lab;
  const tot = restRows.reduce((a, x) => ({ n: a.n + x.n, del: a.del + x.del, omzet: a.omzet + x.omzet, com: a.com + x.com }), { n: 0, del: 0, omzet: 0, com: 0 });
  const gTxt = r => !r.pct ? '0%' : r.gratisTot && r.gratisTot > t ? L('gratis t/m {d}', { d: fmtD(r.gratisTot - D, { day: 'numeric', month: 'short' }) }) : r.pct.toLocaleString(LOC()) + '%';
  $('rest-t').innerHTML = `<thead><tr>${TH(['Zaak', 'Nu', '>Bestellingen', '>Afgeleverd', '>Accepteert', '>Reactietijd', '>Klachten', '>Beoordeling', '>Eigen bezorgers', 'Omzet', 'Commissie'])}</tr></thead><tbody>` +
    restRows.map((x, i) => { const st = zaakNu(x.r, t); return `<tr class="click${x.r.visible ? '' : ' off'}" tabindex="0" data-i="${i}"><td><b>${esc(x.r.name)}</b><div style="font-size:12px;color:var(--muted)">${esc(kindT(x.r.kind))} · ${esc(x.r.town || '')}</div></td><td>${chipZ(st)}</td><td class="r num">${x.n}</td><td class="r num">${x.del}</td><td class="r num" style="color:${x.accR != null && x.accR < .9 ? 'var(--bad)' : 'inherit'}">${x.accR == null ? '–' : Math.round(x.accR * 100) + '%'}${x.sr ? `<div class="miss">${L('{n}× geen reactie', { n: x.sr })}</div>` : ''}</td><td class="r num">${x.accT ? dur(x.accT) : '–'}</td><td class="r num">${x.iss || '–'}</td><td class="r num">${x.r.rating_count ? (x.r.rating_sum / x.r.rating_count).toFixed(1) + '★ (' + x.r.rating_count + ')' : '–'}</td><td class="r num">${isShop(x.r.kind) ? '–' : x.r.riders || '<span class="miss">0</span>'}</td><td class="num">${money(x.omzet)}<span class="bar-in" style="width:${Math.round(x.omzet / maxO * 60)}px"></span></td><td class="num"><b>${money(x.com)}</b> <span style="color:var(--faint);font-size:12px">${gTxt(x.r)}</span></td></tr>`; }).join('') +
    `</tbody><tfoot><tr><td><b>${L('Totaal')}</b></td><td></td><td class="r num"><b>${tot.n}</b></td><td class="r num"><b>${tot.del}</b></td><td></td><td></td><td></td><td></td><td></td><td class="num"><b>${money(tot.omzet)}</b></td><td class="num"><b>${money(tot.com)}</b></td></tr></tfoot>`;
}
const goRest = el => { const x = restRows[+el.dataset.i]; if (x) setFilter({ r: x.r.id, from: x.s, to: x.e, label: $('rest-sub').textContent }); };
$('rest-t').onclick = e => { const tr = e.target.closest('tr[data-i]'); if (tr) goRest(tr); };
$('rest-t').onkeydown = e => { const tr = e.target.closest('tr[data-i]'); if (tr && e.key === 'Enter') goRest(tr); };

/* zaak open/dicht nu (zelfde regels als de app) */
function zaakNu(r, t) {
  if (!r.visible) return ['grey', L('Verborgen')];
  if (r.pausa_hasta && ts(r.pausa_hasta) > t) return ['amber', L('Pauze')];
  if (!r.open) return ['grey', L('Dicht')];
  const dc = new Date(t + CO), ymd = dc.toISOString().slice(0, 10);
  if (!r.horario) return (r.cerrado_dias || []).includes(ymd) ? ['grey', L('Vandaag dicht')] : ['green', L('Open')];
  /* horario: per dag null of tijden per twee (meerdere diensten); sluiten <= openen = loopt door na middernacht */
  const hm = s => { const p = String(s).split(':'); return +p[0] * 60 + (+p[1] || 0); }, m = dc.getUTCHours() * 60 + dc.getUTCMinutes();
  const prev = new Date(dc.getTime() - 86400000), dichtOp = d => (r.cerrado_dias || []).includes(d.toISOString().slice(0, 10));
  const inDag = (d, gisteren) => { for (let i = 0; d && i + 1 < d.length; i += 2) { const a = hm(d[i]), c = hm(d[i + 1]);
    if (c > a ? !gisteren && m >= a && m < c : gisteren ? m < c : m >= a) return true; } return false; };
  if ((!dichtOp(dc) && inDag(r.horario[dc.getUTCDay()], false)) || (!dichtOp(prev) && inDag(r.horario[prev.getUTCDay()], true))) return ['green', L('Open')];
  return (r.cerrado_dias || []).includes(ymd) ? ['grey', L('Vandaag dicht')] : ['grey', L('Buiten openingstijd')];
}
const chipZ = s => `<span class="chip" style="background:${s[0] === 'green' ? 'var(--good-soft)' : s[0] === 'amber' ? 'var(--amber-soft)' : 'var(--neutral-soft)'};color:${s[0] === 'green' ? 'var(--good)' : s[0] === 'amber' ? 'var(--warn)' : 'var(--muted)'}">${s[1]}</span>`;

/* ---------- alle bestellingen ---------- */
const fSt = $('f-st'), fR = $('f-r'), fQ = $('f-q');
fSt.innerHTML = '<option value="">' + L('Alle statussen') + '</option><option value="_open">' + L('Alleen open') + '</option>' + Object.keys(ST).map(k => `<option value="${k}">${ST[k].l}</option>`).join('');
function fillRestSelect() { const v = fR.value; fR.innerHTML = '<option value="">' + L('Alle zaken') + '</option>' + RESTS.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join(''); fR.value = v; }
function setFilter(p) {
  filt = Object.assign({ q: '', st: '', r: '', from: null, to: null, label: '', stuck: false }, p);
  fQ.value = filt.q; fSt.value = filt.st; fR.value = filt.r; shown = 25; renderAll();
  $('all').scrollIntoView({ behavior: 'smooth' });
}
fQ.oninput = () => { filt.q = fQ.value; shown = 25; renderAll(); };
fSt.onchange = () => { filt.st = fSt.value; shown = 25; renderAll(); };
fR.onchange = () => { filt.r = fR.value; shown = 25; renderAll(); };
$('more').onclick = () => { shown += 50; renderAll(); };
function renderAll() {
  const q = filt.q.trim().toLowerCase();
  let os = OS();
  if (filt.from != null) os = os.filter(o => o.created >= filt.from && o.created < filt.to);
  if (filt.st === '_open') os = os.filter(o => OPEN.includes(o.status)); else if (filt.st) os = os.filter(o => o.status === filt.st);
  if (filt.r) os = os.filter(o => o.rest === filt.r);
  if (filt.stuck) os = os.filter(o => OPEN.includes(o.status) && level(o) === 'bad');
  if (q) os = os.filter(o => (`#${o.id} ${o.id} ${o.cust} ${rName(o.rest)} ${o.barrio}`).toLowerCase().includes(q));
  os = os.slice().reverse();
  const chips = [];
  if (filt.label) chips.push(['label', filt.label]);
  if (filt.stuck) chips.push(['stuck', L('Alleen wat hangt')]);
  $('f-chips').innerHTML = chips.map(c => `<button class="fchip" data-c="${c[0]}">${esc(c[1])} ✕</button>`).join('');
  $('f-chips').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; if (b.dataset.c === 'label') { filt.from = filt.to = null; filt.label = ''; } else filt.stuck = false; renderAll(); };
  $('all-sub').textContent = L('{n} bestellingen · omzet {o} · commissie {c}', { n: os.length.toLocaleString(LOC()), o: money(os.filter(o => o.status === 'entregado').reduce((s, o) => s + o.total, 0)), c: money(os.reduce((s, o) => s + com(o), 0)) });
  $('all-t').innerHTML = `<thead><tr>${TH(['#', 'Wanneer', 'Zaak', 'Klant', 'Status', '>Totaal', 'Betaling', '>Beoordeling'])}</tr></thead><tbody>` +
    os.slice(0, shown).map(o => { const lv = OPEN.includes(o.status) ? level(o) : ''; return `<tr class="click" tabindex="0" data-id="${o.id}"><td class="num"><b>${o.id}</b></td><td class="num">${fmtD(o.created, { day: 'numeric', month: 'short' })} ${fmtT(o.created)}</td><td>${esc(rName(o.rest))}</td><td>${esc(o.cust)} <span style="color:var(--faint)">· ${o.mode === 'recoger' ? L('ophalen') : esc(o.barrio || L('bezorgen'))}</span></td><td>${chip(o.status)}${lv === 'bad' ? ' <span class="flag">⚠ ' + L('hangt') + '</span>' : ''}${o.issue ? ' <span class="flag w">' + L('klacht') + '</span>' : ''}${o.sched ? ' <span class="flag w">' + L('gepland') + '</span>' : ''}</td><td class="r num">${money(o.total)}</td><td>${esc(o.pay)}${o.payOk === false ? ' <span class="flag">' + L('niet binnen') + '</span>' : ''}</td><td class="r">${o.rating ? '★'.repeat(o.rating) : '–'}</td></tr>`; }).join('') + '</tbody>';
  if (!os.length) $('all-t').innerHTML += '<tbody><tr><td colspan="8" class="empty">' + L('Geen bestellingen met deze filters.') + '</td></tr></tbody>';
  $('more').hidden = os.length <= shown;
}
$('all-t').onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) openOrder(+tr.dataset.id); };
$('all-t').onkeydown = e => { const tr = e.target.closest('tr[data-id]'); if (tr && e.key === 'Enter') openOrder(+tr.dataset.id); };

function renderDom() {
  $('dom').innerHTML = [[DOM.total || 0, L('bezorgers geregistreerd')], [DOM.bolsa || 0, L('staan in de bolsa')], [DOM.nuevos_7d || 0, L('nieuw deze week')]].map(x => `<div><b class="num">${x[0]}</b><span>${x[1]}</span></div>`).join('');
}

/* ---------- lade (details) ---------- */
const drawer = $('drawer'), scrim = $('scrim');
let cur = null, lastFocus = null;
function openDrawer(html, keep) { if (!keep) lastFocus = document.activeElement; drawer.innerHTML = TX('<button class="x" id="dx" aria-label="' + L('Sluiten') + '">✕</button>' + html); drawer.hidden = false; scrim.hidden = false; if (!keep) $('dx').focus(); }
function closeDrawer() { drawer.hidden = true; scrim.hidden = true; cur = null; if (lastFocus) lastFocus.focus(); }
scrim.onclick = closeDrawer;
drawer.addEventListener('click', e => { if (e.target.id === 'dx') closeDrawer(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !drawer.hidden) closeDrawer(); });

function openOrder(id, keep) {
  const o = BYID[id]; if (!o) return; cur = { k: 'o', id };
  const t = now(), r = REST[o.rest] || {};
  const steps = [['{{Bestelling geplaatst}}', o.created, '{{Klant}}'], ['{{Zaak heeft hem gezien}}', o.seen, '{{Zaak}}'], ['{{Zaak accepteert}}', o.accepted, '{{Zaak}}'], ['{{Klaar (Listo)}}', o.ready, '{{Zaak}}']];
  if (o.mode === 'domicilio') steps.push(['{{Opgehaald door bezorger}}', o.picked, o.rider ? '{{Bezorger van de zaak}}: ' + o.rider : '{{Bezorger van de zaak}}']);
  steps.push([o.mode === 'domicilio' ? '{{Bezorgd bij klant}}' : '{{Opgehaald door klant}}', o.delivered, o.by === 'auto' ? '{{Automatisch gesloten}}' : o.by === 'cliente' ? '{{Klant}}: “Ya lo recibí”' : o.by ? '{{Met pincode}} (' + o.by + ')' : '']);
  const closedBad = ['rechazado', 'cancelado', 'sin_respuesta', 'no_entregado'].includes(o.status);
  let tl = '', prev = null, firstOpen = true;
  for (const [l, tsx, who] of steps) {
    if (tsx) { tl += `<li class="done"><i></i><div><b>${l}</b><div class="when">${esc(who)}</div></div><div class="r"><span class="when num">${fmtT(tsx)}</span>${prev ? `<div class="dur num">+${dur(tsx - prev)}</div>` : ''}</div></li>`; prev = tsx; }
    else if (l === '{{Zaak heeft hem gezien}}') continue;
    else if (closedBad) { tl += `<li class="bad"><i></i><div><b>${ST[o.status].l}</b><div class="when">${esc(o.reason || '')}</div></div><div class="r"><span class="when num">${o.closed ? fmtT(o.closed) : ''}</span>${prev && o.closed ? `<div class="dur num">+${dur(o.closed - prev)}</div>` : ''}</div></li>`; break; }
    else if (firstOpen && OPEN.includes(o.status)) { tl += `<li class="now"><i></i><div><b>${l}</b><div class="when">{{wacht al}} ${dur(t - (prev || o.created))}</div></div><div></div></li>`; firstOpen = false; }
    else tl += `<li><i></i><div><span style="color:var(--faint)">${l}</span></div><div></div></li>`;
  }
  const st = OPEN.includes(o.status) ? stuck(o) : [];
  const notes = st.map(x => `<div class="note ${x[0]}">${x[0] === 'bad' ? '⚠ ' : ''}${esc(x[1])}</div>`).join('') +
    (o.issue ? `<div class="note ${o.issueDone ? 'ok' : 'warn'}">{{Klacht}} “${esc(o.issue)}”${o.issueAt ? ' {{gemeld}} ' + fmtD(o.issueAt) + ' ' + fmtT(o.issueAt) : ''}. ${o.issueDone ? '{{Opgelost door de zaak om}} ' + fmtT(o.issueDone) + '.' : '{{Nog niet opgelost.}}'}</div>` : '') +
    (o.status === 'entregado' && o.by === 'auto' ? '<div class="note warn">{{Niemand bevestigde de aflevering; de bestelling werd automatisch gesloten.}}</div>' : '');
  const c = com(o);
  openDrawer(`<div class="d-h"><span class="sub">{{Bestelling}} #${o.id} · ${fmtD(o.created, { weekday: 'long', day: 'numeric', month: 'long' })}</span><h2>${esc(r.name || o.rest)}</h2><div>${chip(o.status)} ${o.sched ? `<span class="chip" style="background:var(--purple-soft);color:var(--purple)">{{Gepland}} ${fmtD(o.sched, { weekday: 'short' })} ${fmtT(o.sched)}</span>` : ''}</div></div>
    ${notes}
    <div class="d-sec"><h3>{{Verloop}}</h3><ol class="tl">${tl}</ol></div>
    <div class="d-sec"><h3>{{Bestelling}}</h3><div class="items">${o.items.map(i => `<div><span class="num">${i.q}×</span><span>${esc(i.n)}</span><span class="num">${money(i.q * i.p)}</span></div>`).join('')}
      ${o.fee ? `<div style="color:var(--muted)"><span>{{Bezorgkosten}}</span><span class="num">${money(o.fee)}</span></div>` : ''}
      ${o.disc ? `<div style="color:var(--good)"><span>{{Korting}}</span><span class="num">−${money(o.disc)}</span></div>` : ''}
      <div class="tot"><span>{{Totaal}}</span><span class="num">${money(o.total)}</span></div></div></div>
    <div class="d-sec"><h3>{{Gegevens}}</h3><dl class="kv">
      <dt>{{Klant}}</dt><dd>${esc(o.cust)}</dd>
      <dt>{{Levering}}</dt><dd>${o.mode === 'recoger' ? '{{Zelf ophalen}}' : '{{Bezorgen}}' + (o.barrio ? ' · ' + esc(o.barrio) : '')}</dd>
      <dt>{{Betaling}}</dt><dd>${esc(o.pay)}${o.pay !== 'Efectivo' ? (o.payOk === false ? ' · <span style="color:var(--bad)">{{niet binnen}}</span>' : o.payOk ? ' · {{ontvangen}}' : ' · {{nog niet bevestigd}}') : ''}</dd>
      ${o.mode === 'domicilio' ? `<dt>{{Bezorger}}</dt><dd>${o.rider ? esc(o.rider) + ' <span style="color:var(--faint)">{{(gekozen door de zaak)}}</span>' : '<span style="color:var(--faint)">{{nog niet gekozen door de zaak}}</span>'}</dd>` : ''}
      <dt>{{Beloofde tijd}}</dt><dd>${o.accepted ? o.eta + ' min' : '–'}</dd>
      ${o.rating ? `<dt>{{Beoordeling}}</dt><dd>${'★'.repeat(o.rating)}</dd>` : ''}
    </dl></div>
    <div class="d-sec"><h3>{{Onze commissie}}</h3><dl class="kv">
      <dt>{{Producten}}</dt><dd class="num">${money(o.sub - o.disc)}</dd>
      <dt>{{Percentage}}</dt><dd class="num">${r.pct ? r.pct.toLocaleString(LOC()) + '%' : '0%'}${r.gratisTot && o.created < r.gratisTot ? ' ({{gratis periode}})' : ''}</dd>
      <dt><b>{{Commissie}}</b></dt><dd class="num"><b>${o.status === 'entregado' ? money(c) : OPEN.includes(o.status) ? '{{telt pas bij aflevering}}' : '{{$0 (niet afgeleverd)}}'}</b></dd>
    </dl></div>
    <div class="acts"><button class="sbtn" data-z="${esc(o.rest)}">{{Zaak bekijken}}</button></div>`, keep);
  drawer.querySelector('[data-z]').onclick = e => openZaak(e.currentTarget.dataset.z);
}

/* ---------- ZAKEN ---------- */
let zf = '';
async function loadZaken(force) {
  if (LIST && !force) return;
  const [l, s] = await Promise.all([rpc('admin_list'), rpc('admin_settings').catch(() => ({}))]);
  LIST = l || []; SET = s || {};
}
// Wat een zaak nog mist: [sleutel, label, test]. Filter «Mist nog» en kolom gebruiken dezelfde lijst.
const MIST = [
  ['menu', '{{menu}}', (r, f, shop) => !shop && (r.n_platos ?? r.dishes ?? 0) < 3],
  ['img', '{{omslagfoto}}', (r, f) => !f.img],
  ['logo', '{{logo}}', (r, f) => !f.logo],
  ['horario', '{{openingstijden}}', (r, f) => !f.horario],
  ['loc', '{{locatie}}', (r, f) => !f.loc],
  ['pago', '{{Nequi of Bre-B}}', (r, f) => !((f.nequi && (!f.pagos || f.pagos.includes('nequi'))) || (f.llave && f.pagos && f.pagos.includes('llave')))],
  ['push', '{{meldingen}}', (r, f) => !f.push],
  ['riders', '{{eigen bezorgers}}', (r, f, shop) => !shop && !f.riders],
];
const mistK = r => { const f = r.falta || {}, shop = isShop(r.kind); return MIST.filter(x => x[2](r, f, shop)).map(x => x[0]); };
const mist = r => mistK(r).map(k => { const x = MIST.find(y => y[0] === k); return k === 'menu' ? x[1] + ' (' + (r.n_platos ?? r.dishes ?? 0) + ' {{gerechten}})' : x[1]; });
let zm = '';
function renderZaken() {
  if (!LIST) { $('z-t').innerHTML = TX('<tbody><tr><td class="empty">{{Laden…}}</td></tr></tbody>'); return; }
  const t = now(), ZL = LIST.filter(r => !town() || r.town === town());
  const rev = ZL.filter(r => !r.visible), act = ZL.filter(r => r.visible);
  const gr = act.filter(r => r.gratis_hasta && ts(r.gratis_hasta + 'T23:59:59-05:00') > t);
  $('tb-zaken').hidden = !rev.length; $('tb-zaken').textContent = rev.length;
  $('z-kpis').innerHTML = [
    ['{{Zaken}}', ZL.length, `${act.length} {{actief}} · ${rev.length} {{niet zichtbaar}}`],
    ['{{Wacht op goedkeuring}}', rev.length, rev.length ? '{{Klik om ze te zien}}' : '{{Niemand wacht}}', rev.length ? 'alert' : '', 'rev'],
    ['{{Mist nog iets}}', act.filter(r => mist(r).length).length, '{{actief maar niet compleet}}', '', 'mis'],
    ['{{Gratis periode}}', gr.length, '{{zaken zonder commissie nu}}'],
  ].map(x => `<${x[4] ? 'button' : 'div'} class="kpi ${x[3] || ''}" ${x[4] ? `data-zf="${x[4]}"` : ''}><span class="lab">${x[0]}</span><span class="val num">${x[1]}</span><span class="foot">${x[2]}</span></${x[4] ? 'button' : 'div'}>`).join('');
  const S = SET || {};
  $('z-set').innerHTML = `<div><b>{{Nieuwe zaken}}</b><p>${S.auto_visible ? '{{Nieuwe zaken zijn meteen zichtbaar.}}' : '{{Nieuwe zaken wachten tot jij ze goedkeurt.}}'}</p><div><button class="sbtn ${S.auto_visible ? '' : 'p'}" id="s-auto">${S.auto_visible ? '{{Zet op: zelf goedkeuren}}' : '{{Zet op: automatisch}}'}</button></div></div>
    <div><b>{{Gratis periode}}</b><p>{{Elke zaak: 3 maanden zonder commissie vanaf aanmelden. Je kunt het voor iedereen verlengen.}}</p><div><button class="sbtn" id="s-gratis">{{Alle zaken verlengen…}}</button></div></div>
    <div><b>{{Klanten met bevestigd nummer}}</b><p>${'need_phone' in S ? (S.need_phone ? '{{Alleen klanten met bevestigd nummer kunnen bestellen.}}' : '{{Iedereen kan bestellen.}}') + (S.codigos_30d != null ? ` ${S.codigos_30d} {{codes in 30 dagen}}${S.codigos_fallidos_30d ? ', ' + S.codigos_fallidos_30d + ' {{mislukt}}' : ''}.` : '') : '{{Niet beschikbaar.}}'}</p>${'need_phone' in S ? `<div><button class="sbtn" id="s-need">${S.need_phone ? '{{Zet uit}}' : '{{Zet aan}}'}</button></div>` : ''}</div>`;
  TXel($('z-set'));
  $('s-auto').onclick = () => act1('admin_set_auto', { p_on: !S.auto_visible }, S.auto_visible ? '{{Nieuwe zaken wachten nu op jou}}' : '{{Nieuwe zaken zijn nu meteen zichtbaar}}');
  $('s-gratis').onclick = () => gratisDlg(null);
  if ($('s-need')) $('s-need').onclick = () => act1('admin_set_need_phone', { p_on: !S.need_phone }, '{{Opgeslagen}}');
  const q = ($('z-q').value || '').toLowerCase().trim(), qd = q.replace(/\D/g, '');
  let rows = ZL.filter(r => !q || String(r.name).toLowerCase().includes(q) || String(r.town || '').toLowerCase().includes(q) || (qd && String(r.phone || '').includes(qd)));
  if (zf === 'rev') rows = rows.filter(r => !r.visible); if (zf === 'act') rows = rows.filter(r => r.visible); if (zf === 'mis') rows = rows.filter(r => r.visible && mist(r).length);
  if (zm) rows = rows.filter(r => mistK(r).includes(zm));
  const ms = $('z-mis'); ms.innerHTML = TX(`<option value="">{{Mist nog: alles}}</option>` + MIST.map(x => `<option value="${x[0]}" ${x[0] === zm ? 'selected' : ''}>{{Mist}} ${x[1]} (${ZL.filter(r => mistK(r).includes(x[0])).length})</option>`).join(''));
  rows.sort((a, b) => (a.visible - b.visible) || ts(b.created_at) - ts(a.created_at));
  $('z-sub').textContent = rows.length + ' ' + L('getoond');
  $('z-t').innerHTML = `<thead><tr><th>{{Zaak}}</th><th>{{Soort}}</th><th>{{Sinds}}</th><th class="r">{{Gerechten}}</th><th class="r">{{Bestellingen}}</th><th>{{Mist nog}}</th><th>{{Commissie}}</th><th>{{WhatsApp}}</th><th></th></tr></thead><tbody>` +
    rows.map(r => { const m = mist(r), gd = r.gratis_hasta ? ts(r.gratis_hasta + 'T23:59:59-05:00') : 0; return `<tr class="${r.visible ? '' : 'off'}" data-id="${esc(r.id)}"><td class="click"><b>${esc(r.name)}</b> <button class="linkbtn" data-nm="${esc(r.id)}" title="{{Naam wijzigen}}" aria-label="{{Naam wijzigen}}">✎</button><div style="font-size:12px;color:var(--muted)">${esc(r.town || '')}${r.visible ? '' : ' · <b style="color:var(--warn)">{{wacht op goedkeuring}}</b>'}</div></td>
      <td><select class="sbtn" data-kind="${esc(r.id)}" aria-label="{{Soort zaak}}">${KINDS.map(k => `<option value="${k[0]}" ${k[0] === (r.kind || 'restaurante') ? 'selected' : ''}>${k[1]}</option>`).join('')}</select></td>
      <td class="num">${fmtD(ts(r.created_at), { day: 'numeric', month: 'short' })}</td><td class="r num">${isShop(r.kind) ? '–' : r.dishes}</td><td class="r num">${r.pedidos} <span style="color:var(--faint)">(${r.entregados} {{afgeleverd}})</span></td>
      <td class="wrapc">${m.length ? `<span class="miss">${esc(m.join(', '))}</span>` : '<span class="flag g">✓ {{compleet}}</span>'}</td>
      <td>${gd ? (gd > t ? `{{gratis t/m}} ${fmtD(gd, { day: 'numeric', month: 'short', year: 'numeric' })}` : '<span class="miss">{{gratis periode voorbij}}</span>') : '–'} <button class="sbtn" data-gr="${esc(r.id)}">{{Verlengen}}</button></td>
      <td>${r.phone ? `<a href="${wa(r.phone)}" target="_blank" rel="noopener">${phoneFmt(r.phone)}</a>` : '–'}</td>
      <td style="white-space:nowrap"><button class="sbtn ${r.visible ? '' : 'p'}" data-vis="${esc(r.id)}">${r.visible ? '{{Verbergen}}' : '{{Goedkeuren}}'}</button> <button class="sbtn del" data-del="${esc(r.id)}" title="{{Verwijderen}}" aria-label="{{Verwijderen}}">🗑</button></td></tr>`; }).join('') + '</tbody>';
  if (!rows.length) $('z-t').innerHTML += '<tbody><tr><td colspan="9" class="empty">{{Geen zaken met dit filter.}}</td></tr></tbody>';
  TXel($('z-kpis')); TXel($('z-t'));
}
$('z-q').oninput = renderZaken;
$('z-mis').onchange = e => { zm = e.target.value; renderZaken(); };
segs('z-f', v => { zf = v; renderZaken(); });
$('z-kpis').onclick = e => { const b = e.target.closest('[data-zf]'); if (!b) return; zf = b.dataset.zf; [...$('z-f').children].forEach(x => x.setAttribute('aria-pressed', x.dataset.v === zf)); renderZaken(); };
$('z-t').addEventListener('click', async e => {
  const v = e.target.closest('[data-vis]'), g = e.target.closest('[data-gr]'), row = e.target.closest('td.click');
  const del = e.target.closest('[data-del]');
  if (del) { e.stopPropagation(); const r = LIST.find(x => x.id === del.dataset.del);
    const msg = L('{n} verwijderen? Dit kan niet ongedaan worden gemaakt. Het menu en de foto\'s worden gewist', { n: r.name }) + (r.pedidos ? ', ' + L('en ook {p} bestellingen (ook uit de geschiedenis van klanten)', { p: r.pedidos }) : '') + '. ' + L('Wil je hem alleen niet tonen? Gebruik dan Verbergen.');
    if (!window.confirm(msg)) return;
    del.disabled = true;
    try { await borrar('negocio', r.id); LIST = LIST.filter(x => x.id !== r.id); toast(r.name + ' ' + L('is verwijderd')); renderZaken(); loadOp().then(renderOp).catch(() => {}); } catch (er) { del.disabled = false; toast(errTxt(er)); }
    return; }
  const nm = e.target.closest('[data-nm]');
  if (nm) { e.stopPropagation(); const r = LIST.find(x => x.id === nm.dataset.nm); const n = (window.prompt(L('Nieuwe naam voor de zaak'), r.name) || '').trim();
    if (!n || n === r.name) return;
    try { await rpc('admin_set_name', { p_id: r.id, p_name: n }); r.name = n; toast(L('Naam gewijzigd') + ': ' + n); renderZaken(); } catch (er) { toast(errTxt(er)); }
    return; }
  if (v) { const r = LIST.find(x => x.id === v.dataset.vis); v.disabled = true;
    try { await rpc('admin_set_visible', { p_id: r.id, p_visible: !r.visible }); r.visible = !r.visible; toast(r.visible ? r.name + ' {{goedgekeurd: nu zichtbaar}}' : r.name + ' {{is verborgen}}'); renderZaken(); if (r.visible) zaakActief(r); } catch (er) { v.disabled = false; toast(errTxt(er)); } }
  else if (g) gratisDlg(g.dataset.gr);
  else if (row) openZaak(row.parentNode.dataset.id);
});
$('z-t').addEventListener('change', async e => {
  const s = e.target.closest('[data-kind]'); if (!s) return; const r = LIST.find(x => x.id === s.dataset.kind);
  try { await rpc('admin_set_kind', { p_id: r.id, p_kind: s.value }); r.kind = s.value; toast(r.name + ': ' + kindT(s.value)); } catch (er) { s.value = r.kind; toast(errTxt(er)); }
});
async function act1(fn, args, ok) { try { await rpc(fn, args); toast(ok); await loadZaken(true); renderZaken(); } catch (e) { toast(errTxt(e)); } }
function zaakActief(r) {
  if (!r.phone) return;
  openDrawer(`<div class="d-h"><span class="sub">{{Goedgekeurd}}</span><h2>${esc(r.name)}</h2></div><div class="note ok">{{De zaak is nu zichtbaar voor klanten.}}</div>
    <div class="d-sec"><h3>{{Laat het de zaak weten}}</h3><p class="muted">{{Stuur een WhatsApp dat ze actief zijn}}${mist(r).length ? ' {{en wat ze nog kunnen aanvullen}}: ' + esc(mist(r).join(', ')) : ''}.</p>
    <a class="sbtn o" style="display:inline-block;text-decoration:none" target="_blank" rel="noopener" href="${wa(r.phone, '¡Hola! ' + r.name + ' ya está activo en Pido y Ido. Los clientes ya te pueden ver y pedir.' + (mist(r).length ? ' Para que te pidan más, te falta: ' + TX(mist(r).join(', '), 'es') + '.' : '') + '\n\n📣 Imágenes para tu Instagram, tu Facebook y tu estado, y un póster para imprimir: https://pidoyido.co/#/kit/' + r.id)}">{{WhatsApp openen}}</a></div>`);
}
function gratisDlg(id) {
  const r = id ? LIST.find(x => x.id === id) : null;
  openDrawer(`<div class="d-h"><span class="sub">{{Periode zonder commissie}}</span><h2>${r ? esc(r.name) : '{{Alle zaken}}'}</h2></div>
    <p class="muted">${r && r.gratis_hasta ? '{{Nu gratis t/m}} ' + fmtD(ts(r.gratis_hasta + 'T12:00:00-05:00'), { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : '{{Verleng met een aantal maanden of kies een datum.}}'}</p>
    <div class="acts">${[1, 2, 3, 6].map(m => `<button class="sbtn" data-m="${m}">+${m} ${m === 1 ? '{{maand}}' : '{{maanden}}'}</button>`).join('')}</div>
    <div class="d-sec"><h3>{{Of tot een datum}}</h3><div class="acts"><input type="date" id="g-d" class="ta" style="width:auto"><button class="sbtn p" id="g-go">{{Opslaan}}</button></div></div>`);
  const go = async (m, d) => { try { const n = await rpc('admin_gratis', { p_id: id, p_meses: m || null, p_hasta: d || null }); toast(n + ' ' + (n === 1 ? '{{zaak}}' : '{{zaken}}') + ' {{bijgewerkt}}'); closeDrawer(); await loadZaken(true); renderZaken(); } catch (e) { toast(errTxt(e)); } };
  drawer.querySelectorAll('[data-m]').forEach(b => b.onclick = () => go(+b.dataset.m, null));
  $('g-go').onclick = () => { const d = $('g-d').value; if (d) go(null, d); };
}
async function openZaak(id) {
  try { await loadZaken(); } catch (e) {}
  const r = (LIST || []).find(x => x.id === id) || {}, op = REST[id] || {}, t = now();
  const os = orders.filter(o => o.rest === id).slice().reverse();
  const m = r.falta ? mist(r) : [];
  openDrawer(`<div class="d-h"><span class="sub">${esc(kindT(r.kind || op.kind))} · ${esc(r.town || op.town || '')}</span><h2>${esc(r.name || op.name || id)}</h2><div>${op.id ? chipZ(zaakNu(op, t)) : ''}</div></div>
    ${m.length ? `<div class="note warn">{{Mist nog:}} ${esc(m.join(', '))}</div>` : ''}
    <div class="d-sec"><h3>{{Gegevens}}</h3><dl class="kv">
      <dt>{{Aangemeld}}</dt><dd>${r.created_at ? fmtD(ts(r.created_at), { day: 'numeric', month: 'long', year: 'numeric' }) : '–'}</dd>
      <dt>{{WhatsApp}}</dt><dd>${r.phone ? `<a href="${wa(r.phone)}" target="_blank" rel="noopener">${phoneFmt(r.phone)}</a>` : '–'}</dd>
      <dt>{{Adres}}</dt><dd>${esc(r.address || '–')}</dd>
      <dt>{{Gerechten}}</dt><dd>${isShop(r.kind) ? '{{winkel (lijstje)}}' : (r.dishes ?? '–')}</dd>
      <dt>{{Eigen bezorgers}}</dt><dd>${op.riders ?? '–'} <span style="color:var(--faint)">{{(kiest de zaak zelf)}}</span></dd>
      <dt>{{Meldingen telefoon}}</dt><dd>${op.push ? '{{aan}}' : '<span style="color:var(--bad)">{{uit}}</span>'}</dd>
      <dt>{{Beoordeling}}</dt><dd>${op.rating_count ? (op.rating_sum / op.rating_count).toFixed(1) + '★ (' + op.rating_count + ')' : '–'}</dd>
      <dt>{{Laatste bestelling}}</dt><dd>${op.ultimo ? fmtD(ts(op.ultimo)) + ' ' + fmtT(ts(op.ultimo)) : '{{nog nooit}}'}</dd>
    </dl></div>
    <div class="d-sec"><h3>{{Laatste bestellingen}}</h3>${os.slice(0, 12).map(o => `<div class="att" style="margin-bottom:6px"><button data-o="${o.id}"><span class="num" style="font-weight:700">#${o.id}</span><span><div class="t">${fmtD(o.created, { day: 'numeric', month: 'short' })} ${fmtT(o.created)} · ${money(o.total)}</div><div class="s">${esc(o.cust)}</div></span>${chip(o.status)}</button></div>`).join('') || '<div class="empty">{{Nog geen bestellingen.}}</div>'}</div>
    <div class="acts"><button class="sbtn" id="z-all">{{Alle bestellingen van deze zaak}}</button></div>`);
  drawer.querySelectorAll('[data-o]').forEach(b => b.onclick = () => openOrder(+b.dataset.o));
  $('z-all').onclick = () => { closeDrawer(); showTab('op'); setFilter({ r: id }); };
}

/* ---------- KLANTEN ---------- */
let kf = '';
async function loadKlanten(force) { if (CLI && !force) return; CLI = (await rpc('admin_clientes')) || []; }
function renderKlanten() {
  if (!CLI) { $('k-t').innerHTML = TX('<tbody><tr><td class="empty">{{Laden…}}</td></tr></tbody>'); return; }
  const prob = c => (c.cancelados || 0) + (c.no_entregados || 0) + (c.no_pago || 0) + (c.reclamos || 0);
  $('k-kpis').innerHTML = [['{{Klanten}}', CLI.length, '{{met een telefoonnummer}}'], ['{{Komen terug}}', CLI.filter(c => c.pedidos >= 2).length, '{{bestelden 2 keer of vaker}}'], ['{{Met problemen}}', CLI.filter(c => prob(c)).length, '{{geannuleerd, niet betaald of klacht}}'], ['{{Geblokkeerd}}', CLI.filter(c => c.bloqueado).length, '{{kunnen niet bestellen}}']]
    .map(x => `<div class="kpi"><span class="lab">${x[0]}</span><span class="val num">${x[1]}</span><span class="foot">${x[2]}</span></div>`).join('');
  const q = ($('k-q').value || '').toLowerCase().trim(), qd = q.replace(/\D/g, '');
  let rows = CLI.filter(c => !q || (qd && String(c.phone).includes(qd)) || String(c.name || '').toLowerCase().includes(q));
  if (kf === 'prob') rows = rows.filter(prob); if (kf === 'blok') rows = rows.filter(c => c.bloqueado); if (kf === 'terug') rows = rows.filter(c => c.pedidos >= 2);
  $('k-sub').textContent = rows.length + ' ' + L('getoond') + ' · ' + L('eerst wie de meeste problemen gaf');
  $('k-t').innerHTML = `<thead><tr><th>{{Klant}}</th><th>{{Nummer}}</th><th class="r">{{Bestellingen}}</th><th class="r">{{Afgeleverd}}</th><th class="r">{{Geannuleerd}}</th><th class="r">{{Niet afgeleverd}}</th><th class="r">{{Niet betaald}}</th><th class="r">{{Klachten}}</th><th>{{Laatste}}</th><th></th></tr></thead><tbody>` +
    rows.slice(0, 300).map(c => `<tr class="click${c.bloqueado ? ' off' : ''}" tabindex="0" data-p="${esc(c.phone)}"><td><b>${esc(c.name || '{{Zonder naam}}')}</b>${c.bloqueado ? ' <span class="chip" style="background:var(--bad-soft);color:var(--bad)">{{geblokkeerd}}</span>' : ''}</td><td class="num">${phoneFmt(c.phone)} ${c.confirmado ? '<span class="flag g">✓</span>' : ''}</td><td class="r num">${c.pedidos}</td><td class="r num">${c.entregados}</td><td class="r num">${c.cancelados || '–'}</td><td class="r num">${c.no_entregados || '–'}</td><td class="r num" style="color:${c.no_pago ? 'var(--bad)' : 'inherit'}">${c.no_pago || '–'}</td><td class="r num">${c.reclamos || '–'}</td><td class="num">${c.ultimo ? fmtD(ts(c.ultimo), { day: 'numeric', month: 'short' }) : ''}</td><td>›</td></tr>`).join('') + '</tbody>';
  if (!rows.length) $('k-t').innerHTML += `<tbody><tr><td colspan="10" class="empty">${qd.length === 10 ? `{{Geen bestellingen gevonden.}} <button class="sbtn" data-p2="${qd}">{{Toch openen}}</button>` : '{{Geen klanten met dit filter.}}'}</td></tr></tbody>`;
  TXel($('k-kpis')); TXel($('k-t'));
}
$('k-q').oninput = renderKlanten;
segs('k-f', v => { kf = v; renderKlanten(); });
$('k-t').onclick = e => { const tr = e.target.closest('[data-p]') || e.target.closest('[data-p2]'); if (tr) openKlant(tr.dataset.p || tr.dataset.p2); };
$('k-t').onkeydown = e => { const tr = e.target.closest('[data-p]'); if (tr && e.key === 'Enter') openKlant(tr.dataset.p); };
async function openKlant(phone, keep) {
  cur = { k: 'k', id: phone };
  if (!keep) openDrawer('<div class="empty">{{Laden…}}</div>');
  let d; try { d = await rpc('admin_cliente', { p_phone: phone }); } catch (e) { openDrawer(`<div class="note bad">${esc(errTxt(e))}</div>`, true); return; }
  const ps = d.pedidos || [], cnt = f => ps.filter(f).length;
  const names = ps.map(o => o.name).filter((n, i, a) => n && a.indexOf(n) === i);
  openDrawer(`<div class="d-h"><span class="sub">{{Klant}}</span><h2>${esc(names[0] || '{{Klant}}')}</h2><div><a href="${wa(d.phone)}" target="_blank" rel="noopener">${phoneFmt(d.phone)}</a> · ${d.cuenta && d.cuenta.desde ? '✓ {{nummer bevestigd sinds}} ' + fmtD(ts(d.cuenta.desde), { day: 'numeric', month: 'short', year: 'numeric' }) : '{{nummer niet bevestigd}}'}</div>${names.length > 1 ? `<div class="sub">{{Ook gebruikt:}} ${esc(names.slice(1).join(', '))}</div>` : ''}</div>
    ${d.bloqueo ? `<div class="note bad"><b>{{Geblokkeerd}}</b> {{sinds}} ${fmtD(ts(d.bloqueo.at), { day: 'numeric', month: 'short' })}${d.bloqueo.reason ? ': ' + esc(d.bloqueo.reason) : ''}. {{Kan niet bestellen.}}</div>` : ''}
    <div class="speed">${[[ps.length, '{{bestellingen}}'], [cnt(o => o.status === 'entregado'), '{{afgeleverd}}'], [cnt(o => o.status === 'cancelado'), '{{geannuleerd}}'], [cnt(o => o.no_pago), '{{niet betaald}}'], [cnt(o => o.status === 'no_entregado' && !/^Tuvimos que cancelarlo/.test(o.reason || '')), '{{niet afgeleverd}}'], [cnt(o => o.issue), '{{klachten}}']].map(x => `<div><b class="num">${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
    <div class="d-sec"><h3>${d.bloqueo ? '{{Deblokkeren}}' : '{{Blokkeren}}'}</h3>${d.bloqueo ? '' : '<input class="ta" id="b-why" maxlength="120" placeholder="{{Reden (bijv. betaalde 2 keer niet)}}">'}<div class="acts"><button class="sbtn ${d.bloqueo ? 'p' : 'o'}" id="b-go">${d.bloqueo ? '{{Deblokkeren}}' : '{{Dit nummer blokkeren}}'}</button></div></div>
    <div class="d-sec"><h3>{{Bestellingen}}</h3>${ps.map(o => `<div class="att" style="margin-bottom:6px"><button ${BYID[o.id] ? `data-o="${o.id}"` : 'disabled'}><span class="num" style="font-weight:700">#${o.id}</span><span><div class="t">${esc(o.rest || '')} · ${money(o.total)}</div><div class="s">${fmtD(ts(o.at), { day: 'numeric', month: 'short' })} ${fmtT(ts(o.at))} · ${esc(PAY[o.pay] || o.pay || '')}${o.no_pago ? ' · <b style="color:var(--bad)">{{niet betaald}}</b>' : ''}${o.issue ? ' · {{klacht}}: ' + esc(o.issue) : ''}${o.address ? ' · ' + esc(o.address) : ''}</div></span>${chip(o.status)}</button></div>`).join('') || '<div class="empty">{{Geen bestellingen.}}</div>'}</div>`, keep);
  drawer.querySelectorAll('[data-o]').forEach(b => b.onclick = () => openOrder(+b.dataset.o));
  $('b-go').onclick = async () => { const on = !d.bloqueo, why = on ? ($('b-why').value || '').trim() : '';
    try { await rpc('admin_block', { p_phone: d.phone, p_on: on, p_reason: why }); toast(on ? '{{Nummer geblokkeerd}}' : '{{Nummer gedeblokkeerd}}'); CLI = null; openKlant(phone, true); loadKlanten().then(renderKlanten).catch(() => {}); } catch (e) { toast(errTxt(e)); } };
}

/* ---------- BETALINGEN ---------- */
async function loadFact(force) { if (FACT && !force) return; FACT = (await rpc('admin_facturas')) || []; }
function renderFact() {
  if (!FACT) { $('b-t').innerHTML = TX('<tbody><tr><td class="empty">{{Laden…}}</td></tr></tbody>'); return; }
  const MT = { nequi: 'Nequi', banco: '{{Overboeking}}', breb: 'Bre-B', otro: '{{Anders}}' };
  const E = { enviado: ['var(--amber-soft)', 'var(--warn)', '{{Te controleren}}'], pagado: ['var(--good-soft)', 'var(--good)', '{{Betaald}}'], no_llego: ['var(--bad-soft)', 'var(--bad)', '{{Niet aangekomen}}'] };
  const open = FACT.filter(x => x.estado === 'enviado').length;
  $('tb-bet').hidden = !open; $('tb-bet').textContent = open;
  $('b-t').innerHTML = FACT.length ? `<thead><tr><th>{{Zaak}}</th><th>{{Maand}}</th><th class="r">{{Bedrag}}</th><th>{{Hoe}}</th><th>{{Referentie}}</th><th>{{Status}}</th><th></th></tr></thead><tbody>` +
    FACT.map(x => { const e = E[x.estado] || ['var(--neutral-soft)', 'var(--muted)', x.estado]; return `<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.mes)}</td><td class="r num">${money(x.monto)}</td><td>${esc(MT[x.metodo] || x.metodo || '')}</td><td>${esc(x.referencia || '')}</td><td><span class="chip" style="background:${e[0]};color:${e[1]}">${e[2]}</span></td><td>${x.estado === 'enviado' ? `<button class="sbtn p" data-f="pagado" data-r="${esc(x.rest_id)}" data-m="${esc(x.mes)}">{{Is binnen}}</button> <button class="sbtn" data-f="no_llego" data-r="${esc(x.rest_id)}" data-m="${esc(x.mes)}">{{Niet binnen}}</button>` : ''}</td></tr>`; }).join('') + '</tbody>'
    : '<tbody><tr><td class="empty">{{Nog geen zaak heeft een betaling gemeld. Alle zaken zitten nog in hun gratis periode.}}</td></tr></tbody>';
  TXel($('b-t'));
}
// Zaken in hun gratis periode: wat ze met 5% zouden betalen, per maand. Te betalen blijft $0.
const PCT_LATER = 5;
const gratisEind = r => r.gratis_hasta ? ts(r.gratis_hasta + 'T00:00:00-05:00') + D : (r.created_at ? (d => { d.setMonth(d.getMonth() + 3); return d.getTime(); })(new Date(r.created_at)) : 0);
const ymCo = t => new Date(t - 5 * 36e5).toISOString().slice(0, 7);
function renderGratis() {
  const t = now(), nowYm = ymCo(t);
  const rs = RESTS.filter(r => gratisEind(r) > t && (!town() || r.town === town())).sort((a, b) => a.name.localeCompare(b.name));
  const rows = []; let totW = 0, totN = 0, totB = 0;
  rs.forEach(r => {
    const os = orders.filter(o => o.rest === r.id && o.status === 'entregado'), by = {};
    os.forEach(o => { const k = ymCo(o.created); (by[k] = by[k] || { n: 0, b: 0 }); by[k].n++; by[k].b += Math.max(0, o.sub - o.disc); });
    if (!by[nowYm]) by[nowYm] = { n: 0, b: 0 };
    Object.keys(by).sort().reverse().forEach(k => { const x = by[k], w = x.b * PCT_LATER / 100; totW += w; totN += x.n; totB += x.b;
      rows.push(`<tr><td><b>${esc(r.name)}</b></td><td>${fmtD(Date.parse(k + '-15T12:00:00Z'), { month: 'long', year: 'numeric' })}</td><td class="r num">${x.n}</td><td class="r num">${money(x.b)}</td><td class="r num" style="color:var(--muted)">${money(w)}</td><td class="r num"><b>$0</b></td><td>{{gratis t/m}} ${fmtD(gratisEind(r) - (r.gratis_hasta ? D : 0), { day: 'numeric', month: 'short', year: 'numeric' })}</td></tr>`); });
  });
  $('b-g').innerHTML = rs.length ? `<thead><tr><th>{{Zaak}}</th><th>{{Maand}}</th><th class="r">{{Bezorgd}}</th><th class="r">{{Verkocht}}</th><th class="r">{{Zou zijn (5%)}}</th><th class="r">{{Te betalen}}</th><th>{{Gratis periode}}</th></tr></thead><tbody>` + rows.join('') +
    `<tr style="border-top:2px solid var(--line)"><td><b>{{Totaal}}</b></td><td></td><td class="r num"><b>${totN}</b></td><td class="r num"><b>${money(totB)}</b></td><td class="r num" style="color:var(--muted)"><b>${money(totW)}</b></td><td class="r num"><b>$0</b></td><td></td></tr></tbody>`
    : '<tbody><tr><td class="empty">{{Geen zaken meer in de gratis periode.}}</td></tr></tbody>';
  TXel($('b-g'));
}
$('b-t').onclick = async e => { const b = e.target.closest('[data-f]'); if (!b) return; b.disabled = true;
  try { await rpc('admin_factura_set', { p_rest: b.dataset.r, p_mes: b.dataset.m, p_estado: b.dataset.f }); toast(b.dataset.f === 'pagado' ? '{{Gemarkeerd als betaald}}' : '{{Gemarkeerd: niet aangekomen}}'); await loadFact(true); renderFact(); } catch (er) { b.disabled = false; toast(errTxt(er)); } };

/* ---------- bezorgers (043-admin-domiciliarios.sql): alleen ter informatie ---------- */
let df = '';
async function loadDomis(force) { if (DOMS && !force) return; DOMS = (await rpc('admin_domiciliarios')) || []; }
const MODAL = { completo: '{{Fulltime}}', horas: '{{Per uur}}' };
function renderDomis() {
  if (!DOMS) { $('d-t').innerHTML = TX('<tbody><tr><td class="empty">{{Laden…}}</td></tr></tbody>'); return; }
  const wk = now() - 7 * 864e5;
  $('d-kpis').innerHTML = [['{{Bezorgers}}', DOMS.length, '{{geregistreerd}}'], ['{{In de bolsa}}', DOMS.filter(d => d.bolsa).length, '{{zichtbaar voor zaken}}'], ['{{Bij een zaak}}', DOMS.filter(d => (d.negocios || []).length).length, '{{bewaard door minstens 1 zaak}}'], ['{{Nieuw}}', DOMS.filter(d => ts(d.created_at) >= wk).length, '{{deze week}}']]
    .map(x => `<div class="kpi"><span class="lab">${x[0]}</span><span class="val num">${x[1]}</span><span class="foot">${x[2]}</span></div>`).join('');
  const q = ($('d-q').value || '').toLowerCase().trim(), qd = q.replace(/\D/g, '');
  let rows = DOMS.filter(d => !q || String(d.name || '').toLowerCase().includes(q) || String(d.barrio || '').toLowerCase().includes(q) || (qd.length >= 3 && String(d.phone || '').includes(qd)));
  if (df === 'bolsa') rows = rows.filter(d => d.bolsa); if (df === 'zaak') rows = rows.filter(d => (d.negocios || []).length); if (df === 'geen') rows = rows.filter(d => !(d.negocios || []).length);
  $('d-sub').textContent = rows.length + ' ' + L('getoond') + ' · ' + L('alleen ter informatie');
  const yes = '<span style="color:var(--good)">✓</span>', no = '<span style="color:var(--muted)">–</span>';
  $('d-t').innerHTML = `<thead><tr><th>{{Bezorger}}</th><th>{{Nummer}}</th><th>{{Voertuig}}</th><th>{{Werkt}}</th><th>{{Wijk}}</th><th>{{Bolsa}}</th><th>{{Foto}}</th><th class="r">{{Documenten}}</th><th>{{Zaken}}</th><th>{{Me interesa}}</th><th class="r">{{Bezorgd}}</th><th>{{Laatste}}</th><th>{{Aangemeld}}</th><th></th></tr></thead><tbody>` +
    rows.map(d => `<tr><td><b>${esc(d.name || '{{Zonder naam}}')}</b></td><td class="num">${d.phone ? `<a href="${wa(d.phone)}" target="_blank" rel="noopener">${phoneFmt(d.phone)}</a>` : ''}</td><td>${esc(d.vehicle || '')}</td><td>${MODAL[d.modalidad] || no}</td><td>${esc(d.barrio || '')}</td><td>${d.bolsa ? yes : no}</td><td>${d.foto ? yes : no}</td><td class="r num">${d.docs || 0}</td>` +
      `<td>${(d.negocios || []).map(n => esc(n.name) + (n.verificado ? ' <span title="' + L('Zaak zag de documenten') + '" style="color:var(--good)">✓</span>' : '')).join(', ') || no}</td><td>${(d.interes || []).map(esc).join(', ') || no}</td>` +
      `<td class="r num">${d.entregas || 0}</td><td>${d.ultima ? fmtD(ts(d.ultima)) : no}</td><td>${fmtD(ts(d.created_at), { day: 'numeric', month: 'short' })}</td><td><button class="sbtn del" data-deld="${esc(d.id)}" title="{{Verwijderen}}" aria-label="{{Verwijderen}}">🗑</button></td></tr>`).join('') +
    (rows.length ? '' : '<tr><td colspan="14" class="empty">{{Geen bezorgers met dit filter.}}</td></tr>') + '</tbody>';
  TXel($('d-kpis')); TXel($('d-t'));
}
$('d-q').oninput = renderDomis;
async function borrar(tipo, id) {
  const r = await db.functions.invoke('admin-borrar', { body: { key: KEY || '', tipo, id } });
  if (r.error) { let code = 'error'; try { code = (await r.error.context.json()).error || code; } catch (e) {} throw new Error(code); }
  return r.data;
}
$('d-t').onclick = async e => {
  const b = e.target.closest('[data-deld]'); if (!b) return; const d = DOMS.find(x => x.id === b.dataset.deld);
  if (!window.confirm(L('{n} verwijderen? Dit kan niet ongedaan worden gemaakt. Profiel, foto en documenten worden gewist en hij verdwijnt bij alle zaken.', { n: d.name || '' }))) return;
  b.disabled = true;
  try { await borrar('rider', d.id); DOMS = DOMS.filter(x => x.id !== d.id); toast((d.name || '') + ' ' + L('is verwijderd')); renderDomis(); } catch (er) { b.disabled = false; toast(errTxt(er)); }
};
segs('d-f', v => { df = v; renderDomis(); });
$('toDom').onclick = () => showTab('bezorgers');

/* ---------- tabs, gemeente, verversen ---------- */
async function showTab(t) {
  tab = t; [...$('tabs').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t));
  ['op', 'zaken', 'klanten', 'bezorgers', 'betalingen'].forEach(v => $('v-' + v).hidden = v !== t);
  try {
    if (t === 'zaken') { renderZaken(); await loadZaken(); renderZaken(); }
    if (t === 'klanten') { renderKlanten(); await loadKlanten(); renderKlanten(); }
    if (t === 'betalingen') { renderGratis(); renderFact(); await loadFact(); renderFact(); }
    if (t === 'bezorgers') { renderDomis(); await loadDomis(true); renderDomis(); }
  } catch (e) { toast(errTxt(e)); }
  try { history.replaceState(null, '', location.pathname + (t === 'op' ? '' : '#' + t)); } catch (e) {}
}
$('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) showTab(b.dataset.t); };
$('town').onchange = () => { renderOp(); if (tab === 'zaken') renderZaken(); };
function fillTowns() { const v = $('town').value, ts2 = [...new Set(RESTS.map(r => r.town).filter(Boolean))].sort(); $('town').innerHTML = '<option value="">' + L('Alle gemeenten') + '</option>' + ts2.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join(''); }
function renderOp() { renderKpis(); renderBoard(); renderAtt(); renderTrend(); renderEnd(); renderHours(); renderRests(); renderAll(); renderDom(); }
function renderClock() { $('clock').textContent = loadErr ? L('Geen verbinding') : 'Live · ' + fmtT(now()); $('clock').previousElementSibling.className = 'dot' + (loadErr ? ' off' : ''); }

async function refresh() {
  try { await loadOp(); } catch (e) { if (/not_admin/.test(String(e && e.message))) { location.reload(); return; } renderClock(); return; }
  fillTowns(); fillRestSelect(); renderClock();
  renderKpis(); renderBoard(); renderAtt(); renderDom();
  if (document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName)) return; // niet storen tijdens typen
  renderTrend(); renderEnd(); renderHours(); renderRests(); renderAll();
  if (cur && cur.k === 'o' && !drawer.hidden) { const sc = drawer.scrollTop; openOrder(cur.id, true); drawer.scrollTop = sc; }
  if (tab === 'betalingen') renderGratis();
  if (tab === 'betalingen' || !FACT) loadFact(true).then(renderFact).catch(() => {});
  if (!LIST || tab === 'zaken') loadZaken(true).then(() => { if (tab === 'zaken' && !(document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName))) renderZaken(); else { const n = LIST.filter(r => !r.visible).length; $('tb-zaken').hidden = !n; $('tb-zaken').textContent = n; } }).catch(() => {});
}
let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { renderTrend(); renderHours(); }, 150); });

// 072: na 30 min niets doen log je uit (zelfde teller als #/admin in de app); de database stopt een login na 12 uur.
const ADM_IDLE = 30 * 60000, ADM_ACT = 'pyi-admin-act';
const admAct = () => { try { return +localStorage.getItem(ADM_ACT) || 0; } catch (e) { return 0; } };
const admTocar = () => { try { localStorage.setItem(ADM_ACT, String(Date.now())); } catch (e) {} };
const admIdle = () => Date.now() - admAct() > ADM_IDLE;
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (!admIdle()) admTocar(); }, true));
async function admVencer() {
  const s = (await db.auth.getSession()).data.session;
  if (s && s.user && !s.user.is_anonymous && admIdle()) { try { await db.auth.signOut({ scope: 'local' }); } catch (e) {} return true; }
  return false;
}
setInterval(async () => { if (!$('main').hidden && await admVencer()) location.reload(); }, 30000);
// Het e-mailadres wordt op dit toestel onthouden (alleen het adres, nooit de code). Zelfde sleutel als #/admin in de app.
const mailOnthoud = em => { if (em) try { localStorage.setItem('pyi-adm-em', em); } catch (e) {} };
const mailBekend = () => { try { return localStorage.getItem('pyi-adm-em') || ''; } catch (e) { return ''; } };
async function start() {
  const s0 = (await db.auth.getSession()).data.session;
  if (s0 && s0.user && !s0.user.is_anonymous) mailOnthoud(s0.user.email);
  if (!$('loginM').value) $('loginM').value = mailBekend();
  const vencida = await admVencer();
  try { await loadOp(); }
  catch (e) {
    $('login').hidden = false; $('main').hidden = true;
    const s1 = (await db.auth.getSession()).data.session;
    if (s1 && !s1.user.is_anonymous && /not_admin/.test(String(e && e.message))) { try { await db.auth.signOut({ scope: 'local' }); } catch (x) {} loginErr(L('Je sessie is verlopen (maximaal 12 uur). Log opnieuw in met een code.')); return; }
    if (vencida) loginErr(L('Je was 30 minuten niet actief. Log opnieuw in met een code.'));
    else if (KEY || (s1 && !s1.user.is_anonymous)) loginErr(errTxt(e));
    return;
  }
  $('login').hidden = true; $('main').hidden = false;
  fillTowns(); fillRestSelect(); renderClock(); renderOp();
  const h = location.hash.replace('#', ''); if (['zaken', 'klanten', 'bezorgers', 'betalingen'].includes(h)) showTab(h);
  loadFact().then(renderFact).catch(() => {}); loadZaken().then(() => { const n = LIST.filter(r => !r.visible).length; $('tb-zaken').hidden = !n; $('tb-zaken').textContent = n; }).catch(() => {});
  setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 30000);
  setInterval(renderClock, 15000);
}
$('lang').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; LANG = b.dataset.l; try { localStorage.setItem('pyi-beheer-lang', LANG); } catch (x) {}
  staticI18n(); fSt.innerHTML = '<option value="">' + L('Alle statussen') + '</option><option value="_open">' + L('Alleen open') + '</option>' + Object.keys(ST).map(k => `<option value="${k}">${ST[k].l}</option>`).join(''); fSt.value = filt.st;
  fillTowns(); fillRestSelect(); renderClock(); if (orders.length || loadedAt) renderOp(); if (LIST) renderZaken(); if (CLI) renderKlanten(); if (FACT) renderFact();
  if (!drawer.hidden && cur) { if (cur.k === 'o') openOrder(cur.id, true); else if (cur.k === 'k') openKlant(cur.id, true); else closeDrawer(); } };
staticI18n();
// Inloggen met e-mail + eenmalige code (037-admin-correo.sql). Dezelfde sessie (pyi-admin) als #/admin in de app.
let MAIL = '';
const loginErr = t => { $('loginE').hidden = !t; $('loginE').textContent = t || ''; };
$('loginF').onsubmit = async e => {
  e.preventDefault(); const em = String($('loginM').value || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return loginErr(L('Typ je hele e-mailadres.'));
  loginErr('');
  try {
    const ok = await db.rpc('admin_puede', { p_email: em }); if (ok.error) throw ok.error; if (!ok.data) return loginErr(L('Dit e-mailadres heeft geen toegang.'));
    const s0 = (await db.auth.getSession()).data.session; if (s0 && s0.user && s0.user.is_anonymous) await db.auth.signOut({ scope: 'local' });
    const r = await db.auth.signInWithOtp({ email: em, options: { shouldCreateUser: true } }); if (r.error) throw r.error;
    MAIL = em; mailOnthoud(em); $('loginT2').hidden = false; $('loginC').hidden = false; $('loginK').value = ''; $('loginK').focus(); toast(L('Code gestuurd naar ') + em);
  } catch (er) { const m = String(er && er.message); loginErr(/rate|seconds|security purposes/i.test(m) ? L('Wacht een minuut voor je een nieuwe code vraagt.') : L('Er ging iets mis: ') + m); }
};
$('loginC').onsubmit = async e => {
  e.preventDefault(); const c = String($('loginK').value || '').replace(/\D/g, '');
  if (c.length < 6) return loginErr(L('Typ de code uit je mail.'));
  const r = await db.auth.verifyOtp({ email: MAIL, token: c, type: 'email' });
  if (r.error) return loginErr(L('Deze code klopt niet of is verlopen. Vraag een nieuwe.'));
  admTocar(); loginErr(''); KEY = ''; try { localStorage.removeItem('pyi-beheer-k'); sessionStorage.removeItem('pyi-beheer-k'); } catch (x) {} $('toApp').href = '../#/admin'; start();
};
start();
})();
