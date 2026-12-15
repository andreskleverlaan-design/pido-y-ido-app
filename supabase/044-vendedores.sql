-- 044-vendedores.sql · Programa de vendedores (#/vendedor).
-- Cualquiera se inscribe como vendedor con su WhatsApp + clave (cuenta propia, aparte de negocio y cliente).
-- Cada vendedor tiene un código; el negocio que se registra con su enlace (#/rest/registro?v=<código>) queda suyo.
-- Reglas (plan 14/15-12-2026, falta revisión del abogado):
--   negocio: 3 meses sin comisión, después 5 % por pedido entregado;
--   vendedor: 30 % de esa comisión durante los primeros 12 meses en que el negocio paga (18 si es «Vendedor Oro»).
--   Oro: >= 10 negocios con su enlace, >= 6 activos (>= 30 pedidos entregados en 30 días) y sin queja justificada.
--   Oro vale para sus negocios que corren y los nuevos; quien baja de Oro conserva 18 en los que ya tenían 18.
-- Un negocio, un vendedor. Solo cuenta si el negocio pone el código en los primeros 14 días.
-- Todo va por funciones (security definer); las tablas no se leen directo.

create table if not exists public.vendedores (
  id uuid primary key references auth.users(id) on delete cascade,
  codigo text not null unique,
  nombre text not null,
  phone text not null,
  town text not null default '',
  nequi text not null default '',
  activo boolean not null default true,
  oro_bloqueado boolean not null default false, -- queja justificada por promesas falsas (lo pone Pido y Ido)
  nota text not null default '',
  acepta_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.vendedores enable row level security;

create table if not exists public.vendedor_negocios (
  rest_id text primary key references public.restaurants(id) on delete cascade,
  vendedor_id uuid not null references public.vendedores(id) on delete cascade,
  meses integer not null default 12 check (meses in (12, 18)),
  poster_ok boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.vendedor_negocios enable row level security;
create index if not exists vendedor_negocios_vend on public.vendedor_negocios (vendedor_id);
revoke all on public.vendedores, public.vendedor_negocios from anon, authenticated;

-- Pedidos entregados de un negocio en los últimos 30 días.
create or replace function public.vend_ped30(p_rest text)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.orders o
  where o.rest_id = p_rest and o.status = 'entregado' and coalesce(o.delivered_at, o.created_at) > now() - interval '30 days';
$$;
revoke all on function public.vend_ped30(text) from public, anon, authenticated;

-- ¿Es Oro hoy? (>= 10 negocios, >= 6 activos, sin queja)
create or replace function public.vend_es_oro(p_vend uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select not v.oro_bloqueado from public.vendedores v where v.id = p_vend), false)
     and (select count(*) from public.vendedor_negocios n where n.vendedor_id = p_vend) >= 10
     and (select count(*) from public.vendedor_negocios n where n.vendedor_id = p_vend and public.vend_ped30(n.rest_id) >= 30) >= 6;
$$;
revoke all on function public.vend_es_oro(uuid) from public, anon, authenticated;

-- Inscribirse (la cuenta ya existe: signUp con v<celular>@pidoyido.app).
create or replace function public.vend_registrar(p_nombre text, p_phone text, p_town text, p_nequi text)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); v_cod text; base text; ph text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10); i integer := 0;
begin
  if uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'not_logged'; end if;
  select codigo into v_cod from public.vendedores where id = uid;
  if v_cod is not null then return v_cod; end if;
  if length(btrim(coalesce(p_nombre, ''))) < 3 or length(ph) <> 10 then raise exception 'datos'; end if;
  base := lower(regexp_replace(translate(split_part(btrim(p_nombre), ' ', 1), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'), '[^A-Za-z]', '', 'g'));
  if length(base) < 2 then base := 'vende'; end if;
  base := left(base, 8);
  loop
    i := i + 1;
    v_cod := base || (10 + floor(random() * 90))::integer::text;
    exit when not exists (select 1 from public.vendedores where codigo = v_cod);
    if i > 30 then v_cod := base || substr(md5(random()::text), 1, 5); exit; end if;
  end loop;
  insert into public.vendedores (id, codigo, nombre, phone, town, nequi)
  values (uid, v_cod, left(btrim(regexp_replace(p_nombre, '\s+', ' ', 'g')), 60), ph, left(btrim(coalesce(p_town, '')), 40),
          left(regexp_replace(coalesce(p_nequi, ''), '\D', '', 'g'), 10));
  return v_cod;
end $$;
revoke all on function public.vend_registrar(text, text, text, text) from public;
grant execute on function public.vend_registrar(text, text, text, text) to authenticated;

-- Cambiar Nequi o municipio.
create or replace function public.vend_editar(p_nequi text, p_town text)
returns text language plpgsql security definer set search_path = public as $$
begin
  update public.vendedores set nequi = left(regexp_replace(coalesce(p_nequi, ''), '\D', '', 'g'), 10),
    town = coalesce(nullif(left(btrim(coalesce(p_town, '')), 40), ''), town) where id = auth.uid();
  return case when found then 'ok' else 'no' end;
end $$;
revoke all on function public.vend_editar(text, text) from public;
grant execute on function public.vend_editar(text, text) to authenticated;

-- Nombre del vendedor para la pantalla de registro del negocio («Te ayudó: Andrés»).
create or replace function public.vend_info(p_codigo text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nombre', split_part(v.nombre, ' ', 1), 'codigo', v.codigo)
  from public.vendedores v where v.codigo = lower(btrim(coalesce(p_codigo, ''))) and v.activo;
$$;
revoke all on function public.vend_info(text) from public;
grant execute on function public.vend_info(text) to anon, authenticated;

-- El negocio recién registrado queda con su vendedor (sesión del negocio, una vez, máx. 14 días).
create or replace function public.vend_asignar(p_codigo text)
returns text language plpgsql security definer set search_path = public as $$
declare v public.vendedores; r public.restaurants;
begin
  select * into v from public.vendedores where codigo = lower(btrim(coalesce(p_codigo, ''))) and activo;
  if v.id is null then return 'codigo'; end if;
  select * into r from public.restaurants where owner = auth.uid() order by created_at desc limit 1;
  if r.id is null then return 'sin_negocio'; end if;
  if exists (select 1 from public.vendedor_negocios where rest_id = r.id) then return 'ya'; end if;
  if r.created_at < now() - interval '14 days' then return 'tarde'; end if;
  if v.id = auth.uid() or right(regexp_replace(coalesce(r.phone, ''), '\D', '', 'g'), 10) = v.phone then return 'propio'; end if;
  insert into public.vendedor_negocios (rest_id, vendedor_id, meses)
  values (r.id, v.id, case when public.vend_es_oro(v.id) then 18 else 12 end);
  return 'ok';
end $$;
revoke all on function public.vend_asignar(text) from public;
grant execute on function public.vend_asignar(text) to authenticated;

-- Todo lo del vendedor: sus datos, sus negocios con cifras, y si es Oro.
-- Si hoy es Oro, sus negocios que siguen corriendo pasan a 18 meses (nunca hacia atrás).
create or replace function public.vend_estado()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.vendedores; oro boolean;
begin
  select * into v from public.vendedores where id = auth.uid();
  if v.id is null then return null; end if;
  oro := public.vend_es_oro(v.id);
  if oro then
    update public.vendedor_negocios n set meses = 18 from public.restaurants r
    where n.vendedor_id = v.id and r.id = n.rest_id and n.meses = 12
      and (coalesce(r.gratis_hasta, (r.created_at at time zone 'America/Bogota')::date + 90) + interval '12 months') > (now() at time zone 'America/Bogota')::date;
  end if;
  return jsonb_build_object(
    'nombre', v.nombre, 'codigo', v.codigo, 'phone', v.phone, 'town', v.town, 'nequi', v.nequi, 'activo', v.activo,
    'created_at', v.created_at, 'oro', oro, 'oro_bloqueado', v.oro_bloqueado,
    'negocios', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.name, 'town', r.town, 'kind', r.kind, 'aprobado', coalesce(r.aprobado, true), 'created_at', r.created_at,
        'gratis_hasta', coalesce(r.gratis_hasta, ((r.created_at at time zone 'America/Bogota')::date + interval '3 months')::date),
        'meses', n.meses, 'poster_ok', n.poster_ok, 'desde', n.created_at,
        'ped30', (select count(*) from public.orders o where o.rest_id = r.id and o.status = 'entregado' and coalesce(o.delivered_at, o.created_at) > now() - interval '30 days'),
        'ven30', (select coalesce(sum(o.subtotal), 0) from public.orders o where o.rest_id = r.id and o.status = 'entregado' and coalesce(o.delivered_at, o.created_at) > now() - interval '30 days'),
        'ped', (select count(*) from public.orders o where o.rest_id = r.id and o.status = 'entregado'),
        -- ventas dentro de los meses en que el vendedor gana (después del periodo gratis, hasta 12/18 meses)
        'ven_com', (select coalesce(sum(o.subtotal), 0) from public.orders o where o.rest_id = r.id and o.status = 'entregado'
                    and (coalesce(o.delivered_at, o.created_at) at time zone 'America/Bogota')::date > coalesce(r.gratis_hasta, (r.created_at at time zone 'America/Bogota')::date + 90)
                    and (coalesce(o.delivered_at, o.created_at) at time zone 'America/Bogota')::date <= coalesce(r.gratis_hasta, (r.created_at at time zone 'America/Bogota')::date + 90) + make_interval(months => n.meses))
      ) order by n.created_at desc) from public.vendedor_negocios n join public.restaurants r on r.id = n.rest_id where n.vendedor_id = v.id), '[]'::jsonb));
end $$;
revoke all on function public.vend_estado() from public;
grant execute on function public.vend_estado() to authenticated;

-- Ranking: solo primer nombre + inicial y municipio. Activo = >= 30 pedidos entregados en 30 días.
create or replace function public.vend_ranking()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.vendedores where id = auth.uid()) then raise exception 'no_vendedor'; end if;
  return coalesce((select jsonb_agg(x order by x.activos desc, x.negocios desc, x.created_at) from (
    select split_part(v.nombre, ' ', 1) || coalesce(' ' || nullif(left(split_part(v.nombre, ' ', 2), 1), '') || '.', '') as nombre,
           v.town, v.created_at, v.id = auth.uid() as yo,
           (select count(*) from public.vendedor_negocios n where n.vendedor_id = v.id) as negocios,
           (select count(*) from public.vendedor_negocios n where n.vendedor_id = v.id and public.vend_ped30(n.rest_id) >= 30) as activos,
           (select count(*) from public.vendedor_negocios n where n.vendedor_id = v.id and n.created_at > date_trunc('month', now() at time zone 'America/Bogota') at time zone 'America/Bogota') as mes,
           public.vend_es_oro(v.id) as oro
    from public.vendedores v where v.activo) x), '[]'::jsonb);
end $$;
revoke all on function public.vend_ranking() from public;
grant execute on function public.vend_ranking() to authenticated;

-- Ayuda para buscar sin tildes ni mayúsculas.
create or replace function public.unaccent_ci(t text)
returns text language sql immutable set search_path = public as $$
  select lower(translate(coalesce(t, ''), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'));
$$;
-- «¿Ya está?»: el vendedor busca un negocio antes de visitarlo. No dice quién es el otro vendedor.
create or replace function public.vend_buscar(p_q text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare q text := btrim(coalesce(p_q, ''));
begin
  if not exists (select 1 from public.vendedores where id = auth.uid()) then raise exception 'no_vendedor'; end if;
  if length(q) < 3 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('name', r.name, 'town', r.town, 'kind', r.kind,
      'estado', case when coalesce(r.aprobado, true) then 'activo' else 'revision' end,
      'vendedor', n.vendedor_id is not null, 'mio', n.vendedor_id = auth.uid()) order by r.name)
    from (select * from public.restaurants r
          where unaccent_ci(r.name) like '%' || unaccent_ci(q) || '%' limit 15) r
    left join public.vendedor_negocios n on n.rest_id = r.id), '[]'::jsonb);
end $$;

revoke all on function public.vend_buscar(text) from public;
grant execute on function public.vend_buscar(text) to authenticated;

-- #/admin: lista de vendedores con sus negocios; asignar/quitar a mano; queja (sin Oro).
create or replace function public.admin_vendedores(p_key text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', v.id, 'nombre', v.nombre, 'codigo', v.codigo, 'phone', v.phone, 'town', v.town, 'nequi', v.nequi,
      'activo', v.activo, 'oro_bloqueado', v.oro_bloqueado, 'oro', public.vend_es_oro(v.id), 'created_at', v.created_at,
      'negocios', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'town', r.town, 'meses', n.meses,
                    'aprobado', coalesce(r.aprobado, true), 'ped30', public.vend_ped30(r.id), 'poster_ok', n.poster_ok,
                    'gratis_hasta', r.gratis_hasta) order by n.created_at)
                  from public.vendedor_negocios n join public.restaurants r on r.id = n.rest_id where n.vendedor_id = v.id), '[]'::jsonb))
    order by v.created_at desc) from public.vendedores v), '[]'::jsonb);
end $$;
revoke all on function public.admin_vendedores(text) from public;
grant execute on function public.admin_vendedores(text) to anon, authenticated;

-- p_accion: 'asignar' (p_rest + p_codigo), 'quitar' (p_rest), 'poster' (p_rest), 'queja' / 'activo' (p_codigo, cambia sí/no)
create or replace function public.admin_vend_set(p_key text, p_accion text, p_rest text, p_codigo text)
returns text language plpgsql security definer set search_path = public as $$
declare v public.vendedores;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select * into v from public.vendedores where codigo = lower(btrim(coalesce(p_codigo, '')));
  if p_accion = 'asignar' then
    if v.id is null then return 'codigo'; end if;
    if not exists (select 1 from public.restaurants where id = p_rest) then return 'negocio'; end if;
    insert into public.vendedor_negocios (rest_id, vendedor_id, meses) values (p_rest, v.id, case when public.vend_es_oro(v.id) then 18 else 12 end)
    on conflict (rest_id) do update set vendedor_id = excluded.vendedor_id;
  elsif p_accion = 'quitar' then delete from public.vendedor_negocios where rest_id = p_rest;
  elsif p_accion = 'poster' then update public.vendedor_negocios set poster_ok = not poster_ok where rest_id = p_rest;
  elsif p_accion = 'queja' then update public.vendedores set oro_bloqueado = not oro_bloqueado where id = v.id;
  elsif p_accion = 'activo' then update public.vendedores set activo = not activo where id = v.id;
  else return 'accion'; end if;
  return 'ok';
end $$;
revoke all on function public.admin_vend_set(text, text, text, text) from public;
grant execute on function public.admin_vend_set(text, text, text, text) to anon, authenticated;
