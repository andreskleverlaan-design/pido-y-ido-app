-- 075: la clave temporal de administración es de 6 números (antes ABCD-1234), más fácil de dictar y escribir.
-- Aplicado el 2026-12-20. Igual que 063, solo cambia la línea que genera la clave.
create or replace function public.admin_clave_temporal(p_key text, p_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare o uuid; ph text; c text; e timestamptz := now() + interval '7 days';
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select r.owner, coalesce(nullif(c2.phone, ''), r.phone) into o, ph
    from public.restaurants r left join public.rest_contact c2 on c2.rest_id = r.id where r.id = p_id;
  if o is null then raise exception 'no_existe'; end if;
  c := lpad(((('x' || encode(gen_random_bytes(3), 'hex'))::bit(24)::int) % 1000000)::text, 6, '0');
  update auth.users set encrypted_password = crypt(c, gen_salt('bf')), updated_at = now() where id = o;
  delete from auth.sessions where user_id = o;
  delete from public.rest_recovery where owner = o;
  insert into public.pyi_clave_temp (uid, expira, origen, ayudante) values (o, e, 'admin', null)
    on conflict (uid) do update set expira = excluded.expira, origen = excluded.origen, ayudante = null, vencida = false, created_at = now();
  insert into public.pyi_audit (actor, accion, rest_id) values (public.pyi_actor(), 'admin_clave_temporal', p_id);
  return jsonb_build_object('clave', c, 'phone', right(regexp_replace(coalesce(ph, ''), '\D', '', 'g'), 10), 'expira', e);
end $$;
