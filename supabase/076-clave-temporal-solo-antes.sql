-- 076: «Clave temporal» en #/admin solo mientras el dueño NO ha creado su propia clave (sigue con la temporal, vigente o vencida).
-- Así el botón nunca borra la clave propia de un dueño (motivo por el que se quitó el 17 dic).
-- admin_list devuelve clave_temp; admin_clave_temporal se niega con 'tiene_clave' si el dueño ya tiene clave propia.
create or replace function public.admin_clave_temporal(p_key text, p_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare o uuid; ph text; c text; e timestamptz := now() + interval '7 days';
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select r.owner, coalesce(nullif(c2.phone, ''), r.phone) into o, ph
    from public.restaurants r left join public.rest_contact c2 on c2.rest_id = r.id where r.id = p_id;
  if o is null then raise exception 'no_existe'; end if;
  if not exists (select 1 from public.pyi_clave_temp t where t.uid = o) then raise exception 'tiene_clave'; end if;
  c := lpad(((('x' || encode(gen_random_bytes(3), 'hex'))::bit(24)::int) % 1000000)::text, 6, '0');
  update auth.users set encrypted_password = crypt(c, gen_salt('bf')), updated_at = now() where id = o;
  delete from auth.sessions where user_id = o;
  delete from public.rest_recovery where owner = o;
  insert into public.pyi_clave_temp (uid, expira, origen, ayudante) values (o, e, 'admin', null)
    on conflict (uid) do update set expira = excluded.expira, origen = excluded.origen, ayudante = null, vencida = false, created_at = now();
  insert into public.pyi_audit (actor, accion, rest_id) values (public.pyi_actor(), 'admin_clave_temporal', p_id);
  return jsonb_build_object('clave', c, 'phone', right(regexp_replace(coalesce(ph, ''), '\D', '', 'g'), 10), 'expira', e);
end $$;

create or replace function public.admin_list(p_key text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'name', r.name, 'kind', r.kind, 'tipo', r.tipo, 'town', r.town, 'visible', r.aprobado, 'open', r.open,
      'created_at', r.created_at, 'address', r.address, 'phone', c.phone, 'gratis_hasta', r.gratis_hasta, 'licencia', r.licencia,
      'dishes', jsonb_array_length(coalesce(r.dishes, '[]'::jsonb)), 'n_platos', r.n_platos,
      'clave_temp', exists (select 1 from public.pyi_clave_temp t where t.uid = r.owner),
      'pedidos', (select count(*) from public.orders o where o.rest_id = r.id),
      'entregados', (select count(*) from public.orders o where o.rest_id = r.id and o.status = 'entregado'),
      'falta', jsonb_build_object(
        'cats', coalesce(to_jsonb(r.cats), '[]'::jsonb),
        'img', coalesce(r.img, ''),
        'logo', coalesce(r.logo, '') <> '',
        'horario', r.horario is not null,
        'loc', r.lat is not null and r.lng is not null,
        'nequi', coalesce(c.nequi, '') <> '',
        'davi', coalesce(c.davi, '') <> '',
        'llave', coalesce(c.llave, '') <> '',
        'pagos', coalesce(to_jsonb(r.pagos), 'null'::jsonb),
        'push', exists (select 1 from public.push_subs p where p.rest_id = r.id) or exists (select 1 from public.push_native p where p.rest_id = r.id),
        'riders', (select count(*) from public.rest_riders x where x.rest_id = r.id)))
    order by r.created_at desc)
    from public.restaurants r left join public.rest_contact c on c.rest_id = r.id), '[]'::jsonb);
end $function$;
notify pgrst, 'reload schema';
