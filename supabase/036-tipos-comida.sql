-- 036-tipos-comida.sql (2026-12-13)
-- Nuevos tipos de comida: comida rápida, asadero, pizzería, heladería, panadería, cafetería y jugos.
-- Todos tienen menú (como restaurante y pollería). El cliente filtra por tipo en Inicio.
-- La beheerpagina puede cambiar el tipo de un negocio (admin_set_kind).

do $$
declare c record; lista text := '''restaurante'', ''polleria'', ''comida_rapida'', ''asadero'', ''pizzeria'', ''heladeria'', ''panaderia'', ''cafeteria''';
  todos text := 'array[''restaurante'',''polleria'',''comida_rapida'',''asadero'',''pizzeria'',''heladeria'',''panaderia'',''cafeteria'',''carniceria'',''drogueria'',''minimercado'',''licorera'',''floristeria'',''ferreteria'',''otro'']';
  f record; def text;
begin
  -- 1. Tipos permitidos en negocios y sugerencias
  for c in select conrelid::regclass t, conname from pg_constraint
           where conrelid in ('public.restaurants'::regclass, 'public.pronto_suggest'::regclass) and contype = 'c' and pg_get_constraintdef(oid) like '%polleria%' loop
    execute format('alter table %s drop constraint %I', c.t, c.conname);
  end loop;
  execute 'alter table public.restaurants add constraint restaurants_kind_chk check (kind = any (' || todos || '))';
  execute 'alter table public.pronto_suggest add constraint pronto_suggest_kind_chk check (kind = any (' || todos || '))';
  -- 2. Funciones que tratan «con menú» = restaurante o pollería: ahora todos los tipos de comida
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%(''restaurante'', ''polleria'')%' loop
    def := replace(pg_get_functiondef(f.oid), '(''restaurante'', ''polleria'')', '(' || lista || ')');
    execute def;
  end loop;
end $$;

create or replace function public.admin_set_kind(p_key text, p_id text, p_kind text)
returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  update public.restaurants set kind = p_kind where id = p_id;
  if not found then return 'no_existe'; end if;
  return 'ok';
end $$;
revoke all on function public.admin_set_kind(text, text, text) from public;
grant execute on function public.admin_set_kind(text, text, text) to anon, authenticated;

-- 3. Perrotes Donde Liz es comida rápida (pedido de Fecleron, 2026-12-13)
update public.restaurants set kind = 'comida_rapida' where id = 'perrotes-donde-liz-pfb7';
