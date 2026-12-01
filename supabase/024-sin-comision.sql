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
