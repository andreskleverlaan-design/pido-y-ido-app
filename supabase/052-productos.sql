-- 052-productos.sql (2026-12-15)
-- Pollerías (pollo crudo), carnicerías y fruver venden PRODUCTOS, no un menú ni una lista libre.
-- Cada producto es un «plato» del negocio (restaurants.dishes) con precio por cantidad:
--   d.pv = {"kg": 18000, "und": 25000, "med": ["kg", "lb", "250", "5"]}   (lo que escribe el dueño)
--   d.opts = [{"t": "Cantidad", "ch": [{"n": "1 kg", "p": 18000}, {"n": "1 libra", "p": …}, …]}], d.price = el precio más barato (p de cada opción = lo que cuesta de más)
-- La app arma d.opts desde d.pv al guardar. Así place_order calcula el precio igual que siempre (precio de la opción × cantidad)
-- y el servidor sigue siendo el que pone el precio. No hay columnas nuevas.
-- Cambios aquí:
--   1. Nuevo tipo 'fruver' (frutas y verduras).
--   2. place_order: carnicería y fruver ya piden con productos (antes: lista libre). Pollería ya lo hacía.
--   3. rest_abre / rest_cierra: pollería abre en horario de tienda (8:00–20:00 si no puso horario), como carnicería y fruver.
--   4. «Gramos»: el cliente pide el peso que quiera de 5 en 5 g (opción «5 g», qty = cuántas veces 5 g, hasta 2000 = 10 kg).
--      place_order lo guarda como UNA línea «Pechuga de pollo (750 g)», qty 1, precio total. Platos normales siguen con máx. 50.
--   5. pyi_gastos (costos adicionales «por plato»): los productos no cuentan por plato (sí «una vez por pedido»).
-- Hoy (2026-12-15) no hay ningún negocio de estos tipos en la base.

do $$
declare c record; f record; def text;
  viejo text := '''restaurante'', ''polleria'', ''comida_rapida'', ''asadero'', ''pizzeria'', ''heladeria'', ''panaderia'', ''cafeteria'', ''pasteleria'', ''comida_tipica'', ''comida_otra''';
  pedido text := '''restaurante'', ''polleria'', ''comida_rapida'', ''asadero'', ''pizzeria'', ''heladeria'', ''panaderia'', ''cafeteria'', ''pasteleria'', ''comida_tipica'', ''comida_otra'', ''carniceria'', ''fruver''';
  horario text := '''restaurante'', ''comida_rapida'', ''asadero'', ''pizzeria'', ''heladeria'', ''panaderia'', ''cafeteria'', ''pasteleria'', ''comida_tipica'', ''comida_otra''';
  todos text := 'array[''restaurante'',''polleria'',''comida_rapida'',''asadero'',''pizzeria'',''heladeria'',''panaderia'',''cafeteria'',''pasteleria'',''comida_tipica'',''comida_otra'',''carniceria'',''fruver'',''drogueria'',''minimercado'',''licorera'',''floristeria'',''ferreteria'',''otro'']';
begin
  -- 1. Tipos permitidos (+ fruver)
  for c in select conrelid::regclass t, conname from pg_constraint
           where conrelid in ('public.restaurants'::regclass, 'public.pronto_suggest'::regclass, 'public.pronto_kinds'::regclass)
             and contype = 'c' and pg_get_constraintdef(oid) like '%cafeteria%' loop
    execute format('alter table %s drop constraint %I', c.t, c.conname);
  end loop;
  execute 'alter table public.restaurants add constraint restaurants_kind_chk check (kind = any (' || todos || '))';
  execute 'alter table public.pronto_suggest add constraint pronto_suggest_kind_chk check (kind = any (' || todos || '))';
  execute 'alter table public.pronto_kinds add constraint pronto_kinds_kind_check check (kind = any (' || todos || '))';
  -- 2 y 3. Listas de tipos en las funciones
  for f in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%' || viejo || ')%' loop
    def := replace(pg_get_functiondef(f.oid), viejo || ')', case when f.proname = 'place_order' then pedido else horario end || ')');
    execute def;
  end loop;
  -- 4. Gramos en place_order
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'place_order';
  if position('q5_gramos' in def) = 0 then
    def := replace(def, 'q := least(greatest(coalesce((it->>''qty'')::integer, 0), 0), 50);', 'q := least(greatest(coalesce((it->>''qty'')::integer, 0), 0), 2000);');
    def := replace(def, 'if d is null then raise exception ''dish_gone''; end if;', 'if d is null then raise exception ''dish_gone''; end if;
      if not (d ? ''pv'') and q > 50 then q := 50; end if;');
    def := replace(def, 'v_base := (d->>''name'') || case when v_names <> '''' then '' ('' || v_names || '')'' else '''' end;',
      'v_base := (d->>''name'') || case when v_names <> '''' then '' ('' || v_names || '')'' else '''' end;
      -- q5_gramos: «5 g» × q = una línea con el peso total
      if d ? ''pv'' and v_names = ''5 g'' then
        v_base := (d->>''name'') || '' ('' || case when q * 5 >= 1000 then replace(rtrim(to_char(q * 5 / 1000.0, ''FM9990.9''), ''.''), ''.'', '','') || '' kg'' else (q * 5)::text || '' g'' end || '')'';
        v_price := v_price * q; q := 1;
      elsif d ? ''pv'' and q > 50 then q := 50;
      end if;');
    execute def;
  end if;
  -- 5. Costos adicionales: los productos no cuentan «por plato»
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'pyi_gastos';
  if position('d ? ''pv''' in def) = 0 then
    def := replace(def, 'if d is null then continue; end if;', 'if d is null or d ? ''pv'' then continue; end if;');
    execute def;
  end if;
end $$;
