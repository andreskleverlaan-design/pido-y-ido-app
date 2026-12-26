-- 080-regalo-primer-pedido.sql — Regalo del primer pedido (2026-12-21)
--
-- El negocio elige (y paga) un regalo para quien le pide por primera vez en la app:
-- restaurants.bienvenida = {tipo: 'envio' | 'pct' | 'monto', valor, min} o null (sin regalo).
-- El SERVIDOR decide si es el primer pedido: ni el mismo usuario ni el mismo celular tienen otro pedido en ese negocio
-- (los rechazados, cancelados, sin respuesta y no entregados no cuentan).
-- No se suma con restaurants.promo: vale la mejor para el cliente. Se guarda en orders.promo_desc / promo_txt.
-- Tiendas de lista libre: solo domicilio gratis (el precio se pone después, en price_order).
-- Parche sobre las funciones que están en la base (igual que 052 y 054).

alter table public.restaurants add column if not exists bienvenida jsonb;
alter table public.restaurants drop constraint if exists restaurants_bienvenida_ok;
alter table public.restaurants add constraint restaurants_bienvenida_ok check (
  bienvenida is null or coalesce(
    jsonb_typeof(bienvenida) = 'object'
    and bienvenida - 'tipo' - 'valor' - 'min' = '{}'::jsonb
    and coalesce(bienvenida->>'min', '0') ~ '^\d{1,7}$'
    and case bienvenida->>'tipo'
      when 'envio' then coalesce(bienvenida->>'valor', '0') = '0'
      when 'pct' then bienvenida->>'valor' ~ '^\d{1,2}$' and (bienvenida->>'valor')::integer between 5 and 50
      when 'monto' then bienvenida->>'valor' ~ '^\d{4,5}$' and (bienvenida->>'valor')::integer between 1000 and 50000
      else false end, false));
grant select (bienvenida) on public.restaurants to anon, authenticated;
grant insert (bienvenida), update (bienvenida) on public.restaurants to authenticated;

-- Cuánto regala este negocio en este pedido (0 = nada). p_libre = lista libre, todavía sin precio.
create or replace function public.pyi_regalo(r public.restaurants, p_sub integer, p_fee integer, p_libre boolean) returns integer
language plpgsql security definer set search_path = 'public' as $$
declare v_tel text := public.pyi_my_phone(); v integer; b jsonb := r.bienvenida;
begin
  if b is null or auth.uid() is null then return 0; end if;
  if p_libre and b->>'tipo' <> 'envio' then return 0; end if;
  if not p_libre and p_sub < coalesce((b->>'min')::integer, 0) then return 0; end if;
  v := case b->>'tipo'
    when 'pct' then round(p_sub * (b->>'valor')::integer / 100.0)::integer
    when 'monto' then least((b->>'valor')::integer, p_sub)
    else p_fee end;
  if coalesce(v, 0) <= 0 then return 0; end if;
  -- Dos pedidos al mismo tiempo: el segundo espera y ya ve el primero.
  perform pg_advisory_xact_lock(hashtextextended('regalo:' || r.id || ':' || coalesce(v_tel, auth.uid()::text), 0));
  if exists (select 1 from public.orders o where o.rest_id = r.id
      and (o.customer_uid = auth.uid() or (v_tel is not null and right(regexp_replace(coalesce(o.customer->>'phone', ''), '\D', '', 'g'), 10) = v_tel))
      and o.status not in ('rechazado', 'cancelado', 'no_entregado', 'sin_respuesta')) then return 0; end if;
  return v;
end $$;
revoke all on function public.pyi_regalo(public.restaurants, integer, integer, boolean) from public, anon, authenticated;

do $$
declare f record; def text; a text; b text; n integer;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname in ('place_order', 'price_order') loop
    def := pg_get_functiondef(f.oid);
    if f.proname = 'place_order' then
      if position('pyi_regalo(' in def) > 0 then continue; end if;
      a := 'v_total := greatest(sub + v_fee - v_disc - v_promo, 0);';
      b := '-- 080: regalo del primer pedido; vale el mejor de los dos
  k := public.pyi_regalo(r, sub, v_fee, v_wish is not null);
  if k > 0 and k >= v_promo then
    v_promo := k;
    v_ptxt := ''Primer pedido: '' || case r.bienvenida->>''tipo'' when ''pct'' then (r.bienvenida->>''valor'') || ''% menos'' when ''monto'' then ''descuento del negocio'' else ''domicilio gratis'' end;
  end if;
  ' || a;
      n := 1;
    else
      if position('promo_desc' in def) > 0 then continue; end if;
      a := 'p_amount + fee - discount'; b := 'p_amount + fee - discount - promo_desc'; n := 3;
    end if;
    if (length(def) - length(replace(def, a, ''))) / length(a) <> n then raise exception '080: % cambió, revisar «%»', f.proname, a; end if;
    execute replace(def, a, b);
  end loop;
end $$;

notify pgrst, 'reload schema';
