// Pido y Ido: borrar desde la administración (#/admin y beheer/) un domiciliario o un negocio. No se puede deshacer.
// Body: { key, tipo: 'rider' | 'negocio', id }. Solo administración: admin_ok (correo + código o la clave vieja).
// - rider: borra su foto y documentos (bucket privado «domis») y la fila de riders (con rest_riders / rider_interes).
// - negocio: borra sus fotos (bucket «fotos», carpeta del dueño) y la fila de restaurants; en cascada se van sus pedidos,
//   contacto, equipo, facturas, estados, etc. La cuenta de inicio de sesión del dueño se queda (puede volver a registrarse).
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

async function borrarArchivos(bucket: string, paths: string[]) {
  paths = paths.filter((p) => p && !/^https?:/.test(p));
  if (!paths.length) return 0;
  const r = await fetch(`${URL_}/storage/v1/object/${bucket}`, { method: "DELETE", headers: H, body: JSON.stringify({ prefixes: paths }) });
  return r.ok ? paths.length : 0;
}
async function listar(bucket: string, prefix: string): Promise<string[]> {
  const out: string[] = [];
  const r = await fetch(`${URL_}/storage/v1/object/list/${bucket}`, { method: "POST", headers: H, body: JSON.stringify({ prefix, limit: 1000, offset: 0 }) });
  if (!r.ok) return out;
  for (const f of await r.json()) if (f && f.name && f.id) out.push(prefix + f.name);
  return out;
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
    if (body.tipo === "rider") {
      const r = await sql`select foto, doc_paths from public.riders where id::text = ${id}`;
      if (!r.length) return json({ error: "no_existe" }, 404);
      const docs = r[0].doc_paths && typeof r[0].doc_paths === "object" ? Object.values(r[0].doc_paths).map(String) : [];
      const archivos = await borrarArchivos("domis", [String(r[0].foto || ""), ...docs]);
      await sql`delete from public.riders where id::text = ${id}`;
      return json({ ok: true, archivos });
    }
    if (body.tipo === "negocio") {
      const r = await sql`select owner, (select count(*)::int from public.orders o where o.rest_id = restaurants.id) as pedidos from public.restaurants where id = ${id}`;
      if (!r.length) return json({ error: "no_existe" }, 404);
      let archivos = 0;
      const owner = String(r[0].owner || "");
      // Solo si el dueño no tiene otro negocio (sus fotos están en la carpeta de su cuenta).
      const otros = owner ? await sql`select count(*)::int as n from public.restaurants where owner::text = ${owner} and id <> ${id}` : [{ n: 1 }];
      if (owner && !otros[0].n) archivos = await borrarArchivos("fotos", await listar("fotos", owner + "/"));
      await sql`delete from public.restaurants where id = ${id}`;
      return json({ ok: true, pedidos: r[0].pedidos, archivos });
    }
    return json({ error: "tipo" }, 400);
  } catch (e) {
    console.error("admin-borrar", e);
    return json({ error: "error" }, 500);
  }
});
