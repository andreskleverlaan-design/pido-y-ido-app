-- 070-controle-bestelflow.sql: arreglos de la revisión completa del flujo de pedidos (19 dic 2026).
-- 1) Llave Bre-B: el pedido con pay = 'llave' fallaba por la regla orders_pay_check.
-- 2) Menú del día / Desayuno: place_order revisa el día y la hora (10 min de gracia), también para pedidos programados.
-- 3) Nota por plato hasta 200 letras (pizza mitad y mitad con varios «sin …» + nota del cliente).
-- 4) Reclamo también en un pedido «no entregado» (el cliente que ya transfirió ya no se queda sin salida).
-- 5) Columnas para avisos: al cliente cuando su pedido se cierra solo, y recordatorios de pedidos programados (avisos-push v10).
-- 6) admin_sin_avisos: negocios visibles sin ningún celular con avisos (pestaña En vivo de #/admin).
-- place_order y report_issue se cambian sobre la definición que está en la base (reemplazos exactos; si uno no aparece, falla todo).

alter table public.orders drop constraint if exists orders_pay_check;
alter table public.orders add constraint orders_pay_check check (pay = any (array['ef', 'nequi', 'davi', 'llave']));

alter table public.orders add column if not exists cli_cierre_at timestamptz;
alter table public.orders add column if not exists prog_push_at timestamptz;
alter table public.orders add column if not exists prog_push2_at timestamptz;

do $mig$
declare f text; g text;
begin
  f := pg_get_functiondef('public.place_order(jsonb)'::regprocedure);
  g := f;
  g := replace(g, 'v_when timestamptz;', 'v_when timestamptz; v_ml timestamp;');
  g := replace(g, $a$if coalesce(d->>'agotado', '') in (v_today, 'x') then raise exception 'dish_off'; end if;$a$,
    $b$if coalesce(d->>'agotado', '') in (v_today, 'x') then raise exception 'dish_off'; end if;
      -- 070: menú del día / desayuno solo el día y a la hora que el negocio puso (10 min de gracia).
      if jsonb_typeof(d->'md') = 'object' then
        v_ml := coalesce(v_when, now()) at time zone 'America/Bogota';
        if coalesce(d->'md'->>'off', '') in ('true', '1') or coalesce(d->'md'->>'apagado', '') in ('true', '1') then raise exception 'md_fuera'; end if;
        if coalesce(d->'md'->>'fecha', '') <> '' then
          if d->'md'->>'fecha' <> (v_ml::date)::text then raise exception 'md_fuera'; end if;
        elsif coalesce(nullif(d->'md'->>'dia', '')::integer, -1) <> extract(dow from v_ml)::integer then raise exception 'md_fuera';
        end if;
        if extract(epoch from v_ml::time) < extract(epoch from coalesce(nullif(d->'md'->>'desde', ''), '00:00')::time)
          or extract(epoch from v_ml::time) > extract(epoch from coalesce(nullif(d->'md'->>'hasta', ''), '23:59')::time) + 600 then
          raise exception 'md_fuera';
        end if;
      end if;$b$);
  g := replace(g, $a$'g')), 120);$a$, $b$'g')), 200);$b$);
  if g = f or position('md_fuera' in g) = 0 or position($a$'g')), 200);$a$ in g) = 0 or position('v_ml timestamp' in g) = 0 then
    raise exception '070: place_order no se pudo cambiar';
  end if;
  execute g;

  f := pg_get_functiondef('public.report_issue(bigint, text, text, text)'::regprocedure);
  g := replace(f, $a$if o.status <> 'entregado' then return 'cerrado'; end if;$a$, $b$if o.status not in ('entregado', 'no_entregado') then return 'cerrado'; end if;$b$);
  g := replace(g, 'coalesce(o.delivered_at, o.created_at)', 'coalesce(o.delivered_at, o.closed_at, o.created_at)');
  if position('no_entregado' in g) = 0 or position('o.closed_at' in g) = 0 then raise exception '070: report_issue no se pudo cambiar'; end if;
  execute g;
end $mig$;

-- Negocios aprobados y abiertos sin ningún celular con avisos (web o app). Solo administración.
create or replace function public.admin_sin_avisos(p_key text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'open', r.open, 'phone', c.phone) order by r.name)
    from public.restaurants r left join public.rest_contact c on c.rest_id = r.id
    where r.aprobado and coalesce(r.n_platos, 0) >= 3
      and not exists (select 1 from public.push_subs s where s.rest_id = r.id)
      and not exists (select 1 from public.push_native n where n.rest_id = r.id)), '[]'::jsonb);
end $$;
revoke all on function public.admin_sin_avisos(text) from public, anon;
grant execute on function public.admin_sin_avisos(text) to authenticated;
