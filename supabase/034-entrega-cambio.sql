-- 034 (2026-12-12): enlace del domiciliario muestra con cuánto paga el cliente (cambio que debe llevar)
-- y el nombre con su título ("Don Jairo", no "Don").
create or replace function public.order_for_rider(p_id bigint, p_key text)
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select jsonb_build_object('id', o.id, 'status', o.status, 'rest', r.name, 'address', o.customer->>'address',
    'name', case when lower(split_part(btrim(o.customer->>'name'), ' ', 1)) ~ '^(don|doña|dona|señor|señora|seño|sr|sra|srta|dr|dra|doc|profe|tio|tío|tia|tía)\.?$'
                  and split_part(btrim(o.customer->>'name'), ' ', 2) <> ''
             then split_part(btrim(o.customer->>'name'), ' ', 1) || ' ' || split_part(btrim(o.customer->>'name'), ' ', 2)
             else split_part(btrim(o.customer->>'name'), ' ', 1) end,
    'total', o.total, 'pay', o.pay, 'pay_ok', o.pay_ok, 'cash_given', o.cash_given,
    'ready_at', o.ready_at, 'picked_at', o.picked_at, 'delivered_at', o.delivered_at, 'delivered_by', o.delivered_by,
    'rider_ok', case when o.rider_ok_rider is not distinct from o.rider_id then o.rider_ok end)
  from public.orders o join public.restaurants r on r.id = o.rest_id
  where o.id = p_id and o.rider_key = p_key
$function$;
