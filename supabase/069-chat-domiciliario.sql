-- 069: chats del domiciliario por pedido. Todo dentro de la app, sin compartir números.
--   chat_cd = cliente <-> domiciliario (desde que lo recoge hasta 30 min después de entregar; el negocio puede leerlo)
--   chat_nd = negocio <-> domiciliario (desde que el negocio lo elige hasta 30 min después de entregar)
-- El domiciliario entra con su cuenta (riders.owner) y ve sus pedidos en la app; ya no hace falta el enlace por WhatsApp.

alter table public.orders
  add column if not exists chat_cd jsonb not null default '[]'::jsonb,
  add column if not exists chat_dv jsonb not null default '{}'::jsonb,
  add column if not exists dom_push jsonb not null default '{}'::jsonb;
grant select (chat_cd, chat_dv) on public.orders to anon, authenticated;
-- El chat negocio <-> domiciliario va en tabla aparte, sin políticas: el cliente lee su fila de orders y no debe verlo.
-- Solo se lee y escribe con las funciones de abajo (dom_chat_nd para el negocio, order_for_rider para el domiciliario).
create table if not exists public.order_chat_nd (order_id bigint primary key references public.orders(id) on delete cascade, msgs jsonb not null default '[]'::jsonb);
alter table public.order_chat_nd enable row level security;
revoke all on public.order_chat_nd from anon, authenticated;


-- ¿Este pedido es de quien llama, como domiciliario? Por su cuenta o por la clave del pedido.
create or replace function public.dom_mio(o public.orders, p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(o.rider_id, 'yo') <> 'yo' and (
    (coalesce(p_key, '') <> '' and p_key = o.rider_key)
    or exists (select 1 from public.riders rd where rd.id::text = o.rider_id and rd.owner = auth.uid()))
$$;

-- ¿Está abierto el chat? 'cd' desde recogido; 'nd' desde que hay domiciliario. Los dos hasta 30 min después de cerrar el pedido.
create or replace function public.dom_abierto(o public.orders, p_canal text) returns boolean
language sql stable set search_path = public as $$
  select coalesce(o.rider_id, 'yo') <> 'yo' and (
    (o.status in ('preparando', 'listo', 'en_camino') and (p_canal = 'nd' or o.picked_at is not null or o.status = 'en_camino'))
    or (o.status in ('entregado', 'no_entregado') and coalesce(o.delivered_at, o.closed_at, now()) > now() - interval '30 minutes'
        and (p_canal = 'nd' or o.picked_at is not null or o.sent_at is not null)))
$$;

create or replace function public.dom_msg(p_id bigint, p_canal text, p_quien text, p_texto text, p_foto text default '', p_key text default '')
returns text language plpgsql security definer set search_path = public as $$
declare o public.orders; v_t text := public.recl_txt(p_texto, 500); v_f text := public.recl_foto_ok(p_foto); v_ms bigint := public.recl_ms(); m jsonb; v_dv jsonb;
begin
  if auth.uid() is null then return 'no_session'; end if;
  if p_canal not in ('cd', 'nd') then return 'no_existe'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then return 'no_existe'; end if;
  if p_quien = 'dom' then if not public.dom_mio(o, p_key) then return 'no_existe'; end if;
  elsif p_quien = 'cli' and p_canal = 'cd' then if o.customer_uid is distinct from auth.uid() then return 'no_existe'; end if;
  elsif p_quien = 'neg' and p_canal = 'nd' then if o.rest_id not in (select public.my_rest_ids()) then return 'no_existe'; end if;
  else return 'no_existe'; end if;
  if not public.dom_abierto(o, p_canal) then return 'cerrado'; end if;
  if v_t = '' and v_f is null then return 'vacio'; end if;
  if jsonb_array_length(case when p_canal = 'cd' then o.chat_cd else coalesce((select msgs from public.order_chat_nd where order_id = p_id), '[]'::jsonb) end) >= 200 then return 'lleno'; end if;
  m := jsonb_build_object('de', p_quien, 'at', v_ms);
  if v_t <> '' then m := m || jsonb_build_object('t', v_t); end if;
  if v_f is not null then m := m || jsonb_build_object('foto', v_f); end if;
  -- <canal>_<quien> = hasta cuándo leyó; <canal>_<quien>_u = su último mensaje.
  v_dv := o.chat_dv || jsonb_build_object(p_canal || '_' || p_quien, v_ms, p_canal || '_' || p_quien || '_u', v_ms);
  if p_canal = 'cd' then update public.orders set chat_cd = chat_cd || jsonb_build_array(m), chat_dv = v_dv where id = p_id;
  else
    insert into public.order_chat_nd (order_id, msgs) values (p_id, jsonb_build_array(m)) on conflict (order_id) do update set msgs = public.order_chat_nd.msgs || excluded.msgs;
    update public.orders set chat_dv = v_dv where id = p_id;
  end if;
  return 'ok';
end $$;

create or replace function public.dom_visto(p_id bigint, p_canal text, p_quien text, p_key text default '')
returns text language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if auth.uid() is null then return 'no_session'; end if;
  if p_canal not in ('cd', 'nd') then return 'no_existe'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then return 'no_existe'; end if;
  if p_quien = 'dom' then if not public.dom_mio(o, p_key) then return 'no_existe'; end if;
  elsif p_quien = 'cli' and p_canal = 'cd' then if o.customer_uid is distinct from auth.uid() then return 'no_existe'; end if;
  elsif p_quien = 'neg' then if o.rest_id not in (select public.my_rest_ids()) then return 'no_existe'; end if;
  else return 'no_existe'; end if;
  update public.orders set chat_dv = chat_dv || jsonb_build_object(p_canal || '_' || p_quien, public.recl_ms()) where id = p_id;
  return 'ok';
end $$;

-- El negocio lee su chat con el domiciliario.
create or replace function public.dom_chat_nd(p_id bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select msgs from public.order_chat_nd where order_id = o.id), '[]'::jsonb) from public.orders o where o.id = p_id and o.rest_id in (select public.my_rest_ids())
$$;

-- Lo que ve el domiciliario de un pedido (igual que antes + chats). Vale la clave del pedido o su cuenta.
create or replace function public.order_for_rider(p_id bigint, p_key text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', o.id, 'status', o.status, 'rest', r.name, 'kind', r.kind, 'address', o.customer->>'address',
    'name', case when lower(split_part(btrim(o.customer->>'name'), ' ', 1)) ~ '^(don|doña|dona|señor|señora|seño|sr|sra|srta|dr|dra|doc|profe|tio|tío|tia|tía)\.?$'
                  and split_part(btrim(o.customer->>'name'), ' ', 2) <> ''
             then split_part(btrim(o.customer->>'name'), ' ', 1) || ' ' || split_part(btrim(o.customer->>'name'), ' ', 2)
             else split_part(btrim(o.customer->>'name'), ' ', 1) end,
    'total', o.total, 'pay', o.pay, 'pay_ok', o.pay_ok, 'cash_given', o.cash_given,
    'ready_at', o.ready_at, 'picked_at', o.picked_at, 'delivered_at', o.delivered_at, 'delivered_by', o.delivered_by,
    'rider_ok', case when o.rider_ok_rider is not distinct from o.rider_id then o.rider_ok end,
    'key', o.rider_key, 'geo', o.geo, 'chat_cd', o.chat_cd, 'chat_nd', coalesce((select msgs from public.order_chat_nd where order_id = o.id), '[]'::jsonb), 'chat_dv', o.chat_dv,
    'cd_abierto', public.dom_abierto(o, 'cd'), 'nd_abierto', public.dom_abierto(o, 'nd'))
  from public.orders o join public.restaurants r on r.id = o.rest_id
  where o.id = p_id and public.dom_mio(o, p_key)
$$;

-- Los pedidos del domiciliario que entró con su cuenta: los activos y los de las últimas 12 horas.
create or replace function public.dom_pedidos() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x.j order by x.t desc), '[]'::jsonb) from (
    select coalesce(o.sent_at, o.ready_at, o.created_at) t, jsonb_build_object('id', o.id, 'key', o.rider_key, 'status', o.status, 'rest', coalesce(r.short, r.name),
      'address', o.customer->>'address', 'name', split_part(btrim(o.customer->>'name'), ' ', 1), 'total', o.total, 'pay', o.pay,
      'ready_at', o.ready_at, 'picked_at', o.picked_at, 'delivered_at', o.delivered_at,
      'rider_ok', case when o.rider_ok_rider is not distinct from o.rider_id then o.rider_ok end, 'chat_dv', o.chat_dv) j
    from public.orders o join public.restaurants r on r.id = o.rest_id
    where o.rider_id in (select rd.id::text from public.riders rd where rd.owner = auth.uid())
      and (o.status in ('preparando', 'listo', 'en_camino') or (o.status = 'entregado' and o.delivered_at > now() - interval '12 hours'))
    order by 1 desc limit 30) x
$$;

-- Aceptar, recoger y entregar también con la cuenta del domiciliario (antes solo con la clave del enlace).
create or replace function public.rider_answer(p_id bigint, p_key text, p_ok boolean)
returns text language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or not public.dom_mio(o, p_key) then return 'no_existe'; end if;
  if o.status not in ('preparando', 'listo', 'en_camino') then return 'cerrado'; end if;
  if o.picked_at is not null then return 'ok'; end if;
  update public.orders set rider_ok = case when p_ok then 'si' else 'no' end, rider_ok_at = now(), rider_ok_rider = o.rider_id where id = p_id;
  return 'ok';
end $$;

create or replace function public.rider_picked(p_id bigint, p_key text)
returns text language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or not public.dom_mio(o, p_key) then return 'no_existe'; end if;
  if o.status not in ('preparando', 'listo', 'en_camino') then return 'cerrado'; end if;
  update public.orders set picked_at = coalesce(picked_at, now()), status = 'en_camino', sent_at = coalesce(sent_at, now()) where id = p_id;
  return 'ok';
end $$;

-- Un negocio registró a alguien con su celular (suplente): cuando esa persona entra con ese mismo número confirmado,
-- el registro pasa a su cuenta sola, sin enlace. Devuelve cuántos registros reclamó.
create or replace function public.dom_reclamar() returns integer
language plpgsql security definer set search_path = public as $$
declare v_tel text; v_ph public.riders; v_mine uuid; n integer := 0;
begin
  if auth.uid() is null then return 0; end if;
  select right(regexp_replace(coalesce(u.phone, ''), '\D', '', 'g'), 10) into v_tel from auth.users u where u.id = auth.uid() and u.phone_confirmed_at is not null;
  if coalesce(length(v_tel), 0) < 10 then return 0; end if;
  for v_ph in select rd.* from public.riders rd
      where not rd.board and rd.owner <> auth.uid() and right(regexp_replace(coalesce(rd.phone, ''), '\D', '', 'g'), 10) = v_tel
        and exists (select 1 from public.rest_riders rr join public.restaurants r on r.id = rr.rest_id where rr.rider_id = rd.id and r.owner = rd.owner)
  loop
    select id into v_mine from public.riders where owner = auth.uid() order by board desc, created_at limit 1;
    if v_mine is null then
      update public.riders set owner = auth.uid(), join_token = replace(gen_random_uuid()::text, '-', '') where id = v_ph.id;
    else
      insert into public.rest_riders (rest_id, rider_id, created_at, hoy, nota, alias, verificado, verificado_at)
        select rest_id, v_mine, created_at, hoy, nota, alias, verificado, verificado_at from public.rest_riders where rider_id = v_ph.id
        on conflict do nothing;
      update public.orders set rider_id = v_mine::text where rider_id = v_ph.id::text;
      delete from public.riders where id = v_ph.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.dom_mio(public.orders, text), public.dom_abierto(public.orders, text), public.dom_msg(bigint, text, text, text, text, text),
  public.dom_visto(bigint, text, text, text), public.dom_chat_nd(bigint), public.dom_pedidos(), public.dom_reclamar() from public, anon;
grant execute on function public.dom_msg(bigint, text, text, text, text, text), public.dom_visto(bigint, text, text, text), public.dom_chat_nd(bigint),
  public.dom_pedidos(), public.dom_reclamar() to authenticated;

-- Pendiente (pide confirmación en Supabase): la primera versión de esta migración creó orders.chat_nd; ya no se usa.
-- alter table public.orders drop column if exists chat_nd;
