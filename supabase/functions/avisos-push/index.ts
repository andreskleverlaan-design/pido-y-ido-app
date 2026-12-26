// Pido y Ido: avisos push.
// 1) Pedido nuevo al negocio, aunque la app esté cerrada (026-gemakken.sql). La app del cliente llama { id: <pedido> }.
//    Llega por web push (página instalada) y por Firebase (app de iPhone/Android, 030-app-movil.sql).
// 3) «El restaurante recibió tu pedido» al cliente con { visto: <pedido> } cuando el negocio lo ve.
// 2) Cambio de estado al cliente (aceptado, listo, en camino, rechazado). La app del negocio llama { estado: <pedido> }
//    después de cambiarlo. Solo llega a clientes con la app de la tienda (push_native). Cada estado se avisa una vez (orders.push_estado).
// La app web del negocio pide la clave pública con { key: true } para suscribirse.
// 4) { recordar: true } cada minuto desde la base de datos (047-recordatorios.sql): recordatorios y aviso a la administración.
// 4b) Dentro de { recordar }: «¡Buen provecho!» 30 min después de entregado, para calificar. { provecho: <pedido> } lo manda ya.
// 5) { probar: true } aviso de prueba al negocio que llama.
// 6) { agregar: <pedido> } el cliente quiere agregar algo (049); { agregado: <pedido> } el negocio respondió.
// 7) { seguidores: "estado" | "oferta", texto } el negocio publicó un estado o una oferta (056-seguir.sql): aviso a quienes lo siguen.
//    Máximo 1 al día por negocio, 3 al día por cliente, solo de 7 a. m. a 9 p. m. (hora de Colombia). Llega por app nativa y página instalada.
// 8) { reclamo: <pedido> } algo nuevo en el chat de un reclamo (068-reclamo-chat.sql): aviso al otro lado (negocio, cliente o administración).
//    Dentro de { recordar }: reclamo sin respuesta del negocio en 24 h = aviso a la administración.
// 9) { novedad: <id> } Pido y Ido publicó un estado con aviso (079-novedades.sql). Una sola vez y solo de 7 a. m. a 9 p. m. de Colombia;
//    si se publica de noche, sale desde { recordar } a las 7 a. m.
// 10) Los pedidos nuevos y sus recordatorios también van a los celulares del dueño (push_dueno, 082-avisos-dueno.sql), con el nombre del negocio.
//    Si ese celular además entró al panel, suena una sola vez; y si el dueño apagó «Avisarme de cada pedido», ahí no suena.
// Se despliega con verify_jwt = false (el reloj no tiene token). Cada rama solo avisa una vez por pedido, así que llamarla de más no hace daño.
// Claves VAPID: Supabase Vault «pyi_vapid» (se crean solas).
// Firebase: JSON de la cuenta de servicio en el secreto FCM_SERVICE_ACCOUNT o en Vault «pyi_fcm». Sin eso, los avisos nativos se saltan.
import webpush from "npm:web-push@3.6.7";
import postgres from "npm:postgres@3.4.5";
import { importPKCS8, SignJWT } from "npm:jose@5.9.6";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const money = (n: number) => "$" + Math.round(n || 0).toLocaleString("es-CO");

let keys: { publicKey: string; privateKey: string } | null = null;
async function vapid() {
  if (keys) return keys;
  const rows = await sql`select decrypted_secret from vault.decrypted_secrets where name = 'pyi_vapid' limit 1`;
  if (rows.length) keys = JSON.parse(rows[0].decrypted_secret);
  else {
    keys = webpush.generateVAPIDKeys();
    await sql`select vault.create_secret(${JSON.stringify(keys)}, 'pyi_vapid', 'Claves VAPID de los avisos push de Pido y Ido')`;
  }
  webpush.setVapidDetails("mailto:ayuda@pidoyido.co", keys!.publicKey, keys!.privateKey);
  return keys!;
}

// ---------- Firebase Cloud Messaging (HTTP v1) ----------
type SA = { project_id: string; client_email: string; private_key: string };
let sa: SA | null | undefined;
let fcmTok: { t: string; exp: number } | null = null;
async function fcmAccount(): Promise<SA | null> {
  if (sa !== undefined) return sa;
  let raw = Deno.env.get("FCM_SERVICE_ACCOUNT") || "";
  if (!raw) {
    const rows = await sql`select decrypted_secret from vault.decrypted_secrets where name = 'pyi_fcm' limit 1`;
    raw = rows.length ? rows[0].decrypted_secret : "";
  }
  try { sa = raw ? JSON.parse(raw) : null; } catch { sa = null; }
  return sa;
}
async function fcmAccess(a: SA) {
  if (fcmTok && fcmTok.exp > Date.now() + 60_000) return fcmTok.t;
  const key = await importPKCS8(a.private_key, "RS256");
  const now = Math.floor(Date.now() / 1000);
  const jwt = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" }).setIssuer(a.client_email).setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now).setExpirationTime(now + 3600).sign(key);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const d = await r.json();
  if (!d.access_token) throw new Error("fcm_token " + JSON.stringify(d));
  fcmTok = { t: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  return fcmTok.t;
}
async function fcmSend(tokens: string[], title: string, body: string, url: string, tag: string, suave = false) {
  if (!tokens.length) return 0;
  const a = await fcmAccount();
  if (!a) return 0;
  let at = "";
  try { at = await fcmAccess(a); } catch (e) { console.error("fcm auth", String(e)); return 0; }
  let sent = 0;
  await Promise.all(tokens.map(async (token) => {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project_id}/messages:send`, {
      method: "POST", headers: { Authorization: "Bearer " + at, "Content-Type": "application/json" },
      body: JSON.stringify({ message: {
        token, notification: { title, body }, data: { url, tag },
        android: { priority: suave ? "NORMAL" : "HIGH", ttl: suave ? "43200s" : "900s", notification: { sound: "default", tag, channel_id: "pedidos" } },
        apns: { headers: { "apns-priority": suave ? "5" : "10" }, payload: { aps: { sound: "default", "thread-id": tag } } },
      } }),
    });
    if (r.ok) { sent++; return; }
    const t = await r.text();
    if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(t)) {
      await sql`delete from public.push_native where token = ${token}`;
      await sql`delete from public.push_dueno where token = ${token}`;
    }
    else console.error("fcm", r.status, t);
  }));
  return sent;
}

// Web push + Firebase a todos los celulares de un negocio.
// dueno = texto para los celulares del dueño (solo en avisos de pedidos). Sin él, el aviso es solo para los que entraron al panel.
async function alNegocio(restId: string, title: string, text: string, tag: string, dueno = "") {
  let sent = 0;
  let del: Record<string, any>[] = [];
  if (dueno) {
    // Si esto falla, los avisos de siempre salen igual.
    try { del = await sql`select endpoint, p256dh, auth, token, activo from public.push_dueno where rest_id = ${restId}`; } catch (e) { console.error("dueno", String(e)); }
    sent += await alDueno(del.filter((d) => d.activo), title, dueno, tag);
  }
  const suyo = (k: string) => del.some((d) => d.endpoint === k || d.token === k);
  const subs = (await sql`select endpoint, p256dh, auth from public.push_subs where rest_id = ${restId}`).filter((s) => !suyo(s.endpoint));
  if (subs.length) {
    await vapid();
    const payload = JSON.stringify({ title, body: text, tag, url: "/#/rest" });
    await Promise.all(subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 900, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sql`delete from public.push_subs where endpoint = ${s.endpoint}`;
        else console.error("push", code, String(e));
      }
    }));
  }
  const nat = await sql`select token from public.push_native where rest_id = ${restId}`;
  sent += await fcmSend(nat.map((t) => t.token).filter((t) => !suyo(t)), title, text, "/#/rest", tag);
  return sent;
}
// A los celulares del dueño (082).
async function alDueno(del: Record<string, any>[], title: string, text: string, tag: string) {
  let sent = 0;
  const web = del.filter((d) => d.endpoint);
  if (web.length) {
    await vapid();
    const payload = JSON.stringify({ title, body: text, tag, url: "/#/rest" });
    await Promise.all(web.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 900, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sql`delete from public.push_dueno where endpoint = ${s.endpoint}`;
        else console.error("push dueno", code, String(e));
      }
    }));
  }
  return sent + await fcmSend(del.filter((d) => d.token).map((d) => d.token), title, text, "/#/rest", tag);
}
async function nombreDe(restId: string) {
  const r = await sql`select coalesce(nullif(short, ''), name) as n from public.restaurants where id = ${restId}`;
  return String(r[0]?.n || "Tu negocio");
}
// A la administración de Pido y Ido (047): celulares que lo activaron en #/admin.
async function alAdmin(title: string, text: string, tag: string) {
  let sent = 0;
  const subs = await sql`select endpoint, p256dh, auth, token from public.push_admin`;
  const web = subs.filter((s) => s.endpoint);
  if (web.length) {
    await vapid();
    const payload = JSON.stringify({ title, body: text, tag, url: "/#/admin" });
    await Promise.all(web.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 900, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sql`delete from public.push_admin where endpoint = ${s.endpoint}`;
        else console.error("push admin", code, String(e));
      }
    }));
  }
  sent += await fcmSend(subs.filter((s) => s.token).map((s) => s.token), title, text, "/#/admin", tag);
  return sent;
}
// A los seguidores de un negocio (056-seguir.sql). Lo pide el dueño o un empleado del negocio.
async function aSeguidores(uid: string, tipo: string, texto: string) {
  const rr = await sql`select id from public.restaurants where owner = ${uid}
    union select rest_id from public.rest_staff where uid = ${uid} limit 1`;
  if (!rr.length) return { error: "not_owner" };
  const restId = rr[0].id;
  const hora = Number((await sql`select extract(hour from now() at time zone 'America/Bogota')::int as h`)[0].h);
  if (hora < 7 || hora >= 21) return { sent: 0, motivo: "noche" };
  if (tipo === "estado") {
    const e = await sql`select 1 from public.estados where rest_id = ${restId} and not oculto and created_at > now() - interval '15 minutes' limit 1`;
    if (!e.length) return { sent: 0, motivo: "sin_estado" };
  }
  // 1 al día por negocio (día de Colombia). Se marca antes de mandar, así dos llamadas seguidas no avisan dos veces.
  const r = await sql`update public.restaurants set seguir_aviso_at = now()
    where id = ${restId} and aprobado is not false
      and (seguir_aviso_at is null or (seguir_aviso_at at time zone 'America/Bogota')::date < (now() at time zone 'America/Bogota')::date)
    returning coalesce(nullif(short, ''), name) as nombre`;
  if (!r.length) return { sent: 0, motivo: "ya_hoy" };
  // Seguidores con avisos, que hoy no hayan recibido ya 3 avisos de otros negocios.
  const quienes = await sql`update public.seguidores s set aviso_at = now()
    where s.rest_id = ${restId} and s.avisos
      and (select count(*) from public.seguidores x where x.uid = s.uid and x.aviso_at > now() - interval '20 hours') < 3
    returning s.uid`;
  if (!quienes.length) return { sent: 0, seguidores: 0 };
  const uids = quienes.map((q) => q.uid);
  const nombre = String(r[0].nombre || "Un negocio que sigues");
  const limpio = String(texto || "").replace(/\s+/g, " ").trim().slice(0, 110);
  const title = tipo === "oferta" ? "🎁 " + nombre + " tiene una oferta" : nombre + " publicó algo nuevo";
  const body = limpio || (tipo === "oferta" ? "Toca para verla antes de que se acabe." : "Mira su estado de hoy. Solo dura 24 horas.");
  const url = "/#/r/" + restId, tag = "pyi-s" + restId;
  let sent = 0;
  const web = await sql`select endpoint, p256dh, auth from public.push_cli where uid = any(${uids}::uuid[])`;
  if (web.length) {
    await vapid();
    const payload = JSON.stringify({ title, body, tag, url, suave: true });
    await Promise.all(web.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 43200, urgency: "normal" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sql`delete from public.push_cli where endpoint = ${s.endpoint}`;
        else console.error("push cli", code, String(e));
      }
    }));
  }
  const nat = await sql`select token from public.push_native where uid = any(${uids}::uuid[])`;
  sent += await fcmSend(nat.map((t) => t.token), title, body, url, tag, true);
  return { sent, seguidores: uids.length };
}
// Estado de Pido y Ido (079): a los negocios elegidos o a los clientes. Se marca antes de mandar: nunca sale dos veces.
async function novedad(id: number) {
  const hora = Number((await sql`select extract(hour from now() at time zone 'America/Bogota')::int as h`)[0].h);
  if (hora < 7 || hora >= 21) return { sent: 0, motivo: "noche" };
  const r = await sql`update public.novedades set push_at = now()
    where id = ${id} and push and push_at is null and not quitado and expires_at > now()
    returning id, para, titulo, texto, alcance, municipios`;
  if (!r.length) return { sent: 0, motivo: "ya" };
  const n = r[0], neg = n.para === "negocios";
  const title = "Pido y Ido: " + n.titulo, text = String(n.texto || "Toca para verlo.").slice(0, 140), url = neg ? "/#/rest/novedades" : "/#/inicio", tag = "pyi-n" + n.id;
  let web, nat;
  if (neg) {
    const ids = (await sql`select r.id from public.restaurants r, public.novedades n where n.id = ${id} and public.novedad_toca(n, r)`).map((x) => x.id);
    web = await sql`select endpoint, p256dh, auth from public.push_subs where rest_id = any(${ids}::text[])`;
    nat = await sql`select token from public.push_native where rest_id = any(${ids}::text[])`;
  } else if (n.alcance === "todos") {
    web = await sql`select endpoint, p256dh, auth from public.push_cli`;
    nat = await sql`select token from public.push_native where rest_id is null`;
  } else {
    // Clientes de esos municipios: los que ya pidieron o siguen un negocio de allí.
    const uids = (await sql`select o.customer_uid as uid from public.orders o join public.restaurants r on r.id = o.rest_id where r.town = any(${n.municipios}::text[]) and o.customer_uid is not null
      union select s.uid from public.seguidores s join public.restaurants r on r.id = s.rest_id where r.town = any(${n.municipios}::text[])`).map((x) => x.uid);
    web = await sql`select endpoint, p256dh, auth from public.push_cli where uid = any(${uids}::uuid[])`;
    nat = await sql`select token from public.push_native where rest_id is null and uid = any(${uids}::uuid[])`;
  }
  let sent = 0;
  if (web.length) {
    await vapid();
    const payload = JSON.stringify({ title, body: text, tag, url, suave: true });
    await Promise.all(web.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 43200, urgency: "normal" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          if (neg) await sql`delete from public.push_subs where endpoint = ${s.endpoint}`;
          else await sql`delete from public.push_cli where endpoint = ${s.endpoint}`;
        } else console.error("push nov", code, String(e));
      }
    }));
  }
  sent += await fcmSend(nat.map((t) => t.token), title, text, url, tag, true);
  await sql`update public.novedades set push_n = ${sent} where id = ${id}`;
  return { sent };
}
const num = (id: number) => "#" + String(id).padStart(4, "0");
// Al cliente: app nativa y página instalada.
async function alCliente(uid: string, title: string, text: string, url: string, tag: string) {
  if (!uid) return 0;
  let sent = 0;
  const web = await sql`select endpoint, p256dh, auth from public.push_cli where uid = ${uid}`;
  if (web.length) {
    await vapid();
    const payload = JSON.stringify({ title, body: text, tag, url });
    await Promise.all(web.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sql`delete from public.push_cli where endpoint = ${s.endpoint}`;
        else console.error("push cli", code, String(e));
      }
    }));
  }
  const nat = await sql`select token from public.push_native where uid = ${uid}`;
  sent += await fcmSend(nat.map((t) => t.token), title, text, url, tag);
  return sent;
}
// 068: reclamo con chat. recl_push_n = cuántos mensajes del chat ya se avisaron (null = ni el reclamo mismo).
async function reclamo(id: number) {
  const prev = await sql`select recl_push_n from public.orders where id = ${id} and issue is not null and issue_at > now() - interval '30 days'`;
  if (!prev.length) return 0;
  const antes = prev[0].recl_push_n;
  const o = await sql`update public.orders o set recl_push_n = jsonb_array_length(o.chat)
    where o.id = ${id} and o.recl_push_n is not distinct from ${antes}::int and (o.recl_push_n is null or o.recl_push_n < jsonb_array_length(o.chat))
    returning o.id, o.rest_id, o.customer_uid, o.customer->>'name' as name, o.issue, o.chat, o.sol_resp, o.issue_fin,
      (select coalesce(nullif(short, ''), name) from public.restaurants r where r.id = o.rest_id) as rest`;
  if (!o.length) return 0;
  const ord = o[0], rest = String(ord.rest || "El negocio"), nombre = String(ord.name || "").trim().split(/\s+/)[0] || "El cliente";
  const urlC = "/#/reclamo/" + String(ord.id).padStart(4, "0"), tag = "pyi-r" + ord.id;
  let sent = 0;
  if (antes == null) sent += await alNegocio(ord.rest_id, "Reclamo del pedido " + num(ord.id), nombre + ": «" + String(ord.issue) + "». Tienes 24 horas para responderle en el chat.", tag);
  const chat = Array.isArray(ord.chat) ? ord.chat : [];
  const nuevos = chat.slice(antes == null ? 0 : antes) as { de: string; t?: string; foto?: string; sol?: unknown }[];
  const de = (q: string) => nuevos.filter((m) => m.de === q);
  const corto = (m: { t?: string; foto?: string }) => m.t ? String(m.t).slice(0, 110) : "Te mandó una foto.";
  const cli = de("cli"), neg = de("neg"), pyi = de("pyi"), sys = de("sys");
  if (cli.length) sent += await alNegocio(ord.rest_id, nombre + " escribió · reclamo " + num(ord.id), corto(cli[cli.length - 1]), tag);
  if (neg.length) {
    const u = neg[neg.length - 1];
    sent += await alCliente(ord.customer_uid, u.sol ? rest + " te propone una solución" : rest + " te respondió", u.sol ? "Ábrela y dinos si estás de acuerdo." : corto(u), urlC, tag);
  }
  if (pyi.length) {
    sent += await alCliente(ord.customer_uid, "Pido y Ido escribió en tu reclamo", corto(pyi[pyi.length - 1]), urlC, tag);
    sent += await alNegocio(ord.rest_id, "Pido y Ido escribió · reclamo " + num(ord.id), corto(pyi[pyi.length - 1]), tag);
  }
  if (sys.length) {
    if (ord.issue_fin === "acepto" && !pyi.length && ord.sol_resp === "ok") sent += await alNegocio(ord.rest_id, nombre + " aceptó tu solución ✅", "Reclamo del pedido " + num(ord.id) + " resuelto.", tag);
    else if (ord.issue_fin) {
      const fin = ord.issue_fin === "cliente" ? "a favor del cliente" : ord.issue_fin === "negocio" ? "a favor del negocio" : "";
      if (!pyi.length) {
        sent += await alCliente(ord.customer_uid, "Tu reclamo se cerró", fin ? "Pido y Ido lo cerró " + fin + "." : "Toca para ver.", urlC, tag);
        if (fin) sent += await alNegocio(ord.rest_id, "Reclamo " + num(ord.id) + " cerrado", "Pido y Ido lo cerró " + fin + ".", tag);
      }
    } else if (ord.sol_resp === "no") sent += await alAdmin("Reclamo sin acuerdo · " + rest, nombre + " no aceptó la solución del pedido " + num(ord.id) + ". Te toca revisarlo.", "pyi-adm-r" + ord.id);
  }
  return sent;
}
async function pedidoNuevo(id: number) {
  const o = await sql`update public.orders set push_at = now()
    where id = ${id} and push_at is null and status = 'recibido' and created_at > now() - interval '10 minutes'
    returning id, rest_id, total, wish, scheduled_for, mode, customer->>'name' as name,
      (select coalesce(sum(case when x->>'qty' ~ '^\\d{1,3}$' then (x->>'qty')::int else 1 end), 0)::int from jsonb_array_elements(case when jsonb_typeof(items) = 'array' then items else '[]'::jsonb end) x) as n`;
  if (!o.length) return 0;
  const ord = o[0];
  const nombre = String(ord.name || "").trim().split(/\s+/)[0] || "un cliente";
  const title = (ord.scheduled_for ? "Pedido programado " : "¡Pedido nuevo ") + num(ord.id) + (ord.scheduled_for ? "" : "!");
  const text = "De " + nombre + (ord.wish ? " · lista por confirmar precio" : " · " + money(ord.total)) + ". Toca para aceptarlo.";
  const dueno = [await nombreDe(ord.rest_id), nombre, ord.wish ? "lista por confirmar precio" : money(ord.total)].join(" · ") + "\n" +
    [ord.n ? ord.n + (ord.n === 1 ? " producto" : " productos") : "", ord.mode === "rec" ? "Para recoger" : "Domicilio", ord.scheduled_for ? "Para las " + horaCo(ord.scheduled_for) : ""].filter(Boolean).join(" · ");
  return await alNegocio(ord.rest_id, title, text, "pyi-" + ord.id, dueno);
}
// Hora de Colombia, ej. «7:30 p. m.».
function horaCo(t: string | Date) {
  return new Date(t).toLocaleTimeString("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s+/g, " ");
}
// Pedidos que siguen en «recibido»: primer aviso si nunca salió, recordatorio a los 3 y a los 10 min, y la administración a los 5.
async function recordar() {
  const r = { primero: 0, min3: 0, min10: 0, admin: 0, provecho: 0, prog: 0, cierre: 0 };
  const sin = await sql`select id from public.orders where status = 'recibido' and push_at is null
    and created_at < now() - interval '25 seconds' and created_at > now() - interval '10 minutes' limit 20`;
  for (const o of sin) r.primero += (await pedidoNuevo(o.id)) ? 1 : 0;
  const a = await sql`update public.orders set push2_at = now()
    where status = 'recibido' and scheduled_for is null and push2_at is null
      and created_at < now() - interval '3 minutes' and created_at > now() - interval '15 minutes'
    returning id, rest_id`;
  for (const o of a) { const t = "Lleva 3 minutos sin respuesta. Toca para aceptarlo o rechazarlo."; await alNegocio(o.rest_id, "Pedido " + num(o.id) + " sigue esperando", t, "pyi-" + o.id, await nombreDe(o.rest_id) + " · " + t); r.min3++; }
  const b = await sql`update public.orders set push3_at = now()
    where status = 'recibido' and scheduled_for is null and push3_at is null
      and created_at < now() - interval '10 minutes' and created_at > now() - interval '15 minutes'
    returning id, rest_id`;
  for (const o of b) { const t = "Si no respondes en 5 minutos se cancela y el cliente lo ve."; await alNegocio(o.rest_id, "Último aviso: pedido " + num(o.id), t, "pyi-" + o.id, await nombreDe(o.rest_id) + " · " + t); r.min10++; }
  const c = await sql`update public.orders o set admin_at = now()
    where o.status = 'recibido' and o.scheduled_for is null and o.admin_at is null
      and o.created_at < now() - interval '5 minutes' and o.created_at > now() - interval '15 minutes'
    returning o.id, (select coalesce(nullif(short, ''), name) from public.restaurants x where x.id = o.rest_id) as rest`;
  for (const o of c) { await alAdmin(String(o.rest || "Un negocio") + " no responde", "El pedido " + num(o.id) + " lleva 5 minutos esperando. Se cancela a los 15.", "pyi-adm-" + o.id); r.admin++; }
  // 070: pedidos programados. Recordatorio a los 30 min si sigue sin aceptar, último aviso 80 min antes (se cancela 20 min antes),
  // y si ya está aceptado, recordatorio 45 min antes de la hora para que empiecen a prepararlo.
  const pa = await sql`update public.orders set prog_push_at = now()
    where status = 'recibido' and scheduled_for is not null and prog_push_at is null
      and created_at < now() - interval '30 minutes' and scheduled_for > now() + interval '80 minutes'
    returning id, rest_id, scheduled_for`;
  for (const o of pa) { const t = "Es para las " + horaCo(o.scheduled_for) + ". Toca para aceptarlo o rechazarlo."; await alNegocio(o.rest_id, "Pedido programado " + num(o.id) + " sin aceptar", t, "pyi-" + o.id, await nombreDe(o.rest_id) + " · " + t); r.prog++; }
  const pb = await sql`update public.orders set prog_push2_at = now()
    where status = 'recibido' and scheduled_for is not null and prog_push2_at is null
      and scheduled_for < now() + interval '80 minutes' and scheduled_for > now() + interval '20 minutes'
    returning id, rest_id, scheduled_for`;
  for (const o of pb) { const t = "Es para las " + horaCo(o.scheduled_for) + ". Si no lo aceptas, se cancela 20 minutos antes."; await alNegocio(o.rest_id, "Último aviso: pedido programado " + num(o.id), t, "pyi-" + o.id, await nombreDe(o.rest_id) + " · " + t); r.prog++; }
  const pc = await sql`update public.orders set prog_push2_at = now()
    where status = 'preparando' and scheduled_for is not null and prog_push2_at is null
      and scheduled_for < now() + interval '45 minutes' and scheduled_for > now() - interval '10 minutes'
    returning id, rest_id, scheduled_for`;
  for (const o of pc) { const t = "Falta menos de una hora. Ya es momento de prepararlo."; await alNegocio(o.rest_id, "Pedido programado " + num(o.id) + " para las " + horaCo(o.scheduled_for), t, "pyi-" + o.id, await nombreDe(o.rest_id) + " · " + t); r.prog++; }
  // 070: el pedido se cerró sin entregar (nadie respondió, o el negocio dijo que no se entregó): aviso al cliente, una vez.
  const cc = await sql`update public.orders o set cli_cierre_at = now(), push_estado = o.status
    where o.status in ('sin_respuesta', 'no_entregado') and o.customer_uid is not null and o.cli_cierre_at is null
      and o.push_estado is distinct from o.status and coalesce(o.closed_at, o.created_at) > now() - interval '30 minutes'
    returning o.id, o.status, o.customer_uid, (select coalesce(nullif(short, ''), name) from public.restaurants x where x.id = o.rest_id) as rest`;
  for (const o of cc) {
    const rest = String(o.rest || "El negocio");
    const [t, x] = o.status === "sin_respuesta"
      ? [rest + " no respondió a tiempo", "Tu pedido se canceló. Si ya transferiste, toca para pedir ayuda; si no, puedes pedir en otro lugar."]
      : [rest + " cerró tu pedido sin entregar", "Si pagaste o hubo un problema, toca para contarnos y te ayudamos."];
    await alCliente(o.customer_uid, t, x, "/#/pedido/" + String(o.id).padStart(4, "0"), "pyi-c" + o.id); r.cierre++;
  }
  // 068: reclamo que el negocio no contestó en 24 h = le toca a Pido y Ido.
  const rc = await sql`update public.orders o set recl_adm_at = now()
    where o.issue is not null and o.issue_done_at is null and o.recl_adm_at is null
      and o.issue_at < now() - interval '24 hours' and o.issue_at > now() - interval '7 days'
      and not exists (select 1 from jsonb_array_elements(o.chat) m where m->>'de' = 'neg')
    returning o.id, (select coalesce(nullif(short, ''), name) from public.restaurants x where x.id = o.rest_id) as rest`;
  for (const o of rc) await alAdmin("Reclamo sin respuesta · " + String(o.rest || "un negocio"), "El pedido " + num(o.id) + " lleva 24 horas sin respuesta del negocio. Te toca revisarlo.", "pyi-adm-r" + o.id);
  // 079: estados de Pido y Ido publicados de noche con aviso.
  try {
    const nv = await sql`select id from public.novedades where push and push_at is null and not quitado and expires_at > now() and created_at < now() - interval '1 minute' limit 3`;
    for (const n of nv) await novedad(n.id);
  } catch (e) { console.error("novedades", String(e)); }
  // 30 min después de entregado: «¡Buen provecho!» + invitación a calificar (solo app nativa, 7 a. m. a 10 p. m. de Colombia).
  const hora = Number((await sql`select extract(hour from now() at time zone 'America/Bogota')::int as h`)[0].h);
  if (hora >= 7 && hora < 22) {
    const p = await sql`select id from public.orders where status = 'entregado' and customer_uid is not null and rating is null
      and push_estado is distinct from 'provecho' and delivered_at < now() - interval '30 minutes' and delivered_at > now() - interval '3 hours' limit 20`;
    for (const o of p) r.provecho += await provecho(o.id, false);
  }
  return r;
}
// «¡Buen provecho!» al cliente, una sola vez por pedido. ya = sin esperar los 30 min (prueba).
async function provecho(id: number, ya: boolean) {
  const o = await sql`update public.orders o set push_estado = 'provecho'
    where o.id = ${id} and o.status = 'entregado' and o.customer_uid is not null and o.rating is null
      and o.push_estado is distinct from 'provecho' and o.delivered_at > now() - interval '1 day'
      and (${ya} or o.delivered_at < now() - interval '30 minutes')
    returning o.id, o.customer_uid, o.customer->>'name' as name,
      (select coalesce(nullif(short, ''), name) from public.restaurants r where r.id = o.rest_id) as rest`;
  if (!o.length) return 0;
  const ord = o[0];
  const nombre = String(ord.name || "").trim().split(/\s+/)[0];
  const toks = await sql`select token from public.push_native where uid = ${ord.customer_uid}`;
  return await fcmSend(toks.map((t) => t.token), "¡Buen provecho" + (nombre ? ", " + nombre : "") + "! 😋",
    "¿Cómo estuvo tu pedido de " + String(ord.rest || "el restaurante") + "? Toca para calificarlo.", "/#/pedido/" + String(ord.id).padStart(4, "0"), "pyi-c" + ord.id, true);
}
// Quién llama: se le pregunta a Supabase Auth con el token que mandó la app (la puerta ya no revisa la firma, porque el reloj no tiene token).
async function quien(req: Request): Promise<string> {
  const auth = req.headers.get("authorization") || "";
  if (!/^Bearer\s+\S+\.\S+\.\S+$/i.test(auth)) return "";
  try {
    const r = await fetch((Deno.env.get("SUPABASE_URL") || "") + "/auth/v1/user", { headers: { Authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") || "" } });
    if (!r.ok) return "";
    const u = await r.json();
    return u && typeof u.id === "string" ? u.id : "";
  } catch { return ""; }
}

const ESTADOS: Record<string, (r: string) => [string, string]> = {
  preparando: (r) => ["¡" + r + " aceptó tu pedido!", "Ya lo están preparando. Toca para ver cuánto falta."],
  listo: (r) => ["Tu pedido está listo", r + " ya lo tiene listo para recoger."],
  en_camino: (r) => ["Tu pedido va en camino 🛵", "El domiciliario de " + r + " ya salió. Ten el dinero o el código a mano."],
  rechazado: (r) => [r + " no pudo aceptar tu pedido", "Toca para ver el motivo y pedir en otro lugar."],
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    if (body.key) { const k = await vapid(); return json({ publicKey: k.publicKey }); }

    // El negocio vio el pedido (033-negocio.sql): aviso al cliente, una sola vez (solo app nativa).
    const vis = Number(body.visto);
    if (vis) {
      const o = await sql`update public.orders o set push_estado = 'visto'
        where o.id = ${vis} and o.customer_uid is not null and o.status = 'recibido' and o.visto_at is not null
          and o.push_estado is null and o.created_at > now() - interval '1 day'
        returning o.id, o.customer_uid, (select coalesce(nullif(short, ''), name) from public.restaurants r where r.id = o.rest_id) as rest`;
      if (!o.length) return json({ sent: 0 });
      const ord = o[0];
      const toks = await sql`select token from public.push_native where uid = ${ord.customer_uid}`;
      const sent = await fcmSend(toks.map((t) => t.token), String(ord.rest || "El restaurante") + " recibió tu pedido", "Ya lo está revisando. Te avisamos cuando lo acepte.", "/#/pedidos", "pyi-c" + ord.id);
      return json({ sent });
    }

    // Cambio de estado: aviso al cliente (solo app nativa).
    const est = Number(body.estado);
    if (est) {
      const o = await sql`update public.orders o set push_estado = o.status
        where o.id = ${est} and o.customer_uid is not null and o.push_estado is distinct from o.status
          and o.status in ('preparando', 'listo', 'en_camino', 'rechazado') and o.created_at > now() - interval '1 day'
          and (o.status <> 'listo' or o.mode = 'rec')
        returning o.id, o.status, o.customer_uid, (select coalesce(nullif(short, ''), name) from public.restaurants r where r.id = o.rest_id) as rest`;
      if (!o.length) return json({ sent: 0 });
      const ord = o[0];
      const [title, text] = ESTADOS[ord.status](String(ord.rest || "El negocio"));
      const toks = await sql`select token from public.push_native where uid = ${ord.customer_uid}`;
      const sent = await fcmSend(toks.map((t) => t.token), title, text, "/#/pedidos", "pyi-c" + ord.id);
      return json({ sent });
    }

    // 049-agregar.sql: el cliente quiere agregar algo (aviso al negocio) / el negocio respondió (aviso al cliente, app nativa).
    const ag = Number(body.agregar);
    if (ag) {
      const o = await sql`update public.orders set agregar = agregar || '{"push":true}'::jsonb
        where id = ${ag} and agregar is not null and not (agregar ? 'push') and status in ('preparando', 'listo')
        returning id, rest_id, (agregar->>'sub')::int as sub, customer->>'name' as name`;
      if (!o.length) return json({ sent: 0 });
      const nombre = String(o[0].name || "").trim().split(/\s+/)[0] || "El cliente";
      return json({ sent: await alNegocio(o[0].rest_id, "Pedido " + num(o[0].id) + ": quieren agregar algo", nombre + " quiere agregar " + money(o[0].sub) + ". Toca para aceptar o decir que no se puede.", "pyi-a" + o[0].id) });
    }
    const agd = Number(body.agregado);
    if (agd) {
      const o = await sql`select o.id, o.customer_uid, o.agregados->-1->>'estado' as estado, o.total,
          (select coalesce(nullif(short, ''), name) from public.restaurants r where r.id = o.rest_id) as rest
        from public.orders o where o.id = ${agd} and o.customer_uid is not null and o.agregar is null
          and (o.agregados->-1->>'at')::timestamptz > now() - interval '2 minutes'`;
      if (!o.length) return json({ sent: 0 });
      const ok = o[0].estado === "ok", r = String(o[0].rest || "El negocio");
      const toks = await sql`select token from public.push_native where uid = ${o[0].customer_uid}`;
      return json({ sent: await fcmSend(toks.map((t) => t.token), ok ? r + " aceptó lo que agregaste" : r + " no pudo agregarlo", ok ? "Tu nuevo total es " + money(o[0].total) + "." : "Tu pedido sigue igual. Toca para ver.", "/#/pedidos", "pyi-c" + o[0].id) });
    }

    // 068: algo nuevo en el chat de un reclamo.
    const rcl = Number(body.reclamo);
    if (rcl) return json({ sent: await reclamo(rcl) });

    // 079: estado de Pido y Ido con aviso.
    const nov = Number(body.novedad);
    if (nov) return json(await novedad(nov));

    // Cada minuto (cron, 047-recordatorios.sql): pedidos que siguen esperando.
    if (body.recordar) return json(await recordar());
    // Prueba del «¡Buen provecho!» sin esperar (solo pedidos entregados, una vez).
    const pv = Number(body.provecho);
    if (pv) return json({ sent: await provecho(pv, true) });

    // Aviso de prueba al propio negocio (botón «Enviar aviso de prueba»). Aquí sí hace falta saber quién llama.
    if (body.probar) {
      const uid = await quien(req);
      if (!uid) return json({ error: "not_logged" }, 401);
      const rr = await sql`select id from public.restaurants where owner = ${uid}
        union select rest_id from public.rest_staff where uid = ${uid} limit 1`;
      if (!rr.length) return json({ error: "not_owner" }, 403);
      const sent = await alNegocio(rr[0].id, "Aviso de prueba ✅", "Así te suena un pedido nuevo en Pido y Ido.", "pyi-prueba", "Así te suena un pedido nuevo en Pido y Ido.");
      return json({ sent });
    }

    // 056: el negocio publicó un estado o una oferta.
    if (body.seguidores) {
      const uid = await quien(req);
      if (!uid) return json({ error: "not_logged" }, 401);
      const tipo = body.seguidores === "oferta" ? "oferta" : "estado";
      return json(await aSeguidores(uid, tipo, String(body.texto || "")));
    }

    // Pedido nuevo: aviso al negocio.
    const id = Number(body.id);
    if (!id) return json({ error: "id" }, 400);
    return json({ sent: await pedidoNuevo(id) });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
