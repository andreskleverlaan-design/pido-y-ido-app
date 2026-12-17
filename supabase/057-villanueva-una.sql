-- 057 (17 dic 2026): un solo Villanueva.
-- En la app salían dos municipios: «Villanueva» y «Villanueva Casanare» (alguien lo escribió así al inscribirse).
-- El nombre guardado de Villanueva, Casanare sigue siendo 'Villanueva' (así la app del iPhone que ya está en la
-- App Store sigue funcionando); la app lo muestra como «Villanueva, Casanare».
-- Otros Villanueva de Colombia (Santander, La Guajira, Bolívar) se guardarían con su departamento: «Villanueva, Santander».

create or replace function public.pyi_norm_town(t text) returns text
language sql immutable set search_path = public as $$
  select case
    when t is null or btrim(t) = '' then t
    when btrim(regexp_replace(lower(translate(t, 'ÁÉÍÓÚáéíóú', 'AEIOUaeiou')), '[^a-z]+', ' ', 'g'))
         in ('villanueva', 'villanueva casanare', 'villanueva casanare colombia', 'villanueva colombia') then 'Villanueva'
    else btrim(regexp_replace(t, '\s+', ' ', 'g'))
  end
$$;

create or replace function public.pyi_town_trg() returns trigger
language plpgsql set search_path = public as $$
begin
  new.town := public.pyi_norm_town(new.town);
  return new;
end $$;

drop trigger if exists pyi_town_norm on public.restaurants;
create trigger pyi_town_norm before insert or update of town on public.restaurants
  for each row execute function public.pyi_town_trg();
drop trigger if exists pyi_town_norm on public.pronto_invites;
create trigger pyi_town_norm before insert or update of town on public.pronto_invites
  for each row execute function public.pyi_town_trg();
drop trigger if exists pyi_town_norm on public.pronto_suggest;
create trigger pyi_town_norm before insert or update of town on public.pronto_suggest
  for each row execute function public.pyi_town_trg();
drop trigger if exists pyi_town_norm on public.vendedores;
create trigger pyi_town_norm before insert or update of town on public.vendedores
  for each row execute function public.pyi_town_trg();

-- Los negocios que quedaron en «Villanueva Casanare» pasan a Villanueva (no se borra nada: fotos, menú y pedidos siguen igual).
update public.restaurants set town = public.pyi_norm_town(town) where town is distinct from public.pyi_norm_town(town);
update public.pronto_invites set town = public.pyi_norm_town(town) where town is distinct from public.pyi_norm_town(town);
update public.pronto_suggest set town = public.pyi_norm_town(town) where town is distinct from public.pyi_norm_town(town);
update public.vendedores set town = public.pyi_norm_town(town) where town is distinct from public.pyi_norm_town(town);
