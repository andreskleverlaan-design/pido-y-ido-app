-- 045-bolsa-privada.sql · Privacidad de los domiciliarios (15 dic 2026)
-- Antes: cualquier cuenta con un negocio, aunque Pido y Ido no lo hubiera aprobado, veía la bolsa completa
-- y podía abrir las fotos de los documentos (cédula, licencia) de todos los domiciliarios.
-- Ahora:
-- 1) La bolsa solo la ven negocios APROBADOS.
-- 2) Los documentos solo los abre un negocio aprobado que ya guardó a ese domiciliario
--    o al que ese domiciliario le marcó «Me interesa». La foto de perfil se sigue viendo en la bolsa.

create or replace function public.my_rest_ids_ok()
returns setof text
language sql stable security definer set search_path = public as $$
  select id from public.restaurants where owner = auth.uid() and aprobado
  union
  select s.rest_id from public.rest_staff s join public.restaurants r on r.id = s.rest_id
  where s.uid = auth.uid() and r.aprobado
$$;
revoke execute on function public.my_rest_ids_ok() from public, anon;
grant execute on function public.my_rest_ids_ok() to authenticated;

drop policy if exists "riders: ver" on public.riders;
create policy "riders: ver" on public.riders for select
  using (owner = auth.uid()
    or (board and exists (select 1 from public.my_rest_ids_ok()))
    or exists (select 1 from public.rest_riders rr where rr.rider_id = riders.id and rr.rest_id in (select public.my_rest_ids())));

drop policy if exists domis_ver on storage.objects;
create policy domis_ver on storage.objects for select to authenticated
  using (bucket_id = 'domis' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.riders rd
      where rd.owner::text = (storage.foldername(objects.name))[1]
        and (
          -- Foto de perfil: como la bolsa.
          (storage.filename(objects.name) like 'foto-%'
            and ((rd.board and exists (select 1 from public.my_rest_ids_ok()))
              or exists (select 1 from public.rest_riders rr where rr.rider_id = rd.id and rr.rest_id in (select public.my_rest_ids()))))
          -- Documentos: solo con relación directa.
          or exists (select 1 from public.rest_riders rr where rr.rider_id = rd.id and rr.rest_id in (select public.my_rest_ids_ok()))
          or exists (select 1 from public.rider_interes ri where ri.rider_id = rd.id and ri.rest_id in (select public.my_rest_ids_ok()))
        ))));

-- «Verificado por …»: igual que la bolsa, solo negocios aprobados (o el propio domiciliario).
create or replace function public.rider_verificados(p_ids uuid[])
returns table(rider_id uuid, rest_name text)
language sql stable security definer set search_path = public as $$
  select rr.rider_id, coalesce(nullif(r.short, ''), r.name)
  from public.rest_riders rr
  join public.restaurants r on r.id = rr.rest_id
  join public.riders rd on rd.id = rr.rider_id
  where rr.verificado and rr.rider_id = any(p_ids)
    and (rd.owner = auth.uid() or exists (select 1 from public.my_rest_ids_ok())
      or rr.rest_id in (select public.my_rest_ids()))
  order by rr.verificado_at
$$;
