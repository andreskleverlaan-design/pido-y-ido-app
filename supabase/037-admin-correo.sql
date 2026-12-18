-- Pido y Ido 037: la página de administración (#/admin) se abre con correo + código de un solo uso.
-- Solo los correos de la lista pyi_admin_emails entran. La base de datos lo revisa en cada función admin_*
-- (admin_ok), no solo la pantalla. La sesión debe venir de un código por correo (amr = otp):
-- una cuenta con clave que alguien cree con ese mismo correo NO sirve.
-- Mientras exista una fila en pyi_admin, la clave vieja del enlace todavía funciona (para no quedar por fuera).
-- 037b-admin-sin-clave.sql la borra cuando el ingreso por correo ya funcione.

create table if not exists public.pyi_admin_emails (email text primary key check (email = lower(email)));
alter table public.pyi_admin_emails enable row level security;
revoke all on public.pyi_admin_emails from anon, authenticated;
insert into public.pyi_admin_emails (email) values
  ('andreskleverlaan@gmail.com'), ('yurleysantos20@gmail.com')
on conflict do nothing;

-- Nadie puede cambiar el correo de su cuenta (anónima, de cliente o de negocio) a uno de la lista:
-- con «Confirm email» apagado ese cambio no pide confirmación, así que lo cerramos aquí.
create or replace function public.pyi_admin_email_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is distinct from old.email and new.email is not null
     and exists (select 1 from public.pyi_admin_emails where email = lower(new.email)) then
    raise exception 'admin_email_reservado';
  end if;
  return new;
end $$;
revoke execute on function public.pyi_admin_email_guard() from public, anon, authenticated;
drop trigger if exists pyi_admin_email_guard on auth.users;
create trigger pyi_admin_email_guard before update of email on auth.users
  for each row execute function public.pyi_admin_email_guard();

-- ¿Este usuario (con sesión por código de correo) es de Pido y Ido?
create or replace function public.admin_correo_ok()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from auth.users u
    join public.pyi_admin_emails e on e.email = lower(u.email)
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
      and not coalesce(u.is_anonymous, false)
  ) and exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) a
    where a ->> 'method' in ('otp', 'magiclink')
  )
$$;

create or replace function public.admin_ok(p_key text)
returns boolean language sql stable security definer set search_path = public, extensions as $$
  select public.admin_correo_ok()
      or exists (select 1 from public.pyi_admin where coalesce(p_key, '') <> '' and key_hash = crypt(p_key, key_hash))
$$;

-- Antes de mandar el código: ¿este correo puede entrar? (así no se mandan correos a cualquiera)
create or replace function public.admin_puede(p_email text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pyi_admin_emails where email = lower(trim(coalesce(p_email, ''))))
$$;

revoke execute on function public.admin_correo_ok() from public;
grant execute on function public.admin_correo_ok() to authenticated;
revoke execute on function public.admin_puede(text) from public;
grant execute on function public.admin_puede(text) to anon, authenticated;
-- admin_ok solo la usan las funciones admin_* (y la Edge Function leer-carta), no el celular directamente.
revoke execute on function public.admin_ok(text) from public, anon, authenticated;
