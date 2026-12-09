-- 027: periodo sin comisión por negocio, visible con cuenta regresiva y ampliable desde la página de administración.
-- restaurants.gratis_hasta = último día sin comisión (fecha de Colombia). Por defecto: registro + 3 meses.
alter table public.restaurants add column if not exists gratis_hasta date;
update public.restaurants set gratis_hasta = ((created_at at time zone 'America/Bogota')::date + interval '3 months')::date where gratis_hasta is null;
alter table public.restaurants alter column gratis_hasta set default (((now() at time zone 'America/Bogota')::date + interval '3 months')::date);

-- El negocio no puede cambiar su propia fecha.
create or replace function public.restaurants_guard() returns trigger
language plpgsql set search_path = 'public' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.aprobado := public.pyi_auto_visible(); new.comision_pct := 0; new.rating_sum := 0; new.rating_count := 0;
      new.gratis_hasta := ((now() at time zone 'America/Bogota')::date + interval '3 months')::date;
    else
      new.aprobado := old.aprobado; new.comision_pct := old.comision_pct; new.owner := old.owner; new.gratis_hasta := old.gratis_hasta;
    end if;
  end if;
  return new;
end $$;

create or replace function public.admin_list(p_key text) returns jsonb
language plpgsql stable security definer set search_path = 'public' as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'name', r.name, 'kind', r.kind, 'town', r.town, 'visible', r.aprobado, 'open', r.open,
      'created_at', r.created_at, 'address', r.address, 'phone', c.phone, 'gratis_hasta', r.gratis_hasta,
      'dishes', jsonb_array_length(coalesce(r.dishes, '[]'::jsonb)),
      'pedidos', (select count(*) from public.orders o where o.rest_id = r.id),
      'entregados', (select count(*) from public.orders o where o.rest_id = r.id and o.status = 'entregado'))
    order by r.created_at desc)
    from public.restaurants r left join public.rest_contact c on c.rest_id = r.id), '[]'::jsonb);
end $$;

-- Ampliar: p_id = un negocio, o null = todos. p_meses suma meses desde la fecha actual de cada uno (o desde hoy si ya pasó);
-- p_hasta pone una fecha exacta.
create or replace function public.admin_gratis(p_key text, p_id text, p_meses integer, p_hasta date default null) returns integer
language plpgsql security definer set search_path = 'public' as $$
declare n integer; hoy date := (now() at time zone 'America/Bogota')::date;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if p_hasta is null and (p_meses is null or p_meses < 1 or p_meses > 24) then raise exception 'bad'; end if;
  update public.restaurants set gratis_hasta = coalesce(p_hasta, (greatest(coalesce(gratis_hasta, hoy), hoy) + make_interval(months => p_meses))::date)
  where p_id is null or id = p_id;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function public.admin_gratis(text, text, integer, date) to anon, authenticated;
