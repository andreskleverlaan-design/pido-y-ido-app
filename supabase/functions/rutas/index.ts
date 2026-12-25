// Pido y Ido: distancia por la vía (en moto) de los negocios a la casa del cliente, y la vereda del punto.
// Body: { geo: { lat, lng }, rest? } (rest = incluir también ese negocio aunque aún no esté aprobado). Responde { r: { <restId>: { m, s, est? } }, vereda, municipio }.
// Solo consulta a Google los negocios que cobran por km (fee_km) y que llegan hasta ese punto; lo demás es estimado.
// Lo consultado queda en public.rutas: place_order cobra con eso y la misma dirección no se vuelve a pagar.
// Secretos: GOOGLE_ROUTES_KEY (clave de servidor, solo Routes API). Opcionales: RUTAS_MODO (TWO_WHEELER), RUTAS_TOPE_DIA (3000).
import postgres from "npm:postgres@3.4.5";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const KEY = Deno.env.get("GOOGLE_ROUTES_KEY") || "";
const MODO = Deno.env.get("RUTAS_MODO") || "TWO_WHEELER";
const TOPE = +(Deno.env.get("RUTAS_TOPE_DIA") || 3000);
const VEREDAS = "https://services.arcgis.com/deQSb0Gn7gDPf3uV/arcgis/rest/services/Limites_Veredales/FeatureServer/0/query";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const rad = Math.PI / 180;
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
// Estimado sin Google: línea recta × 1,3 y 25 km/h.
const est = (d: number) => ({ m: Math.round(d * 1300), s: Math.round(d * 1.3 / 25 * 3600), est: true });
const titulo = (t: string) => String(t || "").toLowerCase().replace(/(^|[\s(-])([a-záéíóúñ])/g, (_m, a, b) => a + b.toUpperCase()).replace(/\s+/g, " ").trim();

async function matriz(origenes: { lat: number; lng: number }[], destino: { lat: number; lng: number }) {
  const wp = (p: { lat: number; lng: number }) => ({ waypoint: { location: { latLng: { latitude: p.lat, longitude: p.lng } } } });
  const r = await fetch("https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix", {
    method: "POST", signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": KEY, "X-Goog-FieldMask": "originIndex,distanceMeters,duration,condition" },
    body: JSON.stringify({ origins: origenes.map(wp), destinations: [wp(destino)], travelMode: MODO }),
  });
  if (!r.ok) throw new Error("google " + r.status + " " + (await r.text()).slice(0, 200));
  const out: ({ m: number; s: number } | null)[] = origenes.map(() => null);
  for (const e of await r.json()) {
    if (e && e.condition === "ROUTE_EXISTS" && typeof e.distanceMeters === "number") out[e.originIndex || 0] = { m: e.distanceMeters, s: parseInt(String(e.duration || "0")) || 0 };
  }
  return out;
}

async function lugar(la: number, lo: number, g: { lat: number; lng: number }) {
  const c = await sql`select vereda, municipio from public.rutas_lugar where la = ${la} and lo = ${lo}`;
  if (c.length) return { vereda: c[0].vereda, municipio: c[0].municipio };
  try {
    const q = new URLSearchParams({ f: "json", geometry: g.lng + "," + g.lat, geometryType: "esriGeometryPoint", inSR: "4326", spatialRel: "esriSpatialRelIntersects", outFields: "NOMBRE_VER,NOMB_MPIO", returnGeometry: "false" });
    const r = await fetch(VEREDAS + "?" + q, { signal: AbortSignal.timeout(5000) });
    const j = await r.json();
    if (!r.ok || !j || !Array.isArray(j.features)) return { vereda: null, municipio: null };
    const a = j.features[0] && j.features[0].attributes;
    const v = { vereda: a && a.NOMBRE_VER ? titulo(a.NOMBRE_VER) : null, municipio: a && a.NOMB_MPIO ? titulo(a.NOMB_MPIO) : null };
    await sql`insert into public.rutas_lugar (la, lo, vereda, municipio) values (${la}, ${lo}, ${v.vereda}, ${v.municipio}) on conflict do nothing`;
    return v;
  } catch (_) { return { vereda: null, municipio: null }; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const g = { lat: +body?.geo?.lat, lng: +body?.geo?.lng };
    // Solo Colombia.
    if (!(g.lat > -4.5 && g.lat < 13.5 && g.lng > -82 && g.lng < -66.5)) return json({ error: "geo" }, 400);
    const la = Math.round(g.lat * 10000), lo = Math.round(g.lng * 10000);
    const rs = await sql`select id, lat::float8 as lat, lng::float8 as lng, fee_km from public.restaurants
      where (aprobado or id = ${String(body?.rest || "")}) and lat is not null and lng is not null and public.km_between(lat, lng, ${g.lat}, ${g.lng}) <= radius_km limit 80`;
    const out: Record<string, { m: number; s: number; est?: boolean }> = {};
    const ya = rs.length ? await sql`select rest_id, m, s from public.rutas where la = ${la} and lo = ${lo} and rest_id in ${sql(rs.map((r: any) => r.id))}` : [];
    for (const c of ya) out[c.rest_id] = { m: c.m, s: c.s };
    const faltan = rs.filter((r: any) => !out[r.id] && r.fee_km != null);
    if (faltan.length && KEY) {
      const uso = await sql`insert into public.rutas_uso (dia, n) values (current_date, ${faltan.length}) on conflict (dia) do update set n = public.rutas_uso.n + ${faltan.length} returning n`;
      if (uso[0].n <= TOPE) {
        try {
          const res = await matriz(faltan.map((r: any) => ({ lat: r.lat, lng: r.lng })), g);
          const filas = faltan.map((r: any, i: number) => res[i] && ({ rest_id: r.id, la, lo, m: res[i]!.m, s: res[i]!.s })).filter(Boolean);
          if (filas.length) await sql`insert into public.rutas ${sql(filas as any[], "rest_id", "la", "lo", "m", "s")} on conflict (rest_id, la, lo) do update set m = excluded.m, s = excluded.s, at = now()`;
          for (const f of filas as any[]) out[f.rest_id] = { m: f.m, s: f.s };
        } catch (e) { console.error("rutas", String(e)); }
      } else console.error("rutas: tope del día", uso[0].n);
    }
    for (const r of rs) if (!out[r.id]) out[r.id] = est(km(r as any, g));
    const l = await lugar(la, lo, g);
    return json({ r: out, vereda: l.vereda, municipio: l.municipio });
  } catch (e) {
    console.error("rutas", String(e));
    return json({ error: "server" }, 500);
  }
});
