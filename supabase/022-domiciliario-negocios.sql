-- Pido y Ido 022: el domiciliario ve qué negocios lo guardaron en «Mis domiciliarios».
-- Solo lectura: devuelve los negocios que tienen guardado TU perfil de la bolsa. Se puede ejecutar otra vez.

create or replace function public.rider_negocios()
returns table (rest_id text, name text, town text, since timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, coalesce(r.town, ''), min(rr.created_at)
  from public.rest_riders rr
  join public.riders rd on rd.id = rr.rider_id
  join public.restaurants r on r.id = rr.rest_id
  where rd.owner = auth.uid()
  group by r.id, r.name, r.town
  order by min(rr.created_at) desc
$$;

revoke all on function public.rider_negocios() from public;
grant execute on function public.rider_negocios() to anon, authenticated;
