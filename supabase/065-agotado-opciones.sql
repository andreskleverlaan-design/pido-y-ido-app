-- 065: Disponible / Agotado (feedback 2026-12-18, punto 8, novedad de Iván)
-- 1) Agotado «hasta que lo active»: dishes[].agotado = 'x' (además de la fecha de hoy = «solo hoy»).
-- 2) Agotar UNA opción dentro de un plato (ej. Proteína: Res): dishes[].opts[g].ch[c].ag = fecha de hoy o 'x'.
-- 3) El servidor no acepta pedidos (place_order) ni agregados (pedido_lineas / add_to_order) con algo agotado.
-- Seguro de correr dos veces.

-- rest_estado: mismas reglas que antes + siempre / g / c.
create or replace function public.rest_estado(p jsonb)
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_rest text;
  v_today text := ((now() at time zone 'America/Bogota')::date)::text;
  m int; v_val text; v_g int; v_c int;
begin
  select x into v_rest from public.my_rest_ids() x limit 1;
  if v_rest is null then return 'no'; end if;
  if p ? 'open' then update public.restaurants set open = coalesce((p->>'open')::boolean, false), pausa_hasta = null where id = v_rest; end if;
  if p ? 'pausa_min' then
    m := least(greatest(coalesce((p->>'pausa_min')::int, 0), 0), 240);
    update public.restaurants set pausa_hasta = case when m = 0 then null else now() + make_interval(mins => m) end where id = v_rest;
  end if;
  if p ? 'extra_min' then
    m := least(greatest(coalesce((p->>'extra_min')::int, 0), 0), 60);
    update public.restaurants set extra_min = m, extra_hasta = case when m = 0 then null else now() + interval '3 hours' end where id = v_rest;
  end if;
  if p ? 'agotado' then
    v_val := case when coalesce((p->>'siempre')::boolean, false) then 'x' else v_today end;
    if p ? 'g' then
      v_g := (p->>'g')::int; v_c := (p->>'c')::int;
      if v_g is null or v_c is null or v_g < 0 or v_c < 0 then return 'no'; end if;
      update public.restaurants set dishes = (
        select coalesce(jsonb_agg(case
          when d->>'id' = p->>'agotado' and jsonb_typeof(d #> array['opts', v_g::text, 'ch', v_c::text]) = 'object'
          then jsonb_set(d, array['opts', v_g::text, 'ch', v_c::text],
            case when coalesce((p->>'on')::boolean, true)
              then (d #> array['opts', v_g::text, 'ch', v_c::text]) || jsonb_build_object('ag', v_val)
              else (d #> array['opts', v_g::text, 'ch', v_c::text]) - 'ag' end)
          else d end order by i), '[]'::jsonb)
        from jsonb_array_elements(dishes) with ordinality x(d, i))
      where id = v_rest;
    else
      update public.restaurants set dishes = (
        select coalesce(jsonb_agg(case when d->>'id' = p->>'agotado'
          then case when coalesce((p->>'on')::boolean, true) then d || jsonb_build_object('agotado', v_val) else d - 'agotado' end
          else d end order by i), '[]'::jsonb)
        from jsonb_array_elements(dishes) with ordinality x(d, i))
      where id = v_rest;
    end if;
  end if;
  return 'ok';
end $function$;

-- place_order y pedido_lineas: se cambian solo las líneas de «agotado» del texto actual de cada función
-- (así no se pisan otros cambios hechos con apply_migration).
do $do$
declare
  f text; o text; n text;
begin
  foreach f in array array['public.place_order(jsonb)', 'public.pedido_lineas(public.restaurants, jsonb, integer)'] loop
    o := pg_get_functiondef(f::regprocedure);
    n := o;
    n := replace(n, $s$coalesce(d->>'agotado', '') = v_today then$s$, $s$coalesce(d->>'agotado', '') in (v_today, 'x') then$s$);
    n := replace(n, $s$coalesce(e->>'agotado', '') = v_today then$s$, $s$coalesce(e->>'agotado', '') in (v_today, 'x') then$s$);
    if position($s$coalesce(ch->>'ag', '')$s$ in n) = 0 then
      n := replace(n, $s$jsonb_typeof(ch) <> 'object' then raise exception 'opts'; end if;$s$,
        $s$jsonb_typeof(ch) <> 'object' then raise exception 'opts'; end if; if coalesce(ch->>'ag', '') in (v_today, 'x') then raise exception 'dish_off'; end if;$s$);
    end if;
    if position($s$in (v_today, 'x')$s$ in n) = 0 or position($s$coalesce(ch->>'ag', '')$s$ in n) = 0 then
      raise exception '065: no encontré las líneas esperadas en %', f;
    end if;
    if n <> o then execute n; end if;
  end loop;
end $do$;
