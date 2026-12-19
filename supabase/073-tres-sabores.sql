-- 073 · Pizza de 3 sabores (2026-12-19, Julio's pizza: la Mediana se pide con hasta 3 sabores).
-- En la app una segunda pregunta «mitad» es el tercer sabor. Si el cliente no la usa, va la opción 0 «Igual (toda de un sabor)».
-- Antes ese texto salía en el pedido: «Pizza (Mediana · 6 personas, Hawaiana, Igual (toda de un sabor))».
-- Ahora la opción 0 de una pregunta «mitad» no se escribe en el nombre de la línea. Precio y validación no cambian.
-- Cambia solo esa línea en place_order y pedido_lineas (el resto de la función queda igual).
do $$
declare
  f text; d text; n text;
  v_old text := 'v_names := v_names || case when k > 0 then '', '' else '''' end || coalesce(ch->>''n'', '''');';
  v_new text := 'if not (coalesce(v_opts->k->>''mitad'', '''') = ''true'' and ci = 0) then v_names := v_names || case when v_names <> '''' then '', '' else '''' end || coalesce(ch->>''n'', ''''); end if;';
begin
  foreach f in array array['public.place_order(jsonb)', 'public.pedido_lineas(public.restaurants,jsonb,integer)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position(v_new in d) > 0 then continue; end if;
    if position(v_old in d) = 0 then raise exception '073: no encuentro la línea en %', f; end if;
    n := replace(d, v_old, v_new);
    execute n;
  end loop;
end $$;
