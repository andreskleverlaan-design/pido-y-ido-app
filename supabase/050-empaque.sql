-- 050-empaque.sql (2026-12-15): costo de empaque (icopor, bolsa…) por pedido.
-- El negocio pone un monto fijo en Mi negocio > Domicilios. Se suma al total que paga el cliente
-- y sale aparte en el recibo. NO cuenta para la comisión: la comisión se calcula sobre orders.subtotal.
-- Se suma con un trigger al insertar, así sirve con cualquier versión de place_order (048, 049…).
-- Solo restaurantes y comidas (pedidos con platos), no tiendas con lista libre (wish).

alter table public.restaurants add column if not exists empaque integer not null default 0;
alter table public.orders add column if not exists empaque integer not null default 0;

do $$ begin
  alter table public.restaurants add constraint restaurants_empaque_ok check (empaque between 0 and 20000);
exception when duplicate_object then null; end $$;

grant update (empaque) on public.restaurants to authenticated;

create or replace function public.orders_empaque()
returns trigger language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  if tg_op = 'INSERT' then
    new.empaque := 0;
    if new.wish is null then
      select greatest(coalesce(empaque, 0), 0) into v from public.restaurants where id = new.rest_id;
      new.empaque := coalesce(v, 0);
    end if;
    if new.empaque > 0 then
      new.total := coalesce(new.total, 0) + new.empaque;
      if new.pay = 'ef' and coalesce(new.cash_given, 0) < new.total then new.cash_given := new.total; end if;
    end if;
  elsif current_user in ('anon', 'authenticated') then
    new.empaque := old.empaque;
  end if;
  return new;
end $$;

drop trigger if exists orders_empaque on public.orders;
create trigger orders_empaque before insert or update on public.orders
  for each row execute function public.orders_empaque();
