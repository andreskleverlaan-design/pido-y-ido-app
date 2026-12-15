-- 050-empaque.sql (2026-12-15): «Costos adicionales» por plato (icopor, vaso, bolsa, papel…).
-- El negocio los pone en cada plato: dishes[].costos = [{"n": "Icopor", "p": 1000}, …].
-- Se cobran por cada unidad pedida, se suman al total que paga el cliente y salen aparte en la cuenta y el recibo.
-- NO cuentan para la comisión: la comisión se calcula sobre orders.subtotal; esto va en orders.empaque.
-- Un trigger lo calcula de orders.items, así sirve con cualquier versión de place_order (048 adicionales por plato)
-- y con add_to_order (049): si cambian los items, se recalcula y el total se corrige por la diferencia.

alter table public.orders add column if not exists empaque integer not null default 0;

create or replace function public.pyi_empaque(p_rest text, p_items jsonb)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(least(greatest(coalesce((i->>'qty')::integer, 0), 0), 50) * c.unit), 0)::integer
  from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end) i
  cross join lateral (
    select coalesce(sum(least(greatest(coalesce((x->>'p')::integer, 0), 0), 20000)), 0) as unit
    from public.restaurants r,
      jsonb_array_elements(case when jsonb_typeof(r.dishes) = 'array' then r.dishes else '[]'::jsonb end) d,
      jsonb_array_elements(case when jsonb_typeof(d->'costos') = 'array' then d->'costos' else '[]'::jsonb end) x
    where r.id = p_rest and d->>'id' = split_part(i->>'id', '~', 1)
  ) c;
$$;
revoke all on function public.pyi_empaque(text, jsonb) from public, anon, authenticated;

create or replace function public.orders_empaque()
returns trigger language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  if tg_op = 'INSERT' then
    new.empaque := case when new.wish is null then public.pyi_empaque(new.rest_id, new.items) else 0 end;
    if new.empaque > 0 then
      new.total := coalesce(new.total, 0) + new.empaque;
      if new.pay = 'ef' and coalesce(new.cash_given, 0) < new.total then new.cash_given := new.total; end if;
    end if;
  elsif new.items is distinct from old.items and new.wish is null then
    v := public.pyi_empaque(new.rest_id, new.items);
    if v <> old.empaque then
      new.total := greatest(coalesce(new.total, 0) + v - old.empaque, 0);
      if new.pay = 'ef' and coalesce(new.cash_given, 0) < new.total then new.cash_given := new.total; end if;
    end if;
    new.empaque := v;
  else
    new.empaque := old.empaque;
  end if;
  return new;
end $$;

drop trigger if exists orders_empaque on public.orders;
create trigger orders_empaque before insert or update on public.orders
  for each row execute function public.orders_empaque();
