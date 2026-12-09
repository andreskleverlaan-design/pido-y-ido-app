// Pido y Ido: leer con IA (Claude) las fotos de la carta que mandó un negocio.
// Solo para la página de administración: { key: <clave admin>, id: <id del negocio> }.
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

const PROMPT = `Estas fotos son la carta de un restaurante de un municipio de Colombia. Pasa la carta a una lista de platos para una app de domicilios.
- Un elemento por plato o producto que se pueda pedir, con su precio en pesos colombianos como número entero (ej.: "25.000" o "25 mil" = 25000).
- Si un plato tiene varios tamaños o presentaciones con distinto precio, haz un elemento por cada uno (ej.: "Pizza hawaiana mediana", "Pizza hawaiana grande").
- descripcion: lo que dice la carta del plato, corto (máx. 120 caracteres). Vacío si no dice nada. No inventes ingredientes.
- seccion: la sección de la carta tal como aparece (ej.: "Asados", "Bebidas"). Si no hay secciones, usa una de: ${SECCIONES.join(", ")}.
- Escribe los nombres bien (mayúscula inicial, tildes), sin cambiar lo que son.
- Si un precio no se lee o falta, no lo adivines: deja el plato fuera y nómbralo en «dudas».
- dudas: una frase corta en español con lo que no se pudo leer; vacío si todo se leyó bien.`;

const limpio = (s: string, n: number) => String(s || "").replace(/[|\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const ok = await sql`select public.admin_ok(${String(body.key || "")}) as ok`;
    if (!ok[0]?.ok) return json({ error: "not_admin" }, 403);
    let apiKey = Deno.env.get("ANTHROPIC_API_KEY") || "";
    if (!apiKey) { const v = await sql`select decrypted_secret from vault.decrypted_secrets where name = 'pyi_anthropic' limit 1`; apiKey = v[0]?.decrypted_secret || ""; }
    if (!apiKey) return json({ error: "ia_sin_clave" }, 503);
    const r = await sql`select name, menu_fotos from public.restaurants where id = ${String(body.id || "")}`;
    const fotos: string[] = (r[0]?.menu_fotos || []).filter((u: string) => /^https:\/\//.test(u)).slice(0, 8);
    if (!fotos.length) return json({ error: "sin_fotos" }, 404);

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
          { type: "text" as const, text: `Negocio: ${r[0].name}\n\n${PROMPT}` },
        ],
      }],
    } as any);
    if (res.stop_reason === "refusal") return json({ error: "ia_no" }, 422);
    const txt = res.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    const out = JSON.parse(txt);
    const lineas = (out.platos || [])
      .filter((p: any) => p && p.nombre && p.precio > 0)
      .map((p: any) => [limpio(p.nombre, 60), Math.round(p.precio), limpio(p.descripcion, 140), limpio(p.seccion, 30)].join(" | "));
    return json({ lineas: lineas.join("\n"), n: lineas.length, dudas: limpio(out.dudas, 300) });
  } catch (e) {
    console.error("leer-carta", e);
    return json({ error: "ia_error" }, 500);
  }
});
