-- 072-admin-12-horas.sql: la entrada a la administración (#/admin y beheer/) vale como máximo 12 horas
-- desde el código por correo (pedido de Andrés, 19 dic 2026). Después hay que pedir un código nuevo.
-- El tiempo sale del token (amr: método otp/magiclink + timestamp del momento del código); al renovar
-- el token ese timestamp no cambia, así que una sesión vieja deja de servir aunque se siga renovando.
-- Las 30 minutos sin usar se revisan en el celular/computador (app.js y beheer.js).
create or replace function public.admin_correo_ok()
returns boolean language sql stable security definer set search_path to 'public', 'auth' as $function$
  select exists (
    select 1 from auth.users u
    join public.pyi_admin_emails e on e.email = lower(u.email)
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
      and not coalesce(u.is_anonymous, false)
  ) and exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) a
    where a ->> 'method' in ('otp', 'magiclink')
      and jsonb_typeof(a -> 'timestamp') = 'number'
      and (a ->> 'timestamp')::numeric > extract(epoch from now()) - 12 * 3600
  )
$function$;
revoke execute on function public.admin_correo_ok() from public;
grant execute on function public.admin_correo_ok() to authenticated;
