// Pido y Ido: avisos push.
// 1) Pedido nuevo al negocio, aunque la app esté cerrada (026-gemakken.sql). La app del cliente llama { id: <pedido> }.
//    Llega por web push (página instalada) y por Firebase (app de iPhone/Android, 030-app-movil.sql).
// 3) «El restaurante recibió tu pedido» al cliente con { visto: <pedido> } cuando el negocio lo ve.
// 2) Cambio de estado al cliente (aceptado, listo, en camino, rechazado). La app del negocio llama { estado: <pedido> }
//    después de cambiarlo. Solo llega a clientes con la app de la tienda (push_native). Cada estado se avisa una vez (orders.push_estado).
// La app web del negocio pide la clave pública con { key: true } para suscribirse.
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

    // El negocio vio el pedido (032-negocio.sql): aviso al cliente, una sola vez (solo app nativa).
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

    // Pedido nuevo: aviso al negocio.
    const id = Number(body.id);
    if (!id) return json({ error: "id" }, 400);
    const o = await sql`update public.orders set push_at = now()
      where id = ${id} and push_at is null and created_at > now() - interval '10 minutes'
      returning id, rest_id, total, wish, scheduled_for, customer->>'name' as name`;
    if (!o.length) return json({ sent: 0 });
    const ord = o[0];
    const nombre = String(ord.name || "").trim().split(/\s+/)[0] || "un cliente";
    const title = (ord.scheduled_for ? "Pedido programado #" : "¡Pedido nuevo #") + String(ord.id).padStart(4, "0") + (ord.scheduled_for ? "" : "!");
    const text = "De " + nombre + (ord.wish ? " · lista por confirmar precio" : " · " + money(ord.total)) + ". Toca para aceptarlo.";
    const tag = "pyi-" + ord.id;
    let sent = 0;
    const subs = await sql`select endpoint, p256dh, auth from public.push_subs where rest_id = ${ord.rest_id}`;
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
    const nat = await sql`select token from public.push_native where rest_id = ${ord.rest_id}`;
    sent += await fcmSend(nat.map((t) => t.token), title, text, "/#/rest", tag);
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
