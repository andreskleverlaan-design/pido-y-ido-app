-- 089 · Propina para el domiciliario y su meta (25 dic 2026)
-- El cliente le da la propina DIRECTO al domiciliario (efectivo, el cambio o su llave Bre-B). Pido y Ido no recibe ni guarda ese dinero:
-- aquí solo queda anotado lo que cada uno dijo. Los negocios no ven propinas, no hay ranking y nadie ve totales de otro.
-- Va después de 088. Se puede correr más de una vez.
begin;

-- La llave se muestra solo a un cliente al que ya le entregó.
create table if not exists public.prop_ajustes (
  uid uuid primary key references auth.users(id) on delete cascade,
  llave text not null default '',
  updated_at timestamptz not null default now()
);

-- La meta es del domiciliario: él la escribe, él guarda el dinero y la puede cambiar.
create table if not exists public.prop_metas (
  id bigint generated always as identity primary key,
  uid uuid not null references auth.users(id) on delete cascade,
  texto text not null,
  valor integer not null check (valor between 1000 and 20000000),
  inicial integer not null default 0 check (inicial >= 0),     -- lo que ya tenía apartado al crearla
  estado text not null default 'activa' check (estado in ('activa', 'cumplida', 'cambiada')),
  nueva text not null default '',                              -- si la cambió: cuál es la nueva
  mensaje text not null default '',                            -- por qué la cambió, o su mensaje al cumplirla
  foto text not null default '',
  created_at timestamptz not null default now(),
  cerrada_at timestamptz,
  avisado_at timestamptz
);
create unique index if not exists prop_metas_activa on public.prop_metas (uid) where estado = 'activa';

create table if not exists public.propinas (
  id bigint generated always as identity primary key,
  order_id bigint not null unique references public.orders(id) on delete cascade,   -- una sola por pedido
  uid uuid references auth.users(id) on delete set null,       -- cliente
  dom_uid uuid not null references auth.users(id) on delete cascade,
  valor integer not null check (valor between 50 and 500000),
  medio text not null check (medio in ('cambio', 'llave', 'efectivo')),
  para_meta boolean not null default false,                    -- el cliente la dio para la meta
  meta_id bigint references public.prop_metas(id) on delete set null,
  apartado integer not null default 0 check (apartado >= 0 and apartado <= valor),
  quitada boolean not null default false,                      -- «no me llegó»
  gracias text not null default '',
  gracias_at timestamptz,
  gracias_visto_at timestamptz,
  reportada_at timestamptz,
  avisado_at timestamptz,
  gracias_avisado_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists propinas_dom on public.propinas (dom_uid, created_at desc);
create index if not exists propinas_cli on public.propinas (uid);
create index if not exists propinas_meta on public.propinas (meta_id);

-- «El cambio es para mi domiciliario». Va aparte de orders para que el negocio no lo vea.
create table if not exists public.prop_cambio (order_id bigint primary key references public.orders(id) on delete cascade, at timestamptz not null default now());
create table if not exists public.prop_meta_vista (meta_id bigint not null references public.prop_metas(id) on delete cascade, uid uuid not null references auth.users(id) on delete cascade, primary key (meta_id, uid));
create table if not exists public.prop_opciones (id int primary key default 1 check (id = 1), lista jsonb not null);
insert into public.prop_opciones (id, lista) values (1, '[1000, 2000, 3000]') on conflict do nothing;

do $$ declare t text; begin
  foreach t in array array['prop_ajustes', 'prop_metas', 'propinas', 'prop_cambio', 'prop_meta_vista', 'prop_opciones'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------- ayudas internas ----------
-- La cuenta del domiciliario de un pedido. Nulo si lo llevó el negocio, si nadie lo reclamó todavía o si es el mismo cliente.
create or replace function public.prop_dom_uid(o public.orders) returns uuid
language sql stable security definer set search_path = public as $$
  select rd.owner from public.riders rd join public.restaurants r on r.id = o.rest_id
  where rd.id::text = o.rider_id and rd.owner is not null and rd.owner is distinct from r.owner and rd.owner is distinct from o.customer_uid
$$;
create or replace function public.prop_apartado(p_meta bigint) returns integer
language sql stable security definer set search_path = public as $$
  select (m.inicial + coalesce((select sum(p.apartado) from public.propinas p where p.meta_id = m.id and not p.quitada), 0))::int from public.prop_metas m where m.id = p_meta
$$;
-- Al cliente nunca le llega un monto: el avance va redondeado de 5 en 5.
create or replace function public.prop_pct(p_meta bigint) returns integer
language sql stable security definer set search_path = public as $$
  select least(100, (floor(public.prop_apartado(m.id) * 20.0 / m.valor) * 5)::int) from public.prop_metas m where m.id = p_meta
$$;
create or replace function public.prop_txt(p text, n int) returns text
language sql stable security definer set search_path = public as $$ select left(btrim(regexp_replace(public.pyi_clean(coalesce(p, '')), '\s+', ' ', 'g')), n) $$;
-- ¿Este cliente lo tiene guardado?
create or replace function public.prop_guardado(p_dom uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dom_clientes c join public.riders rd on rd.id = c.rider_id
    where rd.owner = p_dom and c.uid = auth.uid() and c.confirmado and c.quitado_at is null)
$$;
create or replace function public.prop_ficha(p_dom uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', rd.id, 'nombre', split_part(btrim(rd.name), ' ', 1), 'slug', coalesce(p.slug, ''), 'foto', coalesce(p.foto, ''), 'color', coalesce(p.color, ''))
  from public.riders rd left join public.dom_paginas p on p.rider_id = rd.id and p.activa and not p.bloqueada
  where rd.owner = p_dom order by p.slug is null, rd.board desc, rd.created_at limit 1
$$;

-- ---------- cliente ----------
create or replace function public.prop_cambio_poner(p_order bigint, p_si boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.orders where id = p_order and customer_uid = auth.uid() and pay = 'ef' and mode = 'dom' and status in ('recibido', 'preparando', 'listo', 'en_camino')) then raise exception 'not_found'; end if;
  if p_si then insert into public.prop_cambio (order_id) values (p_order) on conflict do nothing;
  else delete from public.prop_cambio where order_id = p_order; end if;
end $$;

-- Lo que la app muestra después de la entrega: a quién, su llave, su meta, los valores y la propina si ya la dio. Nulo = no se ofrece.
create or replace function public.prop_de_pedido(p_order bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o public.orders; v_d uuid; pr public.propinas; m public.prop_metas; mp public.prop_metas; v_g boolean;
begin
  select * into o from public.orders where id = p_order and customer_uid = auth.uid();
  if not found then return null; end if;
  if o.status <> 'entregado' then
    return case when exists (select 1 from public.prop_cambio where order_id = o.id) then jsonb_build_object('cambio', true) end;
  end if;
  select * into pr from public.propinas where order_id = o.id;
  v_d := coalesce(pr.dom_uid, public.prop_dom_uid(o));
  if v_d is null or o.mode <> 'dom' then return null; end if;
  if pr.id is null and coalesce(o.delivered_at, o.created_at) < now() - interval '7 days' then return null; end if;
  select * into m from public.prop_metas where uid = v_d and estado = 'activa';
  v_g := public.prop_guardado(v_d);
  if pr.para_meta then select * into mp from public.prop_metas where id = pr.meta_id; end if;
  return jsonb_build_object('dom', public.prop_ficha(v_d), 'guardado', v_g, 'max', floor(o.total * 0.1)::int,
    'opciones', (select lista from public.prop_opciones where id = 1),
    'llave', case when pr.id is null then coalesce((select llave from public.prop_ajustes where uid = v_d), '') else '' end,
    'meta', case when m.id is null then null else jsonb_build_object('texto', m.texto) || case when v_g then jsonb_build_object('pct', public.prop_pct(m.id)) else '{}'::jsonb end end,
    'propina', case when pr.id is null then null else jsonb_build_object('id', pr.id, 'valor', pr.valor, 'medio', pr.medio, 'para_meta', pr.para_meta,
      'gracias', case when pr.reportada_at is null then pr.gracias else '' end, 'gracias_at', pr.gracias_at, 'reportada', pr.reportada_at is not null,
      'meta', case when mp.id is null then null else jsonb_build_object('texto', mp.texto, 'estado', mp.estado, 'pct', case when mp.estado = 'cumplida' then 100 else public.prop_pct(mp.id) end) end) end);
end $$;

create or replace function public.prop_dar(p_order bigint, p_valor integer, p_medio text, p_meta boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.orders; v_d uuid; v_m bigint;
begin
  select * into o from public.orders where id = p_order and customer_uid = auth.uid() and status = 'entregado' and mode = 'dom'
    and coalesce(delivered_at, created_at) > now() - interval '7 days' for update;
  if not found then raise exception 'not_found'; end if;
  if p_medio not in ('llave', 'efectivo') or p_valor is null or p_valor < 100 or p_valor > 200000 then raise exception 'valor'; end if;
  v_d := public.prop_dom_uid(o);
  if v_d is null then raise exception 'not_found'; end if;
  if exists (select 1 from public.propinas where order_id = o.id) then return public.prop_de_pedido(p_order); end if;
  if p_meta then select id into v_m from public.prop_metas where uid = v_d and estado = 'activa'; end if;
  insert into public.propinas (order_id, uid, dom_uid, valor, medio, para_meta, meta_id, apartado)
    values (o.id, auth.uid(), v_d, p_valor, p_medio, v_m is not null, v_m, case when v_m is null then 0 else p_valor end) on conflict (order_id) do nothing;
  return public.prop_de_pedido(p_order);
end $$;

create or replace function public.prop_visto(p_order bigint) returns void
language sql security definer set search_path = public as $$
  update public.propinas set gracias_visto_at = now() where order_id = p_order and uid = auth.uid() and gracias_at is not null and gracias_visto_at is null
$$;
create or replace function public.prop_reportar(p_order bigint) returns void
language sql security definer set search_path = public as $$
  update public.propinas set reportada_at = now() where order_id = p_order and uid = auth.uid() and gracias_at is not null and reportada_at is null
$$;

-- La meta de un domiciliario guardado, sin montos.
create or replace function public.prop_meta_de(p_rider uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('texto', m.texto, 'pct', public.prop_pct(m.id),
    'ayudas', (select count(*) from public.propinas p where p.meta_id = m.id and p.uid = auth.uid() and p.para_meta and not p.quitada))
  from public.riders rd join public.prop_metas m on m.uid = rd.owner and m.estado = 'activa'
  where rd.id = p_rider and (public.prop_guardado(rd.owner) or rd.owner = auth.uid())
$$;

-- Quién se entera cuando una meta se cierra: quien dio para ella y, si la cumplió, también quien lo tiene guardado.
create or replace function public.prop_meta_publico(p_meta bigint) returns table (uid uuid)
language sql stable security definer set search_path = public as $$
  select distinct p.uid from public.propinas p where p.meta_id = p_meta and p.para_meta and not p.quitada and p.uid is not null
  union
  select c.uid from public.prop_metas m join public.riders rd on rd.owner = m.uid join public.dom_clientes c on c.rider_id = rd.id and c.confirmado and c.quitado_at is null
  where m.id = p_meta and m.estado = 'cumplida'
$$;

-- Lo nuevo para el cliente: gracias sin leer y metas cerradas de los últimos 14 días.
create or replace function public.prop_cliente() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'gracias', coalesce((select jsonb_agg(jsonb_build_object('order', p.order_id, 'dom', public.prop_ficha(p.dom_uid), 'texto', p.gracias) order by p.gracias_at desc)
      from public.propinas p where p.uid = auth.uid() and p.gracias_at > now() - interval '14 days' and p.gracias_visto_at is null and p.reportada_at is null), '[]'::jsonb),
    'metas', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'dom', public.prop_ficha(m.uid), 'estado', m.estado, 'texto', m.texto, 'nueva', m.nueva, 'mensaje', m.mensaje, 'foto', m.foto, 'at', m.cerrada_at) order by m.cerrada_at desc)
      from public.prop_metas m where m.estado <> 'activa' and m.cerrada_at > now() - interval '14 days'
        and exists (select 1 from public.prop_meta_publico(m.id) x where x.uid = auth.uid())
        and not exists (select 1 from public.prop_meta_vista v where v.meta_id = m.id and v.uid = auth.uid())), '[]'::jsonb))
$$;
create or replace function public.prop_meta_visto(p_meta bigint) returns void
language sql security definer set search_path = public as $$
  insert into public.prop_meta_vista (meta_id, uid) select p_meta, auth.uid() where exists (select 1 from public.prop_meta_publico(p_meta) x where x.uid = auth.uid()) on conflict do nothing
$$;

-- ---------- domiciliario ----------
-- «El cambio es para ti»: se sabe solo después de recoger. Así nadie escoge pedidos por la propina.
create or replace function public.prop_en_pedido(p_id bigint, p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.orders o join public.prop_cambio c on c.order_id = o.id
    where o.id = p_id and o.picked_at is not null and o.pay = 'ef' and o.cash_given > o.total and public.dom_mio(o, p_key))
$$;

create or replace function public.prop_mias() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v uuid := auth.uid(); v_mes timestamptz := date_trunc('month', now() at time zone 'America/Bogota') at time zone 'America/Bogota';
begin
  if public.dom_yo() is null then return null; end if;
  return jsonb_build_object('llave', coalesce((select llave from public.prop_ajustes where uid = v), ''),
    'meta', (select jsonb_build_object('id', m.id, 'texto', m.texto, 'valor', m.valor, 'apartado', public.prop_apartado(m.id)) from public.prop_metas m where m.uid = v and m.estado = 'activa'),
    'mes', (select jsonb_build_object('total', coalesce(sum(valor), 0), 'n', count(*)) from public.propinas where dom_uid = v and not quitada and created_at >= v_mes),
    'lista', coalesce((select jsonb_agg(x.j) from (select jsonb_build_object('id', p.id, 'nombre', split_part(btrim(o.customer->>'name'), ' ', 1), 'valor', p.valor, 'medio', p.medio, 'para_meta', p.para_meta,
        'activa', p.meta_id is null or exists (select 1 from public.prop_metas m where m.id = p.meta_id and m.estado = 'activa'),
        'apartado', p.apartado, 'gracias', p.gracias, 'quitada', p.quitada, 'at', p.created_at) j
      from public.propinas p join public.orders o on o.id = p.order_id where p.dom_uid = v order by p.created_at desc limit 40) x), '[]'::jsonb));
end $$;

create or replace function public.prop_llave(p_llave text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v text := left(regexp_replace(coalesce(p_llave, ''), '[^A-Za-z0-9@._+-]', '', 'g'), 92);
begin
  if public.dom_yo() is null then raise exception 'no_rider'; end if;
  if v <> '' and length(v) < 5 then raise exception 'llave'; end if;
  insert into public.prop_ajustes (uid, llave) values (auth.uid(), v) on conflict (uid) do update set llave = excluded.llave, updated_at = now();
  return public.prop_mias();
end $$;

-- De una propina normal aparta lo que quiera (0 = nada). Las que dieron para la meta ya van apartadas.
create or replace function public.prop_apartar(p_id bigint, p_valor integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_m bigint;
begin
  select id into v_m from public.prop_metas where uid = auth.uid() and estado = 'activa';
  if v_m is null then raise exception 'no_meta'; end if;
  update public.propinas set meta_id = case when p_valor > 0 then v_m end, apartado = greatest(0, least(coalesce(p_valor, 0), valor))
    where id = p_id and dom_uid = auth.uid() and not para_meta and not quitada and (meta_id is null or meta_id = v_m);
  if not found then raise exception 'not_found'; end if;
  return public.prop_mias();
end $$;
-- «No me llegó el dinero»: deja de contar. Se puede deshacer.
create or replace function public.prop_quitar(p_id bigint, p_si boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update public.propinas set quitada = coalesce(p_si, true) where id = p_id and dom_uid = auth.uid();
  if not found then raise exception 'not_found'; end if;
  return public.prop_mias();
end $$;
create or replace function public.prop_gracias(p_id bigint, p_texto text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v text := public.prop_txt(p_texto, 140);
begin
  if v = '' then raise exception 'vacio'; end if;
  update public.propinas set gracias = v, gracias_at = now() where id = p_id and dom_uid = auth.uid() and gracias_at is null and not quitada and created_at > now() - interval '30 days';
  if not found then raise exception 'not_found'; end if;
  return public.prop_mias();
end $$;

-- Meta nueva o cambio de meta. Lo que ya tenía apartado lo dice él (p_inicial).
create or replace function public.prop_meta_guardar(p_texto text, p_valor integer, p_inicial integer, p_porque text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_t text := public.prop_txt(p_texto, 40); v_old bigint;
begin
  if public.dom_yo() is null then raise exception 'no_rider'; end if;
  if length(v_t) < 3 then raise exception 'meta_texto'; end if;
  if p_valor is null or p_valor < 1000 or p_valor > 20000000 then raise exception 'meta_valor'; end if;
  perform pg_advisory_xact_lock(hashtext('prop_meta:' || auth.uid()::text));
  if (select count(*) from public.prop_metas where uid = auth.uid() and created_at > now() - interval '1 day') >= 5 then raise exception 'meta_max'; end if;
  update public.prop_metas set estado = 'cambiada', nueva = v_t, mensaje = public.prop_txt(p_porque, 140), cerrada_at = now() where uid = auth.uid() and estado = 'activa' returning id into v_old;
  insert into public.prop_metas (uid, texto, valor, inicial) values (auth.uid(), v_t, p_valor, greatest(0, least(coalesce(p_inicial, 0), 20000000)));
  return public.prop_mias() || jsonb_build_object('cerrada', v_old);
end $$;
create or replace function public.prop_meta_cumplida(p_foto text, p_mensaje text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_old bigint;
begin
  if not public.dom_foto_ok(p_foto) then raise exception 'foto'; end if;
  update public.prop_metas set estado = 'cumplida', foto = coalesce(p_foto, ''), mensaje = public.prop_txt(p_mensaje, 140), cerrada_at = now()
    where uid = auth.uid() and estado = 'activa' returning id into v_old;
  if v_old is null then raise exception 'no_meta'; end if;
  return public.prop_mias() || jsonb_build_object('cerrada', v_old);
end $$;

-- ---------- al entregar: el cambio que el cliente dejó ----------
-- Un error aquí nunca puede frenar la entrega.
create or replace function public.prop_al_entregar() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_d uuid;
begin
  begin
    if new.pay = 'ef' and new.mode = 'dom' and new.cash_given > new.total and new.cash_given - new.total between 50 and 500000 and coalesce(new.delivered_by, '') <> 'auto'
      and exists (select 1 from public.prop_cambio where order_id = new.id) then
      v_d := public.prop_dom_uid(new);
      if v_d is not null then
        insert into public.propinas (order_id, uid, dom_uid, valor, medio) values (new.id, new.customer_uid, v_d, new.cash_given - new.total, 'cambio') on conflict (order_id) do nothing;
      end if;
    end if;
  exception when others then raise warning 'prop_al_entregar: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists prop_al_entregar on public.orders;
create trigger prop_al_entregar after update of status on public.orders for each row when (new.status = 'entregado' and old.status is distinct from 'entregado') execute function public.prop_al_entregar();

-- ---------- administración: los tres valores que ve el cliente ----------
create or replace function public.admin_propinas(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return jsonb_build_object('opciones', (select lista from public.prop_opciones where id = 1),
    'reportes', coalesce((select jsonb_agg(jsonb_build_object('order', p.order_id, 'texto', p.gracias, 'dom', public.prop_ficha(p.dom_uid)->>'nombre', 'at', p.reportada_at) order by p.reportada_at desc)
      from public.propinas p where p.reportada_at > now() - interval '60 days'), '[]'::jsonb));
end $$;
create or replace function public.admin_propinas_guardar(p_key text, p_lista jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) <> 3 then raise exception 'lista'; end if;
  select jsonb_agg(distinct x::int) into v from jsonb_array_elements_text(p_lista) x where x ~ '^[0-9]{3,5}$' and x::int >= 100;
  if coalesce(jsonb_array_length(v), 0) <> 3 then raise exception 'lista'; end if;
  update public.prop_opciones set lista = v where id = 1;
  return public.admin_propinas(p_key);
end $$;

-- ---------- permisos ----------
do $$ declare f text; begin
  foreach f in array array['prop_dom_uid(public.orders)', 'prop_apartado(bigint)', 'prop_pct(bigint)', 'prop_txt(text, int)', 'prop_guardado(uuid)', 'prop_ficha(uuid)', 'prop_meta_publico(bigint)', 'prop_al_entregar()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['prop_cambio_poner(bigint, boolean)', 'prop_de_pedido(bigint)', 'prop_dar(bigint, integer, text, boolean)', 'prop_visto(bigint)', 'prop_reportar(bigint)', 'prop_meta_de(uuid)', 'prop_cliente()', 'prop_meta_visto(bigint)',
    'prop_en_pedido(bigint, text)', 'prop_mias()', 'prop_llave(text)', 'prop_apartar(bigint, integer)', 'prop_quitar(bigint, boolean)', 'prop_gracias(bigint, text)', 'prop_meta_guardar(text, integer, integer, text)', 'prop_meta_cumplida(text, text)',
    'admin_propinas(text)', 'admin_propinas_guardar(text, jsonb)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

commit;
