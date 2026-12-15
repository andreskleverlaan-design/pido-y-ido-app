-- Pido y Ido 056: «Seguir» a un negocio.
-- El cliente sigue un negocio (antes: el corazón de favoritos, solo en el celular). Ahora queda en la base de datos,
-- así el negocio ve cuántos lo siguen y los seguidores reciben un aviso cuando publica un estado o una oferta.
-- Límite: máximo 1 aviso al día por negocio, máximo 3 avisos al día por cliente, solo entre 7 a. m. y 9 p. m. (Edge Function avisos-push).
-- Avisos al cliente: app de iPhone/Android (push_native, 030) y, nuevo, la página web instalada (push_cli).

-- 1) Quién sigue a quién. El cliente puede tener cuenta anónima o con número; se borra solo si se borra el usuario.
create table if not exists public.seguidores (
  uid uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rest_id text not null references public.restaurants(id) on delete cascade,
  avisos boolean not null default true,
  aviso_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (uid, rest_id)
);
create index if not exists seguidores_rest on public.seguidores(rest_id);
alter table public.seguidores enable row level security;
revoke all on table public.seguidores from anon, authenticated;

-- 2) Avisos web del cliente (página instalada). Aparte de push_subs, que es solo de negocios.
create table if not exists public.push_cli (
  endpoint text primary key,
  uid uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_cli_uid on public.push_cli(uid);
alter table public.push_cli enable row level security;
revoke all on table public.push_cli from anon, authenticated;

-- 3) Último aviso a los seguidores (1 al día por negocio).
alter table public.restaurants add column if not exists seguir_aviso_at timestamptz;

-- Seguir / dejar de seguir.
create or replace function public.seguir(p_rest text, p_on boolean) returns text
language plpgsql security definer set search_path = 'public' as $$
begin
  if auth.uid() is null then return 'no'; end if;
  if p_on then
    if (select count(*) from public.seguidores where uid = auth.uid()) >= 200 then return 'max'; end if;
    insert into public.seguidores (uid, rest_id) select auth.uid(), id from public.restaurants where id = p_rest
    on conflict (uid, rest_id) do nothing;
  else
    delete from public.seguidores where uid = auth.uid() and rest_id = p_rest;
  end if;
  return 'ok';
end $$;

-- Avisos de un negocio que sigo: sí / no (sigo viéndolo en Inicio).
create or replace function public.seguir_avisos(p_rest text, p_on boolean) returns text
language sql security definer set search_path = 'public' as $$
  update public.seguidores set avisos = coalesce(p_on, true) where uid = auth.uid() and rest_id = p_rest;
  select 'ok'::text
$$;

-- El celular manda su lista (los corazones de antes también cuentan). Agrega los que faltan y quita los que ya no sigue.
-- Devuelve los negocios con avisos apagados, para mostrarlo igual en la app.
create or replace function public.seguir_sync(p_ids text[]) returns text[]
language plpgsql security definer set search_path = 'public' as $$
declare v_ids text[] := coalesce(p_ids[1:200], '{}');
begin
  if auth.uid() is null then return '{}'; end if;
  delete from public.seguidores where uid = auth.uid() and not (rest_id = any(v_ids));
  insert into public.seguidores (uid, rest_id) select auth.uid(), id from public.restaurants where id = any(v_ids)
  on conflict (uid, rest_id) do nothing;
  return coalesce((select array_agg(rest_id) from public.seguidores where uid = auth.uid() and not avisos), '{}');
end $$;

-- Para el negocio: cuántos lo siguen.
create or replace function public.rest_seguidores() returns jsonb
language sql stable security definer set search_path = 'public' as $$
  select jsonb_build_object(
    'total', count(s.uid),
    'semana', count(s.uid) filter (where s.created_at > now() - interval '7 days'),
    'avisos', count(s.uid) filter (where s.avisos),
    'ultimo', (select seguir_aviso_at from public.restaurants where id = x.id))
  from (select id from public.my_rest_ids() as t(id) limit 1) x
  left join public.seguidores s on s.rest_id = x.id
  group by x.id
$$;

-- Avisos web del cliente.
create or replace function public.push_cli_save(p_sub jsonb) returns text
language plpgsql security definer set search_path = 'public' as $$
begin
  if auth.uid() is null then return 'no'; end if;
  if coalesce(p_sub->>'endpoint', '') !~ '^https://' or coalesce(p_sub->'keys'->>'p256dh', '') = '' or coalesce(p_sub->'keys'->>'auth', '') = '' then return 'bad'; end if;
  insert into public.push_cli (endpoint, uid, p256dh, auth)
  values (left(p_sub->>'endpoint', 600), auth.uid(), left(p_sub->'keys'->>'p256dh', 200), left(p_sub->'keys'->>'auth', 100))
  on conflict (endpoint) do update set uid = excluded.uid, p256dh = excluded.p256dh, auth = excluded.auth;
  return 'ok';
end $$;
create or replace function public.push_cli_off(p_endpoint text) returns text
language sql security definer set search_path = 'public' as $$
  delete from public.push_cli where endpoint = p_endpoint and uid = auth.uid();
  select 'ok'::text
$$;

-- Al confirmar el número (cust_merge, 032) la cuenta anónima pasa a la cuenta con número.
-- cust_merge siempre borra su ticket de cust_tickets con la sesión nueva; aquí se mudan también lo que sigue y sus avisos web.
create or replace function public.seguir_merge() returns trigger
language plpgsql security definer set search_path = 'public' as $$
declare v_new uuid := auth.uid();
begin
  if v_new is null or old.uid is null or old.uid = v_new then return old; end if;
  if public.pyi_my_phone() is null then return old; end if;
  if not exists (select 1 from auth.users where id = old.uid and is_anonymous) then return old; end if;
  insert into public.seguidores (uid, rest_id, avisos, created_at)
    select v_new, rest_id, avisos, created_at from public.seguidores where uid = old.uid
  on conflict (uid, rest_id) do nothing;
  delete from public.seguidores where uid = old.uid;
  update public.push_cli set uid = v_new where uid = old.uid;
  return old;
end $$;
drop trigger if exists seguir_merge on public.cust_tickets;
create trigger seguir_merge after delete on public.cust_tickets for each row execute function public.seguir_merge();

revoke execute on function public.seguir_merge() from public, anon, authenticated;
grant execute on function public.seguir(text, boolean), public.seguir_avisos(text, boolean), public.seguir_sync(text[]),
  public.rest_seguidores(), public.push_cli_save(jsonb), public.push_cli_off(text) to anon, authenticated;
