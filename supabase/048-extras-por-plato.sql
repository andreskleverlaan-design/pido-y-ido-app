-- 048 · Adicionales por plato (2026-12-15)
-- Antes los adicionales (queso extra, salsas…) iban sueltos en el pedido: con 3 perros el negocio no sabía cuál llevaba qué.
-- Ahora cada línea del pedido puede traer sus propios adicionales (x = ids de platos de la sección Adicionales) y una nota (n, máx. 120).
-- El precio lo sigue calculando el servidor. La línea guarda: name (todo en un texto, para pantallas viejas),
-- b (plato + opciones), x ([{id, n, p}]) y n (nota). Pedidos de la app vieja (sin x ni n) funcionan igual que antes.
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = 'public' as $$
declare
  r public.restaurants;
  it jsonb; d jsonb; v_opts jsonb; v_sel jsonb; ch jsonb;
  e jsonb; xid jsonb; v_x jsonb; v_xo jsonb; v_xn text; v_note text; v_base text;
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
  if r.kind not in ('restaurante', 'polleria', 'comida_rapida', 'asadero', 'pizzeria', 'heladeria', 'panaderia', 'cafeteria') then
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
      v_base := (d->>'name') || case when v_names <> '' then ' (' || v_names || ')' else '' end;
      -- Adicionales de ESTE plato (máx. 20). Cada uno es un plato del menú sin opciones; su precio se suma a la línea.
      v_x := case when jsonb_typeof(it->'x') = 'array' then it->'x' else '[]'::jsonb end;
      if jsonb_array_length(v_x) > 20 then raise exception 'opts'; end if;
      v_xo := '[]'::jsonb; v_xn := '';
      for xid in select * from jsonb_array_elements(v_x) loop
        e := null;
        select x into e from jsonb_array_elements(r.dishes) x where x->>'id' = xid #>> '{}' limit 1;
        if e is null then raise exception 'dish_gone'; end if;
        if coalesce(e->>'agotado', '') = v_today then raise exception 'dish_off'; end if;
        if jsonb_typeof(e->'opts') = 'array' and jsonb_array_length(e->'opts') > 0 then raise exception 'opts'; end if;
        v_price := v_price + greatest(coalesce((e->>'price')::integer, 0), 0);
        v_xo := v_xo || jsonb_build_array(jsonb_build_object('id', e->>'id', 'n', e->>'name', 'p', greatest(coalesce((e->>'price')::integer, 0), 0)));
        v_xn := v_xn || ' + ' || coalesce(e->>'name', '');
      end loop;
      v_note := left(btrim(regexp_replace(coalesce(it->>'n', ''), '\s+', ' ', 'g')), 120);
      if jsonb_array_length(v_xo) = 0 and v_note = '' then
        lines := lines || jsonb_build_array(jsonb_build_object('id', d->>'id', 'name', v_base, 'price', v_price, 'qty', q, 'o', v_sel));
      else
        lines := lines || jsonb_build_array(jsonb_build_object('id', d->>'id',
          'name', v_base || v_xn || case when v_note <> '' then ' · ' || v_note else '' end,
          'b', v_base, 'x', v_xo, 'n', v_note,
          'price', v_price, 'qty', q, 'o', v_sel));
      end if;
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
