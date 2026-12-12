-- 033-negocio.sql — Rol «Soy negocio» (feedback 12-12-2026).
-- 1) «Permiso denegado» al guardar barrios con tarifa, promoción, días cerrados y fotos de la carta:
--    el negocio no tenía permiso de escritura en esas columnas (026-gemakken.sql las creó sin GRANT).
--    El guard de restaurants sigue protegiendo aprobado, comisión, dueño y gratis_hasta.
grant update (zonas, promo, cerrado_dias, menu_fotos, menu_fotos_at) on public.restaurants to authenticated;

-- 2) Verificación: un negocio nuevo ya no sale activo solo; Pido y Ido lo aprueba en la página de administración.
update public.pyi_settings set auto_visible = false;

-- 3) «El restaurante vio tu pedido»: el negocio marca el pedido como visto al abrirlo; el cliente lo ve.
alter table public.orders add column if not exists visto_at timestamptz;
create or replace function public.rest_visto(p_id bigint) returns void
language sql security definer set search_path = public as $$
  update public.orders set visto_at = now()
   where id = p_id and visto_at is null and rest_id in (select public.my_rest_ids());
$$;
revoke execute on function public.rest_visto(bigint) from public, anon;
grant execute on function public.rest_visto(bigint) to authenticated;
