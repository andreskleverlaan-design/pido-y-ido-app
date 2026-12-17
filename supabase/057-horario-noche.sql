-- 057-horario-noche.sql (2026-12-17): horarios después de medianoche y turnos partidos.
-- restaurants.horario sigue igual: 7 días desde el domingo, cada día null (cerrado) o una lista de horas de a dos:
--   ["11:00","21:00"]                  un turno (como antes; los datos viejos siguen sirviendo)
--   ["11:00","15:00","18:00","22:00"]  turno partido (hasta 3 turnos)
--   ["16:00","02:00"]                  cierra después de medianoche: si cierra a la misma hora o antes de abrir,
--                                      termina al día siguiente y cuenta como turno del día en que empezó.
-- Un día de cierre (cerrado_dias) cierra los turnos que EMPIEZAN ese día; el turno de la noche anterior sigue hasta su hora.
-- place_order no cambia: ya usa rest_abierto (pedir ya) y rest_en_horario (programado).

-- ¿Cae la hora local «l» dentro de algún turno? incl = también justo a la hora de cerrar (pedidos programados).
create or replace function public.rest_turno(r public.restaurants, l timestamp, incl boolean) returns boolean
language sql stable set search_path = 'public' as $$
  select exists (
    select 1
    from (select 0 as k, public.rest_dia(r, extract(dow from l)::integer) as d, l::date as dd
          union all
          select 1, public.rest_dia(r, extract(dow from l - interval '1 day')::integer), (l - interval '1 day')::date) z
    cross join lateral generate_series(0, (case when jsonb_typeof(z.d) = 'array' then jsonb_array_length(z.d) else 0 end) / 2 - 1) i
    cross join lateral (select (z.d->>(2 * i))::time as a, (z.d->>(2 * i + 1))::time as c) h
    where not (z.dd::text = any(coalesce(r.cerrado_dias, '{}')))
      and case
        when h.c > h.a then z.k = 0 and l::time >= h.a and (l::time < h.c or (incl and l::time = h.c))
        when z.k = 0 then l::time >= h.a
        else l::time < h.c or (incl and l::time = h.c)
      end
  )
$$;

create or replace function public.rest_en_horario(r public.restaurants, t timestamptz) returns boolean
language sql stable set search_path = 'public' as $$
  select public.rest_turno(r, t at time zone 'America/Bogota', true)
$$;

create or replace function public.rest_abierto(r public.restaurants) returns boolean
language sql stable set search_path = 'public' as $$
  select r.open
    and (r.pausa_hasta is null or r.pausa_hasta <= now())
    and case when r.horario is null
      then not (((now() at time zone 'America/Bogota')::date)::text = any(coalesce(r.cerrado_dias, '{}')))
      else public.rest_turno(r, now() at time zone 'America/Bogota', false) end
$$;

-- Validación: 1 a 3 turnos por día, horas HH:MM, abrir distinto de cerrar salvo 24 horas (misma hora = abierto 24 h).
create or replace function public.horario_ok(h jsonb) returns boolean
language sql immutable set search_path = 'public' as $$
  select h is null or (
    jsonb_typeof(h) = 'array' and jsonb_array_length(h) = 7
    and not exists (
      select 1 from jsonb_array_elements(h) d
      where not (
        jsonb_typeof(d) = 'null'
        or (jsonb_typeof(d) = 'array' and jsonb_array_length(d) in (2, 4, 6)
            and not exists (select 1 from jsonb_array_elements(d) x
                            where jsonb_typeof(x) <> 'string' or (x #>> '{}') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'))
      )
    )
  )
$$;
