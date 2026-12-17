-- 062: clave de facturación aparte (feedback 2026-12-17).
-- El dueño crea una clave solo para Facturación, distinta de la clave para entrar.
-- Crearla pide la clave de entrar; olvidarla se arregla con el código de recuperación o con Pido y Ido (modo soporte).
create table if not exists public.rest_fact_clave (
  owner uuid primary key references auth.users(id) on delete cascade,
  clave_hash text not null,
  fails int not null default 0,
  bloq_hasta timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.rest_fact_clave enable row level security;
revoke all on public.rest_fact_clave from anon, authenticated;
-- Intentos con la clave para entrar al crear la clave de facturación (que nadie la adivine por aquí).
create table if not exists public.rest_fact_intentos (
  owner uuid primary key references auth.users(id) on delete cascade,
  n int not null default 0,
  desde timestamptz not null default now()
);
alter table public.rest_fact_intentos enable row level security;
revoke all on public.rest_fact_intentos from anon, authenticated;

create or replace function public.fact_es_dueno() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_full_user() and exists (select 1 from public.restaurants where owner = auth.uid())
$$;

-- ¿Ya tiene clave de facturación?
create or replace function public.fact_clave_estado() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.rest_fact_clave where owner = auth.uid())
$$;

-- Primera vez: pide la clave de entrar (solo el dueño la sabe) y la nueva clave, que debe ser distinta.
-- false = clave para entrar mal (5 mal en 5 minutos -> demasiados_intentos).
create or replace function public.fact_clave_crear(p_entrar text, p_nueva text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := auth.uid(); h text;
begin
  if not public.fact_es_dueno() then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.rest_fact_clave where owner = u) then raise exception 'ya_existe'; end if;
  if length(coalesce(p_nueva, '')) < 4 then raise exception 'muy_corta'; end if;
  select encrypted_password into h from auth.users where id = u;
  if exists (select 1 from public.rest_fact_intentos where owner = u and n >= 5 and desde > now() - interval '5 minutes') then raise exception 'demasiados_intentos'; end if;
  if h is null or crypt(coalesce(p_entrar, ''), h) <> h then
    insert into public.rest_fact_intentos (owner, n, desde) values (u, 1, now())
      on conflict (owner) do update set n = case when rest_fact_intentos.desde < now() - interval '5 minutes' then 1 else rest_fact_intentos.n + 1 end,
        desde = case when rest_fact_intentos.desde < now() - interval '5 minutes' then now() else rest_fact_intentos.desde end;
    return false;  -- sin excepción: el intento fallido queda contado
  end if;
  delete from public.rest_fact_intentos where owner = u;
  if crypt(p_nueva, h) = h then raise exception 'igual_a_entrar'; end if;
  insert into public.rest_fact_clave (owner, clave_hash) values (u, crypt(p_nueva, gen_salt('bf')));
  return true;
end $$;

-- Abrir Facturación: 5 intentos mal -> 5 minutos bloqueada.
create or replace function public.fact_clave_ok(p_clave text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := auth.uid(); f public.rest_fact_clave;
begin
  if not public.fact_es_dueno() then raise exception 'not_allowed'; end if;
  select * into f from public.rest_fact_clave where owner = u for update;
  if not found then return jsonb_build_object('ok', false, 'sin_clave', true); end if;
  if f.bloq_hasta is not null and f.bloq_hasta > now() then return jsonb_build_object('ok', false, 'bloq_hasta', f.bloq_hasta); end if;
  if crypt(coalesce(p_clave, ''), f.clave_hash) = f.clave_hash then
    update public.rest_fact_clave set fails = 0, bloq_hasta = null where owner = u;
    return jsonb_build_object('ok', true);
  end if;
  update public.rest_fact_clave set fails = case when f.fails + 1 >= 5 then 0 else f.fails + 1 end,
    bloq_hasta = case when f.fails + 1 >= 5 then now() + interval '5 minutes' else null end where owner = u;
  return jsonb_build_object('ok', false, 'bloq_hasta', case when f.fails + 1 >= 5 then now() + interval '5 minutes' end);
end $$;

-- Cambiar: pide la clave de facturación actual. false = clave actual mal o bloqueada.
create or replace function public.fact_clave_cambiar(p_actual text, p_nueva text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := auth.uid(); r jsonb; h text;
begin
  if length(coalesce(p_nueva, '')) < 4 then raise exception 'muy_corta'; end if;
  r := public.fact_clave_ok(p_actual);
  if not coalesce((r ->> 'ok')::boolean, false) then return false; end if;  -- sin excepción: el intento fallido queda contado
  select encrypted_password into h from auth.users where id = u;
  if crypt(p_nueva, h) = h then raise exception 'igual_a_entrar'; end if;
  update public.rest_fact_clave set clave_hash = crypt(p_nueva, gen_salt('bf')), updated_at = now() where owner = u;
  return true;
end $$;

-- Olvidó la clave de facturación: con el código de recuperación del negocio la borra y crea una nueva.
create or replace function public.fact_clave_olvido(p_codigo text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := auth.uid(); rc public.rest_recovery;
begin
  if not public.fact_es_dueno() then raise exception 'not_allowed'; end if;
  select * into rc from public.rest_recovery where owner = u for update;
  if not found then raise exception 'sin_codigo'; end if;
  if rc.fails >= 5 then raise exception 'demasiados_intentos'; end if;
  if crypt(upper(trim(coalesce(p_codigo, ''))), rc.code_hash) <> rc.code_hash then
    update public.rest_recovery set fails = fails + 1 where owner = u;
    return false;  -- sin excepción: el intento fallido queda contado
  end if;
  update public.rest_recovery set fails = 0 where owner = u;
  delete from public.rest_fact_clave where owner = u;
  return true;
end $$;

-- Pido y Ido (admin) borra la clave de facturación de un negocio; el dueño crea una nueva.
create or replace function public.admin_fact_clave_borrar(p_key text, p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select owner into o from public.restaurants where id = p_id;
  if o is null then raise exception 'no_existe'; end if;
  delete from public.rest_fact_clave where owner = o;
  return true;
end $$;

revoke all on function public.fact_es_dueno(), public.fact_clave_estado(), public.fact_clave_crear(text, text), public.fact_clave_ok(text),
  public.fact_clave_cambiar(text, text), public.fact_clave_olvido(text), public.admin_fact_clave_borrar(text, text) from public, anon;
grant execute on function public.fact_es_dueno(), public.fact_clave_estado(), public.fact_clave_crear(text, text), public.fact_clave_ok(text),
  public.fact_clave_cambiar(text, text), public.fact_clave_olvido(text) to authenticated;
grant execute on function public.admin_fact_clave_borrar(text, text) to anon, authenticated;
