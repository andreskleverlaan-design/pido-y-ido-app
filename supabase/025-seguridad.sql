-- 025-seguridad.sql · Revisión de seguridad antes del lanzamiento (2026-12-07)
-- 1) Ningún texto escrito por negocios, clientes o domiciliarios puede llevar código:
--    se quitan < > ` y las comillas rectas se cambian por comillas tipográficas (” ’).
--    Así un nombre como «D'Pollo» se ve igual, pero nadie puede meter código en la app.
-- 2) Máximo 8 pedidos nuevos esperando por negocio de clientes que nunca recibieron un pedido
--    (contra pedidos falsos en masa). Error: rest_busy.
-- 3) El código de entrega solo lo puede intentar el cliente, el negocio o quien tiene el enlace
--    del domiciliario (antes cualquiera podía bloquear el código con 5 intentos malos).

-- ---------- 1. Limpiar texto ----------
create or replace function public.pyi_clean(t text) returns text
language sql immutable set search_path = '' as $$
  select case when t is null then null
    else replace(replace(translate(t, '<>`', ''), '"', '”'), '''', '’') end
$$;

create or replace function public.pyi_clean_arr(a text[]) returns text[]
language sql immutable set search_path = '' as $$
  select case when a is null then null
    else coalesce((select array_agg(public.pyi_clean(x) order by i) from unnest(a) with ordinality u(x, i)), '{}'::text[]) end
$$;

create or replace function public.pyi_clean_json(j jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
begin
  if j is null then return null; end if;
  case jsonb_typeof(j)
    when 'string' then return to_jsonb(public.pyi_clean(j #>> '{}'));
    when 'array' then return coalesce((select jsonb_agg(public.pyi_clean_json(e) order by i) from jsonb_array_elements(j) with ordinality x(e, i)), '[]'::jsonb);
    when 'object' then return coalesce((select jsonb_object_agg(k, public.pyi_clean_json(v)) from jsonb_each(j) x(k, v)), '{}'::jsonb);
    else return j;
  end case;
end $$;

create or replace function public.zz_clean_restaurants() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.id !~ '^[a-z0-9_-]{1,80}$' then raise exception 'bad_id'; end if;
  new.name := public.pyi_clean(new.name); new.short := public.pyi_clean(new.short); new.sub := public.pyi_clean(new.sub);
  new.img := public.pyi_clean(new.img); new.logo := public.pyi_clean(new.logo); new.cats := public.pyi_clean_arr(new.cats);
  new.eta := public.pyi_clean(new.eta); new.pickup := public.pyi_clean(new.pickup); new.address := public.pyi_clean(new.address);
  new.kind := public.pyi_clean(new.kind); new.town := public.pyi_clean(new.town);
  new.abre := public.pyi_clean(new.abre); new.cierra := public.pyi_clean(new.cierra);
  new.dishes := public.pyi_clean_json(new.dishes); new.horario := public.pyi_clean_json(new.horario);
  return new;
end $$;
drop trigger if exists zz_clean on public.restaurants;
create trigger zz_clean before insert or update on public.restaurants for each row execute function public.zz_clean_restaurants();

create or replace function public.zz_clean_riders() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.name := public.pyi_clean(new.name); new.phone := public.pyi_clean(new.phone);
  new.vehicle := public.pyi_clean(new.vehicle); new.barrio := public.pyi_clean(new.barrio);
  new.hours := public.pyi_clean_arr(new.hours); new.docs := public.pyi_clean_arr(new.docs);
  return new;
end $$;
drop trigger if exists zz_clean on public.riders;
create trigger zz_clean before insert or update on public.riders for each row execute function public.zz_clean_riders();

create or replace function public.zz_clean_orders() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.customer := public.pyi_clean_json(new.customer); new.items := public.pyi_clean_json(new.items);
  new.rider := public.pyi_clean_json(new.rider); new.note := public.pyi_clean(new.note);
  new.wish := public.pyi_clean(new.wish); new.wish_img := public.pyi_clean(new.wish_img);
  new.reject_reason := public.pyi_clean(new.reject_reason); new.issue_note := public.pyi_clean(new.issue_note);
  new.tags := public.pyi_clean_arr(new.tags); new.rider_id := public.pyi_clean(new.rider_id); new.ref_slug := public.pyi_clean(new.ref_slug);
  return new;
end $$;
drop trigger if exists zz_clean on public.orders;
create trigger zz_clean before insert or update on public.orders for each row execute function public.zz_clean_orders();

create or replace function public.zz_clean_suggest() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.slug := public.pyi_clean(new.slug); new.name := public.pyi_clean(new.name); new.kind := public.pyi_clean(new.kind);
  new.town := public.pyi_clean(new.town); new.note := public.pyi_clean(new.note);
  return new;
end $$;
drop trigger if exists zz_clean on public.pronto_suggest;
create trigger zz_clean before insert or update on public.pronto_suggest for each row execute function public.zz_clean_suggest();

create or replace function public.zz_clean_factura() returns trigger
language plpgsql set search_path = '' as $$
begin new.referencia := public.pyi_clean(new.referencia); new.metodo := public.pyi_clean(new.metodo); return new; end $$;
drop trigger if exists zz_clean on public.factura_pagos;
create trigger zz_clean before insert or update on public.factura_pagos for each row execute function public.zz_clean_factura();

-- Limpiar lo que ya está guardado (los triggers hacen el trabajo).
update public.restaurants set name = name;
update public.riders set name = name;
update public.orders set note = note;
update public.pronto_suggest set name = name;
update public.factura_pagos set referencia = referencia;

-- ---------- 2. Pedidos falsos en masa ----------
create or replace function public.orders_guard()
 returns trigger language plpgsql set search_path to 'public' as $function$
declare n int;
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.restaurants where id = new.rest_id and aprobado) then raise exception 'not_approved'; end if;
    if new.customer_uid is not null then
      select count(*) into n from public.orders where customer_uid = new.customer_uid
        and status in ('recibido', 'preparando', 'listo', 'en_camino') and created_at > now() - interval '12 hours';
      if n >= 3 then raise exception 'too_many_open'; end if;
      select count(*) into n from public.orders where customer_uid = new.customer_uid and created_at > now() - interval '1 hour';
      if n >= 6 then raise exception 'too_many'; end if;
      -- Cliente nuevo (nunca recibió un pedido): máximo 8 pedidos nuevos esperando por negocio.
      if not exists (select 1 from public.orders where customer_uid = new.customer_uid and status = 'entregado') then
        select count(*) into n from public.orders o where o.rest_id = new.rest_id and o.status = 'recibido'
          and o.created_at > now() - interval '30 minutes'
          and not exists (select 1 from public.orders d where d.customer_uid = o.customer_uid and d.status = 'entregado');
        if n >= 8 then raise exception 'rest_busy'; end if;
      end if;
    end if;
    return new;
  end if;
  if current_user in ('anon', 'authenticated') and new.status is distinct from old.status
     and old.status in ('entregado', 'rechazado', 'cancelado', 'no_entregado', 'sin_respuesta') then
    raise exception 'order_closed';
  end if;
  return new;
end $function$;

-- ---------- 3. Código de entrega ----------
drop function if exists public.deliver_order(bigint, text);
create or replace function public.deliver_order(p_id bigint, p_pin text, p_key text default null)
 returns text language plpgsql security definer set search_path to 'public' as $function$
declare o public.orders; s public.order_pins;
begin
  if auth.uid() is null then return 'no_session'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then return 'no_existe'; end if;
  if not (o.customer_uid = auth.uid() or o.rest_id in (select public.my_rest_ids())
          or (coalesce(p_key, '') <> '' and p_key = o.rider_key)) then
    return 'no_existe';
  end if;
  if o.status = 'entregado' then return 'ya_entregado'; end if;
  if o.status not in ('listo', 'en_camino') then return 'cerrado'; end if;
  select * into s from public.order_pins where order_id = p_id for update;
  if s.attempts >= 5 then return 'bloqueado'; end if;
  if s.pin <> trim(coalesce(p_pin, '')) then
    update public.order_pins set attempts = attempts + 1 where order_id = p_id;
    return 'incorrecto';
  end if;
  update public.orders set status = 'entregado', delivered_at = now(),
    delivered_by = case when o.rest_id in (select public.my_rest_ids()) then 'negocio' else 'domiciliario' end
  where id = p_id;
  return 'ok';
end $function$;
revoke all on function public.deliver_order(bigint, text, text) from public, anon;
grant execute on function public.deliver_order(bigint, text, text) to authenticated;

notify pgrst, 'reload schema';
