-- 042-estados.sql · Estados de los negocios (13 dic 2026)
-- Un negocio publica un video corto (máx. 15 s), una foto con oferta o solo un texto.
-- Sale arriba en el inicio de los clientes (círculos, como los estados de WhatsApp) durante 24 horas.
-- Máximo 3 estados activos por negocio. Pido y Ido puede ocultar uno desde #/admin (pestaña Estados).

create table if not exists public.estados (
  id bigint generated always as identity primary key,
  rest_id text not null references public.restaurants(id) on delete cascade,
  autor uuid not null default auth.uid(),
  tipo text not null check (tipo in ('video', 'foto', 'texto')),
  media text not null default '',      -- dirección pública del video o la foto
  path text not null default '',       -- ruta en el bucket «estados» (para borrar el archivo)
  texto text not null default '' check (char_length(texto) <= 120),
  precio integer check (precio is null or (precio >= 0 and precio <= 5000000)),
  fondo text not null default '' check (fondo in ('', 'naranja', 'verde', 'rojo', 'oscuro')),
  dur real check (dur is null or dur <= 16),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  oculto boolean not null default false,
  oculto_nota text not null default '',
  vistas integer not null default 0,
  check (tipo = 'texto' or media <> ''),
  check (tipo <> 'texto' or texto <> '')
);
create index if not exists estados_activos on public.estados (expires_at) where not oculto;
create index if not exists estados_rest on public.estados (rest_id, created_at desc);

alter table public.estados enable row level security;

-- Clientes: solo estados vigentes, no ocultos, de negocios aprobados. El negocio ve todos los suyos.
drop policy if exists "estados: ver" on public.estados;
create policy "estados: ver" on public.estados for select
  using (
    (not oculto and expires_at > now() and exists (select 1 from public.restaurants r where r.id = estados.rest_id and r.aprobado))
    or rest_id in (select public.my_rest_ids())
  );
drop policy if exists "estados: negocio publica" on public.estados;
create policy "estados: negocio publica" on public.estados for insert to authenticated
  with check (rest_id in (select public.my_rest_ids()) and autor = auth.uid()
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);
drop policy if exists "estados: negocio borra" on public.estados;
create policy "estados: negocio borra" on public.estados for delete to authenticated
  using (rest_id in (select public.my_rest_ids()));

revoke all on public.estados from anon, authenticated;
grant select on public.estados to anon, authenticated;
grant insert (rest_id, tipo, media, path, texto, precio, fondo, dur) on public.estados to authenticated;
grant delete on public.estados to authenticated;

-- Máximo 3 estados vigentes por negocio; nadie elige su propia hora de vencimiento ni sus vistas.
create or replace function public.estados_antes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.estados e where e.rest_id = new.rest_id and e.expires_at > now() and not e.oculto) >= 3 then
    raise exception 'max_estados';
  end if;
  new.created_at := now();
  new.expires_at := now() + interval '24 hours';
  new.vistas := 0; new.oculto := false; new.oculto_nota := '';
  return new;
end $$;
drop trigger if exists estados_antes on public.estados;
create trigger estados_antes before insert on public.estados for each row execute function public.estados_antes();

-- Un cliente vio el estado (la app lo cuenta una vez por celular).
create or replace function public.estado_visto(p_id bigint) returns void
language sql security definer set search_path = public as $$
  update public.estados set vistas = vistas + 1 where id = p_id and not oculto and expires_at > now();
$$;
revoke execute on function public.estado_visto(bigint) from public;
grant execute on function public.estado_visto(bigint) to anon, authenticated;

-- Beheer: lista de estados de las últimas 48 h, y ocultar / volver a mostrar.
create or replace function public.admin_estados(p_key text)
returns table(id bigint, rest_id text, rest_name text, tipo text, media text, texto text, precio integer, fondo text,
  created_at timestamptz, expires_at timestamptz, oculto boolean, vistas integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return query
    select e.id, e.rest_id, r.name, e.tipo, e.media, e.texto, e.precio, e.fondo, e.created_at, e.expires_at, e.oculto, e.vistas
    from public.estados e join public.restaurants r on r.id = e.rest_id
    where e.created_at > now() - interval '48 hours'
    order by e.created_at desc;
end $$;
revoke execute on function public.admin_estados(text) from public;
grant execute on function public.admin_estados(text) to anon, authenticated;

create or replace function public.admin_estado_ocultar(p_key text, p_id bigint, p_on boolean, p_nota text default '')
returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  update public.estados set oculto = coalesce(p_on, true), oculto_nota = left(coalesce(p_nota, ''), 200) where id = p_id;
  if not found then return 'no_existe'; end if;
  return 'ok';
end $$;
revoke execute on function public.admin_estado_ocultar(text, bigint, boolean, text) from public;
grant execute on function public.admin_estado_ocultar(text, bigint, boolean, text) to anon, authenticated;

-- Archivos: bucket público «estados», máx. 15 MB, solo video y JPG. Carpeta propia <uid>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('estados', 'estados', true, 15728640, array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists estados_insert_own on storage.objects;
create policy estados_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'estados' and (storage.foldername(name))[1] = (select auth.uid())::text
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);
drop policy if exists estados_delete_own on storage.objects;
create policy estados_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'estados' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists estados_select_own on storage.objects;
create policy estados_select_own on storage.objects for select to authenticated
  using (bucket_id = 'estados' and (storage.foldername(name))[1] = (select auth.uid())::text);
