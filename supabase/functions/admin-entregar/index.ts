// Pido y Ido: «Entregar al dueño» desde #/admin (negocios preparados con «(Gracias)» en el nombre).
// Body: { key, id, phone }. Solo administración: admin_ok (correo + código o la clave vieja).
// 1) Crea la cuenta del dueño r<WhatsApp>@pidoyido.app con una clave temporal (o le pone clave temporal si ya existía sin negocio).
// 2) Pasa el negocio a esa cuenta, guarda su WhatsApp, quita «(Gracias)» del nombre y cuenta los 3 meses sin comisión desde hoy.
// 3) La clave temporal vale 7 días; al entrar, la app le pide crear su propia clave (igual que admin_clave_temporal).
// No aprueba el negocio: eso sigue siendo el botón «Aprobar».
import postgres from "npm:postgres@3.4.5";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const URL_ = Deno.env.get("SUPABASE_URL") || "";
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const H = { apikey: SRK, Authorization: "Bearer " + SRK, "Content-Type": "application/json" };
const GRACIAS = /\s*\(\s*gracias\s*\)\s*$/i;

function claveNueva(): string {
  const L = "ABCDEFGHJKMNPQRSTUVWXYZ", b = crypto.getRandomValues(new Uint8Array(4)), n = crypto.getRandomValues(new Uint32Array(1))[0] % 10000;
  return Array.from(b, (x) => L[x % L.length]).join("") + "-" + String(n).padStart(4, "0");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    let claims = "{}";
    try { claims = JSON.stringify(JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))); } catch (_) { /* sin token */ }
    const ok = await sql.begin(async (tx: any) => {
      await tx`select set_config('request.jwt.claims', ${claims}, true)`;
      return await tx`select public.admin_ok(${String(body.key || "")}) as ok`;
    });
    if (!ok[0]?.ok) return json({ error: "not_admin" }, 403);

    const id = String(body.id || "");
    const phone = String(body.phone || "").replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, "");
    if (!/^3\d{9}$/.test(phone)) return json({ error: "telefono" }, 400);
    const r = await sql`select name, owner from public.restaurants where id = ${id}`;
    if (!r.length) return json({ error: "no_existe" }, 404);
    if (!GRACIAS.test(String(r[0].name || ""))) return json({ error: "ya_tiene_dueno" }, 400);

    const email = `r${phone}@pidoyido.app`, clave = claveNueva();
    const u = await sql`select u.id, (select count(*) from public.restaurants x where x.owner = u.id)::int as n from auth.users u where lower(u.email) = ${email}`;
    let uid: string;
    if (u.length) {
      if (u[0].n > 0) return json({ error: "numero_ocupado" }, 409);
      uid = String(u[0].id);
      const p = await fetch(`${URL_}/auth/v1/admin/users/${uid}`, { method: "PUT", headers: H, body: JSON.stringify({ password: clave, email_confirm: true }) });
      if (!p.ok) { console.error("update user", p.status, (await p.text()).slice(0, 300)); return json({ error: "cuenta" }, 500); }
    } else {
      const c = await fetch(`${URL_}/auth/v1/admin/users`, { method: "POST", headers: H, body: JSON.stringify({ email, password: clave, email_confirm: true }) });
      const cd = await c.json().catch(() => ({}));
      uid = cd.id || (cd.user && cd.user.id);
      if (!c.ok || !uid) { console.error("create user", c.status, JSON.stringify(cd).slice(0, 300)); return json({ error: "cuenta" }, 500); }
    }

    const out = await sql.begin(async (tx: any) => {
      await tx`select set_config('request.jwt.claims', ${claims}, true)`;
      const up = await tx`update public.restaurants
        set owner = ${uid}::uuid, phone = ${phone}, name = regexp_replace(name, '\\s*\\(\\s*gracias\\s*\\)\\s*$', '', 'i'),
            gratis_hasta = ((now() at time zone 'America/Bogota')::date + interval '3 months')::date
        where id = ${id} and name ~* '\\(\\s*gracias\\s*\\)\\s*$' returning name, gratis_hasta`;
      if (!up.length) throw new Error("ya_tiene_dueno");
      await tx`delete from auth.sessions where user_id = ${uid}::uuid`;
      await tx`delete from public.rest_recovery where owner = ${uid}::uuid`;
      const e = await tx`insert into public.pyi_clave_temp (uid, expira, origen, ayudante) values (${uid}::uuid, now() + interval '7 days', 'admin', null)
        on conflict (uid) do update set expira = excluded.expira, origen = excluded.origen, ayudante = null, vencida = false, created_at = now()
        returning expira`;
      await tx`insert into public.pyi_audit (actor, accion, rest_id) values (public.pyi_actor(), 'admin_entregar', ${id})`;
      return { name: up[0].name, gratis_hasta: up[0].gratis_hasta, expira: e[0].expira };
    });
    return json({ clave, phone, name: out.name, expira: out.expira, gratis_hasta: out.gratis_hasta });
  } catch (e) {
    console.error("admin-entregar", e);
    return json({ error: String((e as Error)?.message) === "ya_tiene_dueno" ? "ya_tiene_dueno" : "error" }, 500);
  }
});
