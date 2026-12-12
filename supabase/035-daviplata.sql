-- 035-daviplata.sql: número de Daviplata aparte del de Nequi, y qué medios acepta cada negocio.
-- restaurants.pagos (público): {nequi,davi} = los medios por transferencia que acepta. NULL = como antes (los dos, mismo número).
-- restaurants.davi se esconde igual que nequi: pasa a rest_contact y solo lo ve el cliente con pedido aceptado.

alter table public.restaurants add column if not exists davi text;
alter table public.restaurants add column if not exists pagos text[];
alter table public.rest_contact add column if not exists davi text;

create or replace function public.restaurants_hide_contact()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if coalesce(new.phone, '') <> '' or coalesce(new.nequi, '') <> '' or coalesce(new.davi, '') <> '' then
    insert into public.rest_contact (rest_id, phone, nequi, davi)
    values (new.id, regexp_replace(coalesce(new.phone, ''), '\D', '', 'g'), btrim(coalesce(new.nequi, '')), btrim(coalesce(new.davi, '')))
    on conflict (rest_id) do update set
      phone = coalesce(nullif(excluded.phone, ''), public.rest_contact.phone),
      nequi = coalesce(nullif(excluded.nequi, ''), public.rest_contact.nequi),
      davi = coalesce(nullif(excluded.davi, ''), public.rest_contact.davi),
      updated_at = now();
    new.phone := '';
    new.nequi := '';
    new.davi := '';
  end if;
  return new;
end $$;

-- El número que corresponde al medio que eligió el cliente (la clave sigue llamándose 'nequi' para la app).
create or replace function public.order_contact(p_id bigint)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'nequi', case
      when o.pay = 'davi' then coalesce(nullif(c.davi, ''), nullif(c.nequi, ''), c.phone)
      when o.pay <> 'ef' then coalesce(nullif(c.nequi, ''), c.phone) end,
    'phone', case when o.status = 'en_camino' and o.rider_id = 'yo' then c.phone end)
  from public.orders o left join public.rest_contact c on c.rest_id = o.rest_id
  where o.id = p_id and o.customer_uid = auth.uid() and o.status in ('preparando', 'listo', 'en_camino')
$$;

-- El dueño puede cambiar sus medios de pago (los permisos de UPDATE van por columna desde 025-seguridad.sql).
grant update (davi, pagos) on public.restaurants to authenticated;
-- El dueño ve su propio Daviplata (rest_contact también tiene permisos por columna).
grant select (davi) on public.rest_contact to authenticated;
