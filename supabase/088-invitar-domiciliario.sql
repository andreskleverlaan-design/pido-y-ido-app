-- 088 · El negocio invita al domiciliario (24 dic 2026)
-- El negocio ve en la bolsa cuántos clientes tiene cada domiciliario (si él lo quiso mostrar) y lo invita. El DOMICILIARIO decide.
-- Es solo un número: la app no ordena, no califica, no recomienda y no asigna a nadie. El pago lo acuerdan ellos.
-- Además: después de una entrega, el cliente puede guardar a quien se lo llevó. Va después de 084. Se puede correr más de una vez.
begin;

-- null = todavía no le preguntamos: mientras tanto ningún negocio ve su número en la bolsa.
alter table public.dom_paginas add column if not exists mostrar_clientes boolean;

-- 'pedido' = el cliente contestó «Ahora no» después de una entrega (queda quitado, para no preguntarle otra vez).
alter table public.dom_clientes drop constraint if exists dom_clientes_origen_check;
alter table public.dom_clientes add constraint dom_clientes_origen_check check (origen in ('link', 'numero', 'pedido'));

create table if not exists public.dom_invitaciones (
  rest_id text not null references public.restaurants(id) on delete cascade,
  rider_id uuid not null references public.riders(id) on delete cascade,
  mensaje text not null default '',
  estado text not null default 'nueva' check (estado in ('nueva', 'si', 'no')),
  created_at timestamptz not null default now(),
  respondida_at timestamptz,
  avisado_at timestamptz,        -- aviso al celular del domiciliario (avisos-dom)
  resp_avisado_at timestamptz,   -- aviso al negocio cuando dijo que sí
  primary key (rest_id, rider_id)
);
create index if not exists dom_invitaciones_rider on public.dom_invitaciones (rider_id);
alter table public.dom_invitaciones enable row level security;
revoke all on public.dom_invitaciones from public, anon, authenticated;

-- Clientes que dijeron que sí y siguen con él. Los números que subió no cuentan hasta que la persona acepta.
create or replace function public.dom_n_clientes(p_rider uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.dom_clientes where rider_id = p_rider and confirmado and quitado_at is null
$$;
-- De esos, cuántos ya pidieron en este negocio.
create or replace function public.dom_n_aqui(p_rider uuid, p_rest text) returns integer
language sql stable security definer set search_path = public as $$
  select count(distinct o.customer_uid)::int from public.orders o
    join public.dom_clientes c on c.uid = o.customer_uid and c.rider_id = p_rider and c.confirmado and c.quitado_at is null
  where o.rest_id = p_rest and o.status = 'entregado'
$$;

-- Igual que en 084 + 'clientes' (los que dijeron que sí): ese es el número que ve el negocio.
create or replace function public.dom_ficha(p_rider uuid, p_rest text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', rd.id, 'nombre', rd.name, 'phone', rd.phone, 'vehiculo', rd.vehicle, 'barrio', rd.barrio, 'modalidad', rd.modalidad,
    'foto', p.foto, 'slug', p.slug, 'clientes', public.dom_n_clientes(rd.id),
    'trajo', (select count(*) from public.dom_clientes c where c.rider_id = rd.id and c.trajo and c.confirmado),
    'aqui', public.dom_n_aqui(rd.id, p_rest),
    'negocios', (select count(*) from public.rest_riders rr where rr.rider_id = rd.id))
  from public.riders rd join public.dom_paginas p on p.rider_id = rd.id where rd.id = p_rider and p.activa and not p.bloqueada
$$;

-- Igual que en 084 + 'nuevos': negocios donde lleva desde hace menos de 14 días («Nuevo» en su página).
create or replace function public.dom_json(p_rider uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.rider_id, 'slug', p.slug, 'nombre', split_part(btrim(rd.name), ' ', 1), 'vehiculo', rd.vehicle,
    'diseno', p.diseno, 'color', p.color, 'lema', p.lema, 'barrios', to_jsonb(p.barrios), 'municipio', p.municipio, 'foto', p.foto, 'portada', p.portada,
    'mano', coalesce(p.hoy_dia = public.dom_hoy() and p.hoy_val, false),
    'turnos', coalesce(t.l, '[]'::jsonb),
    'hoy', case when p.hoy_dia = public.dom_hoy() then p.hoy_val else jsonb_array_length(coalesce(t.l, '[]'::jsonb)) > 0 end,
    'negocios', coalesce((select jsonb_agg(rr.rest_id order by rr.created_at) from public.rest_riders rr
      join public.restaurants r on r.id = rr.rest_id where rr.rider_id = p.rider_id and r.aprobado), '[]'::jsonb),
    'nuevos', coalesce((select jsonb_agg(rr.rest_id order by rr.created_at desc) from public.rest_riders rr
      join public.restaurants r on r.id = rr.rest_id where rr.rider_id = p.rider_id and r.aprobado and rr.created_at > now() - interval '14 days'), '[]'::jsonb))
  from public.dom_paginas p join public.riders rd on rd.id = p.rider_id
  left join lateral (select case when jsonb_typeof(rd.horario -> d.k) = 'array' then rd.horario -> d.k end l
    from (select (array['do','lu','ma','mi','ju','vi','sa'])[extract(dow from public.dom_hoy())::int + 1] k) d) t on true
  where p.rider_id = p_rider
$$;

-- ---------- negocio ----------
-- Solo el dueño invita (un empleado no).
create or replace function public.dom_es_dueno(p_rest text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.restaurants where id = p_rest and owner = auth.uid())
$$;

-- Lo que se agrega a cada perfil de la bolsa: su número (si lo quiso mostrar) y cómo va mi invitación.
-- Con menos de 5 clientes dice «Nuevo», no un número. «Ya pidieron en tu negocio» desde 3: con menos se sabría quién es cliente de quién.
create or replace function public.dom_bolsa(p_rest text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id) || x.cif || x.inv), '[]'::jsonb) from (
    select rd.id,
      case when p.rider_id is null or not coalesce(p.mostrar_clientes, false) then '{}'::jsonb
        when n.c < 5 then jsonb_build_object('nuevo', true)
        else jsonb_build_object('clientes', n.c, 'aqui', case when a.c >= 3 then a.c else 0 end, 'negocios', (select count(*) from public.rest_riders rr where rr.rider_id = rd.id)) end cif,
      case when i.rider_id is null then '{}'::jsonb else jsonb_build_object('inv', i.estado, 'inv_at', coalesce(i.respondida_at, i.created_at)) end inv
    from public.riders rd
    left join public.dom_paginas p on p.rider_id = rd.id and p.activa and not p.bloqueada
    left join lateral (select public.dom_n_clientes(rd.id) c) n on p.mostrar_clientes
    left join lateral (select public.dom_n_aqui(rd.id, p_rest) c) a on n.c >= 5
    left join public.dom_invitaciones i on i.rider_id = rd.id and i.rest_id = p_rest and coalesce(i.respondida_at, i.created_at) > now() - interval '30 days'
    where rd.board and public.dom_es_dueno(p_rest)
    order by rd.created_at desc limit 200) x
  where x.cif <> '{}'::jsonb or x.inv <> '{}'::jsonb
$$;

-- 'invitado' · 'agregado' (él ya se lo había pedido al negocio: los dos quieren) · 'ya' (está en la lista o la invitación sigue abierta) · 'no' (dijo que no hace menos de 30 días)
create or replace function public.dom_invitar(p_rest text, p_rider uuid, p_msg text) returns text
language plpgsql security definer set search_path = public as $$
declare v public.dom_invitaciones;
begin
  if not public.dom_es_dueno(p_rest) then raise exception 'no_permission'; end if;
  if not exists (select 1 from public.restaurants where id = p_rest and aprobado) then raise exception 'no_restaurant'; end if;
  if not exists (select 1 from public.riders where id = p_rider and board and owner <> auth.uid()) then raise exception 'no_rider'; end if;
  perform pg_advisory_xact_lock(hashtext('dom_inv:' || p_rest));
  if exists (select 1 from public.rest_riders where rest_id = p_rest and rider_id = p_rider) then return 'ya'; end if;
  update public.dom_solicitudes set estado = 'si' where rest_id = p_rest and rider_id = p_rider and estado = 'nueva';
  if found then
    insert into public.rest_riders (rest_id, rider_id) values (p_rest, p_rider) on conflict do nothing;
    return 'agregado';
  end if;
  select * into v from public.dom_invitaciones where rest_id = p_rest and rider_id = p_rider;
  if v.estado = 'nueva' and v.created_at > now() - interval '30 days' then return 'ya'; end if;
  if v.estado = 'no' and v.respondida_at > now() - interval '30 days' then return 'no'; end if;
  if (select count(*) from public.dom_invitaciones where rest_id = p_rest and created_at > now() - interval '1 day') >= 10 then raise exception 'dom_max'; end if;
  insert into public.dom_invitaciones (rest_id, rider_id, mensaje) values (p_rest, p_rider, left(btrim(public.pyi_clean(coalesce(p_msg, ''))), 200))
    on conflict (rest_id, rider_id) do update set mensaje = excluded.mensaje, estado = 'nueva', created_at = now(), respondida_at = null, avisado_at = null, resp_avisado_at = null;
  return 'invitado';
end $$;

-- ---------- domiciliario ----------
-- Mis invitaciones abiertas (también sin página) y si quiere mostrar su número (null = falta preguntarle).
create or replace function public.dom_invitaciones_mias() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'lista', coalesce((select jsonb_agg(jsonb_build_object('rest', i.rest_id, 'nombre', r.name, 'mensaje', i.mensaje, 'at', i.created_at, 'phone', coalesce(k.phone, ''),
        'n', case when a.c >= 3 then a.c else 0 end) order by i.created_at desc)
      from public.dom_invitaciones i
      join public.riders rd on rd.id = i.rider_id and rd.owner = auth.uid()
      join public.restaurants r on r.id = i.rest_id and r.aprobado
      left join public.rest_contact k on k.rest_id = i.rest_id
      cross join lateral (select public.dom_n_aqui(i.rider_id, i.rest_id) c) a
      where i.estado = 'nueva' and i.created_at > now() - interval '30 days'
        and not exists (select 1 from public.rest_riders rr where rr.rest_id = i.rest_id and rr.rider_id = i.rider_id)), '[]'::jsonb),
    'mostrar', (select p.mostrar_clientes from public.dom_paginas p where p.rider_id = public.dom_yo()))
$$;

create or replace function public.dom_invitacion_responder(p_rest text, p_si boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  update public.dom_invitaciones i set estado = case when p_si then 'si' else 'no' end, respondida_at = now()
    where i.rest_id = p_rest and i.estado = 'nueva' and i.created_at > now() - interval '30 days'
      and i.rider_id in (select rd.id from public.riders rd where rd.owner = auth.uid())
    returning i.rider_id into v;
  if v is null then raise exception 'not_found'; end if;
  if p_si then insert into public.rest_riders (rest_id, rider_id) values (p_rest, v) on conflict do nothing; end if;
end $$;

create or replace function public.dom_mostrar(p_si boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.dom_paginas set mostrar_clientes = coalesce(p_si, false), updated_at = now() where rider_id = public.dom_yo();
  if not found then raise exception 'no_page'; end if;
  return coalesce(p_si, false);
end $$;

-- ---------- cliente ----------
-- ¿A quién se le puede ofrecer guardar después de este pedido? La página del que lo llevó, o null.
-- Solo mi pedido, entregado hace menos de 7 días, y si no lo tengo guardado ni dije que no.
create or replace function public.dom_de_pedido(p_order bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.dom_json(rd.id) from public.orders o join public.riders rd on rd.id::text = o.rider_id
  where o.id = p_order and o.customer_uid = auth.uid() and public.pyi_my_phone() is not null
    and o.status = 'entregado' and coalesce(o.delivered_at, o.created_at) > now() - interval '7 days'
    and rd.owner <> auth.uid() and public.dom_visible(rd.id)
    and not exists (select 1 from public.dom_clientes c where c.rider_id = rd.id and c.uid = auth.uid() and (c.confirmado or c.quitado_at is not null))
$$;

create or replace function public.dom_ahora_no(p_order bigint) returns void
language sql security definer set search_path = public as $$
  insert into public.dom_clientes (rider_id, uid, origen, confirmado, quitado_at)
    select rd.id, auth.uid(), 'pedido', false, now() from public.orders o join public.riders rd on rd.id::text = o.rider_id
    where o.id = p_order and o.customer_uid = auth.uid() and o.status = 'entregado'
  on conflict (rider_id, uid) do update set quitado_at = now() where not dom_clientes.confirmado
$$;

-- ---------- permisos ----------
do $$ declare f text; begin
  foreach f in array array['dom_n_clientes(uuid)', 'dom_n_aqui(uuid, text)', 'dom_es_dueno(text)', 'dom_ficha(uuid, text)', 'dom_json(uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['dom_bolsa(text)', 'dom_invitar(text, uuid, text)', 'dom_invitaciones_mias()', 'dom_invitacion_responder(text, boolean)', 'dom_mostrar(boolean)', 'dom_de_pedido(bigint)', 'dom_ahora_no(bigint)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

commit;
