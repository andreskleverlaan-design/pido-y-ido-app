-- Pido y Ido 030: app de iPhone y Android (App Store / Google Play).
-- 1) Avisos push nativos (Firebase Cloud Messaging) para negocios y clientes.
-- 2) «Eliminar mi cuenta» dentro de la app (Apple y Google lo exigen).

create table if not exists public.push_native (
  token text primary key,
  uid uuid not null default auth.uid(),
  rest_id text references public.restaurants(id) on delete cascade,
  platform text not null default 'ios',
  created_at timestamptz not null default now()
);
alter table public.push_native enable row level security;
create index if not exists push_native_uid on public.push_native(uid);
create index if not exists push_native_rest on public.push_native(rest_id);

alter table public.orders add column if not exists push_estado text;
alter table public.restaurants add column if not exists eliminar_at timestamptz;

-- Guarda el token del celular. Si quien lo guarda tiene un negocio, también recibe los pedidos nuevos.
create or replace function public.push_native_save(p_token text, p_platform text) returns text
language plpgsql security definer set search_path = 'public' as $$
declare v_rest text;
begin
  if auth.uid() is null then return 'no'; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_:\-\.]{20,600}$' then return 'bad'; end if;
  select x into v_rest from public.my_rest_ids() x limit 1;
  insert into public.push_native (token, uid, rest_id, platform)
  values (p_token, auth.uid(), v_rest, case when p_platform = 'android' then 'android' else 'ios' end)
  on conflict (token) do update set uid = excluded.uid, rest_id = excluded.rest_id, platform = excluded.platform, created_at = now();
  return 'ok';
end $$;

create or replace function public.push_native_off(p_token text) returns text
language sql security definer set search_path = 'public' as $$
  delete from public.push_native where token = p_token and uid = auth.uid();
  select 'ok'::text
$$;

-- Eliminar mi cuenta.
-- Cliente / domiciliario: se borran sus datos personales de los pedidos, su perfil en la bolsa, sus avisos y su usuario.
-- Negocio (dueño): el negocio se oculta de inmediato y se borran los datos de contacto; Pido y Ido lo termina de borrar
-- (las facturas y pedidos se guardan lo que exige la ley, ver política de datos).
create or replace function public.cuenta_eliminar() returns text
language plpgsql security definer set search_path = 'public' as $$
declare v_uid uuid := auth.uid(); v_rest text;
begin
  if v_uid is null then return 'no'; end if;
  if exists (select 1 from public.orders where customer_uid = v_uid
             and status in ('recibido', 'preparando', 'listo', 'en_camino') and created_at > now() - interval '1 day') then
    return 'abiertos';
  end if;
  select id into v_rest from public.restaurants where owner = v_uid limit 1;
  delete from public.push_native where uid = v_uid;
  delete from public.push_subs where uid = v_uid;
  delete from public.rest_staff where uid = v_uid;
  delete from public.riders where owner = v_uid and board;
  update public.orders set customer_uid = null,
    customer = jsonb_build_object('name', 'Cuenta eliminada', 'phone', '', 'address', ''), geo = null, note = null
  where customer_uid = v_uid;
  if v_rest is not null then
    update public.restaurants set aprobado = false, open = false, eliminar_at = now() where id = v_rest;
    delete from public.rest_contact where rest_id = v_rest;
    delete from public.push_subs where rest_id = v_rest;
    delete from public.push_native where rest_id = v_rest;
    return 'negocio';
  end if;
  delete from auth.users where id = v_uid;
  return 'ok';
end $$;

revoke all on table public.push_native from anon, authenticated;
grant execute on function public.push_native_save(text, text), public.push_native_off(text), public.cuenta_eliminar() to anon, authenticated;
