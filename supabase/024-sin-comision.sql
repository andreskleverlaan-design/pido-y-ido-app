-- Pido y Ido 024: los primeros 3 meses sin comisión (decisión del 1 de diciembre de 2026).
-- Después se mira si hace falta una comisión; si sí, se acuerda con los negocios y Pido y Ido
-- la pone por negocio en Table Editor > restaurants > comision_pct. Aquí no se fija ninguna cifra futura.
-- Se puede ejecutar otra vez sin problema.

-- Negocios nuevos: 0%.
alter table public.restaurants alter column comision_pct set default 0;
-- Negocios que ya están: 0%.
update public.restaurants set comision_pct = 0 where comision_pct <> 0;

-- El guardia: un negocio no puede cambiar su propia comisión; los nuevos empiezan en 0%.
-- (También vuelve a dejar que los negocios nuevos salgan según el interruptor de 018.)
create or replace function public.restaurants_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.aprobado := public.pyi_auto_visible(); new.comision_pct := 0; new.rating_sum := 0; new.rating_count := 0;
    else
      new.aprobado := old.aprobado; new.comision_pct := old.comision_pct; new.owner := old.owner;
    end if;
  end if;
  return new;
end $$;

notify pgrst, 'reload schema';

-- ---------- Premio de cliente fiel (cada 5º pedido, $2.000) EN PAUSA ----------
-- Sin comisión no hay de dónde pagar el premio, así que queda en pausa los 3 meses (decisión del 1 de diciembre de 2026).
-- Para volver a prenderlo: update public.pyi_settings set premios_on = true, premios_desde = now() where id = 1;
-- Al prenderlo, los sellos cuentan solo pedidos desde premios_desde (nadie llega con premios acumulados de la pausa).
alter table public.pyi_settings add column if not exists premios_on boolean not null default false;
alter table public.pyi_settings add column if not exists premios_desde timestamptz;

create or replace function public.reward_state(p_uid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_on boolean; v_desde timestamptz; v_normal bigint; v_used bigint;
begin
  select premios_on, premios_desde into v_on, v_desde from public.pyi_settings where id = 1;
  if not coalesce(v_on, false) then
    return jsonb_build_object('every', 5, 'amount', 2000, 'min', 10000, 'stamps', 0, 'ready', false, 'paused', true);
  end if;
  select count(*) filter (where status = 'entregado' and discount = 0),
         count(*) filter (where discount > 0 and status not in ('rechazado', 'cancelado', 'no_entregado', 'sin_respuesta'))
    into v_normal, v_used
    from public.orders where customer_uid = p_uid and created_at >= coalesce(v_desde, '-infinity'::timestamptz);
  return jsonb_build_object('every', 5, 'amount', 2000, 'min', 10000,
    'stamps', greatest(v_normal - v_used * 4, 0), 'ready', v_normal - v_used * 4 >= 4);
end $$;
revoke execute on function public.reward_state(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
