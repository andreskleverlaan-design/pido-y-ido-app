-- 064-abrir-al-aprobar.sql (2026-12-17, APLICADO con apply_migration como "058_abrir_al_aprobar").
-- Al aprobar un negocio que estaba «En revisión», queda abierto de una vez. Antes el dueño tenía que tocar «Abierto»
-- después de la aprobación, y los negocios nuevos salían «Cerrado ahora» aunque estuvieran en su horario.
create or replace function public.admin_set_visible(p_key text, p_id text, p_visible boolean)
 returns text language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  update public.restaurants set open = case when p_visible and aprobado is distinct from true and eliminar_at is null then true else open end,
    aprobado = p_visible
  where id = p_id;
  if not found then return 'no_existe'; end if;
  insert into public.pyi_admin_log (rest_id, visible) values (p_id, p_visible);
  return 'ok';
end $function$;

-- Una vez (persona, 17-12): los 3 negocios aprobados esa noche que seguían cerrados.
update public.restaurants set open = true
where id in ('el-pollo-llanero-455x', 'bendita-burguer-llvn', 'julio-s-pizza-tsn1') and aprobado and not open;
