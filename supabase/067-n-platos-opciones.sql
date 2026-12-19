-- 067-n-platos-opciones.sql (19 dic 2026) · APLICADO
-- Un plato con opciones (ej. «Pizza» con 10 sabores) cuenta como tantos platos como opciones tenga su pregunta más grande.
-- Así una pizzería con un solo gerecht «Pizza» pasa el mínimo de 3 platos y se ve en la app.
create or replace function public.pyi_n_platos(p jsonb) returns integer language sql immutable as $$
  select coalesce(sum(greatest(1, coalesce((select max(jsonb_array_length(g->'ch')) from jsonb_array_elements(case when jsonb_typeof(d->'opts') = 'array' then d->'opts' else '[]'::jsonb end) g where jsonb_typeof(g->'ch') = 'array'), 0))), 0)::int
  from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) d
$$;
alter table public.restaurants alter column n_platos set expression as (public.pyi_n_platos(dishes));
