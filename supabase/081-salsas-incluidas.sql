-- 081 · Salsas incluidas por combo (2026-12-21, Aletosas: «Combo x14, incluye 3 salsas»).
-- Un plato puede llevar d.inc = { n: 6, de: [ids de adicionales] }: de esos adicionales, n van incluidos (precio 0).
-- Los de más cuestan su precio normal (la app solo los deja marcar con inc.mas = true). Van gratis los más caros, igual que incGratis() en app.js.
-- Sin d.inc no cambia nada. Cambia solo esas líneas en place_order y pedido_lineas (el resto queda igual).
create or replace function public.pyi_inc_libres(r public.restaurants, d jsonb, p_x jsonb)
returns text[] language sql stable set search_path to '' as $$
  select coalesce(array_agg(t.id), '{}') from (
    select e->>'id' as id
    from jsonb_array_elements(r.dishes) e
    where jsonb_typeof(d->'inc') = 'object' and jsonb_typeof(d->'inc'->'de') = 'array' and jsonb_typeof(p_x) = 'array'
      and (d->'inc'->'de') ? (e->>'id') and p_x ? (e->>'id')
    order by public.pyi_dp(e, greatest(coalesce((e->>'price')::integer, 0), 0)) desc
    limit case when d->'inc'->>'n' ~ '^\d{1,2}$' then least((d->'inc'->>'n')::integer, 20) else 0 end
  ) t;
$$;
revoke all on function public.pyi_inc_libres(public.restaurants, jsonb, jsonb) from public, anon, authenticated;

do $$
declare
  f text; d text; k integer;
  v_old text[] := array[
    'v_base text;',
    'v_xo := ''[]''::jsonb; v_xn := '''';',
    'v_price := v_price + public.pyi_dp(e, greatest(coalesce((e->>''price'')::integer, 0), 0));',
    '''n'', e->>''name'', ''p'', public.pyi_dp(e, greatest(coalesce((e->>''price'')::integer, 0), 0))'];
  v_new text[] := array[
    'v_base text; v_lib text[]; v_xp integer;',
    'v_xo := ''[]''::jsonb; v_xn := ''''; v_lib := public.pyi_inc_libres(r, d, v_x);',
    'v_xp := public.pyi_dp(e, greatest(coalesce((e->>''price'')::integer, 0), 0)); if (e->>''id'') = any(v_lib) then v_xp := 0; v_lib := array_remove(v_lib, e->>''id''); end if; v_price := v_price + v_xp;',
    '''n'', e->>''name'', ''p'', v_xp'];
begin
  foreach f in array array['public.place_order(jsonb)', 'public.pedido_lineas(public.restaurants,jsonb,integer)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('pyi_inc_libres' in d) > 0 then continue; end if;
    for k in 1 .. array_length(v_old, 1) loop
      if (length(d) - length(replace(d, v_old[k], ''))) / length(v_old[k]) <> 1 then raise exception '081: la línea % no sale una sola vez en %', k, f; end if;
      d := replace(d, v_old[k], v_new[k]);
    end loop;
    execute d;
  end loop;
end $$;
