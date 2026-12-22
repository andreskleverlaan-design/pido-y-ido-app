-- 085: el domiciliario comparte su ubicación con el cliente de UN pedido, solo si él quiere.
--   * Apagado por defecto. Solo la cuenta del domiciliario de ese pedido puede prenderlo, y solo mientras va en camino.
--   * Solo la ve el cliente de ese pedido (loc_ver). El negocio no la ve y no sabe si la compartió. #/admin tampoco.
--   * No hay ruta: una sola fila por pedido, el último punto. Se borra al entregar, cancelar o cambiar de domiciliario,
--     cuando él la apaga, y a los 10 minutos sin señal.
--   * No agregar esta tabla a orders, a realtime, a informes ni a funciones admin_*: Pido y Ido no controla a los domiciliarios.
begin;

create table if not exists public.order_loc (
  order_id bigint primary key references public.orders(id) on delete cascade,
  lat double precision not null, lng double precision not null, acc real,
  at timestamptz not null default now()
);
comment on table public.order_loc is 'Último punto que el domiciliario comparte con su cliente. Sin historial. Solo por loc_compartir / loc_parar / loc_ver.';
alter table public.order_loc enable row level security;
revoke all on public.order_loc from public, anon, authenticated;

-- El domiciliario manda su punto. 'ok' | 'cerrado' (ya no va en camino) | 'no_existe' (no es su pedido) | 'mal' | 'no_session'
create or replace function public.loc_compartir(p_id bigint, p_lat double precision, p_lng double precision, p_acc double precision default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_status text; v_rider text;
begin
  if auth.uid() is null then return 'no_session'; end if;
  if (p_lat between -90 and 90 and p_lng between -180 and 180) is not true then return 'mal'; end if;
  -- for share: si en este momento lo están entregando, se espera y el punto no queda guardado después.
  select o.status, o.rider_id into v_status, v_rider from public.orders o where o.id = p_id for share;
  if not found or not exists (select 1 from public.riders rd where rd.id::text = v_rider and rd.owner = auth.uid()) then return 'no_existe'; end if;
  if v_status <> 'en_camino' then return 'cerrado'; end if;
  insert into public.order_loc as l (order_id, lat, lng, acc, at)
    values (p_id, round(p_lat::numeric, 5), round(p_lng::numeric, 5), case when p_acc between 0 and 100000 then p_acc end, now())
    on conflict (order_id) do update set lat = excluded.lat, lng = excluded.lng, acc = excluded.acc, at = excluded.at
    where l.at < now() - interval '2 seconds';
  return 'ok';
end $$;

create or replace function public.loc_parar(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return 'no_session'; end if;
  delete from public.order_loc l using public.orders o, public.riders rd
    where l.order_id = p_id and o.id = p_id and rd.id::text = o.rider_id and rd.owner = auth.uid();
  return 'ok';
end $$;

-- Solo el cliente de ese pedido. s = hace cuántos segundos. null = no la comparte (o ya no).
create or replace function public.loc_ver(p_id bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('lat', l.lat, 'lng', l.lng, 's', greatest(0, round(extract(epoch from now() - l.at)))::int)
  from public.order_loc l join public.orders o on o.id = l.order_id
  where l.order_id = p_id and o.customer_uid = auth.uid() and o.status = 'en_camino' and l.at > now() - interval '10 minutes'
$$;

-- Entregado, cancelado, no entregado u otro domiciliario: el punto se borra en el mismo momento.
create or replace function public.loc_borrar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.order_loc where order_id = new.id;
  return null;
end $$;
drop trigger if exists orders_loc_borrar on public.orders;
create trigger orders_loc_borrar after update on public.orders for each row
  when (old.status is distinct from new.status or old.rider_id is distinct from new.rider_id)
  execute function public.loc_borrar();

revoke all on function public.loc_compartir(bigint, double precision, double precision, double precision), public.loc_parar(bigint), public.loc_ver(bigint), public.loc_borrar() from public, anon, authenticated;
grant execute on function public.loc_compartir(bigint, double precision, double precision, double precision), public.loc_parar(bigint), public.loc_ver(bigint) to authenticated;

-- Sin señal (cerró la app, se quedó sin internet): tampoco se queda guardado.
select cron.unschedule('pyi-loc-borrar') where exists (select 1 from cron.job where jobname = 'pyi-loc-borrar');
select cron.schedule('pyi-loc-borrar', '*/5 * * * *', $c$delete from public.order_loc where at < now() - interval '10 minutes'$c$);

commit;
