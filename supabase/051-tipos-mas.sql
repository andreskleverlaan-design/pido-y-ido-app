-- 051-tipos-mas.sql (2026-12-15)
-- Más tipos de comida al registrar un negocio: pastelería y repostería, comida típica y «otra comida»
-- (comida_otra: con menú; el dueño escribe qué es en restaurants.tipo, igual que «otro» para tiendas).

do $$
declare c record; f record; def text;
  viejo text := '''restaurante'', ''polleria'', ''comida_rapida'', ''asadero'', ''pizzeria'', ''heladeria'', ''panaderia'', ''cafeteria''';
  nuevo text := '''restaurante'', ''polleria'', ''comida_rapida'', ''asadero'', ''pizzeria'', ''heladeria'', ''panaderia'', ''cafeteria'', ''pasteleria'', ''comida_tipica'', ''comida_otra''';
  todos text := 'array[''restaurante'',''polleria'',''comida_rapida'',''asadero'',''pizzeria'',''heladeria'',''panaderia'',''cafeteria'',''pasteleria'',''comida_tipica'',''comida_otra'',''carniceria'',''drogueria'',''minimercado'',''licorera'',''floristeria'',''ferreteria'',''otro'']';
begin
  -- 1. Tipos permitidos
  for c in select conrelid::regclass t, conname from pg_constraint
           where conrelid in ('public.restaurants'::regclass, 'public.pronto_suggest'::regclass, 'public.pronto_kinds'::regclass)
             and contype = 'c' and pg_get_constraintdef(oid) like '%cafeteria%' loop
    execute format('alter table %s drop constraint %I', c.t, c.conname);
  end loop;
  execute 'alter table public.restaurants add constraint restaurants_kind_chk check (kind = any (' || todos || '))';
  execute 'alter table public.pronto_suggest add constraint pronto_suggest_kind_chk check (kind = any (' || todos || '))';
  execute 'alter table public.pronto_kinds add constraint pronto_kinds_kind_check check (kind = any (' || todos || '))';
  -- 2. Funciones con la lista «con menú» (place_order, rest_abre, rest_cierra…)
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%' || viejo || ')%' loop
    def := replace(pg_get_functiondef(f.oid), viejo || ')', nuevo || ')');
    execute def;
  end loop;
  -- 3. «Otra comida» también guarda el texto del tipo (como «otro»)
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%p_kind = ''otro''%' loop
    def := replace(pg_get_functiondef(f.oid), 'p_kind = ''otro''', 'p_kind in (''otro'', ''comida_otra'')');
    execute def;
  end loop;
end $$;
