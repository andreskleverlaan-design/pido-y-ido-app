-- 079-novedades.sql · Estados de Pido y Ido (pedido de Andrés, 21 dic 2026)
-- Pido y Ido publica un video (máx. 60 s), una foto o un texto desde #/admin › Estados › «Pido y Ido».
--   para = 'negocios': sale en el aro de la P del panel. Todos, por municipios o negocios elegidos uno por uno; también solo comida o solo tiendas.
--   para = 'clientes': sale en el aro de la P del inicio. Todos o por municipios.
-- Estadísticas: a cuántos llegó, vistas, hasta el final, botón, segundos, y por negocio quién lo vio y quién falta.
-- De los clientes solo se guardan números (id anónimo de la cuenta), nunca nombres. Nada de esto se lee directo de las tablas: solo por funciones.

create table if not exists public.novedades (
  id bigint generated always as identity primary key,
  para text not null check (para in ('negocios', 'clientes')),
  tipo text not null check (tipo in ('video', 'foto', 'texto')),
  titulo text not null check (char_length(titulo) between 1 and 80),
  texto text not null default '' check (char_length(texto) <= 200),
  media text not null default '',
  path text not null default '',
  fondo text not null default '' check (fondo in ('', 'naranja', 'verde', 'rojo', 'oscuro')),
  dur real check (dur is null or dur <= 61),
  boton text not null default '' check (char_length(boton) <= 30),
  destino text not null default '' check (char_length(destino) <= 300 and (destino = '' or destino ~ '^(/|https://)')),
  alcance text not null default 'todos' check (alcance in ('todos', 'municipios', 'elegidos')),
  municipios text[] not null default '{}',
  rests text[] not null default '{}',
  clase text not null default 'todos' check (clase in ('todos', 'comida', 'tiendas')),
  push boolean not null default false,
  push_at timestamptz,
  push_n integer,
  creado_por text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  quitado boolean not null default false,
  check (tipo = 'texto' or media <> '' or quitado),
  check (alcance <> 'municipios' or cardinality(municipios) > 0),
  check (alcance <> 'elegidos' or (para = 'negocios' and cardinality(rests) > 0))
);
create index if not exists novedades_vig on public.novedades (para, expires_at) where not quitado;

-- Una fila por negocio (quien = id del negocio) o por cliente (quien = id de su cuenta, casi siempre anónima).
create table if not exists public.novedad_vistas (
  nov_id bigint not null references public.novedades(id) on delete cascade,
  quien text not null,
  vistas integer not null default 0,
  seg real not null default 0,
  fin boolean not null default false,
  boton boolean not null default false,
  primera timestamptz not null default now(),
  ultima timestamptz not null default now(),
  primary key (nov_id, quien)
);
create table if not exists public.novedad_dias (
  nov_id bigint not null references public.novedades(id) on delete cascade,
  dia date not null,
  vistas integer not null default 0,
  primary key (nov_id, dia)
);
alter table public.novedades enable row level security;
alter table public.novedad_vistas enable row level security;
alter table public.novedad_dias enable row level security;
revoke all on table public.novedades, public.novedad_vistas, public.novedad_dias from anon, authenticated;

-- ¿Esta novedad es para este negocio? Los preparados con «(Gracias)» todavía no tienen dueño: no cuentan.
create or replace function public.novedad_toca(n public.novedades, r public.restaurants) returns boolean
language sql immutable set search_path = public as $$
  select n.para = 'negocios' and r.name !~* '\(\s*gracias\s*\)\s*$' and r.eliminar_at is null
    and (n.clase = 'todos' or (n.clase = 'comida') = (coalesce(r.kind, 'restaurante') in
      ('restaurante', 'comida_rapida', 'asadero', 'pizzeria', 'heladeria', 'panaderia', 'cafeteria', 'pasteleria', 'comida_tipica', 'comida_otra')))
    and (n.alcance = 'todos' or (n.alcance = 'municipios' and r.town = any(n.municipios)) or (n.alcance = 'elegidos' and r.id = any(n.rests)))
$$;
revoke execute on function public.novedad_toca(public.novedades, public.restaurants) from public, anon, authenticated;

-- El negocio: lo vigente y lo de los últimos 60 días («Novedades»), con lo que ya vio.
create or replace function public.novedades_negocio(p_rest text)
returns table(id bigint, tipo text, titulo text, texto text, media text, fondo text, dur real, boton text, destino text,
  created_at timestamptz, expires_at timestamptz, visto boolean)
language sql stable security definer set search_path = public as $$
  select n.id, n.tipo, n.titulo, n.texto, n.media, n.fondo, n.dur, n.boton, n.destino, n.created_at, n.expires_at, v.nov_id is not null
  from public.restaurants r
  join public.novedades n on public.novedad_toca(n, r)
  left join public.novedad_vistas v on v.nov_id = n.id and v.quien = r.id
  where r.id = p_rest and r.id in (select public.my_rest_ids())
    and not n.quitado and n.created_at > now() - interval '60 days'
  order by n.created_at desc limit 40
$$;

-- El cliente: solo lo vigente, de su municipio o para todos.
create or replace function public.novedades_cliente(p_town text)
returns table(id bigint, tipo text, titulo text, texto text, media text, fondo text, dur real, boton text, destino text,
  created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.id, n.tipo, n.titulo, n.texto, n.media, n.fondo, n.dur, n.boton, n.destino, n.created_at, n.expires_at
  from public.novedades n
  where n.para = 'clientes' and not n.quitado and n.expires_at > now()
    and (n.alcance = 'todos' or p_town = any(n.municipios))
  order by n.created_at desc limit 10
$$;

-- La app cuenta: p_ver al abrirla; al salir manda segundos, si llegó al final y si tocó el botón.
create or replace function public.novedad_marca(p_id bigint, p_rest text, p_ver boolean, p_seg real, p_fin boolean, p_boton boolean)
returns void language plpgsql security definer set search_path = public as $$
declare n public.novedades; v_quien text; v_n integer; v_seg real;
begin
  if auth.uid() is null then return; end if;
  select * into n from public.novedades where id = p_id and not quitado;
  if not found then return; end if;
  if n.para = 'negocios' then
    if not exists (select 1 from public.restaurants r where r.id = p_rest and r.id in (select public.my_rest_ids()) and public.novedad_toca(n, r)) then return; end if;
    v_quien := p_rest;
  else
    if n.expires_at < now() - interval '1 hour' then return; end if;
    v_quien := auth.uid()::text;
  end if;
  v_seg := least(greatest(coalesce(p_seg, 0), 0), coalesce(n.dur, 60));
  insert into public.novedad_vistas as v (nov_id, quien, vistas, seg, fin, boton)
  values (p_id, v_quien, 1, v_seg, coalesce(p_fin, false), coalesce(p_boton, false))
  on conflict (nov_id, quien) do update set
    vistas = least(v.vistas + case when p_ver then 1 else 0 end, 50),
    seg = greatest(v.seg, excluded.seg), fin = v.fin or excluded.fin, boton = v.boton or excluded.boton, ultima = now()
  returning v.vistas into v_n;
  -- Tope de 50 por persona: abrirla mil veces no daña las cifras.
  if p_ver and v_n < 50 then
    insert into public.novedad_dias as d (nov_id, dia, vistas) values (p_id, (now() at time zone 'America/Bogota')::date, 1)
    on conflict (nov_id, dia) do update set vistas = d.vistas + 1;
  end if;
end $$;

-- ---------- Beheer ----------
create or replace function public.admin_novedades(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(to_jsonb(n) - 'path' || jsonb_build_object(
      'total', case when n.para = 'negocios' then (select count(*) from public.restaurants r where public.novedad_toca(n, r)) end,
      'vieron', s.vieron, 'vistas', s.vistas, 'fin', s.fin, 'toco', s.boton, 'seg', s.seg) order by n.created_at desc)
    from (select * from public.novedades order by created_at desc limit 100) n
    cross join lateral (select count(*) as vieron, coalesce(sum(v.vistas), 0) as vistas, count(*) filter (where v.fin) as fin,
      count(*) filter (where v.boton) as boton, coalesce(round(avg(v.seg)::numeric, 1), 0) as seg
      from public.novedad_vistas v
      where v.nov_id = n.id and (n.para = 'clientes' or exists (select 1 from public.restaurants r where r.id = v.quien and public.novedad_toca(n, r)))) s), '[]'::jsonb);
end $$;

-- Una novedad por dentro: vistas por día y, si es para negocios, quién la vio y quién falta (con su último uso de la app).
create or replace function public.admin_novedad(p_key text, p_id bigint) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare n public.novedades;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select * into n from public.novedades where id = p_id;
  if not found then raise exception 'no_existe'; end if;
  return jsonb_build_object(
    'dias', coalesce((select jsonb_agg(jsonb_build_object('dia', d.dia, 'n', d.vistas) order by d.dia) from public.novedad_dias d where d.nov_id = p_id), '[]'::jsonb),
    'negocios', case when n.para = 'negocios' then coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'img', r.img, 'logo', r.logo, 'town', r.town, 'phone', coalesce(ct.phone, r.phone),
        'vio', v.nov_id is not null, 'vistas', v.vistas, 'seg', v.seg, 'fin', v.fin, 'boton', v.boton, 'ultima', v.ultima,
        'uso', case when v.nov_id is null then (select max(coalesce(s.refreshed_at at time zone 'UTC', s.created_at)) from auth.sessions s where s.user_id = r.owner) end)
        order by v.ultima desc nulls last, r.name)
      from public.restaurants r left join public.rest_contact ct on ct.rest_id = r.id left join public.novedad_vistas v on v.nov_id = p_id and v.quien = r.id
      where public.novedad_toca(n, r)), '[]'::jsonb) else '[]'::jsonb end);
end $$;

create or replace function public.admin_novedad_crear(p_key text, p_d jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_h integer := (p_d->>'horas')::integer; v_media text := coalesce(p_d->>'media', '');
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if v_h is null or v_h not in (24, 72, 168) then raise exception 'horas'; end if;
  if v_media <> '' and v_media !~ '^https://[a-z0-9.-]+/storage/v1/object/public/novedades/' then raise exception 'media'; end if;
  insert into public.novedades (para, tipo, titulo, texto, media, path, fondo, dur, boton, destino, alcance, municipios, rests, clase, push, creado_por, expires_at)
  values (p_d->>'para', p_d->>'tipo', btrim(p_d->>'titulo'), btrim(coalesce(p_d->>'texto', '')), v_media, coalesce(p_d->>'path', ''),
    coalesce(p_d->>'fondo', ''), (p_d->>'dur')::real, btrim(coalesce(p_d->>'boton', '')), coalesce(p_d->>'destino', ''), coalesce(p_d->>'alcance', 'todos'),
    coalesce((select array_agg(x) from jsonb_array_elements_text(p_d->'municipios') x), '{}'),
    coalesce((select array_agg(x) from jsonb_array_elements_text(p_d->'rests') x), '{}'),
    coalesce(p_d->>'clase', 'todos'), coalesce((p_d->>'push')::boolean, false), coalesce(auth.jwt() ->> 'email', ''), now() + make_interval(hours => v_h))
  returning id into v_id;
  return v_id;
end $$;

-- Quitar: nadie la ve más, las cifras quedan. Devuelve la ruta del archivo para borrarlo del almacenamiento.
create or replace function public.admin_novedad_quitar(p_key text, p_id bigint) returns text
language plpgsql security definer set search_path = public as $$
declare v_path text;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select path into v_path from public.novedades where id = p_id for update;
  if not found then raise exception 'no_existe'; end if;
  update public.novedades set quitado = true, media = '', path = '', expires_at = least(expires_at, now()) where id = p_id;
  return v_path;
end $$;

revoke execute on function public.novedades_negocio(text), public.novedades_cliente(text), public.novedad_marca(bigint, text, boolean, real, boolean, boolean),
  public.admin_novedades(text), public.admin_novedad(text, bigint), public.admin_novedad_crear(text, jsonb), public.admin_novedad_quitar(text, bigint) from public;
grant execute on function public.novedades_cliente(text) to anon, authenticated;
grant execute on function public.novedades_negocio(text), public.novedad_marca(bigint, text, boolean, real, boolean, boolean),
  public.admin_novedades(text), public.admin_novedad(text, bigint), public.admin_novedad_crear(text, jsonb), public.admin_novedad_quitar(text, bigint) to authenticated;
revoke execute on function public.novedades_negocio(text), public.novedad_marca(bigint, text, boolean, real, boolean, boolean),
  public.admin_novedades(text), public.admin_novedad(text, bigint), public.admin_novedad_crear(text, jsonb), public.admin_novedad_quitar(text, bigint) from anon;

-- Archivos: bucket público «novedades», máx. 50 MB. Solo sube y borra la administración (sesión con correo + código).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('novedades', 'novedades', true, 52428800, array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists novedades_admin_insert on storage.objects;
create policy novedades_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'novedades' and (select public.admin_correo_ok()));
drop policy if exists novedades_admin_select on storage.objects;
create policy novedades_admin_select on storage.objects for select to authenticated using (bucket_id = 'novedades' and (select public.admin_correo_ok()));
drop policy if exists novedades_admin_delete on storage.objects;
create policy novedades_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'novedades' and (select public.admin_correo_ok()));
