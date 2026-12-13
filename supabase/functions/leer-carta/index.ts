// Pido y Ido: leer con IA (Claude) las fotos de la carta que mandó un negocio.
// Dos usos:
// - Administración: { id: <id del negocio> } con la sesión de administración (correo + código) lee las fotos que el negocio mandó (menu_fotos).
// - El negocio mismo: { fotos: [urls] } con su sesión; solo fotos suyas del bucket «fotos», máx. 10 lecturas por día.
//   También { pdf: <base64> } (carta en PDF, máx. ~8 MB) o { texto: <filas> } (Excel o CSV leído en el celular).
// Devuelve los platos como líneas «Nombre | precio | descripción | sección» para revisar antes de agregarlos.
// La clave de Claude: secreto ANTHROPIC_API_KEY (Edge Functions > Secrets) o, si no está, Supabase Vault «pyi_anthropic».
import Anthropic from "npm:@anthropic-ai/sdk";
import postgres from "npm:postgres@3.4.5";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SECCIONES = ["Entradas", "Platos", "Combos", "Adicionales", "Bebidas", "Postres"];
const schema = {
  type: "object",
  properties: {
    platos: {
      type: "array",
      items: {
        type: "object",
        properties: {
          nombre: { type: "string" },
          precio: { type: "integer" },
          descripcion: { type: "string" },
          seccion: { type: "string" },
        },
        required: ["nombre", "precio", "descripcion", "seccion"],
        additionalProperties: false,
      },
    },
    dudas: { type: "string" },
  },
  required: ["platos", "dudas"],
  additionalProperties: false,
};

const PROMPT = `Esto (fotos, un PDF o las filas de un Excel) es la carta de un restaurante de un municipio de Colombia. Pasa la carta a una lista de platos para una app de domicilios.
- Un elemento por plato o producto que se pueda pedir, con su precio en pesos colombianos como número entero (ej.: "25.000" o "25 mil" = 25000).
- Si un plato tiene varios tamaños o presentaciones con distinto precio, haz un elemento por cada uno (ej.: "Pizza hawaiana mediana", "Pizza hawaiana grande").
- descripcion: lo que dice la carta del plato, corto (máx. 120 caracteres). Vacío si no dice nada. No inventes ingredientes.
- seccion: la sección de la carta tal como aparece (ej.: "Asados", "Bebidas"). Si no hay secciones, usa una de: ${SECCIONES.join(", ")}.
- Escribe los nombres bien (mayúscula inicial, tildes), sin cambiar lo que son.
- Si un precio no se lee o falta, no lo adivines: deja el plato fuera y nómbralo en «dudas».
- Si viene una tabla (Excel o CSV), cada fila suele ser un producto: usa las columnas de nombre, precio, descripción y categoría que tenga; ignora filas de títulos, totales o columnas como costo, código o inventario.
- dudas: una frase corta en español con lo que no se pudo leer; vacío si todo se leyó bien.`;

const limpio = (s: string, n: number) => String(s || "").replace(/[|\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    let fotos: string[] = [], nombre = "", restId = "";
    const pdf = typeof body.pdf === "string" && /^[A-Za-z0-9+/=]+$/.test(body.pdf.slice(0, 200)) ? body.pdf : "";
    const texto = typeof body.texto === "string" ? body.texto.slice(0, 40000) : "";
    if (pdf.length > 11_500_000) return json({ error: "muy_grande" }, 413);
    if (Array.isArray(body.fotos) || pdf || texto) {
      // El negocio: quién es sale del token (la puerta de Supabase ya revisó la firma).
      const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      let uid = "";
      try { uid = JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub || ""; } catch (_) { /* sin token */ }
      if (!uid) return json({ error: "not_logged" }, 401);
      const rr = await sql`select id, name from public.restaurants where owner = ${uid} limit 1`;
      if (!rr.length) return json({ error: "not_owner" }, 403);
      restId = rr[0].id; nombre = rr[0].name;
      const pre = (Deno.env.get("SUPABASE_URL") || "") + "/storage/v1/object/public/fotos/" + uid + "/";
      fotos = (Array.isArray(body.fotos) ? body.fotos : []).map(String).filter((u: string) => u.startsWith(pre)).slice(0, 6);
      if (!fotos.length && !pdf && !texto.trim()) return json({ error: "sin_fotos" }, 400);
      const usos = await sql`select count(*)::int as n from public.ia_usos where rest_id = ${restId} and at > now() - interval '1 day'`;
      if (usos[0].n >= 10) return json({ error: "ia_limite" }, 429);
    } else {
      // Administración: sesión con correo + código (037-admin-correo.sql). admin_ok lee el token con auth.jwt().
      const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      let claims = "{}";
      try { claims = JSON.stringify(JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))); } catch (_) { /* sin token */ }
      const ok = await sql.begin(async (tx: any) => {
        await tx`select set_config('request.jwt.claims', ${claims}, true)`;
        return await tx`select public.admin_ok(${String(body.key || "")}) as ok`;
      });
      if (!ok[0]?.ok) return json({ error: "not_admin" }, 403);
    }
    let apiKey = Deno.env.get("ANTHROPIC_API_KEY") || "";
    if (!apiKey) { const v = await sql`select decrypted_secret from vault.decrypted_secrets where name = 'pyi_anthropic' limit 1`; apiKey = v[0]?.decrypted_secret || ""; }
    if (!apiKey) return json({ error: "ia_sin_clave" }, 503);
    if (!restId) {
      const r = await sql`select name, menu_fotos from public.restaurants where id = ${String(body.id || "")}`;
      fotos = (r[0]?.menu_fotos || []).filter((u: string) => /^https:\/\//.test(u)).slice(0, 8);
      nombre = r[0]?.name || "";
      if (!fotos.length) return json({ error: "sin_fotos" }, 404);
    }

    const client = new Anthropic({ apiKey });
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema } },
      messages: [{
        role: "user",
        content: [
          ...fotos.map((url) => ({ type: "image" as const, source: { type: "url" as const, url } })),
          ...(pdf ? [{ type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: pdf } }] : []),
          ...(texto.trim() ? [{ type: "text" as const, text: `Filas de la carta (Excel/CSV, columnas separadas por tabulador):\n${texto}` }] : []),
          { type: "text" as const, text: `Negocio: ${nombre}\n\n${PROMPT}` },
        ],
      }],
    } as any);
    if (res.stop_reason === "refusal") return json({ error: "ia_no" }, 422);
    const txt = res.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    const out = JSON.parse(txt);
    const platos = (out.platos || [])
      .filter((p: any) => p && p.nombre && p.precio > 0)
      .map((p: any) => ({ nombre: limpio(p.nombre, 60), precio: Math.round(p.precio), descripcion: limpio(p.descripcion, 140), seccion: limpio(p.seccion, 30) }));
    if (restId) await sql`insert into public.ia_usos (rest_id, fotos, platos) values (${restId}, ${fotos.length + (pdf ? 1 : 0) + (texto.trim() ? 1 : 0)}, ${platos.length})`;
    const lineas = platos.map((p: any) => [p.nombre, p.precio, p.descripcion, p.seccion].join(" | "));
    return json({ platos, lineas: lineas.join("\n"), n: platos.length, dudas: limpio(out.dudas, 300) });
  } catch (e) {
    console.error("leer-carta", e);
    return json({ error: "ia_error" }, 500);
  }
});
