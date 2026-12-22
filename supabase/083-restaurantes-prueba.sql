-- 083: los dos restaurantes de prueba («Hallo Nederland!!» y «Hola Colombia!!») se atienden solos, de día y de noche.
-- Solo toca pedidos de esos dos ids. Quitar: select cron.unschedule('pyi-robot-prueba'); drop function public.prueba_robot();
create or replace function public.prueba_robot() returns integer
language plpgsql security definer set search_path to 'public' as $f$
declare o record; n integer := 0; v_new text; v_ids text[] := array['hallo-nederland-test', 'hola-colombia-prueba']; v_owner uuid;
begin
  -- Reclamos: una respuesta automática del negocio.
  for o in select id, rest_id from public.orders where rest_id = any(v_ids) and issue is not null and issue_done_at is null
      and not exists (select 1 from jsonb_array_elements(chat) m where m->>'de' = 'neg') for update skip locked loop
    update public.orders set chat = chat || jsonb_build_array(jsonb_build_object('de', 'neg', 'at', public.recl_ms(),
      't', case o.rest_id when 'hallo-nederland-test' then 'Dit is een automatisch antwoord van het testrestaurant. Je klacht is goed aangekomen, bedankt voor het testen!'
        else 'Respuesta automática del restaurante de prueba. Tu reclamo llegó bien, ¡gracias por probar!' end)) where id = o.id;
    perform net.http_post(url := 'https://wzhedbeefiudwafxrynh.supabase.co/functions/v1/avisos-push',
      headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('reclamo', o.id), timeout_milliseconds := 8000);
    n := n + 1;
  end loop;
  for o in select * from public.orders where rest_id = any(v_ids) and status in ('recibido', 'preparando', 'listo', 'en_camino') for update skip locked loop
    -- «Agregar algo» a un pedido en curso: se acepta.
    if o.agregar is not null then
      select owner into v_owner from public.restaurants where id = o.rest_id;
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
      perform public.rest_agregar(o.id, true, '');
      perform set_config('request.jwt.claims', '', true);
      perform net.http_post(url := 'https://wzhedbeefiudwafxrynh.supabase.co/functions/v1/avisos-push',
        headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('agregado', o.id), timeout_milliseconds := 8000);
      n := n + 1; continue;
    end if;
    v_new := case
      when o.status = 'recibido' and o.created_at < now() - interval '15 seconds' then 'preparando'
      when o.status = 'preparando' and coalesce(o.scheduled_for - interval '10 minutes', '-infinity') < now() and o.accepted_at < now() - interval '2 minutes' then 'listo'
      when o.status = 'listo' and o.mode = 'dom' and o.ready_at < now() - interval '1 minute' then 'en_camino'
      when o.status = 'listo' and o.mode = 'rec' and o.ready_at < now() - interval '10 minutes' then 'entregado'
      when o.status = 'en_camino' and o.sent_at < now() - interval '10 minutes' then 'entregado' end;
    if v_new is null then continue; end if;
    update public.orders set status = v_new,
      visto_at = coalesce(visto_at, now()),
      accepted_at = case when v_new = 'preparando' then now() else accepted_at end,
      eta_min = case when v_new = 'preparando' then 5 else eta_min end,
      ready_at = case when v_new = 'listo' then now() else ready_at end,
      rider_id = case when v_new = 'en_camino' then 'yo' else rider_id end,
      sent_at = case when v_new = 'en_camino' then now() else sent_at end,
      delivered_at = case when v_new = 'entregado' then now() else delivered_at end,
      delivered_by = case when v_new = 'entregado' then 'auto' else delivered_by end
    where id = o.id;
    if v_new <> 'entregado' then
      perform net.http_post(url := 'https://wzhedbeefiudwafxrynh.supabase.co/functions/v1/avisos-push',
        headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('estado', o.id), timeout_milliseconds := 8000);
    end if;
    n := n + 1;
  end loop;
  return n;
end $f$;
revoke all on function public.prueba_robot() from public, anon, authenticated;
select cron.schedule('pyi-robot-prueba', '* * * * *', 'select public.prueba_robot()');
