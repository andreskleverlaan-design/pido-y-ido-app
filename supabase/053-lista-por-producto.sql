-- 053-lista-por-producto.sql (2026-12-15)
-- Tiendas con lista libre (droguería, mercado, licorera, otro): la tienda marca cada línea de la lista
-- «Hay», «No hay» o «Cambio» (con el producto que manda en su lugar) y le pone precio.
-- La droguería guarda su número de inscripción ante la Secretaría de Salud.
-- El enlace del domiciliario sabe el tipo de negocio (licorera = pedir la cédula al entregar).

alter table public.orders add column if not exists wish_lines jsonb;
alter table public.restaurants add column if not exists licencia text;
grant update (licencia) on public.restaurants to authenticated;

-- Aceptar con precio + la lista por producto. Si p_lines viene, el total debe ser la suma de lo que sí hay.
create or replace function public.price_order(p_id bigint, p_amount integer, p_eta integer, p_lines jsonb)
returns text language plpgsql security definer set search_path to 'public' as $$
declare o public.orders; l jsonb; v_sum integer := 0; v_out jsonb := '[]'::jsonb; v_st text; v_p integer;
begin
  select * into o from public.orders where id = p_id and rest_id in (select public.my_rest_ids()) for update;
  if not found then return 'no_existe'; end if;
  if o.wish is null then return 'no_libre'; end if;
  if o.status <> 'recibido' then return 'cerrado'; end if;
  if p_amount is null or p_amount < 500 or p_amount > 10000000 then return 'monto'; end if;
  if p_lines is not null then
    if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) > 60 then return 'lista'; end if;
    for l in select * from jsonb_array_elements(p_lines) loop
      v_st := coalesce(l->>'st', '');
      if v_st not in ('ok', 'no', 'cambio') then return 'lista'; end if;
      v_p := case when v_st = 'no' then 0 else greatest(coalesce((l->>'p')::integer, 0), 0) end;
      if v_st <> 'no' and v_p <= 0 then return 'lista'; end if;
      v_sum := v_sum + v_p;
      v_out := v_out || jsonb_build_array(jsonb_build_object('t', left(btrim(coalesce(l->>'t', '')), 120), 'st', v_st,
        'alt', case when v_st = 'cambio' then left(btrim(coalesce(l->>'alt', '')), 120) else '' end, 'p', v_p));
    end loop;
    if v_sum <> p_amount then return 'monto'; end if;
  end if;
  update public.orders set subtotal = p_amount, total = p_amount + fee - discount, status = 'preparando',
    eta_min = least(greatest(coalesce(p_eta, 30), 5), 240), accepted_at = now(), wish_lines = case when p_lines is null then null else v_out end,
    cash_given = case when pay = 'ef' and cash_given < p_amount + fee - discount then p_amount + fee - discount else cash_given end
  where id = p_id;
  return 'ok';
end $$;
revoke all on function public.price_order(bigint, integer, integer, jsonb) from public, anon;
grant execute on function public.price_order(bigint, integer, integer, jsonb) to authenticated;

-- Enlace del domiciliario: ahora incluye el tipo de negocio.
create or replace function public.order_for_rider(p_id bigint, p_key text)
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('id', o.id, 'status', o.status, 'rest', r.name, 'kind', r.kind, 'address', o.customer->>'address',
    'name', case when lower(split_part(btrim(o.customer->>'name'), ' ', 1)) ~ '^(don|doña|dona|señor|señora|seño|sr|sra|srta|dr|dra|doc|profe|tio|tío|tia|tía)\.?$'
                  and split_part(btrim(o.customer->>'name'), ' ', 2) <> ''
             then split_part(btrim(o.customer->>'name'), ' ', 1) || ' ' || split_part(btrim(o.customer->>'name'), ' ', 2)
             else split_part(btrim(o.customer->>'name'), ' ', 1) end,
    'total', o.total, 'pay', o.pay, 'pay_ok', o.pay_ok, 'cash_given', o.cash_given,
    'ready_at', o.ready_at, 'picked_at', o.picked_at, 'delivered_at', o.delivered_at, 'delivered_by', o.delivered_by,
    'rider_ok', case when o.rider_ok_rider is not distinct from o.rider_id then o.rider_ok end)
  from public.orders o join public.restaurants r on r.id = o.rest_id
  where o.id = p_id and o.rider_key = p_key
$function$;

-- Beheerpagina: la inscripción de la droguería, para revisarla antes de «Aprobar».
create or replace function public.admin_list(p_key text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'name', r.name, 'kind', r.kind, 'tipo', r.tipo, 'town', r.town, 'visible', r.aprobado, 'open', r.open,
      'created_at', r.created_at, 'address', r.address, 'phone', c.phone, 'gratis_hasta', r.gratis_hasta, 'licencia', r.licencia,
      'dishes', jsonb_array_length(coalesce(r.dishes, '[]'::jsonb)),
      'pedidos', (select count(*) from public.orders o where o.rest_id = r.id),
      'entregados', (select count(*) from public.orders o where o.rest_id = r.id and o.status = 'entregado'),
      'falta', jsonb_build_object(
        'cats', coalesce(to_jsonb(r.cats), '[]'::jsonb),
        'img', coalesce(r.img, ''),
        'logo', coalesce(r.logo, '') <> '',
        'horario', r.horario is not null,
        'loc', r.lat is not null and r.lng is not null,
        'nequi', coalesce(c.nequi, '') <> '',
        'davi', coalesce(c.davi, '') <> '',
        'pagos', coalesce(to_jsonb(r.pagos), 'null'::jsonb),
        'push', exists (select 1 from public.push_subs p where p.rest_id = r.id) or exists (select 1 from public.push_native p where p.rest_id = r.id),
        'riders', (select count(*) from public.rest_riders x where x.rest_id = r.id)))
    order by r.created_at desc)
    from public.restaurants r left join public.rest_contact c on c.rest_id = r.id), '[]'::jsonb);
end $function$;
