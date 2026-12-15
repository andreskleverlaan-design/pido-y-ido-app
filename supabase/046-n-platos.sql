-- 046-n-platos.sql · La app ya no baja el menú de todos los negocios cada 10 segundos (15 dic 2026)
-- n_platos = cuántos platos tiene el negocio. Con eso la app sabe si un negocio de otro municipio ya se puede pedir
-- sin bajar su menú completo. Se calcula sola.
alter table public.restaurants add column if not exists n_platos integer
  generated always as (case when jsonb_typeof(dishes) = 'array' then jsonb_array_length(dishes) else 0 end) stored;
