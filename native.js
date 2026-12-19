/* Pido y Ido: puente con la app de iPhone y Android (Capacitor).
   En la página web (pidoyido.co) no hace nada. Dentro de la app de la App Store / Google Play:
   - avisos push nativos (Firebase Cloud Messaging) para negocios y clientes;
   - un «Notification» de mentira para que app.js pida permiso igual que en la web;
   - al tocar un aviso se abre la pantalla correcta. */
(function () {
  var C = window.Capacitor;
  var native = !!(C && C.isNativePlatform && C.isNativePlatform());
  window.PYI_NATIVE = native ? { platform: C.getPlatform(), push: false, token: '' } : null;
  if (!native) return;
  document.documentElement.classList.add('is-native', 'is-' + C.getPlatform());
  var FM = C.Plugins && C.Plugins.FirebaseMessaging;
  var N = window.PYI_NATIVE;
  N.push = !!FM;
  var perm = 'default';
  function map(p) { return p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'default'; }
  function Shim(title, opt) { /* con la app abierta ya suena el aviso de app.js */ }
  Object.defineProperty(Shim, 'permission', { get: function () { return perm; } });
  Shim.requestPermission = function () {
    if (!FM) return Promise.resolve('denied');
    return FM.requestPermissions().then(function (r) { perm = map(r && r.receive); return perm; }, function () { return perm; });
  };
  window.Notification = Shim;
  if (!FM) return;
  FM.checkPermissions().then(function (r) { perm = map(r && r.receive); }, function () {});
  // Android: canal «Pedidos» con sonido y prioridad alta (el servidor manda channel_id: 'pedidos').
  if (C.getPlatform() === 'android' && FM.createChannel) FM.createChannel({ id: 'pedidos', name: 'Pedidos', description: 'Pedidos nuevos y cambios de tu pedido', importance: 5, visibility: 1, vibration: true }).catch(function () {});
  // Token del celular; app.js lo guarda en Supabase (push_native_save).
  N.getToken = function () {
    return FM.getToken().then(function (r) { N.token = (r && r.token) || ''; return N.token; });
  };
  // Quitar los avisos ya mostrados (el negocio ya vio el pedido).
  N.clearAll = function () { try { if (FM.removeAllDeliveredNotifications) FM.removeAllDeliveredNotifications().catch(function () {}); } catch (e) {} };
  FM.addListener('tokenReceived', function (e) { if (e && e.token) N.token = e.token; });
  // Tocar el aviso: abrir la pantalla que trae (url: "/#/rest" o "/#/pedido/123").
  FM.addListener('notificationActionPerformed', function (e) {
    var d = (e && e.notification && e.notification.data) || {};
    var u = String(d.url || '');
    var h = u.indexOf('#') >= 0 ? u.slice(u.indexOf('#')) : '';
    if (h) location.hash = h.slice(1);
  });
  // Aviso con la app abierta: app.js ya refresca los pedidos; pedimos un sync inmediato.
  FM.addListener('notificationReceived', function () { try { window.dispatchEvent(new Event('pyi-push')); } catch (e) {} });
})();
