// Parte app.js en dos para la copia publicada (no cambia el código en gh-pages):
//   app.js        = lo que necesita el cliente (se carga al abrir)
//   app-extra.js  = panel del negocio, beheer, domiciliario, embajadores… (se carga solo cuando hace falta)
// Uso: node partir.js <app.js> <raices.txt> <carpeta-salida>
// Cómo funciona: mira qué funciones usa el código que corre al abrir la app y las pantallas del cliente.
// Las funciones que solo alcanzan las pantallas de raices.txt van a app-extra.js. En app.js queda un
// "reemplazo" de una línea que, la primera vez, carga app-extra.js (la pantalla dice «Cargando…»).
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const acorn = require('acorn'), walk = require('acorn-walk');
const [, , inFile, rootsFile, outDir] = process.argv;
const src = fs.readFileSync(inFile, 'utf8');
const roots = new Set(fs.readFileSync(rootsFile, 'utf8').split('\n').filter(l => !/^\s*#/.test(l)).join(' ').split(/\s+/).filter(Boolean));
const ast = acorn.parse(src, { ecmaVersion: 2020, sourceType: 'script' });
const iife = ast.body[0] && ast.body[0].expression && ast.body[0].expression.callee;
if (!iife || iife.type !== 'FunctionExpression') throw new Error('app.js ya no es una sola (function () { … })()');
const body = iife.body.body;

const nodes = {}, top = new Set(), execs = [];
let Aprops = null;
for (const st of body) {
  if (st.type === 'FunctionDeclaration') { nodes[st.id.name] = { kind: 'fn', node: st, code: st.body }; top.add(st.id.name); }
  else if (st.type === 'VariableDeclaration') {
    for (const d of st.declarations) {
      top.add(d.id.name);
      if (d.id.name === 'A' && d.init && d.init.type === 'ObjectExpression') {
        Aprops = d.init.properties; nodes.A = { kind: 'var', code: null };
        for (const p of d.init.properties) { const k = p.key.name || p.key.value; nodes['A.' + k] = { kind: 'h', node: p, code: p.value, name: k }; }
      } else nodes[d.id.name] = { kind: 'var', code: d.init };
    }
  } else execs.push(st);
}
if (!Aprops) throw new Error('no encontré var A = { … }');
for (const r of roots) if (!nodes[r] || nodes[r].kind !== 'fn') throw new Error('raíz no encontrada: ' + r);
const hset = new Set(Object.keys(nodes).filter(k => k.startsWith('A.')).map(k => k.slice(2)));
function scan(n) {
  const refs = new Set(); if (!n) return refs;
  walk.full(n, x => {
    if (x.type === 'Identifier' && top.has(x.name)) refs.add(x.name);
    if (x.type === 'MemberExpression' && !x.computed && x.object.type === 'Identifier' && x.object.name === 'A') refs.add('A.' + x.property.name);
    // Los botones llaman a A por nombre: data-a="nombre", data-enter="nombre"… Cualquier texto que nombre una acción la mantiene.
    const txt = x.type === 'Literal' && typeof x.value === 'string' ? x.value : x.type === 'TemplateElement' ? x.value.cooked : null;
    if (txt) for (const m of txt.matchAll(/[A-Za-z_$][\w$]*/g)) if (hset.has(m[0])) refs.add('A.' + m[0]);
  });
  return refs;
}
for (const k in nodes) nodes[k].refs = scan(nodes[k].code);
const core = new Set(), q = [];
const add = r => { if (roots.has(r) || core.has(r) || !nodes[r]) return; core.add(r); q.push(r); };
for (const st of execs) scan(st).forEach(add);
for (const k in nodes) if (nodes[k].kind === 'var') add(k);
while (q.length) nodes[q.shift()].refs.forEach(add);
const extra = Object.keys(nodes).filter(k => !core.has(k) && nodes[k].kind !== 'var');
const exFn = extra.filter(k => nodes[k].kind === 'fn'), exH = extra.filter(k => nodes[k].kind === 'h');
for (const r of roots) for (const st of execs) if (scan(st).has(r)) throw new Error('la raíz ' + r + ' se usa al abrir la app');

// ---- app-extra.js ----
const piece = n => src.slice(n.start, n.end);
const handlers = exH.map(k => piece(nodes[k].node)).join(',\n');
let extraSrc = '__XS = (function () {\n' + exFn.map(k => piece(nodes[k].node)).join('\n') +
  '\nreturn { f: {' + exFn.map(k => JSON.stringify(k) + ': ' + k).join(', ') + '}, A: {\n' + handlers + '\n} };\n})();\n';
const hash = crypto.createHash('sha1').update(extraSrc).digest('hex').slice(0, 10);

// ---- app.js (cliente) ----
const cuts = [];
for (const k of exFn) cuts.push({ s: nodes[k].node.start, e: nodes[k].node.end, t: 'function ' + k + '() { return __xf(' + JSON.stringify(k) + ', this, arguments); }' });
// Quitar las acciones de A (con su coma) y dejar un reemplazo corto.
const exHs = new Set(exH.map(k => nodes[k].name));
for (const p of Aprops) {
  const k = p.key.name || p.key.value; if (!exHs.has(k)) continue;
  cuts.push({ s: p.start, e: p.end, t: JSON.stringify(k) + ': __xh(' + JSON.stringify(k) + ')' });
}
cuts.sort((a, b) => b.s - a.s);
let out = src;
for (const c of cuts) out = out.slice(0, c.s) + c.t + out.slice(c.e);
const loader = `
  // ---- app-extra.js (lo agrega .github/empacar/partir.js en la copia publicada) ----
  var __X = null, __XS = null, __XW = null, __XP = false;
  function __xrun(s) { eval(s); return __XS; }
  function __xload(cb) {
    if (__X) { if (cb) cb(); return; }
    if (__XW) { if (cb) __XW.push(cb); return; }
    __XW = cb ? [cb] : [];
    var tries = 0;
    (function pedir() {
      var x = new XMLHttpRequest(); x.open('GET', BASE + 'app-extra.js?h=${hash}');
      x.onload = function () {
        if (x.status !== 200 && x.status !== 0) return fallo();
        try { __X = __xrun(x.responseText); } catch (e) { console.error('app-extra', e); return fallo(); }
        var w = __XW; __XW = null; w.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
        if (__XP) { __XP = false; render(); }
      };
      x.onerror = fallo; x.send();
      function fallo() { if (++tries < 4) setTimeout(pedir, 1500 * tries); else { __XW = null; try { toast('Sin conexión. Revisa tu internet.'); } catch (e) {} } }
    })();
  }
  function __xf(n, t, a) {
    if (!__X) { __XP = true; __xload(); var e = new Error('cargando'); e.pyiCargando = 1; throw e; }
    return __X.f[n].apply(t, a);
  }
  function __xh(n) {
    return function () { var t = this, a = arguments; if (__X) return __X.A[n].apply(t, a); __xload(function () { __X.A[n].apply(t, a); }); };
  }
`;
// después de 'use strict';
const us = body[0] && body[0].type === 'ExpressionStatement' && body[0].directive ? body[0].end : iife.body.start + 1;
out = out.slice(0, us) + loader + out.slice(us);
// Negocio, domiciliario o beheer: traer app-extra.js de una vez, sin esperar.
const endBody = out.lastIndexOf('})();');
out = out.slice(0, endBody) + "  try { if (S.restId || S.role === 'rest' || /^#\\/(rest|dom|admin|kit|hoja|promo|vendedor|embajadores|empleado|entrega)/.test(location.hash)) __xload(); } catch (e) {}\n" + out.slice(endBody);
fs.writeFileSync(path.join(outDir, 'app.js'), out);
fs.writeFileSync(path.join(outDir, 'app-extra.js'), extraSrc);
console.log('partir: ' + exFn.length + ' funciones y ' + exH.length + ' acciones a app-extra.js; app.js ' + src.length + ' -> ' + out.length + ' bytes, app-extra.js ' + extraSrc.length + ' bytes');
