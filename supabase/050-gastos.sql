-- 050-gastos.sql (2026-12-15): «Costos adicionales» del negocio (icopor, bolsa, vaso, cubiertos…).
-- Una sola lista por negocio (Mi negocio > Costos adicionales): restaurants.gastos = [{"n": "Icopor", "p": 500, "a": "plato", "on": true}, …]
--   a = 'plato'  -> por cada plato pedido (no bebidas ni adicionales)
--   a = 'bebida' -> por cada bebida pedida
--   a = 'pedido' -> una vez por pedido
-- Lo paga el cliente, sale aparte en la cuenta y el recibo (orders.gastos) y NO cuenta para la comisión:
-- la comisión se calcula sobre orders.subtotal; los costos van en orders.empaque.
-- Un trigger lo calcula de orders.items al insertar (sirve con cualquier place_order, también 048) y lo recalcula
-- si cambian los items (049 add_to_order): el total se corrige por la diferencia. Solo pedidos con platos (no wish de tiendas).

alter table public.restaurants add column if not exists gastos jsonb not null default '[]'::jsonb;
alter table public.orders add column if not exists empaque integer not null default 0;
alter table public.orders add column if not exists gastos jsonb not null default '[]'::jsonb;

do $$ begin
  alter table public.restaurants add constraint restaurants_gastos_ok check (jsonb_typeof(gastos) = 'array' and jsonb_array_length(gastos) <= 8);
exception when duplicate_object then null; end $$;

grant update (gastos) on public.restaurants to authenticated;

-- Sección del plato igual que en la app (gastoSec): la guardada o, sin ella, por el nombre.
create or replace function public.pyi_gasto_sec(d jsonb)
returns text language sql immutable set search_path = '' as $$
  select case
    when coalesce(d->>'sec', '') <> '' then d->>'sec'
    when lower(coalesce(d->>'name', '')) ~ 'jugo|gaseosa|limonada|cerveza|agua|bebida|coca|pony|malteada|caf[eé]|tinto|avena|chicha|refresco|batido|milo' then 'Bebidas'
    when lower(coalesce(d->>'name', '')) ~ 'adicional|porci[oó]n de|extra |salsa' then 'Adicionales'
    else 'Platos' end;
$$;

-- Líneas de costos de un pedido: [{"n": "Icopor", "q": 10, "p": 500}, …]
create or replace function public.pyi_gastos(p_rest text, p_items jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.restaurants; g jsonb; it jsonb; d jsonb; sc text; nplato integer := 0; nbebida integer := 0; q integer; out jsonb := '[]'::jsonb;
begin
  select * into r from public.restaurants where id = p_rest;
  if not found or jsonb_typeof(r.gastos) <> 'array' or jsonb_array_length(r.gastos) = 0 then return out; end if;
  for it in select * from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end) loop
    d := null;
    select x into d from jsonb_array_elements(r.dishes) x where x->>'id' = split_part(it->>'id', '~', 1) limit 1;
    if d is null then continue; end if;
    sc := public.pyi_gasto_sec(d);
    q := least(greatest(coalesce((it->>'qty')::integer, 0), 0), 50);
    if sc = 'Bebidas' then nbebida := nbebida + q; elsif sc <> 'Adicionales' then nplato := nplato + q; end if;
  end loop;
  for g in select * from jsonb_array_elements(r.gastos) loop
    if coalesce((g->>'on')::boolean, true) is false then continue; end if;
    q := case g->>'a' when 'pedido' then 1 when 'bebida' then nbebida else nplato end;
    if q > 0 and coalesce((g->>'p')::integer, 0) > 0 then
      out := out || jsonb_build_array(jsonb_build_object('n', left(coalesce(g->>'n', 'Empaque'), 30), 'q', q, 'p', least((g->>'p')::integer, 20000)));
    end if;
  end loop;
  return out;
end $$;
revoke all on function public.pyi_gastos(text, jsonb) from public, anon, authenticated;

create or replace function public.orders_gastos()
returns trigger language plpgsql security definer set search_path = public as $$
declare v integer; l jsonb;
begin
  if tg_op = 'INSERT' or (new.items is distinct from old.items and new.wish is null) then
    l := case when new.wish is null then public.pyi_gastos(new.rest_id, new.items) else '[]'::jsonb end;
    v := coalesce((select sum((x->>'q')::integer * (x->>'p')::integer) from jsonb_array_elements(l) x), 0)::integer;
    new.total := greatest(coalesce(new.total, 0) + v - case when tg_op = 'INSERT' then 0 else old.empaque end, 0);
    if new.pay = 'ef' and coalesce(new.cash_given, 0) < new.total then new.cash_given := new.total; end if;
    new.empaque := v; new.gastos := l;
  else
    new.empaque := old.empaque; new.gastos := old.gastos;
  end if;
  return new;
end $$;

drop trigger if exists orders_gastos on public.orders;
create trigger orders_gastos before insert or update on public.orders
  for each row execute function public.orders_gastos();
