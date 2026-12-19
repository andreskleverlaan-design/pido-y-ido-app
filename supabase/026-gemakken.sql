-- 026-gemakken.sql · Lo que las apps grandes tienen y Pido y Ido todavía no (2026-12-09)
-- Negocio:  «Agotado hoy» por plato, «Estoy lleno» (más tiempo o pausa), días cerrados (festivos),
--           domicilio por barrio, una promoción propia (con o sin código), reseñas con respuesta,
--           cifras (platos más pedidos, horas, clientes que vuelven), empleados con su propia clave,
--           «Mándanos la foto de tu carta», avisos push con la app cerrada.
-- Cliente:  opciones obligatorias por plato («Elige tu bebida»), código de promoción, barrio, reseña escrita.
-- Domiciliario: «Mis domicilios de hoy».
-- Todo es nuevo o amplía funciones que ya existían; no borra datos.

-- ---------- 1. Columnas nuevas ----------
alter table public.restaurants
  add column if not exists pausa_hasta timestamptz,
  add column if not exists extra_min integer not null default 0,
  add column if not exists extra_hasta timestamptz,
  add column if not exists cerrado_dias text[] not null default '{}',
  add column if not exists zonas jsonb not null default '[]'::jsonb,
  add column if not exists promo jsonb,
  add column if not exists menu_fotos text[] not null default '{}',
  add column if not exists menu_fotos_at timestamptz;

alter table public.orders
  add column if not exists promo_desc integer not null default 0,
  add column if not exists promo_txt text,
  add column if not exists zona text,
  add column if not exists review text,
  add column if not exists review_reply text,
  add column if not exists reply_at timestamptz,
  add column if not exists push_at timestamptz;

-- ---------- 2. Limpiar el texto nuevo (igual que 025) ----------
create or replace function public.zz_clean_restaurants() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.id !~ '^[a-z0-9_-]{1,80}$' then raise exception 'bad_id'; end if;
  new.name := public.pyi_clean(new.name); new.short := public.pyi_clean(new.short); new.sub := public.pyi_clean(new.sub);
  new.img := public.pyi_clean(new.img); new.logo := public.pyi_clean(new.logo); new.cats := public.pyi_clean_arr(new.cats);
  new.eta := public.pyi_clean(new.eta); new.pickup := public.pyi_clean(new.pickup); new.address := public.pyi_clean(new.address);
  new.kind := public.pyi_clean(new.kind); new.town := public.pyi_clean(new.town);
  new.abre := public.pyi_clean(new.abre); new.cierra := public.pyi_clean(new.cierra);
  new.dishes := public.pyi_clean_json(new.dishes); new.horario := public.pyi_clean_json(new.horario);
  new.zonas := coalesce(public.pyi_clean_json(new.zonas), '[]'::jsonb); new.promo := public.pyi_clean_json(new.promo);
  new.cerrado_dias := coalesce(public.pyi_clean_arr(new.cerrado_dias), '{}'::text[]);
  new.menu_fotos := coalesce(public.pyi_clean_arr(new.menu_fotos), '{}'::text[]);
  new.extra_min := least(greatest(coalesce(new.extra_min, 0), 0), 120);
  return new;
end $$;

create or replace function public.zz_clean_orders() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.customer := public.pyi_clean_json(new.customer); new.items := public.pyi_clean_json(new.items);
  new.rider := public.pyi_clean_json(new.rider); new.note := public.pyi_clean(new.note);
  new.wish := public.pyi_clean(new.wish); new.wish_img := public.pyi_clean(new.wish_img);
  new.reject_reason := public.pyi_clean(new.reject_reason); new.issue_note := public.pyi_clean(new.issue_note);
  new.tags := public.pyi_clean_arr(new.tags); new.rider_id := public.pyi_clean(new.rider_id); new.ref_slug := public.pyi_clean(new.ref_slug);
  new.promo_txt := public.pyi_clean(new.promo_txt); new.zona := public.pyi_clean(new.zona);
  new.review := public.pyi_clean(new.review); new.review_reply := public.pyi_clean(new.review_reply);
  return new;
end $$;

-- El negocio no puede cambiar a mano la reseña, la promoción ni el barrio de un pedido (solo con las funciones de abajo).
create or replace function public.orders_guard() returns trigger
language plpgsql set search_path = 'public' as $$
declare n int;
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.restaurants where id = new.rest_id and aprobado) then raise exception 'not_approved'; end if;
    if new.customer_uid is not null then
      select count(*) into n from public.orders where customer_uid = new.customer_uid
        and status in ('recibido', 'preparando', 'listo', 'en_camino') and created_at > now() - interval '12 hours';
      if n >= 3 then raise exception 'too_many_open'; end if;
      select count(*) into n from public.orders where customer_uid = new.customer_uid and created_at > now() - interval '1 hour';
      if n >= 6 then raise exception 'too_many'; end if;
      if not exists (select 1 from public.orders where customer_uid = new.customer_uid and status = 'entregado') then
        select count(*) into n from public.orders o where o.rest_id = new.rest_id and o.status = 'recibido'
          and o.created_at > now() - interval '30 minutes'
          and not exists (select 1 from public.orders d where d.customer_uid = o.customer_uid and d.status = 'entregado');
        if n >= 8 then raise exception 'rest_busy'; end if;
      end if;
    end if;
    return new;
  end if;
  if current_user in ('anon', 'authenticated') then
    if new.status is distinct from old.status and old.status in ('entregado', 'rechazado', 'cancelado', 'no_entregado', 'sin_respuesta') then
      raise exception 'order_closed';
    end if;
    new.review := old.review; new.review_reply := old.review_reply; new.reply_at := old.reply_at;
    new.promo_desc := old.promo_desc; new.promo_txt := old.promo_txt; new.zona := old.zona;
  end if;
  return new;
end $$;

-- ---------- 3. Empleados (cada uno con su número y clave; ven y manejan los pedidos, no el menú ni la plata) ----------
create table if not exists public.rest_staff (
  rest_id text not null references public.restaurants(id) on delete cascade,
  uid uuid not null references auth.users(id) on delete cascade,
  name text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now(),
  primary key (rest_id, uid)
);
create unique index if not exists rest_staff_uid on public.rest_staff(uid);
alter table public.rest_staff enable row level security;
create policy "rest_staff: dueño y empleado ven" on public.rest_staff for select
  using (uid = auth.uid() or rest_id in (select id from public.restaurants where owner = auth.uid()));
grant select on public.rest_staff to authenticated;

create table if not exists public.rest_invites (
  code text primary key,
  rest_id text not null references public.restaurants(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '2 days'
);
alter table public.rest_invites enable row level security;

-- Dueño o empleado: los pedidos, domiciliarios y contacto funcionan igual para los dos.
create or replace function public.my_rest_ids() returns setof text
language sql stable security definer set search_path = 'public' as $$
  select id from public.restaurants where owner = auth.uid()
  union
  select rest_id from public.rest_staff where uid = auth.uid()
$$;

create or replace function public.my_rest_role() returns jsonb
language sql stable security definer set search_path = 'public' as $$
  select coalesce(
    (select jsonb_build_object('rest_id', id, 'role', 'owner') from public.restaurants where owner = auth.uid() order by created_at limit 1),
    (select jsonb_build_object('rest_id', rest_id, 'role', 'staff', 'name', name) from public.rest_staff where uid = auth.uid() limit 1))
$$;

create or replace function public.staff_invite() returns text
language plpgsql security definer set search_path = 'public' as $$
declare v_rest text; v_code text;
begin
  select id into v_rest from public.restaurants where owner = auth.uid() order by created_at limit 1;
  if v_rest is null then raise exception 'no_owner'; end if;
  delete from public.rest_invites where rest_id = v_rest or expires_at < now();
  v_code := lpad((floor(random() * 900000) + 100000)::integer::text, 6, '0');
  insert into public.rest_invites (code, rest_id) values (v_code, v_rest);
  return v_code;
end $$;

create or replace function public.staff_join(p_code text, p_name text, p_phone text) returns text
language plpgsql security definer set search_path = 'public' as $$
declare v_rest text;
begin
  if auth.uid() is null or not public.is_full_user() then raise exception 'no_session'; end if;
  select rest_id into v_rest from public.rest_invites where code = btrim(coalesce(p_code, '')) and expires_at > now();
  if v_rest is null then return 'codigo'; end if;
  if exists (select 1 from public.restaurants where owner = auth.uid()) then return 'es_dueno'; end if;
  if exists (select 1 from public.rest_staff where uid = auth.uid()) then return 'ya'; end if;
  insert into public.rest_staff (rest_id, uid, name, phone)
    values (v_rest, auth.uid(), left(public.pyi_clean(btrim(coalesce(p_name, ''))), 60), left(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 15));
  delete from public.rest_invites where code = btrim(p_code);
  return v_rest;
end $$;

create or replace function public.staff_remove(p_uid uuid) returns text
language sql security definer set search_path = 'public' as $$
  with d as (delete from public.rest_staff s where s.uid = p_uid
    and (s.uid = auth.uid() or s.rest_id in (select id from public.restaurants where owner = auth.uid())) returning 1)
  select case when exists (select 1 from d) then 'ok' else 'no' end
$$;

-- ---------- 4. Cambios rápidos del día (dueño o empleado) ----------
-- p: {open: bool} | {pausa_min: 0..240} | {extra_min: 0..60} | {agotado: '<id plato>', on: bool}
create or replace function public.rest_estado(p jsonb) returns text
language plpgsql security definer set search_path = 'public' as $$
declare v_rest text; v_today text := ((now() at time zone 'America/Bogota')::date)::text; m int;
begin
  select x into v_rest from public.my_rest_ids() x limit 1;
  if v_rest is null then return 'no'; end if;
  if p ? 'open' then update public.restaurants set open = coalesce((p->>'open')::boolean, false), pausa_hasta = null where id = v_rest; end if;
  if p ? 'pausa_min' then
    m := least(greatest(coalesce((p->>'pausa_min')::int, 0), 0), 240);
    update public.restaurants set pausa_hasta = case when m = 0 then null else now() + make_interval(mins => m) end where id = v_rest;
  end if;
  if p ? 'extra_min' then
    m := least(greatest(coalesce((p->>'extra_min')::int, 0), 0), 60);
    update public.restaurants set extra_min = m, extra_hasta = case when m = 0 then null else now() + interval '3 hours' end where id = v_rest;
  end if;
  if p ? 'agotado' then
    update public.restaurants set dishes = (
      select coalesce(jsonb_agg(case when d->>'id' = p->>'agotado'
        then case when coalesce((p->>'on')::boolean, true) then d || jsonb_build_object('agotado', v_today) else d - 'agotado' end
        else d end order by i), '[]'::jsonb)
      from jsonb_array_elements(dishes) with ordinality x(d, i))
    where id = v_rest;
  end if;
  return 'ok';
end $$;

-- ---------- 5. Abierto: también pausa («Estoy lleno») y días cerrados ----------
create or replace function public.rest_abierto(r public.restaurants) returns boolean
language sql stable set search_path = 'public' as $$
  select r.open
    and (r.pausa_hasta is null or r.pausa_hasta <= now())
    and not (((now() at time zone 'America/Bogota')::date)::text = any(coalesce(r.cerrado_dias, '{}')))
    and (r.horario is null or coalesce((
      select ((now() at time zone 'America/Bogota')::time >= (d->>0)::time and (now() at time zone 'America/Bogota')::time < (d->>1)::time)
      from (select public.rest_dia(r, extract(dow from (now() at time zone 'America/Bogota'))::integer) as d) z
      where d is not null), false))
$$;

create or replace function public.rest_en_horario(r public.restaurants, t timestamptz) returns boolean
language sql stable set search_path = 'public' as $$
  with x as (select (t at time zone 'America/Bogota') as l)
  select not ((x.l::date)::text = any(coalesce(r.cerrado_dias, '{}'))) and coalesce((
    select (x.l::time >= (d->>0)::time and x.l::time <= (d->>1)::time)
    from lateral (select public.rest_dia(r, extract(dow from x.l)::integer) as d) z
    where d is not null), false)
  from x
$$;

-- ---------- 6. Pedido: agotado, opciones obligatorias, barrio y promoción ----------
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = 'public' as $$
declare
  r public.restaurants;
  it jsonb; d jsonb; v_opts jsonb; v_sel jsonb; ch jsonb;
  lines jsonb := '[]'::jsonb;
  sub integer := 0; v_fee integer; v_total integer; q integer; v_disc integer := 0; v_promo integer := 0;
  v_price integer; v_names text; k integer; ci integer; v_zf integer; v_zona text; v_ptxt text;
  v_mode text := coalesce(p->>'mode', 'dom');
  v_pay text := coalesce(p->>'pay', 'ef');
  v_cash integer;
  v_wish text; v_img text;
  v_id bigint; v_pin text; v_rw jsonb;
  v_when timestamptz;
  v_today text := ((now() at time zone 'America/Bogota')::date)::text;
begin
  if auth.uid() is null then raise exception 'no_session'; end if;
  select * into r from public.restaurants where id = p->>'rest_id';
  if not found then raise exception 'no_restaurant'; end if;
  v_when := nullif(p->>'scheduled_for', '')::timestamptz;
  if v_when is not null then
    if v_when < now() + interval '40 minutes' then raise exception 'too_soon'; end if;
    if v_when > now() + interval '2 days' then raise exception 'too_late'; end if;
    if not public.rest_en_horario(r, v_when) then raise exception 'out_of_hours'; end if;
  elsif not public.rest_abierto(r) then
    if r.open and r.pausa_hasta is not null and r.pausa_hasta > now() then raise exception 'paused'; end if;
    raise exception 'closed';
  end if;
  if v_mode = 'dom' then
    if coalesce(jsonb_typeof(p->'geo'), '') <> 'object' or (p->'geo'->>'lat') is null or (p->'geo'->>'lng') is null then raise exception 'no_geo'; end if;
    if r.lat is not null and r.lng is not null
      and public.km_between(r.lat, r.lng, (p->'geo'->>'lat')::float8, (p->'geo'->>'lng')::float8) > r.radius_km then
      raise exception 'too_far';
    end if;
  end if;
  if r.kind not in ('restaurante', 'polleria') then
    v_wish := left(btrim(coalesce(p->>'wish', '')), 1000);
    v_img := nullif(left(coalesce(p->>'wish_img', ''), 200), '');
    if v_img is not null and split_part(v_img, '/', 1) <> auth.uid()::text then v_img := null; end if;
    if length(v_wish) < 2 and v_img is null then raise exception 'empty'; end if;
    if v_wish = '' then v_wish := '(Ver la foto)'; end if;
  else
    for it in select * from jsonb_array_elements(coalesce(p->'items', '[]'::jsonb)) loop
      q := least(greatest(coalesce((it->>'qty')::integer, 0), 0), 50);
      if q = 0 then continue; end if;
      d := null;
      select x into d from jsonb_array_elements(r.dishes) x where x->>'id' = it->>'id' limit 1;
      if d is null then raise exception 'dish_gone'; end if;
      if coalesce(d->>'agotado', '') = v_today then raise exception 'dish_off'; end if;
      v_price := (d->>'price')::integer; v_names := '';
      v_opts := case when jsonb_typeof(d->'opts') = 'array' then d->'opts' else '[]'::jsonb end;
      v_sel := case when jsonb_typeof(it->'o') = 'array' then it->'o' else '[]'::jsonb end;
      if jsonb_array_length(v_opts) > 0 then
        if jsonb_array_length(v_sel) <> jsonb_array_length(v_opts) then raise exception 'opts'; end if;
        for k in 0 .. jsonb_array_length(v_opts) - 1 loop
          ci := (v_sel->>k)::integer;
          ch := v_opts->k->'ch'->ci;
          if ci is null or ci < 0 or ch is null or jsonb_typeof(ch) <> 'object' then raise exception 'opts'; end if;
          v_price := v_price + greatest(coalesce((ch->>'p')::integer, 0), 0);
          v_names := v_names || case when k > 0 then ', ' else '' end || coalesce(ch->>'n', '');
        end loop;
      else
        v_sel := '[]'::jsonb;
      end if;
      lines := lines || jsonb_build_array(jsonb_build_object('id', d->>'id',
        'name', (d->>'name') || case when v_names <> '' then ' (' || v_names || ')' else '' end,
        'price', v_price, 'qty', q, 'o', v_sel));
      sub := sub + v_price * q;
    end loop;
    if jsonb_array_length(lines) = 0 then raise exception 'empty'; end if;
    if sub < r.min then raise exception 'below_min'; end if;
    v_rw := public.reward_state(auth.uid());
    if (v_rw->>'ready')::boolean and sub >= (v_rw->>'min')::integer then v_disc := (v_rw->>'amount')::integer; end if;
  end if;
  v_fee := case when v_mode = 'dom' then r.fee else 0 end;
  -- Domicilio por barrio: si el negocio tiene barrios con otro precio y el cliente eligió uno.
  if v_mode = 'dom' and jsonb_typeof(r.zonas) = 'array' and jsonb_array_length(r.zonas) > 0 and coalesce(p->>'zona', '') <> '' then
    select greatest(coalesce((z->>'fee')::integer, 0), 0) into v_zf from jsonb_array_elements(r.zonas) z where z->>'n' = p->>'zona' limit 1;
    if v_zf is null then raise exception 'zona'; end if;
    v_fee := v_zf; v_zona := left(p->>'zona', 60);
  end if;
  -- Promoción del negocio (la paga el negocio, no Pido y Ido).
  if v_wish is null and jsonb_typeof(r.promo) = 'object' and coalesce(r.promo->>'tipo', '') in ('pct', 'monto', 'envio')
     and (coalesce(r.promo->>'hasta', '') = '' or r.promo->>'hasta' >= v_today)
     and sub >= coalesce((r.promo->>'min')::integer, 0)
     and (coalesce(r.promo->>'codigo', '') = '' or upper(btrim(coalesce(p->>'codigo', ''))) = upper(btrim(r.promo->>'codigo'))) then
    v_promo := case r.promo->>'tipo'
      when 'pct' then round(sub * least(greatest(coalesce((r.promo->>'valor')::integer, 0), 0), 90) / 100.0)::integer
      when 'monto' then least(greatest(coalesce((r.promo->>'valor')::integer, 0), 0), sub)
      else v_fee end;
    v_ptxt := case r.promo->>'tipo'
      when 'pct' then (r.promo->>'valor') || '% menos'
      when 'monto' then 'Descuento del negocio'
      else 'Domicilio gratis' end
      || case when coalesce(r.promo->>'codigo', '') <> '' then ' · código ' || upper(btrim(r.promo->>'codigo')) else '' end;
    if v_promo <= 0 then v_promo := 0; v_ptxt := null; end if;
  end if;
  v_total := greatest(sub + v_fee - v_disc - v_promo, 0);
  v_cash := case when v_pay <> 'ef' then 0
    when v_wish is not null then greatest(coalesce((p->>'cash_given')::integer, 0), 0)
    else greatest(coalesce((p->>'cash_given')::integer, v_total), v_total) end;
  insert into public.orders (rest_id, customer_uid, customer, items, subtotal, fee, total, discount, promo_desc, promo_txt, zona, mode, note, pay, cash_given, geo, ref_slug, wish, wish_img, scheduled_for)
  values (r.id, auth.uid(),
    jsonb_build_object('name', left(coalesce(p->'customer'->>'name', ''), 80), 'phone', left(coalesce(p->'customer'->>'phone', ''), 15),
      'address', left(coalesce(p->'customer'->>'address', ''), 300), 'wa', coalesce((p->'customer'->>'wa')::boolean, false)),
    lines, sub, v_fee, v_total, v_disc, v_promo, v_ptxt, v_zona, v_mode, left(coalesce(p->>'note', ''), 300), v_pay, v_cash,
    case when jsonb_typeof(p->'geo') = 'object' then p->'geo' else null end,
    nullif(left(coalesce(p->>'ref_slug', ''), 40), ''), v_wish, v_img, v_when)
  returning id into v_id;
  v_pin := lpad((floor(random() * 9000) + 1000)::integer::text, 4, '0');
  insert into public.order_pins (order_id, pin) values (v_id, v_pin);
  return jsonb_build_object('id', v_id, 'pin', v_pin, 'discount', v_disc, 'promo', v_promo, 'fee', v_fee, 'total', v_total);
end $$;

-- ---------- 7. Reseñas escritas y respuesta del negocio ----------
-- Nueva función con comentario (rate_order de antes sigue igual para celulares con la app vieja).
create or replace function public.rate_order_txt(p_id bigint, p_stars integer, p_tags text[], p_text text) returns text
language plpgsql security definer set search_path = 'public' as $$
declare v_rest text;
begin
  if p_stars < 1 or p_stars > 5 then return 'no'; end if;
  update public.orders set rating = p_stars, tags = p_tags, review = nullif(left(btrim(coalesce(p_text, '')), 400), '')
  where id = p_id and customer_uid = auth.uid() and status = 'entregado' and rating is null
  returning rest_id into v_rest;
  if v_rest is null then return 'no'; end if;
  update public.restaurants set rating_sum = rating_sum + p_stars, rating_count = rating_count + 1 where id = v_rest;
  return 'ok';
end $$;

create or replace function public.rest_reply(p_id bigint, p_text text) returns text
language plpgsql security definer set search_path = 'public' as $$
begin
  update public.orders set review_reply = nullif(left(btrim(coalesce(p_text, '')), 400), ''), reply_at = now()
  where id = p_id and rest_id in (select public.my_rest_ids()) and rating is not null;
  return case when found then 'ok' else 'no' end;
end $$;

-- Lo que ven todos en la página del negocio: estrellas, texto, respuesta y solo el primer nombre.
create or replace function public.rest_reviews(p_rest text) returns table(id bigint, stars integer, review text, reply text, at timestamptz, nombre text, tags text[])
language sql stable security definer set search_path = 'public' as $$
  select o.id, o.rating, o.review, o.review_reply, o.delivered_at,
    nullif(split_part(btrim(coalesce(o.customer->>'name', '')), ' ', 1), ''), o.tags
  from public.orders o
  where o.rest_id = p_rest and o.rating is not null
    and exists (select 1 from public.restaurants r where r.id = p_rest and (r.aprobado or r.owner = auth.uid()))
  order by (o.review is not null) desc, o.delivered_at desc nulls last
  limit 40
$$;

-- ---------- 8. Cifras del negocio (últimos N días) ----------
create or replace function public.rest_cifras(p_dias integer default 30) returns jsonb
language plpgsql stable security definer set search_path = 'public' as $$
declare v_rest text; v_from timestamptz;
begin
  select x into v_rest from public.my_rest_ids() x limit 1;
  if v_rest is null then raise exception 'no_rest'; end if;
  v_from := now() - make_interval(days => least(greatest(coalesce(p_dias, 30), 1), 365));
  return jsonb_build_object(
    'dias', least(greatest(coalesce(p_dias, 30), 1), 365),
    'pedidos', (select count(*) from public.orders where rest_id = v_rest and status = 'entregado' and created_at >= v_from),
    'ventas', (select coalesce(sum(subtotal), 0) from public.orders where rest_id = v_rest and status = 'entregado' and created_at >= v_from),
    'platos', coalesce((select jsonb_agg(t order by t.n desc) from (
        select i->>'id' as id, max(regexp_replace(i->>'name', ' \(.*\)$', '')) as name, sum((i->>'qty')::int) as n, sum((i->>'qty')::int * (i->>'price')::int) as monto
        from public.orders o, jsonb_array_elements(o.items) i
        where o.rest_id = v_rest and o.status = 'entregado' and o.created_at >= v_from
        group by i->>'id' order by 3 desc limit 8) t), '[]'::jsonb),
    'horas', coalesce((select jsonb_object_agg(h, n) from (
        select extract(hour from created_at at time zone 'America/Bogota')::int as h, count(*) as n
        from public.orders where rest_id = v_rest and status = 'entregado' and created_at >= v_from group by 1) t), '{}'::jsonb),
    'dias_semana', coalesce((select jsonb_object_agg(dw, n) from (
        select extract(dow from created_at at time zone 'America/Bogota')::int as dw, count(*) as n
        from public.orders where rest_id = v_rest and status = 'entregado' and created_at >= v_from group by 1) t), '{}'::jsonb),
    'clientes', (select count(distinct customer_uid) from public.orders where rest_id = v_rest and status = 'entregado' and created_at >= v_from),
    'vuelven', (select count(*) from (select customer_uid from public.orders where rest_id = v_rest and status = 'entregado' and created_at >= v_from
        group by customer_uid having count(*) > 1) t),
    'estrellas', (select round(avg(rating)::numeric, 1) from public.orders where rest_id = v_rest and rating is not null and created_at >= v_from),
    'rechazados', (select count(*) from public.orders where rest_id = v_rest and status in ('rechazado', 'sin_respuesta') and created_at >= v_from)
  );
end $$;

-- ---------- 9. Domiciliario: «Mis domicilios de hoy» (solo un listado para él; Pido y Ido no le paga ni lo califica) ----------
create or replace function public.rider_hoy() returns table(id bigint, rest_name text, status text, total integer, fee integer, pay text, cash_given integer, barrio text, at timestamptz, delivered_at timestamptz)
language sql stable security definer set search_path = 'public' as $$
  select o.id, coalesce(r.short, r.name), o.status, o.total, o.fee, o.pay, o.cash_given,
    coalesce(nullif(o.zona, ''), split_part(coalesce(o.customer->>'address', ''), ',', 1)), coalesce(o.sent_at, o.created_at), o.delivered_at
  from public.orders o
  join public.restaurants r on r.id = o.rest_id
  where o.rider_id in (select rd.id::text from public.riders rd where rd.owner = auth.uid())
    and (o.created_at at time zone 'America/Bogota')::date = (now() at time zone 'America/Bogota')::date
    and o.status in ('en_camino', 'entregado', 'listo', 'preparando')
  order by o.created_at desc
$$;

-- ---------- 10. «Mándanos la foto de tu carta»: Pido y Ido arma el menú desde #/admin ----------
create or replace function public.admin_menus(p_key text) returns jsonb
language plpgsql stable security definer set search_path = 'public' as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'town', r.town, 'fotos', r.menu_fotos, 'at', r.menu_fotos_at,
      'dishes', jsonb_array_length(coalesce(r.dishes, '[]'::jsonb))) order by r.menu_fotos_at)
    from public.restaurants r where cardinality(r.menu_fotos) > 0), '[]'::jsonb);
end $$;

create or replace function public.admin_menu_add(p_key text, p_id text, p_dishes jsonb, p_done boolean default true) returns integer
language plpgsql security definer set search_path = 'public' as $$
declare n integer;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if jsonb_typeof(p_dishes) <> 'array' then raise exception 'bad'; end if;
  update public.restaurants set dishes = coalesce(dishes, '[]'::jsonb) || p_dishes,
    menu_fotos = case when p_done then '{}'::text[] else menu_fotos end
  where id = p_id;
  get diagnostics n = row_count;
  return case when n = 0 then 0 else jsonb_array_length(p_dishes) end;
end $$;

-- ---------- 11. Avisos push (la app del negocio cerrada) ----------
create table if not exists public.push_subs (
  endpoint text primary key,
  rest_id text not null references public.restaurants(id) on delete cascade,
  uid uuid not null default auth.uid(),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;

create or replace function public.push_save(p_sub jsonb) returns text
language plpgsql security definer set search_path = 'public' as $$
declare v_rest text;
begin
  select x into v_rest from public.my_rest_ids() x limit 1;
  if v_rest is null then return 'no'; end if;
  if coalesce(p_sub->>'endpoint', '') !~ '^https://' or coalesce(p_sub->'keys'->>'p256dh', '') = '' or coalesce(p_sub->'keys'->>'auth', '') = '' then return 'bad'; end if;
  insert into public.push_subs (endpoint, rest_id, uid, p256dh, auth)
  values (left(p_sub->>'endpoint', 600), v_rest, auth.uid(), left(p_sub->'keys'->>'p256dh', 200), left(p_sub->'keys'->>'auth', 100))
  on conflict (endpoint) do update set rest_id = excluded.rest_id, uid = excluded.uid, p256dh = excluded.p256dh, auth = excluded.auth;
  return 'ok';
end $$;

create or replace function public.push_off(p_endpoint text) returns text
language sql security definer set search_path = 'public' as $$
  delete from public.push_subs where endpoint = p_endpoint and uid = auth.uid();
  select 'ok'::text
$$;

grant execute on function public.my_rest_role(), public.staff_invite(), public.staff_join(text, text, text), public.staff_remove(uuid),
  public.rest_estado(jsonb), public.rate_order_txt(bigint, integer, text[], text), public.rest_reply(bigint, text), public.rest_reviews(text),
  public.rest_cifras(integer), public.rider_hoy(), public.admin_menus(text), public.admin_menu_add(text, text, jsonb, boolean),
  public.push_save(jsonb), public.push_off(text) to anon, authenticated;
