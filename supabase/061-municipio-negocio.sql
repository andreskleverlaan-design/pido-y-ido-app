-- 061: el dueño puede cambiar el municipio de su negocio desde el panel («Tu municipio · Cambiar»), 17 dic 2026.
-- La política «restaurants: dueño cambia» (owner = auth.uid()) ya limita a su propio negocio;
-- el trigger pyi_town_norm sigue normalizando ('Villanueva Casanare' → 'Villanueva').
grant update (town) on public.restaurants to authenticated;
