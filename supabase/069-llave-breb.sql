-- 069-llave-breb.sql: la llave Bre-B reemplaza a Daviplata como segundo medio por transferencia.
-- La llave (celular, cédula, correo o @alias) se esconde igual que Nequi: pasa a rest_contact y solo la ve el cliente
-- con un pedido aceptado. restaurants.pagos puede tener 'llave'. Pedidos viejos con pay = 'davi' siguen igual.

alter table public.restaurants add column if not exists llave text;
alter table public.rest_contact add column if not exists llave text;

create or replace function public.restaurants_hide_contact()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if coalesce(new.phone, '') <> '' or coalesce(new.nequi, '') <> '' or coalesce(new.davi, '') <> '' or coalesce(new.llave, '') <> '' then
    insert into public.rest_contact (rest_id, phone, nequi, davi, llave)
    values (new.id, regexp_replace(coalesce(new.phone, ''), '\D', '', 'g'), btrim(coalesce(new.nequi, '')), btrim(coalesce(new.davi, '')), left(btrim(coalesce(new.llave, '')), 80))
    on conflict (rest_id) do update set
      phone = coalesce(nullif(excluded.phone, ''), public.rest_contact.phone),
      nequi = coalesce(nullif(excluded.nequi, ''), public.rest_contact.nequi),
      davi = coalesce(nullif(excluded.davi, ''), public.rest_contact.davi),
      llave = coalesce(nullif(excluded.llave, ''), public.rest_contact.llave),
      updated_at = now();
    new.phone := '';
    new.nequi := '';
    new.davi := '';
    new.llave := '';
  end if;
  return new;
end $$;

-- El dato que corresponde al medio que eligió el cliente (la clave sigue llamándose 'nequi' para la app).
create or replace function public.order_contact(p_id bigint)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'nequi', case
      when o.pay = 'llave' then nullif(c.llave, '')
      when o.pay = 'davi' then coalesce(nullif(c.davi, ''), nullif(c.nequi, ''), c.phone)
      when o.pay <> 'ef' then coalesce(nullif(c.nequi, ''), c.phone) end,
    'phone', case when o.status = 'en_camino' and o.rider_id = 'yo' then c.phone end)
  from public.orders o left join public.rest_contact c on c.rest_id = o.rest_id
  where o.id = p_id and o.customer_uid = auth.uid() and o.status in ('preparando', 'listo', 'en_camino')
$$;

-- El dueño puede cambiar su llave y ver la suya (permisos por columna desde 025-seguridad.sql / 035-daviplata.sql).
grant update (llave) on public.restaurants to authenticated;
grant select (llave) on public.rest_contact to authenticated;

-- Admin › Negocios: «le falta» también mira la llave (copia de 053-lista-por-producto.sql + 'llave').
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
        'llave', coalesce(c.llave, '') <> '',
        'pagos', coalesce(to_jsonb(r.pagos), 'null'::jsonb),
        'push', exists (select 1 from public.push_subs p where p.rest_id = r.id) or exists (select 1 from public.push_native p where p.rest_id = r.id),
        'riders', (select count(*) from public.rest_riders x where x.rest_id = r.id)))
    order by r.created_at desc)
    from public.restaurants r left join public.rest_contact c on c.rest_id = r.id), '[]'::jsonb);
end $function$;
