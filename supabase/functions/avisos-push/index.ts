// Pido y Ido: aviso push al negocio cuando llega un pedido nuevo, aunque la app esté cerrada (026-gemakken.sql).
// La app del cliente la llama justo después de hacer el pedido: { id: <número del pedido> }.
// La app del negocio pide la clave pública con { key: true } para suscribirse.
// Las claves VAPID se crean solas la primera vez y quedan guardadas en Supabase Vault (secreto «pyi_vapid»).
// Cada pedido se avisa una sola vez (orders.push_at) y solo si es de los últimos 10 minutos.
import webpush from "npm:web-push@3.6.7";
import postgres from "npm:postgres@3.4.5";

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const k = await vapid();
    if (body.key) return json({ publicKey: k.publicKey });
    const id = Number(body.id);
    if (!id) return json({ error: "id" }, 400);
    const o = await sql`update public.orders set push_at = now()
      where id = ${id} and push_at is null and created_at > now() - interval '10 minutes'
      returning id, rest_id, total, wish, scheduled_for, customer->>'name' as name`;
    if (!o.length) return json({ sent: 0 });
    const ord = o[0];
    const subs = await sql`select endpoint, p256dh, auth from public.push_subs where rest_id = ${ord.rest_id}`;
    const nombre = String(ord.name || "").trim().split(/\s+/)[0] || "un cliente";
    const payload = JSON.stringify({
      title: (ord.scheduled_for ? "Pedido programado #" : "¡Pedido nuevo #") + String(ord.id).padStart(4, "0") + (ord.scheduled_for ? "" : "!"),
      body: "De " + nombre + (ord.wish ? " · lista por confirmar precio" : " · " + money(ord.total)) + ". Toca para aceptarlo.",
      tag: "pyi-" + ord.id, url: "/#/rest",
    });
    let sent = 0;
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
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
