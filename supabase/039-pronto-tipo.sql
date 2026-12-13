-- 039-pronto-tipo.sql · «Lo piden» en #/admin: botón «Cambiar» para corregir el tipo de un negocio de la lista
-- (por ejemplo: estaba como restaurante y es una droguería). Se guarda por slug y la app lo usa en todas partes.
create table if not exists public.pronto_kinds (
  slug text primary key,
  kind text not null check (kind = any (array['restaurante','comida_rapida','asadero','polleria','pizzeria','heladeria','panaderia','cafeteria',
    'carniceria','drogueria','minimercado','licorera','floristeria','ferreteria','otro'])),
  updated_at timestamptz not null default now()
);
alter table public.pronto_kinds enable row level security; -- sin políticas: solo por las funciones de abajo

-- Admin: poner el tipo ('' o null = volver al tipo original de la lista).
create or replace function public.admin_pronto_kind(p_key text, p_slug text, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if coalesce(p_kind, '') = '' then delete from public.pronto_kinds where slug = p_slug; return; end if;
  insert into public.pronto_kinds (slug, kind) values (p_slug, p_kind)
  on conflict (slug) do update set kind = excluded.kind, updated_at = now();
end $$;
revoke execute on function public.admin_pronto_kind(text, text, text) from public;
grant execute on function public.admin_pronto_kind(text, text, text) to anon, authenticated;

-- Lo que ve todo el mundo: además de los enlaces, el tipo corregido por slug.
create or replace function public.pronto_meta() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('invite_at', invite_at, 'reto_meta', reto_meta, 'reto_premio', reto_premio,
    'links', coalesce((select jsonb_object_agg(slug, rest_id) from public.pronto_links), '{}'::jsonb),
    'kinds', coalesce((select jsonb_object_agg(slug, kind) from public.pronto_kinds), '{}'::jsonb))
  from public.pyi_settings order by id limit 1;
$$;
