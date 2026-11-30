-- Pido y Ido 023: el domiciliario responde «Acepto» o «No puedo» en su enlace. El negocio lo ve en el pedido.
-- La app no asigna: el negocio eligió a esta persona y, si no puede, elige a otra. Se puede ejecutar otra vez.

alter table public.orders
  add column if not exists rider_ok text,
  add column if not exists rider_ok_at timestamptz,
  add column if not exists rider_ok_rider text;
alter table public.orders drop constraint if exists orders_rider_ok_chk;
alter table public.orders add constraint orders_rider_ok_chk check (rider_ok is null or rider_ok in ('si', 'no'));

-- Respuesta del domiciliario. Vale para el domiciliario elegido en ese momento (rider_ok_rider).
create or replace function public.rider_answer(p_id bigint, p_key text, p_ok boolean) returns text
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id and rider_key = p_key for update;
  if not found then return 'no_existe'; end if;
  if o.status not in ('preparando', 'listo', 'en_camino') then return 'cerrado'; end if;
  if o.picked_at is not null then return 'ok'; end if;
  update public.orders set rider_ok = case when p_ok then 'si' else 'no' end, rider_ok_at = now(), rider_ok_rider = o.rider_id where id = p_id;
  return 'ok';
end $$;

-- Lo que ve el domiciliario en su enlace, ahora con su respuesta.
create or replace function public.order_for_rider(p_id bigint, p_key text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', o.id, 'status', o.status, 'rest', r.name, 'address', o.customer->>'address',
    'name', split_part(o.customer->>'name', ' ', 1), 'total', o.total, 'pay', o.pay, 'pay_ok', o.pay_ok,
    'ready_at', o.ready_at, 'picked_at', o.picked_at, 'delivered_at', o.delivered_at, 'delivered_by', o.delivered_by,
    'rider_ok', case when o.rider_ok_rider is not distinct from o.rider_id then o.rider_ok end)
  from public.orders o join public.restaurants r on r.id = o.rest_id
  where o.id = p_id and o.rider_key = p_key
$$;

revoke execute on function public.rider_answer(bigint, text, boolean) from public, anon;
revoke execute on function public.order_for_rider(bigint, text) from public, anon;
grant execute on function public.rider_answer(bigint, text, boolean) to authenticated;
grant execute on function public.order_for_rider(bigint, text) to authenticated;
