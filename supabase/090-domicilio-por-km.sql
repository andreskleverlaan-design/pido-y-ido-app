-- 090 · Domicilio automático por kilómetro (por la vía, en moto)
-- El negocio pone tres números: precio base (fee), cada km de más (fee_km) y hasta dónde llega (radius_km).
-- fee_km vacío = como antes: precio fijo (fee) y barrios con otro precio (zonas).
-- La distancia por la vía la calcula la función «rutas» (Google Routes) y queda guardada en public.rutas;
-- place_order lee de ahí, así el precio no depende de lo que mande el celular.

alter table public.restaurants
  add column if not exists fee_km integer check (fee_km is null or fee_km between 0 and 20000),
  add column if not exists fee_base_km numeric(4,1) not null default 2 check (fee_base_km between 0 and 30),
  add column if not exists fee_tope integer check (fee_tope is null or fee_tope between 0 and 200000);

grant select (fee_km, fee_base_km, fee_tope) on public.restaurants to anon, authenticated;
grant insert (fee_km, fee_base_km, fee_tope), update (fee_km, fee_base_km, fee_tope) on public.restaurants to authenticated;

-- Distancia por la vía de un negocio a un punto (redondeado a ~11 m). Solo la escribe la función «rutas».
create table if not exists public.rutas (
  rest_id text not null references public.restaurants(id) on delete cascade,
  la integer not null,            -- round(lat * 10000)
  lo integer not null,            -- round(lng * 10000)
  m integer not null,             -- metros por la vía
  s integer not null,             -- segundos en moto
  at timestamptz not null default now(),
  primary key (rest_id, la, lo)
);
alter table public.rutas enable row level security;
revoke all on public.rutas from anon, authenticated;

-- Vereda o centro poblado de un punto (capa pública de límites veredales). Solo la escribe la función «rutas».
create table if not exists public.rutas_lugar (
  la integer not null, lo integer not null,
  vereda text, municipio text,
  at timestamptz not null default now(),
  primary key (la, lo)
);
alter table public.rutas_lugar enable row level security;
revoke all on public.rutas_lugar from anon, authenticated;

-- Tope diario de consultas a Google (para que nadie nos haga gastar de más).
create table if not exists public.rutas_uso (dia date primary key, n integer not null default 0);
alter table public.rutas_uso enable row level security;
revoke all on public.rutas_uso from anon, authenticated;

-- Precio del domicilio: redondeado a $500. Sin ruta guardada usa la línea recta × 1,3.
create or replace function public.pyi_fee_km(p_fee integer, p_fee_km integer, p_base numeric, p_tope integer, p_km float8) returns integer
language sql immutable as $$
  select case when p_fee_km is null then coalesce(p_fee, 0) else
    least(coalesce(p_tope, 2147483647),
      (round((coalesce(p_fee, 0) + greatest(p_km - coalesce(p_base, 2), 0) * p_fee_km) / 500.0) * 500)::integer) end;
$$;

create or replace function public.pyi_fee_dom(r public.restaurants, g jsonb) returns integer
language plpgsql stable security definer set search_path = public as $$
declare v_m integer; v_km float8; v_lat float8; v_lng float8;
begin
  if r.fee_km is null then return coalesce(r.fee, 0); end if;
  if coalesce(jsonb_typeof(g), '') <> 'object' or (g->>'lat') is null or (g->>'lng') is null or r.lat is null or r.lng is null then return coalesce(r.fee, 0); end if;
  v_lat := (g->>'lat')::float8; v_lng := (g->>'lng')::float8;
  select m into v_m from public.rutas where rest_id = r.id and la = round(v_lat * 10000)::integer and lo = round(v_lng * 10000)::integer;
  v_km := case when v_m is not null then v_m / 1000.0 else public.km_between(r.lat, r.lng, v_lat, v_lng) * 1.3 end;
  return public.pyi_fee_km(r.fee, r.fee_km, r.fee_base_km, r.fee_tope, v_km);
end $$;
revoke all on function public.pyi_fee_dom(public.restaurants, jsonb) from public, anon, authenticated;

-- place_order: el domicilio sale de pyi_fee_dom; con precio por km no aplican los «barrios con otro precio».
do $$
declare d text;
begin
  select pg_get_functiondef('public.place_order(jsonb)'::regprocedure) into d;
  if position('pyi_fee_dom' in d) = 0 then
    d := replace(d, $a$v_fee := case when v_mode = 'dom' then r.fee else 0 end;$a$, $b$v_fee := case when v_mode = 'dom' then public.pyi_fee_dom(r, p->'geo') else 0 end;$b$);
    d := replace(d, $a$if v_mode = 'dom' and jsonb_typeof(r.zonas) = 'array'$a$, $b$if v_mode = 'dom' and r.fee_km is null and jsonb_typeof(r.zonas) = 'array'$b$);
    if position('pyi_fee_dom' in d) = 0 or position('r.fee_km is null and jsonb_typeof' in d) = 0 then raise exception 'place_order cambió: revisar 090'; end if;
    execute d;
  end if;
end $$;
