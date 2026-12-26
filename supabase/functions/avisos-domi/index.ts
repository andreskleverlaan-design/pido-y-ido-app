// «¡Ya puedes pedir en Donde Liz con Fabian!»: aviso a los clientes de un domiciliario cuando un negocio abre en la app (084-domi-clientes.sql).
// La llama el cron pyi-dom-avisos cada 5 minutos, solo si hay a quién avisarle; verify_jwt = false como avisos-dom.
// dom_avisos_tomar() decide a quién y lo marca antes de mandar, así que llamarla de más no hace daño ni repite avisos.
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
        android: { priority: "NORMAL", ttl: "14400s", notification: { sound: "default", tag, channel_id: "pedidos" } },
        apns: { headers: { "apns-priority": "5" }, payload: { aps: { sound: "default", "thread-id": tag } } },
      } }),
    });
    if (r.ok) { sent++; return; }
    const t = await r.text();
    if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(t)) await sql`delete from public.push_native where token = ${token}`;
    else console.error("fcm", r.status, t);
  }));
  return sent;
}
async function web(subs: { endpoint: string; p256dh: string; auth: string }[], payload: string) {
  if (!subs.length) return 0;
  await vapid();
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 14400, urgency: "normal" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        await sql`delete from public.push_cli where endpoint = ${s.endpoint}`;
      } else console.error("push", code, String(e));
    }
  }));
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    // De noche no se avisa, tampoco si alguien llama la función a mano.
    const h = (new Date().getUTCHours() + 19) % 24;
    if (h < 7 || h >= 21) return json({ sent: 0 });
    const l = await sql`select uid, rest_id, negocio, domi, lleva from public.dom_avisos_tomar()`;
    let sent = 0;
    for (let i = 0; i < l.length; i += 20) {
      const n = await Promise.all(l.slice(i, i + 20).map(async (x) => {
        const title = `¡Ya puedes pedir en ${x.negocio} con ${x.domi}!`, url = "/#/r/" + x.rest_id, tag = "pyi-neg-" + x.rest_id;
        const text = x.lleva ? `Mira el menú y elige a ${x.domi} al confirmar.` : `Elige a ${x.domi} al confirmar y el negocio decide.`;
        const subs = await sql`select endpoint, p256dh, auth from public.push_cli where uid = ${x.uid}`;
        const nat = await sql`select token from public.push_native where uid = ${x.uid} and rest_id is null`;
        return (await web(subs as never, JSON.stringify({ title, body: text, tag, url }))) + (await fcmSend(nat.map((t) => t.token), title, text, url, tag));
      }));
      sent += n.reduce((a, b) => a + b, 0);
    }
    return json({ clientes: l.length, sent });
  } catch (e) {
    console.error(e);
    return json({ error: "interno" }, 500);
  }
});
