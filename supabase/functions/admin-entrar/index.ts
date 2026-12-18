// Pido y Ido: «Entrar como este negocio» desde #/admin, para dar soporte.
// Body: { key, id }. Solo administración: admin_ok (correo + código o la clave vieja).
// Crea una sesión NUEVA de la cuenta del dueño (enlace mágico generado aquí, nunca se manda correo).
// La clave del dueño no cambia y sus otras sesiones siguen. Cada entrada queda en pyi_admin_entradas.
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    let claims = "{}", quien = "clave";
    try {
      const c = JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      claims = JSON.stringify(c);
      if (c && c.email) quien = String(c.email);
    } catch (_) { /* sin token */ }
    const ok = await sql.begin(async (tx: any) => {
      await tx`select set_config('request.jwt.claims', ${claims}, true)`;
      return await tx`select public.admin_ok(${String(body.key || "")}) as ok, public.admin_correo_ok() as correo`;
    });
    if (!ok[0]?.ok) return json({ error: "not_admin" }, 403);
    if (!ok[0]?.correo) quien = "clave";
    const id = String(body.id || "");
    const r = await sql`select r.name, u.email from public.restaurants r join auth.users u on u.id = r.owner where r.id = ${id}`;
    if (!r.length) return json({ error: "no_existe" }, 404);
    const email = String(r[0].email || "");
    if (!/^r\d{10}@pidoyido\.app$/.test(email)) return json({ error: "cuenta" }, 400);
    // 1) enlace mágico (solo el token, no se manda nada)  2) se cambia aquí mismo por una sesión.
    const g = await fetch(`${URL_}/auth/v1/admin/generate_link`, { method: "POST", headers: H, body: JSON.stringify({ type: "magiclink", email }) });
    const gd = await g.json().catch(() => ({}));
    const th = gd.hashed_token || (gd.properties && gd.properties.hashed_token);
    if (!g.ok || !th) { console.error("generate_link", g.status, JSON.stringify(gd).slice(0, 300)); return json({ error: "link" }, 500); }
    const v = await fetch(`${URL_}/auth/v1/verify`, { method: "POST", headers: H, body: JSON.stringify({ type: "magiclink", token_hash: th }) });
    const s = await v.json().catch(() => ({}));
    if (!v.ok || !s.access_token) { console.error("verify", v.status, JSON.stringify(s).slice(0, 300)); return json({ error: "sesion" }, 500); }
    await sql`insert into public.pyi_admin_entradas (rest_id, quien) values (${id}, ${quien})`;
    return json({ access_token: s.access_token, refresh_token: s.refresh_token, name: r[0].name });
  } catch (e) {
    console.error("admin-entrar", e);
    return json({ error: "error" }, 500);
  }
});
