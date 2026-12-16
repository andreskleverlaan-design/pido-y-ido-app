-- 045-embajadores.sql · Programa de embajadores (antes «vendedores», 044). Pedido de Fecleron 16-12-2026.
-- Cambios: la persona solicita y Pido y Ido aprueba o rechaza en #/admin; solo con estado «aprobado» su código sirve.
-- Se guarda qué versión de las condiciones aceptó y cuándo. «Embajador Plata» = 5 negocios activos (solo insignia).

alter table public.vendedores add column if not exists estado text not null default 'pendiente';
alter table public.vendedores add column if not exists acepta_version text not null default '';
alter table public.vendedores add column if not exists revisado_at timestamptz;
-- Confirmación del dueño (16-12): «Te ayudó X. ¿Es correcto?» en su panel, o Pido y Ido tras llamarlo.
-- '' = sin confirmar · 'dueno' = el dueño dijo sí · 'admin' = Pido y Ido confirmó (llamada/WhatsApp) · 'rechazado' = el dueño no lo conoce.
-- La comisión del embajador, Oro y el ranking solo cuentan negocios confirmados.
alter table public.vendedor_negocios add column if not exists confirmado text not null default '';
alter table public.vendedor_negocios add column if not exists confirmado_at timestamptz;
create or replace function public.vend_conf(c text) returns boolean language sql immutable as $$ select c in ('dueno', 'admin') $$;
-- WhatsApp del negocio (restaurants.phone queda vacío: el número vive en rest_contact).
create or replace function public.vend_rest_phone(p_rest text) returns text language sql stable security definer set search_path = public as $$
  select right(regexp_replace(coalesce((select c.phone from public.rest_contact c where c.rest_id = p_rest), (select r.phone from public.restaurants r where r.id = p_rest), ''), '\D', '', 'g'), 10);
$$;
revoke all on function public.vend_rest_phone(text) from public, anon, authenticated;
do $$ begin
  alter table public.vendedores add constraint vendedores_estado_chk check (estado in ('pendiente', 'aprobado', 'rechazado'));
exception when duplicate_object then null; end $$;

create or replace function public.vend_es_oro(p_vend uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select not v.oro_bloqueado and v.estado = 'aprobado' from public.vendedores v where v.id = p_vend), false)
     and (select count(*) from public.vendedor_negocios n where n.vendedor_id = p_vend and public.vend_conf(n.confirmado)) >= 10
     and (select count(*) from public.vendedor_negocios n where n.vendedor_id = p_vend and public.vend_conf(n.confirmado) and public.vend_ped30(n.rest_id) >= 30) >= 6;
$$;
revoke all on function public.vend_es_oro(uuid) from public, anon, authenticated;

-- La versión de 4 datos (044) ya no sirve: sin condiciones aceptadas no hay solicitud.
create or replace function public.vend_registrar(p_nombre text, p_phone text, p_town text, p_nequi text)
returns text language plpgsql security definer set search_path = public as $$ begin raise exception 'sin_aceptar'; end $$;
create or replace function public.vend_registrar(p_nombre text, p_phone text, p_town text, p_nequi text, p_version text)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); v_cod text; base text; ph text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10); i integer := 0;
begin
  if uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'not_logged'; end if;
  select codigo into v_cod from public.vendedores where id = uid;
  if v_cod is not null then return v_cod; end if;
  if length(btrim(coalesce(p_nombre, ''))) < 3 or length(ph) <> 10 then raise exception 'datos'; end if;
  if length(btrim(coalesce(p_version, ''))) < 3 then raise exception 'sin_aceptar'; end if;
  base := lower(regexp_replace(translate(split_part(btrim(p_nombre), ' ', 1), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'), '[^A-Za-z]', '', 'g'));
  if length(base) < 2 then base := 'emb'; end if;
  base := left(base, 8);
  loop
    i := i + 1;
    v_cod := base || (10 + floor(random() * 90))::integer::text;
    exit when not exists (select 1 from public.vendedores where codigo = v_cod);
    if i > 30 then v_cod := base || substr(md5(random()::text), 1, 5); exit; end if;
  end loop;
  insert into public.vendedores (id, codigo, nombre, phone, town, nequi, acepta_version, acepta_at, estado)
  values (uid, v_cod, left(btrim(regexp_replace(p_nombre, '\s+', ' ', 'g')), 60), ph, left(btrim(coalesce(p_town, '')), 40),
          left(regexp_replace(coalesce(p_nequi, ''), '\D', '', 'g'), 10), left(btrim(p_version), 40), now(), 'pendiente');
  return v_cod;
end $$;
revoke all on function public.vend_registrar(text, text, text, text, text) from public;
grant execute on function public.vend_registrar(text, text, text, text, text) to authenticated;

-- Solo códigos aprobados.
create or replace function public.vend_info(p_codigo text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nombre', split_part(v.nombre, ' ', 1), 'codigo', v.codigo)
  from public.vendedores v where v.codigo = lower(btrim(coalesce(p_codigo, ''))) and v.activo and v.estado = 'aprobado';
$$;

create or replace function public.vend_asignar(p_codigo text)
returns text language plpgsql security definer set search_path = public as $$
declare v public.vendedores; r public.restaurants;
begin
  select * into v from public.vendedores where codigo = lower(btrim(coalesce(p_codigo, ''))) and activo and estado = 'aprobado';
  if v.id is null then return 'codigo'; end if;
  select * into r from public.restaurants where owner = auth.uid() order by created_at desc limit 1;
  if r.id is null then return 'sin_negocio'; end if;
  if exists (select 1 from public.vendedor_negocios where rest_id = r.id) then return 'ya'; end if;
  if r.created_at < now() - interval '14 days' then return 'tarde'; end if;
  if v.id = auth.uid() or public.vend_rest_phone(r.id) = v.phone then return 'propio'; end if;
  insert into public.vendedor_negocios (rest_id, vendedor_id, meses)
  values (r.id, v.id, case when public.vend_es_oro(v.id) then 18 else 12 end);
  return 'ok';
end $$;

-- Estado: igual que 044 + estado de la solicitud y versión aceptada.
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
    'estado', v.estado, 'acepta_version', v.acepta_version, 'acepta_at', v.acepta_at,
    'created_at', v.created_at, 'oro', oro, 'oro_bloqueado', v.oro_bloqueado,
    'negocios', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.name, 'town', r.town, 'kind', r.kind, 'aprobado', coalesce(r.aprobado, true), 'created_at', r.created_at,
        'gratis_hasta', coalesce(r.gratis_hasta, ((r.created_at at time zone 'America/Bogota')::date + interval '3 months')::date),
        'meses', n.meses, 'poster_ok', n.poster_ok, 'desde', n.created_at, 'confirmado', n.confirmado,
        'ped30', (select count(*) from public.orders o where o.rest_id = r.id and o.status = 'entregado' and coalesce(o.delivered_at, o.created_at) > now() - interval '30 days'),
        'ven30', (select coalesce(sum(o.subtotal), 0) from public.orders o where o.rest_id = r.id and o.status = 'entregado' and coalesce(o.delivered_at, o.created_at) > now() - interval '30 days'),
        'ped', (select count(*) from public.orders o where o.rest_id = r.id and o.status = 'entregado'),
        'ven_com', case when not public.vend_conf(n.confirmado) then 0 else (select coalesce(sum(o.subtotal), 0) from public.orders o where o.rest_id = r.id and o.status = 'entregado'
                    and (coalesce(o.delivered_at, o.created_at) at time zone 'America/Bogota')::date > coalesce(r.gratis_hasta, (r.created_at at time zone 'America/Bogota')::date + 90)
                    and (coalesce(o.delivered_at, o.created_at) at time zone 'America/Bogota')::date <= coalesce(r.gratis_hasta, (r.created_at at time zone 'America/Bogota')::date + 90) + make_interval(months => n.meses)) end
      ) order by n.created_at desc) from public.vendedor_negocios n join public.restaurants r on r.id = n.rest_id where n.vendedor_id = v.id), '[]'::jsonb));
end $$;

-- Ranking y «¿Ya está?»: solo embajadores aprobados.
create or replace function public.vend_ranking()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.vendedores where id = auth.uid() and estado = 'aprobado') then raise exception 'no_vendedor'; end if;
  return coalesce((select jsonb_agg(x order by x.activos desc, x.negocios desc, x.created_at) from (
    select split_part(v.nombre, ' ', 1) || coalesce(' ' || nullif(left(split_part(v.nombre, ' ', 2), 1), '') || '.', '') as nombre,
           v.town, v.created_at, v.id = auth.uid() as yo,
           (select count(*) from public.vendedor_negocios n where n.vendedor_id = v.id and public.vend_conf(n.confirmado)) as negocios,
           (select count(*) from public.vendedor_negocios n where n.vendedor_id = v.id and public.vend_conf(n.confirmado) and public.vend_ped30(n.rest_id) >= 30) as activos,
           (select count(*) from public.vendedor_negocios n where n.vendedor_id = v.id and public.vend_conf(n.confirmado) and n.created_at > date_trunc('month', now() at time zone 'America/Bogota') at time zone 'America/Bogota') as mes,
           public.vend_es_oro(v.id) as oro
    from public.vendedores v where v.activo and v.estado = 'aprobado') x), '[]'::jsonb);
end $$;

create or replace function public.vend_buscar(p_q text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare q text := btrim(coalesce(p_q, ''));
begin
  if not exists (select 1 from public.vendedores where id = auth.uid() and estado = 'aprobado') then raise exception 'no_vendedor'; end if;
  if length(q) < 3 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('name', r.name, 'town', r.town, 'kind', r.kind,
      'estado', case when coalesce(r.aprobado, true) then 'activo' else 'revision' end,
      'vendedor', n.vendedor_id is not null, 'mio', n.vendedor_id = auth.uid()) order by r.name)
    from (select * from public.restaurants r
          where unaccent_ci(r.name) like '%' || unaccent_ci(q) || '%' limit 15) r
    left join public.vendedor_negocios n on n.rest_id = r.id), '[]'::jsonb);
end $$;

-- #/admin: solicitudes primero.
create or replace function public.admin_vendedores(p_key text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', v.id, 'nombre', v.nombre, 'codigo', v.codigo, 'phone', v.phone, 'town', v.town, 'nequi', v.nequi,
      'estado', v.estado, 'acepta_version', v.acepta_version, 'acepta_at', v.acepta_at,
      'activo', v.activo, 'oro_bloqueado', v.oro_bloqueado, 'oro', public.vend_es_oro(v.id), 'created_at', v.created_at,
      'negocios', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'town', r.town, 'meses', n.meses,
                    'aprobado', coalesce(r.aprobado, true), 'ped30', public.vend_ped30(r.id), 'poster_ok', n.poster_ok,
                    'confirmado', n.confirmado, 'confirmado_at', n.confirmado_at, 'phone', public.vend_rest_phone(r.id),
                    'gratis_hasta', r.gratis_hasta) order by n.created_at)
                  from public.vendedor_negocios n join public.restaurants r on r.id = n.rest_id where n.vendedor_id = v.id), '[]'::jsonb))
    order by case v.estado when 'pendiente' then 0 when 'aprobado' then 1 else 2 end, v.created_at desc) from public.vendedores v), '[]'::jsonb);
end $$;

create or replace function public.admin_vend_set(p_key text, p_accion text, p_rest text, p_codigo text)
returns text language plpgsql security definer set search_path = public as $$
declare v public.vendedores;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select * into v from public.vendedores where codigo = lower(btrim(coalesce(p_codigo, '')));
  if p_accion = 'asignar' then
    if v.id is null or v.estado <> 'aprobado' then return 'codigo'; end if;
    if not exists (select 1 from public.restaurants where id = p_rest) then return 'negocio'; end if;
    -- Asignado a mano = Pido y Ido ya habló con el dueño.
    insert into public.vendedor_negocios (rest_id, vendedor_id, meses, confirmado, confirmado_at) values (p_rest, v.id, case when public.vend_es_oro(v.id) then 18 else 12 end, 'admin', now())
    on conflict (rest_id) do update set vendedor_id = excluded.vendedor_id, confirmado = 'admin', confirmado_at = now();
  elsif p_accion = 'quitar' then delete from public.vendedor_negocios where rest_id = p_rest;
  elsif p_accion = 'poster' then update public.vendedor_negocios set poster_ok = not poster_ok where rest_id = p_rest;
  elsif p_accion = 'queja' then update public.vendedores set oro_bloqueado = not oro_bloqueado where id = v.id;
  elsif p_accion = 'activo' then update public.vendedores set activo = not activo where id = v.id;
  elsif p_accion = 'confirmar' then update public.vendedor_negocios set confirmado = 'admin', confirmado_at = now() where rest_id = p_rest;
  elsif p_accion = 'aprobar' then update public.vendedores set estado = 'aprobado', revisado_at = now() where id = v.id;
  elsif p_accion = 'rechazar' then update public.vendedores set estado = 'rechazado', revisado_at = now() where id = v.id;
  else return 'accion'; end if;
  return 'ok';
end $$;

-- Panel del negocio: ¿quién le ayudó? y su respuesta.
create or replace function public.rest_embajador()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nombre', v.nombre, 'codigo', v.codigo, 'confirmado', n.confirmado)
  from public.restaurants r join public.vendedor_negocios n on n.rest_id = r.id join public.vendedores v on v.id = n.vendedor_id
  where r.owner = auth.uid() order by r.created_at desc limit 1;
$$;
revoke all on function public.rest_embajador() from public;
grant execute on function public.rest_embajador() to authenticated;

create or replace function public.rest_embajador_responder(p_ok boolean)
returns text language plpgsql security definer set search_path = public as $$
declare rid text;
begin
  select r.id into rid from public.restaurants r join public.vendedor_negocios n on n.rest_id = r.id where r.owner = auth.uid() order by r.created_at desc limit 1;
  if rid is null then return 'no'; end if;
  update public.vendedor_negocios set confirmado = case when p_ok then 'dueno' else 'rechazado' end, confirmado_at = now() where rest_id = rid;
  return 'ok';
end $$;
revoke all on function public.rest_embajador_responder(boolean) from public;
grant execute on function public.rest_embajador_responder(boolean) to authenticated;
