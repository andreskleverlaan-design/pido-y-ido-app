// Pido y Ido: aviso a la administración cuando la app falla (086-fallos-app.sql). La base de datos llama { id: <fallo> }.
// Va aparte de avisos-push a propósito: si esto se daña, los avisos de pedidos siguen igual.
// verify_jwt = false (lo llama la base de datos). Solo avisa si la base de datos lo pidió, y una sola vez por fallo.
import webpush from "npm:web-push@3.6.7";
import postgres from "npm:postgres@3.4.5";
import { importPKCS8, SignJWT } from "npm:jose@5.9.6";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1 });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });

let keys: { publicKey: string; privateKey: string } | null = null;
async function vapid() {
  if (keys) return keys;
  const rows = await sql`select decrypted_secret from vault.decrypted_secrets where name = 'pyi_vapid' limit 1`;
  if (!rows.length) throw new Error("sin pyi_vapid"); // las claves las crea avisos-push, nunca esta función
  keys = JSON.parse(rows[0].decrypted_secret);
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
      await sql`delete from public.push_admin where token = ${token}`;
    }
    else console.error("fcm", r.status, t);
  }));
  return sent;
}

// Celulares de la administración (push_admin, 047).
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
const TITULO: Record<string, string> = {
  pantalla: "Una pantalla de la app falla", carga: "Los datos de la app no cargan", base: "La base de datos rechaza algo", js: "La app tiene un error", lento: "Una pantalla se queda cargando",
};
Deno.serve(async (req) => {
  try {
    const id = Number((await req.json().catch(() => ({})))?.id);
    if (!Number.isSafeInteger(id) || id <= 0) return json({ error: "id" }, 400);
    const r = await sql`update public.app_fallos set avisado_at = now()
      where id = ${id} and pedir_at is not null and avisado_at is null and resuelto_at is null returning id, tipo, pantalla, mensaje, celulares`;
    if (!r.length) return json({ sent: 0 });
    const f = r[0], cel = f.celulares + (f.celulares === 1 ? " celular" : " celulares");
    const sent = await alAdmin("⚠️ " + (TITULO[f.tipo] || TITULO.js), [f.pantalla, cel, String(f.mensaje).slice(0, 90)].filter(Boolean).join(" · "), "pyi-f" + f.id);
    return json({ sent });
  } catch (e) {
    console.error("avisos-fallos", String(e));
    return json({ error: "error" }, 500);
  }
});
