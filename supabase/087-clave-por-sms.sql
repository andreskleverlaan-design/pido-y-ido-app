-- 087: el dueño que olvidó su clave la cambia él mismo con un código por SMS, sin código de recuperación y sin Pido y Ido.
-- La app confirma el número con Supabase Auth (mismo SMS de la cuenta de cliente) y llama esta función con esa sesión.
-- Solo cambia la clave del negocio que entra con ese mismo número, y solo si el número se confirmó hace menos de 15 minutos
-- (una sesión vieja de cliente en un celular prestado no sirve). No cierra las sesiones abiertas del negocio.
-- Se puede ejecutar otra vez.
create or replace function public.rest_clave_sms(p_pass text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare ph text := public.pyi_my_phone(); u uuid; sid text := coalesce(auth.jwt() ->> 'session_id', '');
begin
  if ph is null then raise exception 'not_allowed'; end if;
  if not exists (select 1 from auth.sessions s where s.id::text = sid and s.user_id = auth.uid() and s.created_at > now() - interval '15 minutes') then return 'vencido'; end if;
  if length(coalesce(p_pass, '')) < 6 then return 'clave_corta'; end if;
  select id into u from auth.users where email = 'r' || ph || '@pidoyido.app';
  if u is null then return 'no_existe'; end if;
  update auth.users set encrypted_password = crypt(p_pass, gen_salt('bf')), updated_at = now() where id = u;
  -- El código de recuperación viejo se perdió: se borra y el panel le ofrece uno nuevo. Si tenía clave temporal, ya no la necesita.
  delete from public.rest_recovery where owner = u;
  delete from public.pyi_clave_temp where uid = u;
  insert into public.pyi_audit (actor, accion, rest_id) select u::text, 'clave_sms', id from public.restaurants where owner = u limit 1;
  return 'ok';
end $$;
revoke execute on function public.rest_clave_sms(text) from public, anon;
grant execute on function public.rest_clave_sms(text) to authenticated;
notify pgrst, 'reload schema';
