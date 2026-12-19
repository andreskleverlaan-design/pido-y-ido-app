-- 054-descuento-por-plato.sql — Descuento por plato o producto (2026-12-15)
--
-- El negocio pone un % de descuento a un plato o producto: dishes[i].dto = {pct: 1..90, hasta: 'YYYY-MM-DD' (opcional)}.
-- El cliente ve el precio viejo tachado, el nuevo y «-20%».
-- El SERVIDOR calcula el precio con descuento (place_order y pedido_lineas de «agregar a un pedido»), así el cliente no lo puede falsificar.
-- Se descuenta el precio del plato + la opción elegida (tamaño, kg, libra…), redondeado al peso; cada adicional con SU propio
-- descuento. Gramos: el precio de 5 g con descuento × cantidad. La app (app.js dpr()) calcula igual, así cuadra al peso.
-- Comisión: se cobra sobre orders.subtotal, que ya es el precio con descuento (lo que el cliente paga). El negocio no paga comisión
-- sobre el descuento que regala.
-- La línea del pedido guarda 'dto' (el %) para mostrar «-20%» en el recibo.
-- Se aplica como parche sobre las funciones que están en la base (igual que 052), así no pisa 048/049/052.

create or replace function public.pyi_dto(d jsonb) returns integer
language sql stable set search_path = 'public' as $$
  select case
    when jsonb_typeof(d->'dto') <> 'object' then 0
    when coalesce(d->'dto'->>'hasta', '') <> '' and d->'dto'->>'hasta' < ((now() at time zone 'America/Bogota')::date)::text then 0
    when coalesce(d->'dto'->>'pct', '') !~ '^\d{1,2}$' then 0
    when (d->'dto'->>'pct')::integer between 1 and 90 then (d->'dto'->>'pct')::integer
    else 0 end
$$;

create or replace function public.pyi_dp(d jsonb, p integer) returns integer
language sql stable set search_path = 'public' as $$
  select case when public.pyi_dto(d) > 0 then round(coalesce(p, 0) * (100 - public.pyi_dto(d)) / 100.0)::integer else coalesce(p, 0) end
$$;

create or replace function public.pyi_dto_line(d jsonb) returns jsonb
language sql stable set search_path = 'public' as $$
  select case when public.pyi_dto(d) > 0 then jsonb_build_object('dto', public.pyi_dto(d)) else '{}'::jsonb end
$$;

do $$
declare
  f record; def text; n integer;
  pats text[][] := array[
    -- precio del plato + opción elegida (tamaño, kg, libra…), con descuento, antes de los adicionales
    array['v_base := (d->>''name'') || case when v_names',
          'v_price := public.pyi_dp(d, v_price);
    v_base := (d->>''name'') || case when v_names'],
    -- cada adicional con su propio descuento
    array['v_price := v_price + greatest(coalesce((e->>''price'')::integer, 0), 0);',
          'v_price := v_price + public.pyi_dp(e, greatest(coalesce((e->>''price'')::integer, 0), 0));'],
    array['''p'', greatest(coalesce((e->>''price'')::integer, 0), 0))',
          '''p'', public.pyi_dp(e, greatest(coalesce((e->>''price'')::integer, 0), 0)))'],
    -- la línea guarda el % para el recibo
    array['''qty'', q, ''o'', v_sel)',
          '''qty'', q, ''o'', v_sel) || public.pyi_dto_line(d)']
  ];
  i integer;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname in ('place_order', 'pedido_lineas') loop
    def := pg_get_functiondef(f.oid);
    if position('pyi_dp(' in def) > 0 then continue; end if;  -- ya aplicado
    for i in 1 .. array_length(pats, 1) loop
      n := (length(def) - length(replace(def, pats[i][1], ''))) / length(pats[i][1]);
      if n = 0 then raise exception '054: % no tiene «%»', f.proname, pats[i][1]; end if;
      def := replace(def, pats[i][1], pats[i][2]);
    end loop;
    execute def;
  end loop;
end $$;
