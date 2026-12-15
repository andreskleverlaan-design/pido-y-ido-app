-- 031-domiciliarios.sql · Rol «Soy domiciliario» (12 dic 2026)
-- 1) Perfil: modalidad (tiempo completo / por horas), horario semanal, foto y documentos (privados).
-- 2) La bolsa solo la ven negocios (antes: cualquiera).
-- 3) «Verificado por <negocio>»: lo marca cada negocio, Pido y Ido no revisa nada.
-- 4) «Buscamos domiciliarios» por negocio + «Me interesa» del domiciliario.
-- 5) Enlace personal para que un domiciliario agregado a mano complete su perfil.

-- 1) Perfil
alter table public.riders add column if not exists modalidad text not null default '';
alter table public.riders add column if not exists horario jsonb not null default '{}'::jsonb;
alter table public.riders add column if not exists foto text not null default '';
alter table public.riders add column if not exists doc_paths jsonb not null default '{}'::jsonb;
alter table public.riders add column if not exists join_token text;
update public.riders set join_token = replace(gen_random_uuid()::text, '-', '') where join_token is null;
alter table public.riders alter column join_token set default replace(gen_random_uuid()::text, '-', '');
create unique index if not exists riders_join_token on public.riders (join_token);

-- 2) Quién ve a quién: el dueño, sus negocios, y la bolsa solo para cuentas de negocio.
drop policy if exists "riders: ver" on public.riders;
create policy "riders: ver" on public.riders for select
  using (owner = auth.uid()
    or (board and exists (select 1 from public.my_rest_ids()))
    or exists (select 1 from public.rest_riders rr where rr.rider_id = riders.id and rr.rest_id in (select public.my_rest_ids())));

-- Fotos y documentos: carpeta privada <uid del domiciliario>/...
insert into storage.buckets (id, name, public) values ('domis', 'domis', false) on conflict (id) do nothing;
drop policy if exists domis_insert_own on storage.objects;
create policy domis_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'domis' and (storage.foldername(objects.name))[1] = (select auth.uid())::text);
drop policy if exists domis_delete_own on storage.objects;
create policy domis_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'domis' and (storage.foldername(objects.name))[1] = (select auth.uid())::text);
drop policy if exists domis_ver on storage.objects;
create policy domis_ver on storage.objects for select to authenticated
  using (bucket_id = 'domis' and (
    (storage.foldername(objects.name))[1] = (select auth.uid())::text
    or exists (select 1 from public.riders rd
      where rd.owner::text = (storage.foldername(objects.name))[1]
        and ((rd.board and exists (select 1 from public.my_rest_ids()))
          or exists (select 1 from public.rest_riders rr where rr.rider_id = rd.id and rr.rest_id in (select public.my_rest_ids()))))));

-- 3) Verificado por cada negocio
alter table public.rest_riders add column if not exists verificado boolean not null default false;
alter table public.rest_riders add column if not exists verificado_at timestamptz;

-- Nombres de los negocios que verificaron (para negocios, o para el propio domiciliario).
create or replace function public.rider_verificados(p_ids uuid[])
returns table(rider_id uuid, rest_name text)
language sql stable security definer set search_path = public as $$
  select rr.rider_id, coalesce(nullif(r.short, ''), r.name)
  from public.rest_riders rr
  join public.restaurants r on r.id = rr.rest_id
  join public.riders rd on rd.id = rr.rider_id
  where rr.verificado and rr.rider_id = any(p_ids)
    and (rd.owner = auth.uid() or exists (select 1 from public.my_rest_ids()))
  order by rr.verificado_at
$$;
revoke execute on function public.rider_verificados(uuid[]) from public, anon;
grant execute on function public.rider_verificados(uuid[]) to authenticated;

drop function if exists public.rider_negocios();
create function public.rider_negocios()
returns table(rest_id text, name text, town text, since timestamptz, verificado boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, coalesce(r.town, ''), min(rr.created_at), bool_or(rr.verificado)
  from public.rest_riders rr
  join public.riders rd on rd.id = rr.rider_id
  join public.restaurants r on r.id = rr.rest_id
  where rd.owner = auth.uid()
  group by r.id, r.name, r.town
  order by min(rr.created_at) desc
$$;
revoke execute on function public.rider_negocios() from public, anon;
grant execute on function public.rider_negocios() to authenticated;

-- 4) Negocios que buscan domiciliarios (tablero, la app no asigna nada)
create table if not exists public.rest_busca (
  rest_id text primary key references public.restaurants(id) on delete cascade,
  activo boolean not null default false,
  zonas text not null default '',
  horario text not null default '',
  nota text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.rest_busca enable row level security;
drop policy if exists "rest_busca: ver" on public.rest_busca;
create policy "rest_busca: ver" on public.rest_busca for select to authenticated using (activo or rest_id in (select public.my_rest_ids()));
drop policy if exists "rest_busca: dueño" on public.rest_busca;
create policy "rest_busca: dueño" on public.rest_busca for all to authenticated
  using (rest_id in (select public.my_rest_ids())) with check (rest_id in (select public.my_rest_ids()));
grant select, insert, update, delete on public.rest_busca to authenticated;

create table if not exists public.rider_interes (
  rest_id text not null references public.restaurants(id) on delete cascade,
  rider_id uuid not null references public.riders(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (rest_id, rider_id)
);
alter table public.rider_interes enable row level security;
drop policy if exists "rider_interes: ver" on public.rider_interes;
create policy "rider_interes: ver" on public.rider_interes for select to authenticated
  using (rest_id in (select public.my_rest_ids()) or exists (select 1 from public.riders rd where rd.id = rider_id and rd.owner = auth.uid()));
drop policy if exists "rider_interes: crear" on public.rider_interes;
create policy "rider_interes: crear" on public.rider_interes for insert to authenticated
  with check (exists (select 1 from public.riders rd where rd.id = rider_id and rd.owner = auth.uid() and rd.board)
    and exists (select 1 from public.rest_busca b where b.rest_id = rider_interes.rest_id and b.activo));
drop policy if exists "rider_interes: borrar" on public.rider_interes;
create policy "rider_interes: borrar" on public.rider_interes for delete to authenticated
  using (rest_id in (select public.my_rest_ids()) or exists (select 1 from public.riders rd where rd.id = rider_id and rd.owner = auth.uid()));
grant select, insert, delete on public.rider_interes to authenticated;

-- 5) Enlace personal: datos para la pantalla de bienvenida…
create or replace function public.rider_join_info(p_token text)
returns table(name text, phone text, vehicle text, rest_name text)
language sql stable security definer set search_path = public as $$
  select rd.name, rd.phone, rd.vehicle,
    (select coalesce(nullif(r.short, ''), r.name) from public.rest_riders rr join public.restaurants r on r.id = rr.rest_id where rr.rider_id = rd.id order by rr.created_at limit 1)
  from public.riders rd
  where rd.join_token = p_token and not rd.board and length(coalesce(p_token, '')) >= 16
$$;
-- …y reclamar el perfil: pasa a ser del domiciliario. Si ya tenía perfil, se une al suyo.
create or replace function public.rider_join(p_token text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_ph public.riders; v_mine uuid;
begin
  if auth.uid() is null then raise exception 'no_session'; end if;
  select * into v_ph from public.riders where join_token = p_token and not board and length(coalesce(p_token, '')) >= 16;
  if v_ph.id is null then raise exception 'link_invalido'; end if;
  if v_ph.owner = auth.uid() then return v_ph.id; end if;
  select id into v_mine from public.riders where owner = auth.uid() and id <> v_ph.id order by board desc, created_at limit 1;
  if v_mine is null then
    update public.riders set owner = auth.uid(), join_token = replace(gen_random_uuid()::text, '-', '') where id = v_ph.id;
    return v_ph.id;
  end if;
  insert into public.rest_riders (rest_id, rider_id, created_at, hoy, nota, alias, verificado, verificado_at)
    select rest_id, v_mine, created_at, hoy, nota, alias, verificado, verificado_at from public.rest_riders where rider_id = v_ph.id
    on conflict do nothing;
  update public.orders set rider_id = v_mine::text where rider_id = v_ph.id::text;
  delete from public.riders where id = v_ph.id;
  return v_mine;
end $$;
revoke execute on function public.rider_join_info(text) from public, anon;
revoke execute on function public.rider_join(text) from public, anon;
grant execute on function public.rider_join_info(text) to authenticated;
grant execute on function public.rider_join(text) to authenticated;
