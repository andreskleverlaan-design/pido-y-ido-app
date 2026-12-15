-- 049-agregar.sql · El cliente agrega algo a un pedido que ya hizo (15 dic 2026)
-- Mientras el pedido está Recibido o Preparando, el cliente puede agregar platos (máx. 3 veces por pedido).
-- · Recibido (el negocio aún no lo aceptó): se suma de una vez; el negocio lo ve dentro del mismo pedido.
-- · Preparando: queda «pendiente» hasta que el negocio toque Aceptar o No se puede (puede que ya esté cocinando).
-- Al aceptar se suman las líneas (marcadas con add = 1, 2, 3), el subtotal (base de la comisión), el total y el efectivo.
-- Si el cliente ya había transferido por Nequi/Daviplata, pago_extra = lo que falta transferir y el paso de pago se abre otra vez.
-- El empaque (050-empaque.sql, si existe) se mantiene en el total; no entra en la base de la comisión.
-- Si el pedido sale (en camino) con algo pendiente, se rechaza solo.

alter table public.orders add column if not exists agregar jsonb;                        -- pendiente: {n, lines, sub, cash, at}
alter table public.orders add column if not exists agregados jsonb not null default '[]'; -- historial: [{n, sub, estado: ok|no, motivo, at}]
alter table public.orders add column if not exists pago_extra integer not null default 0;

-- Precio de líneas calculado por el servidor (igual que place_order, con adicionales por plato x / nota n de 048).
create or replace function public.pedido_lineas(r public.restaurants, p_items jsonb, p_add integer)
returns jsonb language plpgsql stable set search_path = 'public' as $$
declare
  it jsonb; d jsonb; e jsonb; xid jsonb; v_opts jsonb; v_sel jsonb; ch jsonb; v_x jsonb; v_xo jsonb;
  v_xn text; v_note text; v_base text; v_names text; v_line jsonb;
  lines jsonb := '[]'::jsonb; sub integer := 0; q integer; v_price integer; k integer; ci integer;
  v_today text := ((now() at time zone 'America/Bogota')::date)::text;
begin
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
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
      v_line := jsonb_build_object('id', d->>'id', 'name', v_base, 'price', v_price, 'qty', q, 'o', v_sel);
    else
      v_line := jsonb_build_object('id', d->>'id', 'name', v_base || v_xn || case when v_note <> '' then ' · ' || v_note else '' end,
        'b', v_base, 'x', v_xo, 'n', v_note, 'price', v_price, 'qty', q, 'o', v_sel);
    end if;
    lines := lines || jsonb_build_array(v_line || jsonb_build_object('add', p_add));
    sub := sub + v_price * q;
  end loop;
  if jsonb_array_length(lines) = 0 then raise exception 'empty'; end if;
  return jsonb_build_object('lines', lines, 'sub', sub);
end $$;
revoke all on function public.pedido_lineas(public.restaurants, jsonb, integer) from public, anon, authenticated;

-- Sumar lo agregado al pedido (lo usan add_to_order y rest_agregar).
create or replace function public.pedido_sumar(p_id bigint, p_lines jsonb, p_sub integer, p_cash integer)
returns void language plpgsql set search_path = 'public' as $$
declare o public.orders; v_total integer; v_pagado boolean;
begin
  select * into o from public.orders where id = p_id for update;
  v_total := greatest(o.subtotal + p_sub + o.fee + coalesce((to_jsonb(o)->>'empaque')::integer, 0) - coalesce(o.discount, 0) - coalesce(o.promo_desc, 0), 0);
  v_pagado := o.pay <> 'ef' and (o.paid_claim_at is not null or o.pay_ok is true);
  update public.orders set
    items = coalesce(items, '[]'::jsonb) || p_lines,
    subtotal = subtotal + p_sub,
    total = v_total,
    cash_given = case when pay = 'ef' then greatest(coalesce(p_cash, 0), v_total) else cash_given end,
    pago_extra = case when v_pagado then pago_extra + (v_total - o.total) else pago_extra end,
    paid_claim_at = case when v_pagado then null else paid_claim_at end,
    pay_ok = case when v_pagado then null else pay_ok end,
    pay_ok_at = case when v_pagado then null else pay_ok_at end
  where id = p_id;
end $$;
revoke all on function public.pedido_sumar(bigint, jsonb, integer, integer) from public, anon, authenticated;

-- Cliente: agregar algo. p = {items: [...como place_order], cash_given}
create or replace function public.add_to_order(p_id bigint, p jsonb) returns jsonb
language plpgsql security definer set search_path = 'public' as $$
declare o public.orders; r public.restaurants; v jsonb; v_n integer; v_sub integer; v_total integer;
begin
  if auth.uid() is null then raise exception 'no_session'; end if;
  select * into o from public.orders where id = p_id and customer_uid = auth.uid() for update;
  if not found then raise exception 'no_existe'; end if;
  if o.wish is not null then raise exception 'no_libre'; end if;
  if o.status not in ('recibido', 'preparando') then raise exception 'ya_salio'; end if;
  if o.agregar is not null then raise exception 'ya_pendiente'; end if;
  v_n := jsonb_array_length(coalesce(o.agregados, '[]'::jsonb)) + 1;
  if v_n > 3 then raise exception 'max_agregar'; end if;
  select * into r from public.restaurants where id = o.rest_id;
  v := public.pedido_lineas(r, p->'items', v_n);
  v_sub := (v->>'sub')::integer;
  v_total := greatest(o.subtotal + v_sub + o.fee + coalesce((to_jsonb(o)->>'empaque')::integer, 0) - coalesce(o.discount, 0) - coalesce(o.promo_desc, 0), 0);
  if o.status = 'recibido' then
    perform public.pedido_sumar(o.id, v->'lines', v_sub, (p->>'cash_given')::integer);
    update public.orders set agregados = agregados || jsonb_build_array(jsonb_build_object('n', v_n, 'sub', v_sub, 'estado', 'ok', 'at', now(), 'directo', true))
    where id = o.id;
    return jsonb_build_object('estado', 'ok', 'total', v_total);
  end if;
  update public.orders set agregar = jsonb_build_object('n', v_n, 'lines', v->'lines', 'sub', v_sub,
    'cash', (p->>'cash_given')::integer, 'at', now())
  where id = o.id;
  return jsonb_build_object('estado', 'pendiente', 'total', v_total);
end $$;
revoke all on function public.add_to_order(bigint, jsonb) from public, anon;
grant execute on function public.add_to_order(bigint, jsonb) to authenticated;

-- Cliente: ya no quiere lo que agregó (mientras el negocio no haya respondido).
create or replace function public.add_cancel(p_id bigint) returns text
language plpgsql security definer set search_path = 'public' as $$
begin
  update public.orders set agregar = null where id = p_id and customer_uid = auth.uid() and agregar is not null;
  return case when found then 'ok' else 'no' end;
end $$;
revoke all on function public.add_cancel(bigint) from public, anon;
grant execute on function public.add_cancel(bigint) to authenticated;

-- Negocio: Aceptar (p_ok true) o No se puede (false, con motivo).
create or replace function public.rest_agregar(p_id bigint, p_ok boolean, p_motivo text) returns text
language plpgsql security definer set search_path = 'public' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id and rest_id in (select public.my_rest_ids()) for update;
  if not found then return 'no_existe'; end if;
  if o.agregar is null then return 'nada'; end if;
  if o.status not in ('recibido', 'preparando', 'listo') then return 'cerrado'; end if;
  if p_ok then
    perform public.pedido_sumar(o.id, o.agregar->'lines', (o.agregar->>'sub')::integer, (o.agregar->>'cash')::integer);
  end if;
  update public.orders set agregar = null,
    agregados = agregados || jsonb_build_array(jsonb_build_object('n', o.agregar->'n', 'sub', o.agregar->'sub', 'lines', case when p_ok then null else o.agregar->'lines' end,
      'estado', case when p_ok then 'ok' else 'no' end, 'motivo', case when p_ok then null else nullif(left(btrim(coalesce(p_motivo, '')), 200), '') end, 'at', now()))
  where id = o.id;
  return 'ok';
end $$;
revoke all on function public.rest_agregar(bigint, boolean, text) from public, anon;
grant execute on function public.rest_agregar(bigint, boolean, text) to authenticated;

-- Nadie cambia estos campos a mano (solo las funciones de arriba). Si el pedido sale con algo pendiente, se rechaza solo.
create or replace function public.orders_agregar_guard() returns trigger
language plpgsql set search_path = 'public' as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.agregar := old.agregar; new.agregados := old.agregados; new.pago_extra := old.pago_extra;
  end if;
  if new.agregar is not null and new.status not in ('recibido', 'preparando', 'listo') then
    new.agregados := coalesce(new.agregados, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('n', new.agregar->'n', 'sub', new.agregar->'sub',
      'lines', new.agregar->'lines', 'estado', 'no', 'motivo', 'El pedido ya había salido', 'at', now()));
    new.agregar := null;
  end if;
  return new;
end $$;
drop trigger if exists orders_agregar_guard on public.orders;
create trigger orders_agregar_guard before update on public.orders
  for each row execute function public.orders_agregar_guard();
