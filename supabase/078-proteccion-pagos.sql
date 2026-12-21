-- 078: proteger a los negocios de pedidos dudosos (idea de Kelly, 2026-12-21).
-- 1) Tope de efectivo: cliente nuevo (sin pedido entregado) $80.000, cliente con entregas $150.000.
--    restaurants.efectivo_max (nuevos) / efectivo_max2 (con entregas): null = por defecto, 0 = sin tope.
--    Por encima el cliente igual puede pedir en efectivo: el pedido llega con efectivo_alto = true y
--    el negocio decide: lo acepta en efectivo o pide Nequi/llave antes (rest_pide_pago).
--    Sin Nequi ni llave el tope no aplica.
-- 2) «Pedir pago antes»: el negocio acepta un pedido en efectivo pidiendo Nequi/Bre-B antes de cocinar.
--    Si no llega el aviso de pago en 30 min, se cancela solo. El cliente puede cancelar mientras no pague.
-- 3) Avisos al negocio: cliente nuevo, pedidos sin pagar y reportes de otros negocios (order_flags),
--    y el negocio puede reportar a un cliente (rest_reportar).

alter table public.restaurants add column if not exists efectivo_max integer;
alter table public.restaurants add column if not exists efectivo_max2 integer;
grant select (efectivo_max, efectivo_max2) on public.restaurants to anon, authenticated;
grant update (efectivo_max, efectivo_max2) on public.restaurants to authenticated;
alter table public.restaurants drop constraint if exists restaurants_efectivo_max_check;
alter table public.restaurants add constraint restaurants_efectivo_max_check check (
  (efectivo_max is null or efectivo_max between 0 and 5000000) and (efectivo_max2 is null or efectivo_max2 between 0 and 5000000));

alter table public.orders add column if not exists pago_antes boolean not null default false;
alter table public.orders add column if not exists efectivo_alto integer;
grant select (pago_antes, efectivo_alto) on public.orders to anon, authenticated;

create table if not exists public.cliente_reportes (
  id bigserial primary key,
  phone text not null,
  rest_id text not null,
  order_id bigint,
  motivo text not null,
  nota text,
  created_at timestamptz not null default now(),
  unique (order_id, rest_id)
);
alter table public.cliente_reportes enable row level security;
create index if not exists cliente_reportes_phone on public.cliente_reportes (phone);

-- Tope de efectivo para este cliente en este negocio. null = sin tope.
create or replace function public.pyi_efectivo_max(p_rest text, p_uid uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case
    when r.id is null then null
    -- sin Nequi ni llave: no hay otra forma de pagar
    when not (
      (r.pagos is null and coalesce(nullif(c.nequi, ''), nullif(c.phone, '')) is not null)
      or ('nequi' = any(coalesce(r.pagos, '{}')) and coalesce(nullif(c.nequi, ''), nullif(c.phone, '')) is not null)
      or ('llave' = any(coalesce(r.pagos, '{}')) and nullif(c.llave, '') is not null)) then null
    -- cliente que ya recibió un pedido: tope 2 (por defecto $150.000); nuevo: tope 1 ($80.000). 0 = sin tope.
    when p_uid is not null and exists (select 1 from public.orders o where o.customer_uid = p_uid and o.status = 'entregado')
      then nullif(coalesce(r.efectivo_max2, 150000), 0)
    else nullif(coalesce(r.efectivo_max, 80000), 0) end
  from public.restaurants r left join public.rest_contact c on c.rest_id = r.id
  where r.id = p_rest
$$;
revoke all on function public.pyi_efectivo_max(text, uuid) from public, anon, authenticated;

-- Para la app del cliente: su tope en ese negocio.
create or replace function public.mi_efectivo_max(p_rest text)
returns integer language sql stable security definer set search_path = public as $$
  select public.pyi_efectivo_max(p_rest, auth.uid())
$$;
grant execute on function public.mi_efectivo_max(text) to anon, authenticated;

-- orders_guard: igual que antes + el tope de efectivo al crear el pedido.
create or replace function public.orders_guard()
returns trigger language plpgsql set search_path = public as $function$
declare n int; v_phone text; v_max integer;
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.restaurants where id = new.rest_id and aprobado) then raise exception 'not_approved'; end if;
    if new.customer_uid is not null then
      if new.customer_uid = auth.uid() then v_phone := public.pyi_my_phone(); end if;
      if v_phone is not null then
        new.customer := jsonb_set(coalesce(new.customer, '{}'::jsonb), '{phone}', to_jsonb(v_phone));
        new.phone_ok := true;
      else
        new.phone_ok := false;
        if public.pyi_need_phone() then raise exception 'need_phone'; end if;
      end if;
      if public.pyi_is_blocked(coalesce(v_phone, new.customer->>'phone')) then raise exception 'blocked'; end if;
      select count(*) into n from public.orders where customer_uid = new.customer_uid
        and status in ('recibido', 'preparando', 'listo', 'en_camino') and created_at > now() - interval '12 hours';
      if n >= 3 then raise exception 'too_many_open'; end if;
      select count(*) into n from public.orders where customer_uid = new.customer_uid and created_at > now() - interval '1 hour';
      if n >= 6 then raise exception 'too_many'; end if;
      if not exists (select 1 from public.orders where customer_uid = new.customer_uid and status = 'entregado') then
        select count(*) into n from public.orders o where o.rest_id = new.rest_id and o.status = 'recibido'
          and o.created_at > now() - interval '30 minutes'
          and not exists (select 1 from public.orders d where d.customer_uid = o.customer_uid and d.status = 'entregado');
        if n >= 8 then raise exception 'rest_busy'; end if;
      end if;
    end if;
    -- 078: efectivo por encima del tope: llega marcado y el negocio decide (listas de tiendas sin precio: no aplica).
    new.pago_antes := false; new.efectivo_alto := null;
    if new.pay = 'ef' and new.wish is null then
      v_max := public.pyi_efectivo_max(new.rest_id, new.customer_uid);
      if v_max is not null and coalesce(new.total, 0) > v_max then new.efectivo_alto := v_max; end if;
    end if;
    return new;
  end if;
  if current_user in ('anon', 'authenticated') and new.status is distinct from old.status
     and old.status in ('entregado', 'rechazado', 'cancelado', 'no_entregado', 'sin_respuesta') then
    raise exception 'order_closed';
  end if;
  if current_user in ('anon', 'authenticated') then
    new.phone_ok := old.phone_ok;
    new.review := old.review; new.review_reply := old.review_reply; new.reply_at := old.reply_at;
    new.promo_desc := old.promo_desc; new.promo_txt := old.promo_txt; new.zona := old.zona;
    new.pago_antes := old.pago_antes; new.efectivo_alto := old.efectivo_alto;
  end if;
  return new;
end $function$;

-- El negocio acepta y pide pago por Nequi o llave antes de preparar.
create or replace function public.rest_pide_pago(p_id bigint, p_pay text, p_eta integer)
returns text language plpgsql security definer set search_path = public as $$
declare o public.orders; r public.restaurants; c public.rest_contact;
begin
  select * into o from public.orders where id = p_id and rest_id in (select public.my_rest_ids()) for update;
  if not found or o.status <> 'recibido' or o.pay <> 'ef' or o.wish is not null then return 'no'; end if;
  select * into r from public.restaurants where id = o.rest_id;
  select * into c from public.rest_contact where rest_id = o.rest_id;
  if p_pay = 'nequi' then
    if not (r.pagos is null or 'nequi' = any(r.pagos)) or coalesce(nullif(c.nequi, ''), nullif(c.phone, '')) is null then return 'sin_medio'; end if;
  elsif p_pay = 'llave' then
    if not ('llave' = any(coalesce(r.pagos, '{}'))) or nullif(c.llave, '') is null then return 'sin_medio'; end if;
  else return 'no';
  end if;
  update public.orders set pay = p_pay, cash_given = 0, pago_antes = true, status = 'preparando',
    accepted_at = now(), eta_min = least(greatest(coalesce(p_eta, 30), 5), 240)
  where id = p_id;
  return 'ok';
end $$;
revoke all on function public.rest_pide_pago(bigint, text, integer) from public, anon;
grant execute on function public.rest_pide_pago(bigint, text, integer) to authenticated;

-- El cliente puede cancelar un pedido con pago antes mientras no haya pagado.
create or replace function public.cancel_order(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
begin
  update public.orders set status = 'cancelado', closed_at = now(),
    reject_reason = case when pago_antes and status = 'preparando' then 'El cliente no quiso pagar antes.' else reject_reason end
  where id = p_id and customer_uid = auth.uid()
    and (status = 'recibido' or (wish is not null and status = 'preparando')
      or (pago_antes and status = 'preparando' and paid_claim_at is null and pay_ok is not true));
  return case when found then 'ok' else 'no' end;
end $$;

-- close_stale: igual que antes + pedidos con pago antes que no pagaron en 30 min se cancelan solos.
create or replace function public.close_stale()
returns integer language plpgsql security definer set search_path = public as $function$
declare n integer := 0; k integer;
begin
  update public.orders set status = 'sin_respuesta', closed_at = now(),
    reject_reason = 'No respondieron a tiempo.'
  where status = 'recibido' and (
    (scheduled_for is null and created_at < now() - interval '15 minutes')
    or (scheduled_for is not null and now() > scheduled_for - interval '20 minutes'));
  get diagnostics k = row_count; n := n + k;

  if k > 0 then
    update public.restaurants r set pausa_hasta = now() + interval '60 minutes', pausa_auto_at = now()
    where r.open and (r.pausa_hasta is null or r.pausa_hasta < now())
      and (select count(*) from public.orders o where o.rest_id = r.id and o.status = 'sin_respuesta' and o.scheduled_for is null
             and o.closed_at > greatest(now() - interval '45 minutes', coalesce(r.pausa_auto_at, '-infinity'::timestamptz))) >= 2
      and not exists (select 1 from public.orders o where o.rest_id = r.id and o.accepted_at > now() - interval '45 minutes');
  end if;

  -- 078: pago antes sin aviso de pago en 30 min: se cancela (no cuenta como «no pagó»).
  update public.orders set status = 'cancelado', closed_at = now(), reject_reason = 'No llegó el pago antes de preparar.'
  where status = 'preparando' and pago_antes and paid_claim_at is null and pay_ok is not true
    and accepted_at < now() - interval '30 minutes';
  get diagnostics k = row_count; n := n + k;

  update public.orders set status = 'no_entregado', closed_at = now(), reject_reason = 'El pago no llegó.'
  where status in ('preparando', 'listo', 'en_camino') and pay_ok = false
    and coalesce(scheduled_for, accepted_at, created_at) < now() - interval '3 hours';
  get diagnostics k = row_count; n := n + k;

  update public.orders set status = 'entregado', delivered_at = now(), delivered_by = 'auto', closed_at = now()
  where status in ('preparando', 'listo', 'en_camino')
    and coalesce(scheduled_for, accepted_at, created_at) < now() - interval '3 hours';
  get diagnostics k = row_count; n := n + k;
  return n;
end $function$;

-- Número del cliente de un pedido, solo dígitos, últimos 10.
create or replace function public.pyi_tel10(p text)
returns text language sql immutable as $$ select nullif(right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 10), '') $$;

-- order_flags: además de los pedidos sin pagar o sin recibir, si es cliente nuevo y los reportes de negocios.
drop function if exists public.order_flags(bigint[]);
create function public.order_flags(p_ids bigint[])
returns table(order_id bigint, fallos integer, nuevo boolean, reportes integer, motivos text[])
language sql stable security definer set search_path = public as $$
  select o.id,
    (select count(*)::integer from public.orders x
      where x.id <> o.id and x.status = 'no_entregado'
        and coalesce(x.reject_reason, '') not like 'Tuvimos que cancelarlo%'
        and (x.customer_uid = o.customer_uid
          or (length(coalesce(public.pyi_tel10(o.customer->>'phone'), '')) >= 7 and public.pyi_tel10(x.customer->>'phone') = public.pyi_tel10(o.customer->>'phone')))),
    not exists (select 1 from public.orders d where d.id <> o.id and d.status = 'entregado'
      and (d.customer_uid = o.customer_uid
        or (length(coalesce(public.pyi_tel10(o.customer->>'phone'), '')) >= 7 and public.pyi_tel10(d.customer->>'phone') = public.pyi_tel10(o.customer->>'phone')))),
    (select count(distinct cr.rest_id)::integer from public.cliente_reportes cr where cr.phone = public.pyi_tel10(o.customer->>'phone')),
    (select array_agg(distinct cr.motivo) from public.cliente_reportes cr where cr.phone = public.pyi_tel10(o.customer->>'phone'))
  from public.orders o
  where o.id = any(p_ids) and o.rest_id in (select public.my_rest_ids())
$$;
revoke all on function public.order_flags(bigint[]) from public, anon;
grant execute on function public.order_flags(bigint[]) to authenticated;

-- El negocio reporta al cliente de uno de sus pedidos. Otros negocios lo ven en pedidos nuevos.
create or replace function public.rest_reportar(p_id bigint, p_motivo text, p_nota text default null)
returns text language plpgsql security definer set search_path = public as $$
declare o public.orders; v_tel text;
begin
  if p_motivo not in ('Pedido falso o broma', 'No pagó', 'Groserías o amenazas', 'Dirección falsa', 'Otro') then return 'no'; end if;
  select * into o from public.orders where id = p_id and rest_id in (select public.my_rest_ids());
  if not found then return 'no'; end if;
  v_tel := public.pyi_tel10(o.customer->>'phone');
  if v_tel is null then return 'sin_numero'; end if;
  insert into public.cliente_reportes (phone, rest_id, order_id, motivo, nota)
  values (v_tel, o.rest_id, o.id, p_motivo, nullif(left(btrim(coalesce(p_nota, '')), 300), ''))
  on conflict (order_id, rest_id) do update set motivo = excluded.motivo, nota = excluded.nota, created_at = now();
  return 'ok';
end $$;
revoke all on function public.rest_reportar(bigint, text, text) from public, anon;
grant execute on function public.rest_reportar(bigint, text, text) to authenticated;
