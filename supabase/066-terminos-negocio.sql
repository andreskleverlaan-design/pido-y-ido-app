-- 066: qué versión de los términos para negocios aceptó cada negocio y cuándo (persona, 19-12-2026).
-- Historial: una fila por aceptación. El dueño acepta al registrarse o con la tarjeta «Actualizamos los términos».
create table if not exists public.pyi_terminos_negocio (
  id bigserial primary key,
  rest_id text not null references public.restaurants(id) on delete cascade,
  version text not null,
  uid uuid,
  at timestamptz not null default now()
);
create index if not exists pyi_terminos_negocio_rest on public.pyi_terminos_negocio (rest_id, at desc);
alter table public.pyi_terminos_negocio enable row level security;
revoke all on public.pyi_terminos_negocio from anon, authenticated;

-- Última versión aceptada por el negocio del dueño que está conectado.
create or replace function public.rest_terminos()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('version', t.version, 'at', t.at)
  from public.restaurants r join public.pyi_terminos_negocio t on t.rest_id = r.id
  where r.owner = auth.uid() order by r.created_at desc, t.at desc limit 1;
$$;

-- El dueño acepta una versión. Solo el dueño (r.owner), no el personal.
create or replace function public.rest_terminos_acepto(p_version text)
returns text language plpgsql security definer set search_path = public as $$
declare rid text; v text := left(trim(coalesce(p_version, '')), 40);
begin
  if v = '' then return 'no'; end if;
  select r.id into rid from public.restaurants r where r.owner = auth.uid() order by r.created_at desc limit 1;
  if rid is null then return 'no'; end if;
  if exists (select 1 from public.pyi_terminos_negocio where rest_id = rid and version = v) then return 'ok'; end if;
  insert into public.pyi_terminos_negocio (rest_id, version, uid) values (rid, v, auth.uid());
  return 'ok';
end $$;

-- #/admin: por negocio la última versión aceptada.
create or replace function public.admin_terminos(p_key text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_object_agg(rest_id, jsonb_build_object('version', version, 'at', at))
    from (select distinct on (rest_id) rest_id, version, at from public.pyi_terminos_negocio order by rest_id, at desc) x), '{}'::jsonb);
end $$;

revoke all on function public.rest_terminos() from public, anon;
revoke all on function public.rest_terminos_acepto(text) from public, anon;
revoke all on function public.admin_terminos(text) from public, anon;
grant execute on function public.rest_terminos() to authenticated;
grant execute on function public.rest_terminos_acepto(text) to authenticated;
grant execute on function public.admin_terminos(text) to authenticated;
