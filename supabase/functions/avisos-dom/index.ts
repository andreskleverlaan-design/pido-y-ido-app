// Avisos de los chats del domiciliario (069-chat-domiciliario.sql). Lo llama la app; verify_jwt = false como avisos-push.
// Cada rama compara con orders.dom_push y solo avisa lo que todavía no se avisó, así que llamarla de más no hace daño.
//   { domi: <pedido> }     el negocio eligió domiciliario (o cambió la hora): aviso al celular del domiciliario.
//   { domchat: <pedido> }  mensaje nuevo en un chat: aviso al otro lado (cliente, domiciliario o negocio).
//   { domresp: <pedido> }  el domiciliario aceptó, dijo que no puede o recogió: aviso al negocio.
//   { dominv: <negocio> }  el negocio invitó a uno o varios domiciliarios (088): aviso a cada uno, una sola vez.
//   { dominvok: <negocio> } un domiciliario aceptó la invitación (088): aviso al negocio, una sola vez.
//   { propina: <pedido> }   el cliente dio una propina (089): aviso al domiciliario, una sola vez.
//   { propgracias: <propina> } el domiciliario dio las gracias (089): aviso al cliente, una sola vez.
//   { propmeta: <meta> }    el domiciliario cumplió o cambió su meta (089): aviso a quienes le ayudaron, una sola vez.
// Usa las mismas claves que avisos-push: VAPID en Vault «pyi_vapid», Firebase en FCM_SERVICE_ACCOUNT o Vault «pyi_fcm».
import webpush from "npm:web-push@3.6.7";
import postgres from "npm:postgres@3.4.5";
import { importPKCS8, SignJWT } from "npm:jose@5.9.6";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const num = (id: number) => "#" + String(id).padStart(4, "0");
const uno = (s: unknown, alt: string) => String(s || "").trim().split(/\s+/)[0] || alt;

let keys: { publicKey: string; privateKey: string } | null = null;
async function vapid() {
  if (keys) return keys;
  const rows = await sql`select decrypted_secret from vault.decrypted_secrets where name = 'pyi_vapid' limit 1`;
  if (!rows.length) throw new Error("sin_vapid");
  keys = JSON.parse(rows[0].decrypted_secret);
  webpush.setVapidDetails("mailto:ayuda@pidoyido.co", keys!.publicKey, keys!.privateKey);
  return keys!;
}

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
async function fcmSend(tokens: string[], title: string, body: string, url: string, tag: string) {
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
        android: { priority: "HIGH", ttl: "900s", notification: { sound: "default", tag, channel_id: "pedidos" } },
        apns: { headers: { "apns-priority": "10" }, payload: { aps: { sound: "default", "thread-id": tag } } },
      } }),
    });
    if (r.ok) { sent++; return; }
    const t = await r.text();
    if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(t)) await sql`delete from public.push_native where token = ${token}`;
    else console.error("fcm", r.status, t);
  }));
  return sent;
}
async function web(tabla: "push_subs" | "push_cli", subs: { endpoint: string; p256dh: string; auth: string }[], payload: string) {
  if (!subs.length) return 0;
  await vapid();
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 900, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        if (tabla === "push_subs") await sql`delete from public.push_subs where endpoint = ${s.endpoint}`;
        else await sql`delete from public.push_cli where endpoint = ${s.endpoint}`;
      } else console.error("push", tabla, code, String(e));
    }
  }));
  return sent;
}
// A todos los celulares de un negocio.
async function alNegocio(restId: string, title: string, text: string, tag: string) {
  const subs = await sql`select endpoint, p256dh, auth from public.push_subs where rest_id = ${restId}`;
  let sent = await web("push_subs", subs as never, JSON.stringify({ title, body: text, tag, url: "/#/rest" }));
  const nat = await sql`select token from public.push_native where rest_id = ${restId}`;
  sent += await fcmSend(nat.map((t) => t.token), title, text, "/#/rest", tag);
  return sent;
}
// A una persona (cliente o domiciliario) por su cuenta.
async function aPersona(uid: string | null, title: string, text: string, url: string, tag: string) {
  if (!uid) return 0;
  const subs = await sql`select endpoint, p256dh, auth from public.push_cli where uid = ${uid}`;
  let sent = await web("push_cli", subs as never, JSON.stringify({ title, body: text, tag, url }));
  const nat = await sql`select token from public.push_native where uid = ${uid}`;
  sent += await fcmSend(nat.map((t) => t.token), title, text, url, tag);
  return sent;
}

type Ord = {
  id: number; rest_id: string; customer_uid: string | null; status: string; rider_id: string | null; ready_at: string | null; picked_at: string | null;
  rider_ok: string | null; rider_ok_rider: string | null; name: string | null; rest: string | null; dom_push: Record<string, unknown>;
  chat_cd: { de: string; t?: string }[]; chat_nd: { de: string; t?: string }[]; dom_uid: string | null; dom_name: string | null;
};
async function pedido(id: number): Promise<Ord | null> {
  const o = await sql`select o.id, o.rest_id, o.customer_uid, o.status, o.rider_id, o.ready_at, o.picked_at, o.rider_ok, o.rider_ok_rider,
      o.customer->>'name' as name, o.dom_push, o.chat_cd,
      coalesce((select msgs from public.order_chat_nd n where n.order_id = o.id), '[]'::jsonb) as chat_nd,
      (select coalesce(nullif(short, ''), name) from public.restaurants r where r.id = o.rest_id) as rest,
      (select rd.owner from public.riders rd where rd.id::text = o.rider_id
         and not exists (select 1 from public.restaurants r2 where r2.owner = rd.owner and r2.id = o.rest_id)) as dom_uid,
      coalesce(o.rider->>'name', (select rd.name from public.riders rd where rd.id::text = o.rider_id)) as dom_name
    from public.orders o
    where o.id = ${id} and coalesce(o.rider_id, 'yo') <> 'yo' and o.created_at > now() - interval '2 days'`;
  return o.length ? (o[0] as unknown as Ord) : null;
}
// Guarda lo avisado solo si nadie más lo guardó mientras tanto (dos llamadas seguidas no avisan dos veces).
async function marcar(o: Ord, cambio: Record<string, unknown>) {
  const r = await sql`update public.orders set dom_push = dom_push || ${JSON.stringify(cambio)}::jsonb
    where id = ${o.id} and dom_push = ${JSON.stringify(o.dom_push || {})}::jsonb returning id`;
  return r.length > 0;
}
const corto = (m: { t?: string }) => m.t ? String(m.t).slice(0, 110) : "Te mandó una foto.";
const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" });

async function domi(id: number) {
  const o = await pedido(id);
  if (!o || !["preparando", "listo", "en_camino"].includes(o.status) || o.picked_at) return 0;
  const firma = o.rider_id + "|" + (o.ready_at || "") + "|" + o.status;
  if (o.dom_push?.asig === firma || !(await marcar(o, { asig: firma }))) return 0;
  const rest = String(o.rest || "Un negocio");
  const text = o.status === "preparando" && o.ready_at ? "Recoger a las " + hora(o.ready_at) + ". Toca para aceptar." : "Ya está listo. Toca para aceptar y pasa por él.";
  return await aPersona(o.dom_uid, "Domicilio " + num(o.id) + " · " + rest, text, "/#/dom", "pyi-d" + o.id);
}
async function domchat(id: number) {
  const o = await pedido(id);
  if (!o) return 0;
  const cd = Array.isArray(o.chat_cd) ? o.chat_cd : [], nd = Array.isArray(o.chat_nd) ? o.chat_nd : [];
  const ncd = Number(o.dom_push?.cd || 0), nnd = Number(o.dom_push?.nd || 0);
  if (cd.length <= ncd && nd.length <= nnd) return 0;
  if (!(await marcar(o, { cd: cd.length, nd: nd.length }))) return 0;
  const rest = String(o.rest || "El negocio"), cli = uno(o.name, "El cliente"), dom = uno(o.dom_name, "Tu domiciliario");
  const n4 = String(o.id).padStart(4, "0");
  let sent = 0;
  const ult = (l: { de: string; t?: string }[], de: string) => { const x = l.filter((m) => m.de === de); return x.length ? x[x.length - 1] : null; };
  const c1 = ult(cd.slice(ncd), "cli"), c2 = ult(cd.slice(ncd), "dom"), n1 = ult(nd.slice(nnd), "neg"), n2 = ult(nd.slice(nnd), "dom");
  if (c1) sent += await aPersona(o.dom_uid, cli + " te escribió · " + num(o.id), corto(c1), "/#/dom", "pyi-dc" + o.id);
  if (c2) sent += await aPersona(o.customer_uid, dom + " trae tu pedido y te escribió", corto(c2), "/#/pedido/" + n4 + "/chat", "pyi-dc" + o.id);
  if (n1) sent += await aPersona(o.dom_uid, rest + " te escribió · " + num(o.id), corto(n1), "/#/dom", "pyi-dn" + o.id);
  if (n2) sent += await alNegocio(o.rest_id, dom + " escribió · pedido " + num(o.id), corto(n2), "pyi-dn" + o.id);
  return sent;
}
async function domresp(id: number) {
  const o = await pedido(id);
  if (!o) return 0;
  const ok = o.rider_ok_rider === o.rider_id ? o.rider_ok : null;
  const firma = o.rider_id + "|" + (o.picked_at ? "recogido" : ok || "");
  if (firma.endsWith("|") || o.dom_push?.resp === firma || !(await marcar(o, { resp: firma }))) return 0;
  const dom = uno(o.dom_name, "Tu domiciliario"), tag = "pyi-dr" + o.id;
  if (o.picked_at) return await alNegocio(o.rest_id, dom + " recogió el pedido " + num(o.id), "Va en camino donde " + uno(o.name, "el cliente") + ".", tag);
  if (ok === "si") return await alNegocio(o.rest_id, dom + " aceptó el pedido " + num(o.id) + " ✅", "Ya sabe que tiene que pasar por él.", tag);
  return await alNegocio(o.rest_id, dom + " no puede llevar el " + num(o.id), "Elige a otra persona para este pedido.", tag);
}
// Invitaciones (088-invitar-domiciliario.sql): se marcan en el mismo paso en que se leen, así nadie recibe dos avisos.
async function dominv(restId: string) {
  const l = await sql`update public.dom_invitaciones i set avisado_at = now() from public.riders rd, public.restaurants r
    where i.rest_id = ${restId} and i.estado = 'nueva' and i.avisado_at is null and i.created_at > now() - interval '1 day' and rd.id = i.rider_id and r.id = i.rest_id
    returning rd.owner as uid, coalesce(nullif(r.short, ''), r.name) as rest`;
  let sent = 0;
  for (const x of l) sent += await aPersona(x.uid, x.rest + " te invita a llevar sus pedidos", "Mira la invitación. Tú decides.", "/#/dom/invitaciones", "pyi-inv-" + restId);
  return sent;
}
async function dominvok(restId: string) {
  const l = await sql`update public.dom_invitaciones i set resp_avisado_at = now() from public.riders rd
    where i.rest_id = ${restId} and i.estado = 'si' and i.resp_avisado_at is null and i.respondida_at > now() - interval '1 day' and rd.id = i.rider_id
    returning rd.name`;
  let sent = 0;
  for (const x of l) sent += await alNegocio(restId, uno(x.name, "El domiciliario") + " aceptó tu invitación ✅", "Ya está en Mis domiciliarios.", "pyi-inv-" + restId);
  return sent;
}

// Propinas (089-propinas.sql). El negocio nunca recibe estos avisos.
const pesos = (n: number) => "$" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const baja = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
async function propina(id: number) {
  const l = await sql`update public.propinas p set avisado_at = now() from public.orders o
    where p.order_id = ${id} and o.id = p.order_id and p.avisado_at is null and p.created_at > now() - interval '1 day'
    returning p.id, p.dom_uid, p.valor, p.medio, p.para_meta, o.customer->>'name' as name, (select m.texto from public.prop_metas m where m.id = p.meta_id) as meta`;
  let sent = 0;
  for (const x of l) {
    const cli = uno(x.name, "Un cliente");
    sent += await aPersona(x.dom_uid, cli + (x.medio === "cambio" ? " te dejó el cambio: " : " te dio ") + pesos(x.valor), x.para_meta && x.meta ? "Es para tu meta: " + baja(x.meta) + ". Dale las gracias." : "Es tu propina. Dale las gracias.", "/#/dom/propinas/" + x.id, "pyi-prop" + id);
  }
  return sent;
}
async function propgracias(id: number) {
  const l = await sql`update public.propinas p set gracias_avisado_at = now()
    where p.id = ${id} and p.gracias_at is not null and p.gracias_avisado_at is null and p.reportada_at is null and p.gracias_at > now() - interval '1 day'
    returning p.uid, p.order_id, p.gracias, (select rd.name from public.riders rd where rd.owner = p.dom_uid order by rd.created_at limit 1) as dom`;
  let sent = 0;
  for (const x of l) sent += await aPersona(x.uid, uno(x.dom, "Tu domiciliario") + " te mandó las gracias", x.gracias, "/#/propina/" + String(x.order_id).padStart(4, "0"), "pyi-grac" + id);
  return sent;
}
async function propmeta(id: number) {
  const l = await sql`update public.prop_metas m set avisado_at = now()
    where m.id = ${id} and m.estado <> 'activa' and m.avisado_at is null and m.cerrada_at > now() - interval '1 day'
    returning m.id, m.texto, m.nueva, m.estado, m.mensaje, (select rd.name from public.riders rd where rd.owner = m.uid order by rd.created_at limit 1) as dom`;
  let sent = 0;
  for (const m of l) {
    const dom = uno(m.dom, "Tu domiciliario"), ok = m.estado === "cumplida";
    const a = await sql`select uid from public.prop_meta_publico(${id})`;
    for (const x of a) sent += await aPersona(x.uid, ok ? dom + " ya cumplió su meta: " + baja(m.texto) : dom + " cambió su meta: " + baja(m.nueva), m.mensaje || (ok ? "¡Gracias por ayudarle!" : "Tu ayuda le sigue sirviendo."), "/#/inicio", "pyi-meta" + id);
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const a = Number(body.domi), b = Number(body.domchat), c = Number(body.domresp);
    if (a) return json({ sent: await domi(a) });
    if (b) return json({ sent: await domchat(b) });
    if (c) return json({ sent: await domresp(c) });
    if (typeof body.dominv === "string" && body.dominv) return json({ sent: await dominv(body.dominv) });
    if (typeof body.dominvok === "string" && body.dominvok) return json({ sent: await dominvok(body.dominvok) });
    const p = Number(body.propina), g = Number(body.propgracias), m = Number(body.propmeta);
    if (p) return json({ sent: await propina(p) });
    if (g) return json({ sent: await propgracias(g) });
    if (m) return json({ sent: await propmeta(m) });
    return json({ error: "id" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
