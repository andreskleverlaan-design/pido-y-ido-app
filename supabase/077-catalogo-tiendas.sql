-- 077-catalogo-tiendas.sql (2026-12-20)
-- Tiendas que no son de comida (perfumería, joyería, ropa…) pueden tener un CATÁLOGO con fotos,
-- igual que un menú: el dueño sube productos con foto y precio y el cliente elige.
-- restaurants.catalogo = true -> la tienda recibe pedidos con productos (items), no la lista libre.
-- Lo cambia el dueño en Mi tienda > Datos > «Cómo te piden». La droguería sigue solo con lista.

alter table public.restaurants add column if not exists catalogo boolean not null default false;
grant update (catalogo) on public.restaurants to authenticated;

-- place_order: una tienda con catálogo cobra los productos como un menú (precio del servidor),
-- en vez de pedir la lista escrita. Se parchea la función que está viva (solo esa condición).
do $$
declare d text;
begin
  d := pg_get_functiondef('public.place_order(jsonb)'::regprocedure);
  if position('r.catalogo' in d) = 0 then
    d := replace(d, '''carniceria'', ''fruver'') then',
                    '''carniceria'', ''fruver'') and not (coalesce(r.catalogo, false) and r.kind <> ''drogueria'') then');
    if position('r.catalogo' in d) = 0 then raise exception 'place_order: no se encontró la condición de tiendas'; end if;
    execute d;
  end if;
end $$;
