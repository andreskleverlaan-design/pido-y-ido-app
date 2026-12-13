-- 040-nombres.sql · #/admin: cambiar el nombre de un negocio (Negocios) y de uno de la lista «Lo piden».
-- 1) Lo piden: el nombre corregido se guarda por slug junto al tipo (pronto_kinds) y sale en pronto_meta.
alter table public.pronto_kinds add column if not exists name text;
alter table public.pronto_kinds alter column kind drop not null;

create or replace function public.admin_pronto_kind(p_key text, p_slug text, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  insert into public.pronto_kinds (slug, kind) values (p_slug, nullif(p_kind, ''))
  on conflict (slug) do update set kind = excluded.kind, updated_at = now();
  delete from public.pronto_kinds where slug = p_slug and kind is null and name is null;
end $$;

create or replace function public.admin_pronto_name(p_key text, p_slug text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare n text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if n is not null and length(n) > 80 then raise exception 'nombre_largo'; end if;
  insert into public.pronto_kinds (slug, name) values (p_slug, n)
  on conflict (slug) do update set name = excluded.name, updated_at = now();
  delete from public.pronto_kinds where slug = p_slug and kind is null and name is null;
end $$;
revoke execute on function public.admin_pronto_name(text, text, text) from public;
grant execute on function public.admin_pronto_name(text, text, text) to anon, authenticated;

create or replace function public.pronto_meta() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('invite_at', invite_at, 'reto_meta', reto_meta, 'reto_premio', reto_premio,
    'links', coalesce((select jsonb_object_agg(slug, rest_id) from public.pronto_links), '{}'::jsonb),
    'kinds', coalesce((select jsonb_object_agg(slug, kind) from public.pronto_kinds where kind is not null), '{}'::jsonb),
    'names', coalesce((select jsonb_object_agg(slug, name) from public.pronto_kinds where name is not null), '{}'::jsonb))
  from public.pyi_settings order by id limit 1;
$$;

-- 2) Negocios: cambiar el nombre de un negocio que ya está en la app.
create or replace function public.admin_set_name(p_key text, p_id text, p_name text)
returns text language plpgsql security definer set search_path = public as $$
declare n text := btrim(coalesce(p_name, ''));
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if length(n) < 2 or length(n) > 80 then raise exception 'nombre_invalido'; end if;
  update public.restaurants set name = n where id = p_id;
  if not found then return 'no_existe'; end if;
  return 'ok';
end $$;
revoke all on function public.admin_set_name(text, text, text) from public;
grant execute on function public.admin_set_name(text, text, text) to anon, authenticated;
