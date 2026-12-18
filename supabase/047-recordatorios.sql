-- 047-recordatorios.sql · Que ningún pedido se quede sin respuesta (15 dic 2026)
-- 1) El servidor vuelve a avisar solo (cada minuto): si el primer aviso no salió, a los 3 min y a los 10 min.
-- 2) A los 5 min sin respuesta avisa a la administración de Pido y Ido (celulares que lo activaron en #/admin).
-- 3) Negocio con 2 pedidos sin respuesta en 45 min: en pausa 1 hora (vuelve solo; el dueño puede quitarla antes).

alter table public.orders add column if not exists push2_at timestamptz;
alter table public.orders add column if not exists push3_at timestamptz;
alter table public.orders add column if not exists admin_at timestamptz;
alter table public.restaurants add column if not exists pausa_auto_at timestamptz;

-- Celulares de la administración que reciben «un negocio no responde».
create table if not exists public.push_admin (
  id bigint generated always as identity primary key,
  endpoint text unique, p256dh text, auth text,
  token text unique, platform text,
  created_at timestamptz not null default now()
);
alter table public.push_admin enable row level security;
revoke all on public.push_admin from anon, authenticated;

create or replace function public.admin_push_save(p_key text, p_sub jsonb, p_token text, p_platform text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if coalesce(p_token, '') <> '' then
    insert into public.push_admin (token, platform) values (left(p_token, 400), left(coalesce(p_platform, ''), 20))
    on conflict (token) do nothing;
  elsif coalesce(p_sub->>'endpoint', '') <> '' then
    insert into public.push_admin (endpoint, p256dh, auth)
    values (left(p_sub->>'endpoint', 1000), left(p_sub->'keys'->>'p256dh', 300), left(p_sub->'keys'->>'auth', 300))
    on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth;
  else
    return 'vacio';
  end if;
  return 'ok';
end $$;
revoke execute on function public.admin_push_save(text, jsonb, text, text) from public;
grant execute on function public.admin_push_save(text, jsonb, text, text) to anon, authenticated;

-- Cerrar pedidos colgados (como en 015) + la pausa automática.
create or replace function public.close_stale()
returns integer language plpgsql security definer set search_path = public as $$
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

  update public.orders set status = 'no_entregado', closed_at = now(), reject_reason = 'El pago no llegó.'
  where status in ('preparando', 'listo', 'en_camino') and pay_ok = false
    and coalesce(scheduled_for, accepted_at, created_at) < now() - interval '3 hours';
  get diagnostics k = row_count; n := n + k;

  update public.orders set status = 'entregado', delivered_at = now(), delivered_by = 'auto', closed_at = now()
  where status in ('preparando', 'listo', 'en_camino')
    and coalesce(scheduled_for, accepted_at, created_at) < now() - interval '3 hours';
  get diagnostics k = row_count; n := n + k;
  return n;
end $$;

-- Cada minuto: la función avisos-push revisa qué pedidos siguen esperando. (Proyecto: wzhedbeefiudwafxrynh.)
do $$ begin
  perform cron.unschedule('pyi-recordar');
exception when others then null; end $$;
select cron.schedule('pyi-recordar', '* * * * *',
  $c$select net.http_post(url := 'https://wzhedbeefiudwafxrynh.supabase.co/functions/v1/avisos-push',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"recordar":true}'::jsonb, timeout_milliseconds := 8000)$c$);
-- El historial del reloj no crece para siempre.
do $$ begin
  perform cron.unschedule('pyi-cron-limpia');
exception when others then null; end $$;
select cron.schedule('pyi-cron-limpia', '17 4 * * *', $c$delete from cron.job_run_details where end_time < now() - interval '3 days'$c$);
