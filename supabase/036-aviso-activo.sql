-- 036: la lista de negocios en #/admin trae lo que cada negocio todavía tiene que llenar,
-- para el mensaje de WhatsApp «ya estás activo» (2026-12-13). Solo agrega campos; nada cambia de permisos.
create or replace function public.admin_list(p_key text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'name', r.name, 'kind', r.kind, 'town', r.town, 'visible', r.aprobado, 'open', r.open,
      'created_at', r.created_at, 'address', r.address, 'phone', c.phone, 'gratis_hasta', r.gratis_hasta,
      'dishes', jsonb_array_length(coalesce(r.dishes, '[]'::jsonb)),
      'pedidos', (select count(*) from public.orders o where o.rest_id = r.id),
      'entregados', (select count(*) from public.orders o where o.rest_id = r.id and o.status = 'entregado'),
      'falta', jsonb_build_object(
        'cats', coalesce(to_jsonb(r.cats), '[]'::jsonb),
        'img', coalesce(r.img, ''),
        'logo', coalesce(r.logo, '') <> '',
        'horario', r.horario is not null,
        'loc', r.lat is not null and r.lng is not null,
        'nequi', coalesce(c.nequi, '') <> '',
        'davi', coalesce(c.davi, '') <> '',
        'pagos', coalesce(to_jsonb(r.pagos), 'null'::jsonb),
        'push', exists (select 1 from public.push_subs p where p.rest_id = r.id) or exists (select 1 from public.push_native p where p.rest_id = r.id),
        'riders', (select count(*) from public.rest_riders x where x.rest_id = r.id)))
    order by r.created_at desc)
    from public.restaurants r left join public.rest_contact c on c.rest_id = r.id), '[]'::jsonb);
end $function$;
