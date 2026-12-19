-- Pido y Ido · paso 30: ¡Pídelo!, invitaciones, «Lo piden los vecinos» (admin), Reto y Alcalde
-- Necesita los pasos 5 (pronto_votes), 6 (pronto_suggest) y 18 (admin_ok).
-- Se puede correr varias veces.

-- Quién invitó a qué negocio y por dónde (WhatsApp, Facebook, Instagram, enlace).
create table if not exists public.pronto_invites (
  slug text not null check (slug ~ '^[a-z0-9-]{2,80}$'),
  uid uuid not null default auth.uid(),
  town text not null default 'Villanueva' check (char_length(town) between 2 and 40),
  via text not null check (via in ('wa_negocio','wa','fb','ig','link')),
  created_at timestamptz not null default now(),
  primary key (slug, uid, via)
);
create index if not exists pronto_invites_slug on public.pronto_invites (slug, created_at);
alter table public.pronto_invites enable row level security;
revoke all on public.pronto_invites from anon, authenticated;

-- Nombre que sale en el ranking del Alcalde (nombre + inicial). oculto = no sale.
create table if not exists public.vecinos (
  uid uuid primary key default auth.uid(),
  nombre text check (nombre is null or char_length(nombre) between 2 and 30),
  oculto boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.vecinos enable row level security;
revoke all on public.vecinos from anon, authenticated;

-- Negocio de la lista «Pronto» que ya se unió (lo marca el negocio al inscribirse por el enlace, o el admin).
create table if not exists public.pronto_links (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,80}$'),
  rest_id text not null references public.restaurants(id) on delete cascade,
  linked_at timestamptz not null default now()
);
alter table public.pronto_links enable row level security;
revoke all on public.pronto_links from anon, authenticated;

-- Cuándo el admin le mandó la invitación al negocio.
create table if not exists public.pronto_status (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,80}$'),
  invitado_at timestamptz
);
alter table public.pronto_status enable row level security;
revoke all on public.pronto_status from anon, authenticated;

alter table public.pyi_settings add column if not exists invite_at integer not null default 25;
alter table public.pyi_settings add column if not exists reto_meta integer not null default 30;
alter table public.pyi_settings add column if not exists reto_premio text not null default 'domicilio gratis una semana';

-- Registrar una invitación (también cuenta como «yo también lo quiero»). Máx. 60 por persona por día.
create or replace function public.log_invite(p_slug text, p_town text, p_via text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'no_session'; end if;
  if p_slug !~ '^[a-z0-9-]{2,80}$' then raise exception 'slug'; end if;
  if (select count(*) from public.pronto_invites where uid = auth.uid() and created_at > now() - interval '1 day') >= 60 then return; end if;
  insert into public.pronto_invites (slug, uid, town, via)
  values (p_slug, auth.uid(), coalesce(nullif(left(btrim(coalesce(p_town, '')), 40), ''), 'Villanueva'), p_via)
  on conflict do nothing;
  insert into public.pronto_votes (slug, uid) values (p_slug, auth.uid()) on conflict do nothing;
end $$;

-- Mi nombre en el ranking.
create or replace function public.set_vecino(p_nombre text, p_oculto boolean) returns void
language plpgsql security definer set search_path = public as $$
declare n text := nullif(left(btrim(regexp_replace(coalesce(p_nombre, ''), '[<>"]', '', 'g')), 30), '');
begin
  if auth.uid() is null then raise exception 'no_session'; end if;
  if n is not null and char_length(n) < 2 then n := null; end if;
  insert into public.vecinos (uid, nombre, oculto, updated_at) values (auth.uid(), n, coalesce(p_oculto, false), now())
  on conflict (uid) do update set nombre = coalesce(excluded.nombre, public.vecinos.nombre), oculto = excluded.oculto, updated_at = now();
end $$;

-- El negocio que se inscribió por un enlace de invitación marca de qué negocio «Pronto» viene.
create or replace function public.rest_pronto_link(p_slug text) returns void
language plpgsql security definer set search_path = public as $$
declare r text;
begin
  if p_slug !~ '^[a-z0-9-]{2,80}$' then return; end if;
  select id into r from public.restaurants where owner = auth.uid() order by created_at limit 1;
  if r is null then return; end if;
  insert into public.pronto_links (slug, rest_id) values (p_slug, r) on conflict do nothing;
end $$;

-- Ajustes públicos: meta del Reto, premio, y desde cuántos votos se invita.
create or replace function public.pronto_meta() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('invite_at', invite_at, 'reto_meta', reto_meta, 'reto_premio', reto_premio,
    'links', coalesce((select jsonb_object_agg(slug, rest_id) from public.pronto_links), '{}'::jsonb))
  from public.pyi_settings order by id limit 1;
$$;

-- Ranking del Alcalde por municipio. p_mes = 'YYYY-MM' (este mes) o null (siempre).
-- 1 punto por negocio que se unió y recibió su primer pedido entregado; el punto es de quien lo invitó primero.
create or replace function public.alcalde_ranking(p_town text, p_mes text default null)
returns table (pos integer, nombre text, pts integer, invites integer, mine boolean)
language sql stable security definer set search_path = public as $$
  with firsts as (
    select l.slug, (select min(coalesce(o.delivered_at, o.created_at)) from public.orders o where o.rest_id = l.rest_id and o.status = 'entregado') fo
    from public.pronto_links l join public.restaurants r on r.id = l.rest_id
    where coalesce(nullif(r.town, ''), 'Villanueva') = p_town
  ), credit as (
    select f.slug, (select i.uid from public.pronto_invites i where i.slug = f.slug and i.created_at <= f.fo order by i.created_at limit 1) uid
    from firsts f
    where f.fo is not null and (p_mes is null or to_char(f.fo at time zone 'America/Bogota', 'YYYY-MM') = p_mes)
  ), p as (select uid, count(*)::integer n from credit where uid is not null group by uid),
  i as (select uid, count(distinct slug)::integer n from public.pronto_invites
        where town = p_town and (p_mes is null or to_char(created_at at time zone 'America/Bogota', 'YYYY-MM') = p_mes) group by uid),
  a as (select coalesce(p.uid, i.uid) uid, coalesce(p.n, 0) pts, coalesce(i.n, 0) inv from p full join i on i.uid = p.uid),
  r as (
    select a.uid, a.pts, a.inv, v.nombre, row_number() over (order by a.pts desc, a.inv desc, a.uid) pos
    from a left join public.vecinos v on v.uid = a.uid
    where not coalesce(v.oculto, false) or a.uid = auth.uid()
  )
  select pos::integer, coalesce(nombre, case when uid = auth.uid() then null else 'Vecino' end), pts, inv, uid = auth.uid()
  from r where pos <= 20 or uid = auth.uid() order by pos;
$$;

-- Admin: todo lo que piden los vecinos, por negocio.
create or replace function public.admin_pronto(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'settings', (select jsonb_build_object('invite_at', invite_at, 'reto_meta', reto_meta, 'reto_premio', reto_premio) from public.pyi_settings order by id limit 1),
    'rows', coalesce((
      with s as (select distinct slug from public.pronto_votes union select slug from public.pronto_invites union select slug from public.pronto_suggest union select slug from public.pronto_links)
      select jsonb_agg(jsonb_build_object(
        'slug', s.slug,
        'votes', (select count(*) from public.pronto_votes v where v.slug = s.slug),
        'invites', (select count(*) from public.pronto_invites i where i.slug = s.slug),
        'town', (select i.town from public.pronto_invites i where i.slug = s.slug order by i.created_at limit 1),
        'sug', (select jsonb_build_object('name', g.name, 'kind', g.kind, 'town', g.town, 'note', g.note, 'status', g.status, 'n', (select count(*) from public.pronto_suggest x where x.slug = s.slug))
                from public.pronto_suggest g where g.slug = s.slug order by g.id limit 1),
        'invitado_at', (select st.invitado_at from public.pronto_status st where st.slug = s.slug),
        'rest_id', (select l.rest_id from public.pronto_links l where l.slug = s.slug)))
      from s), '[]'::jsonb));
end $$;

-- Admin: marcar invitado, unir con un negocio inscrito ('' = quitar), aprobar/rechazar sugerencia. null = no cambia.
create or replace function public.admin_pronto_set(p_key text, p_slug text, p_invitado boolean, p_rest text, p_sug text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if p_invitado is not null then
    insert into public.pronto_status (slug, invitado_at) values (p_slug, case when p_invitado then now() end)
    on conflict (slug) do update set invitado_at = excluded.invitado_at;
  end if;
  if p_rest is not null then
    delete from public.pronto_links where slug = p_slug;
    if p_rest <> '' then insert into public.pronto_links (slug, rest_id) values (p_slug, p_rest); end if;
  end if;
  if p_sug in ('nuevo', 'aprobado', 'rechazado') then update public.pronto_suggest set status = p_sug where slug = p_slug; end if;
end $$;

create or replace function public.admin_set_reto(p_key text, p_invite_at integer, p_meta integer, p_premio text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  update public.pyi_settings set
    invite_at = greatest(1, least(500, coalesce(p_invite_at, invite_at))),
    reto_meta = greatest(1, least(1000, coalesce(p_meta, reto_meta))),
    reto_premio = coalesce(nullif(left(btrim(coalesce(p_premio, '')), 80), ''), reto_premio);
end $$;

revoke execute on function public.log_invite(text, text, text) from public, anon;
revoke execute on function public.set_vecino(text, boolean) from public, anon;
revoke execute on function public.rest_pronto_link(text) from public, anon;
revoke execute on function public.pronto_meta() from public;
revoke execute on function public.alcalde_ranking(text, text) from public;
revoke execute on function public.admin_pronto(text) from public;
revoke execute on function public.admin_pronto_set(text, text, boolean, text, text) from public;
revoke execute on function public.admin_set_reto(text, integer, integer, text) from public;
grant execute on function public.log_invite(text, text, text) to authenticated;
grant execute on function public.set_vecino(text, boolean) to authenticated;
grant execute on function public.rest_pronto_link(text) to authenticated;
grant execute on function public.pronto_meta() to anon, authenticated;
grant execute on function public.alcalde_ranking(text, text) to anon, authenticated;
grant execute on function public.admin_pronto(text) to authenticated;
grant execute on function public.admin_pronto_set(text, text, boolean, text, text) to authenticated;
grant execute on function public.admin_set_reto(text, integer, integer, text) to authenticated;
