-- 043-admin-domiciliarios.sql · #/admin y beheer/: lista de domiciliarios, solo para mirar.
-- Pido y Ido no asigna, no paga ni califica domiciliarios (decisión 18-11): esto es solo información.
-- La foto y los documentos quedan privados (bucket domis); aquí solo sale si existen.
create or replace function public.admin_domiciliarios(p_key text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', d.id, 'name', d.name, 'phone', d.phone, 'vehicle', d.vehicle, 'barrio', d.barrio,
      'modalidad', d.modalidad, 'horario', d.horario, 'bolsa', d.board, 'created_at', d.created_at,
      'cuenta', d.owner is not null, 'foto', coalesce(d.foto, '') <> '',
      'docs', (select count(*) from jsonb_each(coalesce(d.doc_paths, '{}'::jsonb)) e where coalesce(e.value #>> '{}', '') <> ''),
      'negocios', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'verificado', coalesce(rr.verificado, false)) order by r.name)
                   from public.rest_riders rr join public.restaurants r on r.id = rr.rest_id where rr.rider_id = d.id), '[]'::jsonb),
      'interes', coalesce((select jsonb_agg(r.name order by r.name)
                   from public.rider_interes ri join public.restaurants r on r.id = ri.rest_id where ri.rider_id = d.id), '[]'::jsonb),
      'entregas', (select count(*) from public.orders o where o.status = 'entregado' and length(regexp_replace(coalesce(d.phone, ''), '\D', '', 'g')) >= 10
                   and right(regexp_replace(coalesce(o.rider->>'phone', ''), '\D', '', 'g'), 10) = right(regexp_replace(d.phone, '\D', '', 'g'), 10)),
      'ultima', (select max(o.delivered_at) from public.orders o where o.status = 'entregado' and length(regexp_replace(coalesce(d.phone, ''), '\D', '', 'g')) >= 10
                   and right(regexp_replace(coalesce(o.rider->>'phone', ''), '\D', '', 'g'), 10) = right(regexp_replace(d.phone, '\D', '', 'g'), 10)))
    order by d.created_at desc) from public.riders d), '[]'::jsonb);
end $$;
revoke all on function public.admin_domiciliarios(text) from public;
grant execute on function public.admin_domiciliarios(text) to anon, authenticated;
