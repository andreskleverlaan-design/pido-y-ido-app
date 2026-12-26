-- 038-operacion.sql · Página de administración, pestaña «En vivo» y la página grande /operacion/: toda la operación en una sola llamada.
-- Solo lectura. Solo para administradores (admin_ok: correo + código, o la clave antigua).
-- Domiciliarios: solo informativo (cuántos guardó cada negocio). Pido y Ido no asigna, no paga ni califica domiciliarios.
create or replace function public.admin_operacion(p_key text, p_dias integer default 30)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  d integer := least(greatest(coalesce(p_dias, 30), 1), 130);
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'ahora', now(),
    'pedidos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', o.id, 'rest_id', o.rest_id, 'status', o.status, 'mode', o.mode, 'pay', o.pay, 'pay_ok', o.pay_ok,
        'subtotal', o.subtotal, 'fee', o.fee, 'total', o.total, 'discount', coalesce(o.discount, 0) + coalesce(o.promo_desc, 0),
        'eta_min', o.eta_min, 'scheduled_for', o.scheduled_for, 'created_at', o.created_at, 'visto_at', o.visto_at,
        'accepted_at', o.accepted_at, 'ready_at', o.ready_at, 'sent_at', o.sent_at, 'picked_at', o.picked_at,
        'delivered_at', o.delivered_at, 'closed_at', o.closed_at, 'reject_reason', o.reject_reason,
        'issue', o.issue, 'issue_done', o.issue_done_at is not null, 'rating', o.rating, 'zona', o.zona,
        'cliente', o.customer->>'name', 'rider', o.rider->>'name', 'rider_ok', o.rider_ok,
        'items', (select coalesce(sum(coalesce((i->>'qty')::int, 1)), 0) from jsonb_array_elements(case when jsonb_typeof(o.items) = 'array' then o.items else '[]'::jsonb end) i),
        'wish', o.wish is not null, 'delivered_by', o.delivered_by, 'issue_at', o.issue_at, 'issue_done_at', o.issue_done_at,
        'lista', (select coalesce(jsonb_agg(jsonb_build_object('n', i->>'name', 'q', coalesce((i->>'qty')::int, 1), 'p', coalesce((i->>'price')::int, 0))), '[]'::jsonb)
                  from jsonb_array_elements(case when jsonb_typeof(o.items) = 'array' then o.items else '[]'::jsonb end) i))
      order by o.created_at desc)
      from (select * from public.orders
            where created_at > now() - make_interval(days => d)
               or status in ('recibido', 'preparando', 'listo', 'en_camino')
            order by created_at desc limit 4000) o), '[]'::jsonb),
    'negocios', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.name, 'town', r.town, 'kind', r.kind, 'visible', r.aprobado, 'open', r.open,
        'pausa_hasta', r.pausa_hasta, 'horario', r.horario, 'abre', r.abre, 'cierra', r.cierra, 'cerrado_dias', r.cerrado_dias,
        'created_at', r.created_at, 'gratis_hasta', r.gratis_hasta, 'comision_pct', r.comision_pct,
        'platos', jsonb_array_length(case when jsonb_typeof(r.dishes) = 'array' then r.dishes else '[]'::jsonb end),
        'rating_sum', r.rating_sum, 'rating_count', r.rating_count,
        'push', exists (select 1 from public.push_subs p where p.rest_id = r.id) or exists (select 1 from public.push_native p where p.rest_id = r.id),
        'riders', (select count(*) from public.rest_riders x where x.rest_id = r.id),
        'ultimo', (select max(o.created_at) from public.orders o where o.rest_id = r.id))
      order by r.name)
      from public.restaurants r), '[]'::jsonb),
    'domiciliarios', jsonb_build_object(
      'total', (select count(*) from public.riders),
      'bolsa', (select count(*) from public.riders where board),
      'nuevos_7d', (select count(*) from public.riders where created_at > now() - interval '7 days'))
  );
end
$function$;

revoke all on function public.admin_operacion(text, integer) from public;
grant execute on function public.admin_operacion(text, integer) to anon, authenticated;
