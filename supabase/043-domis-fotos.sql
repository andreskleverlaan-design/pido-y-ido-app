-- 043: negocios no podían abrir la foto ni los documentos de un domiciliario.
-- En 031 la política domis_ver usaba storage.foldername(name) dentro del subquery sobre riders,
-- y "name" se leía como riders.name (el nombre de la persona), no como el archivo.
-- Resultado: un negocio veía 0 archivos. Aquí se dice explícitamente objects.name.
drop policy if exists domis_ver on storage.objects;
create policy domis_ver on storage.objects for select to authenticated
  using (bucket_id = 'domis' and (
    (storage.foldername(objects.name))[1] = (select auth.uid())::text
    or exists (select 1 from public.riders rd
      where rd.owner::text = (storage.foldername(objects.name))[1]
        and ((rd.board and exists (select 1 from public.my_rest_ids()))
          or exists (select 1 from public.rest_riders rr where rr.rider_id = rd.id and rr.rest_id in (select public.my_rest_ids()))))));
