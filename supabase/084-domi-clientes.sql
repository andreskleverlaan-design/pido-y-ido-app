-- 084 · Domiciliarios con sus propios clientes (22 dic 2026)
-- El domiciliario tiene una página pública (#/domi/<slug>) y la comparte con sus clientes.
-- El CLIENTE elige quién se lo lleva, el NEGOCIO confirma y el DOMICILIARIO acepta: la app nunca asigna a nadie.
-- Las tablas no se leen ni se escriben directo: todo pasa por funciones. Se puede correr más de una vez.
begin;

create table if not exists public.dom_paginas (
  rider_id uuid primary key references public.riders(id) on delete cascade,
  slug text not null unique,
  activa boolean not null default true,
  bloqueada boolean not null default false,        -- solo Pido y Ido (fotos o textos indebidos)
  diseno text not null default 'portada' check (diseno in ('portada', 'grande', 'color')),
  color text not null default '#1D4E89',
  lema text not null default '',
  barrios text[] not null default '{}',
  municipio text not null default 'Villanueva',    -- igual que restaurants.town; sin negocios ahí, su página dice «Muy pronto»
  foto text not null default '',
  portada text not null default '',
  tarjeta text not null default '',                -- imagen para la vista previa del enlace (la dibuja la app)
  hoy_dia date,                                    -- «Hoy estoy disponible» puesto a mano; mañana vuelve a mandar el horario
  hoy_val boolean,
  compartida_at timestamptz,
  numeros_ok_at timestamptz,                       -- cuándo aceptó que son sus clientes, lo saben y están de acuerdo
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dom_clientes (
  rider_id uuid not null references public.riders(id) on delete cascade,
  uid uuid not null references auth.users(id) on delete cascade,
  origen text not null default 'link' check (origen in ('link', 'numero')),
  trajo boolean not null default false,            -- fue el primero que lo trajo a la app (solo un número, sin dinero)
  confirmado boolean not null default true,        -- origen «numero»: falta que el cliente diga que sí
  ultima timestamptz,                              -- última vez que lo eligió
  quitado_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (rider_id, uid)
);
create index if not exists dom_clientes_uid on public.dom_clientes (uid);
create unique index if not exists dom_clientes_trajo on public.dom_clientes (uid) where trajo;

-- Números de los clientes del domiciliario: solo la huella (hash con sal), nunca el número. No se les escribe.
create table if not exists public.dom_contactos (
  rider_id uuid not null references public.riders(id) on delete cascade,
  huella text not null,
  created_at timestamptz not null default now(),
  primary key (rider_id, huella)
);
create index if not exists dom_contactos_huella on public.dom_contactos (huella);

create table if not exists public.dom_sal (id int primary key default 1 check (id = 1), sal text not null);
insert into public.dom_sal (id, sal) values (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict do nothing;

-- «Quiero llevar sus pedidos»: lo pide el domiciliario, lo decide el negocio.
create table if not exists public.dom_solicitudes (
  rest_id text not null references public.restaurants(id) on delete cascade,
  rider_id uuid not null references public.riders(id) on delete cascade,
  mensaje text not null default '',
  estado text not null default 'nueva' check (estado in ('nueva', 'si', 'no')),
  created_at timestamptz not null default now(),
  primary key (rest_id, rider_id)
);

-- «¡Ya puedes pedir en X con Fabian!»: una sola vez por cliente y negocio.
create table if not exists public.dom_avisos (
  uid uuid not null references auth.users(id) on delete cascade,
  rest_id text not null references public.restaurants(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (uid, rest_id)
);

alter table public.orders add column if not exists dom_elegido uuid;
create index if not exists orders_rider_idx on public.orders (rider_id) where rider_id is not null;

do $$ declare t text; begin
  foreach t in array array['dom_paginas', 'dom_clientes', 'dom_contactos', 'dom_sal', 'dom_solicitudes', 'dom_avisos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------- ayudas internas ----------
create or replace function public.dom_huella(p_tel text) returns text
language sql stable security definer set search_path = public as $$
  select encode(sha256(convert_to((select sal from public.dom_sal where id = 1) || right(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'), 10), 'UTF8')), 'hex')
$$;

-- Mi perfil de domiciliario (cuenta con celular confirmado).
create or replace function public.dom_yo() returns uuid
language sql stable security definer set search_path = public as $$
  select rd.id from public.riders rd where rd.owner = auth.uid() and public.pyi_my_phone() is not null
  order by rd.board desc, rd.created_at limit 1
$$;

create or replace function public.dom_hoy() returns date language sql stable as $$ select (now() at time zone 'America/Bogota')::date $$;

-- Lo público de una página: primer nombre, foto y lo que él escribió. Nunca el celular, el apellido ni los documentos.
create or replace function public.dom_json(p_rider uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.rider_id, 'slug', p.slug, 'nombre', split_part(btrim(rd.name), ' ', 1), 'vehiculo', rd.vehicle,
    'diseno', p.diseno, 'color', p.color, 'lema', p.lema, 'barrios', to_jsonb(p.barrios), 'municipio', p.municipio, 'foto', p.foto, 'portada', p.portada,
    'mano', coalesce(p.hoy_dia = public.dom_hoy() and p.hoy_val, false),
    'turnos', coalesce(t.l, '[]'::jsonb),
    'hoy', case when p.hoy_dia = public.dom_hoy() then p.hoy_val else jsonb_array_length(coalesce(t.l, '[]'::jsonb)) > 0 end,
    'negocios', coalesce((select jsonb_agg(rr.rest_id order by rr.created_at) from public.rest_riders rr
      join public.restaurants r on r.id = rr.rest_id where rr.rider_id = p.rider_id and r.aprobado), '[]'::jsonb))
  from public.dom_paginas p join public.riders rd on rd.id = p.rider_id
  left join lateral (select case when jsonb_typeof(rd.horario -> d.k) = 'array' then rd.horario -> d.k end l
    from (select (array['do','lu','ma','mi','ju','vi','sa'])[extract(dow from public.dom_hoy())::int + 1] k) d) t on true
  where p.rider_id = p_rider
$$;

create or replace function public.dom_visible(p_rider uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dom_paginas where rider_id = p_rider and activa and not bloqueada)
$$;

-- ---------- página pública ----------
create or replace function public.dom_pagina(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.dom_json(p.rider_id) || jsonb_build_object('mio', rd.owner = auth.uid(),
    'agregado', exists (select 1 from public.dom_clientes c where c.rider_id = p.rider_id and c.uid = auth.uid() and c.confirmado and c.quitado_at is null))
  from public.dom_paginas p join public.riders rd on rd.id = p.rider_id
  where p.slug = lower(btrim(coalesce(p_slug, ''))) and p.activa and not p.bloqueada
$$;

-- Para la vista previa del enlace en WhatsApp (.github/empacar/domi.js): solo páginas que su dueño ya compartió.
create or replace function public.dom_publicas() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug, 'nombre', split_part(btrim(rd.name), ' ', 1), 'lema', p.lema, 'tarjeta', p.tarjeta) order by p.slug), '[]'::jsonb)
  from public.dom_paginas p join public.riders rd on rd.id = p.rider_id where p.activa and not p.bloqueada and p.compartida_at is not null
$$;

-- ---------- cliente ----------
-- El primero que lo trae: ningún otro antes y ningún pedido antes de este momento.
create or replace function public.dom_agregar(p_slug text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_r uuid; v_uid uuid := auth.uid(); v_trajo boolean;
begin
  if v_uid is null or public.pyi_my_phone() is null then raise exception 'need_phone'; end if;
  select p.rider_id into v_r from public.dom_paginas p join public.riders rd on rd.id = p.rider_id
    where p.slug = lower(btrim(coalesce(p_slug, ''))) and p.activa and not p.bloqueada and rd.owner <> v_uid;
  if v_r is null then raise exception 'no_page'; end if;
  perform pg_advisory_xact_lock(hashtext('dom_cli:' || v_uid::text));
  if (select count(*) from public.dom_clientes where uid = v_uid and quitado_at is null) >= 20 then raise exception 'dom_max'; end if;
  v_trajo := not exists (select 1 from public.dom_clientes where uid = v_uid and trajo)
    and not exists (select 1 from public.orders where customer_uid = v_uid);
  insert into public.dom_clientes (rider_id, uid, origen, trajo) values (v_r, v_uid, 'link', v_trajo)
    on conflict (rider_id, uid) do update set confirmado = true, quitado_at = null;
  return public.dom_json(v_r);
end $$;

create or replace function public.dom_quitar(p_rider uuid) returns void
language sql security definer set search_path = public as $$
  update public.dom_clientes set quitado_at = now() where rider_id = p_rider and uid = auth.uid()
$$;

-- Mis domiciliarios + «¿Es tu domiciliario?» cuando uno guardó mi número. Los números solo sirven para esto.
create or replace function public.dom_mis() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_tel text := public.pyi_my_phone(); v_h text; v_alta timestamptz; v_uno uuid;
begin
  if v_uid is null or v_tel is null then return jsonb_build_object('mis', '[]'::jsonb, 'proponer', '[]'::jsonb); end if;
  v_h := public.dom_huella(v_tel);
  if exists (select 1 from public.dom_contactos where huella = v_h) then
    perform pg_advisory_xact_lock(hashtext('dom_cli:' || v_uid::text));
    insert into public.dom_clientes (rider_id, uid, origen, confirmado)
      select k.rider_id, v_uid, 'numero', false from public.dom_contactos k join public.riders rd on rd.id = k.rider_id
      where k.huella = v_h and rd.owner <> v_uid and public.dom_visible(k.rider_id)
      order by k.created_at limit 5
      on conflict do nothing;
    -- Cuenta como «lo trajo» solo si guardó el número antes de que el cliente abriera su cuenta.
    if not exists (select 1 from public.dom_clientes where uid = v_uid and trajo) then
      select created_at into v_alta from auth.users where id = v_uid;
      select k.rider_id into v_uno from public.dom_contactos k join public.dom_clientes c on c.rider_id = k.rider_id and c.uid = v_uid
        where k.huella = v_h and k.created_at < v_alta order by k.created_at limit 1;
      if v_uno is not null and not exists (select 1 from public.orders where customer_uid = v_uid and created_at < v_alta) then
        update public.dom_clientes set trajo = true where rider_id = v_uno and uid = v_uid;
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'mis', coalesce((select jsonb_agg(public.dom_json(c.rider_id) || jsonb_build_object('ultima', c.ultima) order by c.ultima desc nulls last, c.created_at desc)
      from public.dom_clientes c where c.uid = v_uid and c.confirmado and c.quitado_at is null and public.dom_visible(c.rider_id)), '[]'::jsonb),
    'proponer', coalesce((select jsonb_agg(public.dom_json(c.rider_id) order by c.created_at)
      from public.dom_clientes c where c.uid = v_uid and not c.confirmado and c.quitado_at is null and public.dom_visible(c.rider_id)), '[]'::jsonb));
end $$;

-- El pedido de siempre + a quién eligió el cliente, también en un negocio que todavía no lo tiene en su lista: el negocio decide.
-- Si ese domiciliario ya no está, el pedido entra igual.
create or replace function public.place_order_dom(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb; v_r uuid;
begin
  v := public.place_order(p - 'dom');
  if coalesce(p->>'mode', 'dom') = 'dom' and coalesce(p->>'dom', '') ~ '^[0-9a-f-]{36}$' then
    select c.rider_id into v_r from public.dom_clientes c
      where c.rider_id = (p->>'dom')::uuid and c.uid = auth.uid() and c.confirmado and c.quitado_at is null and public.dom_visible(c.rider_id);
    if v_r is not null then
      update public.orders set dom_elegido = v_r where id = (v->>'id')::bigint and customer_uid = auth.uid();
      update public.dom_clientes set ultima = now() where rider_id = v_r and uid = auth.uid();
    end if;
  end if;
  return v || jsonb_build_object('dom', v_r);
end $$;

-- ---------- domiciliario ----------
create or replace function public.dom_slug(p_nombre text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare b text; s text; n int := 1;
begin
  b := left(regexp_replace(translate(lower(split_part(btrim(coalesce(p_nombre, '')), ' ', 1)), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]', '', 'g'), 16);
  if length(b) < 2 then b := 'domi'; end if;
  s := b;
  while exists (select 1 from public.dom_paginas where slug = s) loop
    n := n + 1; s := b || case when n < 30 then n::text else floor(random() * 90000 + 10000)::int::text end;
  end loop;
  return s;
end $$;

create or replace function public.dom_mi_pagina() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.dom_yo(); v_p public.dom_paginas;
begin
  if v is null then return null; end if;
  select * into v_p from public.dom_paginas where rider_id = v;
  if not found then return jsonb_build_object('pagina', null); end if;
  return jsonb_build_object('pagina', public.dom_json(v), 'activa', v_p.activa, 'bloqueada', v_p.bloqueada, 'compartida', v_p.compartida_at is not null,
    'clientes', (select count(*) from public.dom_clientes where rider_id = v and confirmado and quitado_at is null),
    'trajo', (select count(*) from public.dom_clientes where rider_id = v and trajo),
    'numeros', (select count(*) from public.dom_contactos where rider_id = v),
    'entregas', (select count(*) from public.orders where rider_id = v::text and status = 'entregado'),
    'elegido', (select count(*) from public.orders where dom_elegido = v and status = 'entregado'),
    'solicitudes', coalesce((select jsonb_object_agg(rest_id, estado) from public.dom_solicitudes where rider_id = v), '{}'::jsonb),
    -- Negocios donde ya piden mis clientes y todavía no llevo. Desde 3 clientes: con menos se sabría quién pidió qué.
    'piden', coalesce((select jsonb_agg(jsonb_build_object('rest', x.rest_id, 'n', x.n) order by x.n desc) from (
      select o.rest_id, count(distinct o.customer_uid) n from public.orders o
        join public.dom_clientes c on c.uid = o.customer_uid and c.rider_id = v and c.confirmado and c.quitado_at is null
        join public.restaurants r on r.id = o.rest_id and r.aprobado
      where o.status = 'entregado' and o.mode = 'dom' and o.created_at > now() - interval '90 days'
        and not exists (select 1 from public.rest_riders rr where rr.rest_id = o.rest_id and rr.rider_id = v)
      group by o.rest_id having count(distinct o.customer_uid) >= 3 order by 2 desc limit 20) x), '[]'::jsonb),
    -- Dónde quieren pedir mis clientes (¡Pídelo!) y todavía no se puede. Sin nombre = está en la lista «Pronto» de la app.
    'quieren', coalesce((select jsonb_agg(jsonb_build_object('slug', x.slug, 'n', x.n, 'name', g.name, 'town', g.town, 'kind', g.kind) order by x.n desc, x.slug) from (
      select w.slug, count(*) n from public.pronto_votes w join public.dom_clientes c on c.uid = w.uid and c.rider_id = v and c.confirmado and c.quitado_at is null
      where not exists (select 1 from public.pronto_links l join public.restaurants r on r.id = l.rest_id and r.aprobado where l.slug = w.slug)
        and not exists (select 1 from public.pronto_suggest z where z.slug = w.slug and z.status = 'rechazado')
      group by w.slug order by 2 desc, 1 limit 30) x
      left join lateral (select z.name, z.town, z.kind from public.pronto_suggest z where z.slug = x.slug order by (z.status = 'aprobado') desc, z.id limit 1) g on true), '[]'::jsonb));
end $$;

-- Solo fotos subidas por él mismo a la carpeta pública.
create or replace function public.dom_foto_ok(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p, '') = '' or p ~ ('^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/fotos/' || auth.uid()::text || '/[A-Za-z0-9._-]+$')
$$;

create or replace function public.dom_guardar_pagina(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid := public.dom_yo(); v_b text[];
begin
  if v is null then raise exception 'no_rider'; end if;
  if not public.dom_foto_ok(p->>'foto') or not public.dom_foto_ok(p->>'portada') or not public.dom_foto_ok(p->>'tarjeta') then raise exception 'foto'; end if;
  if p ? 'color' and coalesce(p->>'color', '') !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'color'; end if;
  if jsonb_typeof(p->'barrios') = 'array' then
    select coalesce(array_agg(b), '{}') into v_b from (select left(btrim(public.pyi_clean(x)), 40) b from jsonb_array_elements_text(p->'barrios') x limit 12) q where b <> '';
  end if;
  perform pg_advisory_xact_lock(hashtext('dom_slug'));
  insert into public.dom_paginas (rider_id, slug) select v, public.dom_slug(rd.name) from public.riders rd where rd.id = v on conflict (rider_id) do nothing;
  update public.dom_paginas set
    diseno = coalesce(p->>'diseno', diseno), color = coalesce(p->>'color', color),
    lema = case when p ? 'lema' then left(btrim(public.pyi_clean(coalesce(p->>'lema', ''))), 60) else lema end,
    barrios = coalesce(v_b, barrios), foto = coalesce(p->>'foto', foto), portada = coalesce(p->>'portada', portada), tarjeta = coalesce(p->>'tarjeta', tarjeta),
    activa = coalesce((p->>'activa')::boolean, activa),
    hoy_dia = case when p ? 'hoy' then public.dom_hoy() else hoy_dia end,
    hoy_val = case when p ? 'hoy' then (p->>'hoy')::boolean else hoy_val end,
    municipio = case when length(btrim(coalesce(p->>'municipio', ''))) between 3 and 60 then btrim(public.pyi_clean(p->>'municipio')) else municipio end,
    compartida_at = case when p ? 'compartida' then coalesce(compartida_at, now()) else compartida_at end,
    updated_at = now()
  where rider_id = v;
  return public.dom_mi_pagina();
end $$;

-- Sube números: se guarda solo la huella. Máximo 500 por domiciliario.
create or replace function public.dom_contactos_subir(p_tels text[]) returns integer
language plpgsql security definer set search_path = public as $$
declare v uuid := public.dom_yo(); n int;
begin
  if v is null or not exists (select 1 from public.dom_paginas where rider_id = v) then raise exception 'no_page'; end if;
  perform pg_advisory_xact_lock(hashtext('dom_num:' || v::text));
  select count(*) into n from public.dom_contactos where rider_id = v;
  insert into public.dom_contactos (rider_id, huella)
    select v, public.dom_huella(t) from (
      select distinct right(regexp_replace(x, '\D', '', 'g'), 10) t from unnest(p_tels[1:1000]) x) q
    where t ~ '^3[0-9]{9}$' and t <> public.pyi_my_phone()
      and not exists (select 1 from public.dom_contactos k where k.rider_id = v and k.huella = public.dom_huella(t))
    limit greatest(500 - n, 0) on conflict do nothing;
  update public.dom_paginas set numeros_ok_at = now() where rider_id = v;
  select count(*) into n from public.dom_contactos where rider_id = v;
  return n;
end $$;

-- A los 6 meses se borra toda huella. El que ya se inscribió quedó en dom_clientes, así que no se pierde ningún cliente.
create or replace function public.dom_numeros_vencer() returns void
language sql security definer set search_path = public as $$ delete from public.dom_contactos where created_at < now() - interval '6 months' $$;

create or replace function public.dom_contactos_borrar() returns void
language sql security definer set search_path = public as $$ delete from public.dom_contactos where rider_id = public.dom_yo() $$;

create or replace function public.dom_pedir(p_rest text, p_msg text) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.dom_yo();
begin
  if v is null or not public.dom_visible(v) then raise exception 'no_page'; end if;
  if not exists (select 1 from public.restaurants where id = p_rest and aprobado) then raise exception 'no_restaurant'; end if;
  if exists (select 1 from public.rest_riders where rest_id = p_rest and rider_id = v) then return; end if;
  if (select count(*) from public.dom_solicitudes where rider_id = v and created_at > now() - interval '1 day') >= 10 then raise exception 'dom_max'; end if;
  -- Un «no» vale 30 días.
  insert into public.dom_solicitudes (rest_id, rider_id, mensaje) values (p_rest, v, left(btrim(public.pyi_clean(coalesce(p_msg, ''))), 200))
    on conflict (rest_id, rider_id) do update set mensaje = excluded.mensaje, estado = 'nueva', created_at = now()
    where dom_solicitudes.estado <> 'nueva' and dom_solicitudes.created_at < now() - interval '30 days';
end $$;

-- ---------- negocio ----------
-- Lo que ve el negocio de un domiciliario que se ofrece o que un cliente eligió.
create or replace function public.dom_ficha(p_rider uuid, p_rest text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', rd.id, 'nombre', rd.name, 'phone', rd.phone, 'vehiculo', rd.vehicle, 'barrio', rd.barrio, 'modalidad', rd.modalidad,
    'foto', p.foto, 'slug', p.slug,
    'trajo', (select count(*) from public.dom_clientes c where c.rider_id = rd.id and c.trajo),
    'aqui', (select count(distinct o.customer_uid) from public.orders o join public.dom_clientes c on c.uid = o.customer_uid and c.rider_id = rd.id and c.confirmado and c.quitado_at is null
      where o.rest_id = p_rest and o.status = 'entregado'),
    'negocios', (select count(*) from public.rest_riders rr where rr.rider_id = rd.id))
  from public.riders rd join public.dom_paginas p on p.rider_id = rd.id where rd.id = p_rider and p.activa and not p.bloqueada
$$;

create or replace function public.dom_interesados(p_rest text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(f.j || jsonb_build_object('mensaje', s.mensaje, 'at', s.created_at) order by s.created_at desc), '[]'::jsonb)
  from public.dom_solicitudes s cross join lateral (select public.dom_ficha(s.rider_id, s.rest_id) j) f
  where s.rest_id = p_rest and s.estado = 'nueva' and f.j is not null and s.rest_id in (select public.my_rest_ids())
$$;

-- Los que un cliente eligió en un pedido abierto y que el negocio todavía no tiene en su lista.
create or replace function public.dom_elegidos(p_rest text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(f.j), '[]'::jsonb)
  from (select distinct o.dom_elegido r from public.orders o where o.rest_id = p_rest and o.dom_elegido is not null
      and o.status in ('recibido', 'preparando', 'listo') and o.created_at > now() - interval '3 days'
      and not exists (select 1 from public.rest_riders rr where rr.rest_id = o.rest_id and rr.rider_id = o.dom_elegido)) x
  cross join lateral (select public.dom_ficha(x.r, p_rest) j) f
  where f.j is not null and p_rest in (select public.my_rest_ids())
$$;

-- El negocio agrega (o no) a quien se ofreció, o agrega a quien eligió su cliente en un pedido.
create or replace function public.dom_responder(p_rest text, p_rider uuid, p_si boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_rest not in (select public.my_rest_ids()) then raise exception 'no_permission'; end if;
  update public.dom_solicitudes set estado = case when p_si then 'si' else 'no' end where rest_id = p_rest and rider_id = p_rider and estado = 'nueva';
  if not found and not (p_si and public.dom_visible(p_rider) and exists (select 1 from public.orders where rest_id = p_rest and dom_elegido = p_rider
      and status in ('recibido', 'preparando', 'listo') and created_at > now() - interval '3 days')) then raise exception 'not_found'; end if;
  if p_si then insert into public.rest_riders (rest_id, rider_id) values (p_rest, p_rider) on conflict do nothing; end if;
end $$;

-- «Entregas»: igual que en 069, y además si el cliente lo eligió a él.
create or replace function public.dom_pedidos() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x.j order by x.t desc), '[]'::jsonb) from (
    select coalesce(o.sent_at, o.ready_at, o.created_at) t, jsonb_build_object('id', o.id, 'key', o.rider_key, 'status', o.status, 'rest', coalesce(r.short, r.name),
      'address', o.customer->>'address', 'name', split_part(btrim(o.customer->>'name'), ' ', 1), 'total', o.total, 'pay', o.pay,
      'ready_at', o.ready_at, 'picked_at', o.picked_at, 'delivered_at', o.delivered_at,
      'rider_ok', case when o.rider_ok_rider is not distinct from o.rider_id then o.rider_ok end, 'chat_dv', o.chat_dv,
      'elegido', coalesce(o.dom_elegido::text = o.rider_id, false)) j
    from public.orders o join public.restaurants r on r.id = o.rest_id
    where o.rider_id in (select rd.id::text from public.riders rd where rd.owner = auth.uid())
      and (o.status in ('preparando', 'listo', 'en_camino') or (o.status = 'entregado' and o.delivered_at > now() - interval '12 hours'))
    order by 1 desc limit 30) x
$$;

-- ---------- aviso al cliente cuando un negocio abre en la app ----------
-- Un nombre como lo escribe la app en «Pronto»: 'Donde Liz' -> 'donde-liz'.
create or replace function public.dom_nombre_slug(t text) returns text language sql immutable as $$
  select btrim(regexp_replace(translate(lower(coalesce(t, '')), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]+', '-', 'g'), '-')
$$;

-- A quién le falta el aviso. Negocio aprobado hace menos de 14 días, que ya sale en la app, y DESPUÉS de que el cliente guardó a su domiciliario.
-- Solo si lo pidió él, si su domiciliario ya lleva ahí, o si es el primer negocio del municipio. Máximo 1 al día y 2 por semana.
create or replace function public.dom_avisos_pend() returns table (uid uuid, rest_id text, negocio text, domi text, lleva boolean)
language sql stable security definer set search_path = public as $$
  with nuevos as (
    select r.id, coalesce(nullif(r.short, ''), r.name) nombre, r.town, r.aprobado_at,
      not exists (select 1 from public.restaurants o where o.id <> r.id and o.town = r.town and o.aprobado and coalesce(o.aprobado_at, '-infinity') <= r.aprobado_at) primero,
      array(select l.slug from public.pronto_links l where l.rest_id = r.id
        union select public.dom_nombre_slug(x) || case when r.town = 'Villanueva' then '' else '-' || public.dom_nombre_slug(r.town) end from unnest(array[r.name, r.short]) x where x <> '') slugs
    from public.restaurants r
    where r.aprobado and r.aprobado_at > now() - interval '14 days' and r.eliminar_at is null and r.town <> 'Zona de prueba'
      and (coalesce(r.n_platos, 0) >= 3 or (r.lat is not null and r.kind not in ('restaurante', 'comida_rapida', 'asadero', 'pizzeria', 'heladeria', 'panaderia', 'cafeteria', 'pasteleria', 'comida_tipica', 'comida_otra')))
  ), cand as (
    select c.uid, n.id, n.nombre, split_part(btrim(rd.name), ' ', 1) domi, rr.rider_id is not null lleva, c.ultima, n.aprobado_at,
      exists (select 1 from public.pronto_votes w where w.uid = c.uid and w.slug = any (n.slugs)) pidio, n.primero
    from nuevos n
    join public.dom_paginas p on p.municipio = n.town and p.activa and not p.bloqueada
    join public.dom_clientes c on c.rider_id = p.rider_id and c.confirmado and c.quitado_at is null and c.created_at < n.aprobado_at
    join public.riders rd on rd.id = p.rider_id
    left join public.rest_riders rr on rr.rest_id = n.id and rr.rider_id = p.rider_id
    where not exists (select 1 from public.dom_avisos a where a.uid = c.uid and (a.rest_id = n.id or a.at > now() - interval '20 hours'))
      and (select count(*) from public.dom_avisos a where a.uid = c.uid and a.at > now() - interval '7 days') < 2
      and (exists (select 1 from public.push_cli k where k.uid = c.uid) or exists (select 1 from public.push_native k where k.uid = c.uid and k.rest_id is null))
  )
  select distinct on (cand.uid) cand.uid, cand.id, cand.nombre, cand.domi, cand.lleva from cand
  where cand.lleva or cand.pidio or cand.primero
  order by cand.uid, cand.pidio desc, cand.lleva desc, cand.primero desc, cand.aprobado_at, cand.ultima desc nulls last
$$;

-- Los toma y los marca en un solo paso: dos llamadas seguidas no avisan dos veces. La llama la función avisos-domi.
create or replace function public.dom_avisos_tomar() returns table (uid uuid, rest_id text, negocio text, domi text, lleva boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform pg_advisory_xact_lock(hashtext('dom_avisos'));
  return query
    with p as materialized (select * from public.dom_avisos_pend() limit 300),
      m as (insert into public.dom_avisos (uid, rest_id) select p.uid, p.rest_id from p on conflict do nothing returning dom_avisos.uid)
    select p.* from p join m on m.uid = p.uid;
end $$;

-- ---------- permisos ----------
do $$ declare f text; begin
  foreach f in array array['dom_huella(text)', 'dom_yo()', 'dom_json(uuid)', 'dom_visible(uuid)', 'dom_slug(text)', 'dom_foto_ok(text)', 'dom_ficha(uuid, text)', 'dom_numeros_vencer()', 'dom_nombre_slug(text)', 'dom_avisos_pend()', 'dom_avisos_tomar()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['dom_agregar(text)', 'dom_quitar(uuid)', 'dom_mis()', 'place_order_dom(jsonb)', 'dom_mi_pagina()', 'dom_guardar_pagina(jsonb)',
      'dom_contactos_subir(text[])', 'dom_contactos_borrar()', 'dom_pedir(text, text)', 'dom_interesados(text)', 'dom_elegidos(text)', 'dom_responder(text, uuid, boolean)', 'dom_pedidos()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
revoke all on function public.dom_pagina(text), public.dom_publicas() from public;
grant execute on function public.dom_pagina(text), public.dom_publicas() to anon, authenticated;

select cron.unschedule('pyi-dom-numeros') where exists (select 1 from cron.job where jobname = 'pyi-dom-numeros');
select cron.schedule('pyi-dom-numeros', '41 4 * * *', 'select public.dom_numeros_vencer()');
-- Solo de 7 a. m. a 9 p. m. en Colombia (12 a 02 UTC), y solo llama si hay a quién avisarle.
select cron.unschedule('pyi-dom-avisos') where exists (select 1 from cron.job where jobname = 'pyi-dom-avisos');
select cron.schedule('pyi-dom-avisos', '*/5 0,1,12-23 * * *', $c$select net.http_post(url := 'https://wzhedbeefiudwafxrynh.supabase.co/functions/v1/avisos-domi',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 8000)
  where exists (select 1 from public.dom_avisos_pend())$c$);

commit;
