/* Solo dentro de la app de la tienda (lo mete scripts/www.mjs después de native.js).
   Avisos push: el token de Firebase a veces tarda (primero llega el de Apple), así que se reintenta.
   Si falla de verdad, se muestra el motivo exacto en una franja abajo para poder arreglarlo. */
(function () {
  var N = window.PYI_NATIVE, C = window.Capacitor;
  if (!N || !N.getToken || !C || !C.Plugins || !C.Plugins.FirebaseMessaging) return;
  var FM = C.Plugins.FirebaseMessaging, orig = N.getToken;
  function show(msg) {
    try {
      var d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99999;background:#1A1A1A;color:#fff;font:13px/1.35 Inter,system-ui,sans-serif;padding:10px 12px;border-radius:12px;word-break:break-word';
      d.textContent = 'Detalle técnico de los avisos: ' + msg;
      d.onclick = function () { d.remove(); };
      document.body.appendChild(d);
      setTimeout(function () { d.remove(); }, 15000);
    } catch (e) {}
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  N.getToken = function () {
    var tries = 0, last = null;
    function go() {
      tries++;
      return orig().then(function (t) {
        if (t) return t;
        throw new Error('token vacío');
      }).catch(function (e) {
        last = e;
        if (tries < 6) return wait(1500).then(go);
        var m = String((e && (e.message || e.errorMessage || e.code)) || e);
        return FM.checkPermissions().then(function (p) { show(m + ' (permiso: ' + (p && p.receive) + ')'); }, function () { show(m); })
          .then(function () { throw last; });
      });
    }
    return go();
  };
})();
