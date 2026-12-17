-- 058-clave-temporal.sql: clave temporal para ayudar a un negocio a registrarse.
-- Alguien de Pido y Ido (o un embajador) registra el negocio con el WhatsApp del dueño y una clave temporal.
-- * La clave temporal vale 7 días. Después deja de funcionar sola (reloj cada 15 min).
-- * Cuando el dueño entra, la app le pide crear su propia clave. Al cambiarla se cierran las demás sesiones
--   (el ayudante queda afuera) y se borra un código de recuperación que el ayudante hubiera podido ver.
-- * Desde #/admin, Pido y Ido puede dar una clave temporal nueva a cualquier negocio (por ejemplo si olvidó la suya).

create table if not exists public.pyi_clave_temp (
  uid uuid primary key references auth.users(id) on delete cascade,
  expira timestamptz not null,
  origen text not null default 'ayudante',   -- 'ayudante' (registro asistido) o 'admin'
  vencida boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.pyi_clave_temp enable row level security;
revoke all on public.pyi_clave_temp from anon, authenticated;

-- El ayudante, justo después de crear la cuenta: marca la clave de esta cuenta como temporal.
-- Solo vale para cuentas de negocio nuevas (menos de 1 día), para su propia cuenta.
create or replace function public.rest_clave_temporal_marcar() returns timestamptz
language plpgsql security definer set search_path = public as $$
declare u auth.users; e timestamptz := now() + interval '7 days';
begin
  select * into u from auth.users where id = auth.uid();
  if u.id is null or coalesce(u.is_anonymous, false) or u.email not like 'r%@pidoyido.app' then raise exception 'not_allowed'; end if;
  if u.created_at < now() - interval '1 day' then raise exception 'cuenta_vieja'; end if;
  insert into public.pyi_clave_temp (uid, expira, origen) values (u.id, e, 'ayudante')
    on conflict (uid) do update set expira = excluded.expira, origen = excluded.origen, vencida = false;
  return e;
end $$;
revoke execute on function public.rest_clave_temporal_marcar() from public, anon;
grant execute on function public.rest_clave_temporal_marcar() to authenticated;

-- ¿Mi clave es temporal? null = no; si sí: { expira, origen }.
create or replace function public.rest_clave_estado() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('expira', t.expira, 'origen', t.origen)
  from public.pyi_clave_temp t where t.uid = auth.uid() and not t.vencida
$$;
revoke execute on function public.rest_clave_estado() from public, anon;
grant execute on function public.rest_clave_estado() to authenticated;

-- El dueño crea su propia clave. Cierra las demás sesiones de esta cuenta y borra el código de recuperación viejo.
create or replace function public.rest_clave_propia(p_pass text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := auth.uid(); sid text := coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'session_id', '');
begin
  if u is null or not exists (select 1 from auth.users where id = u and email like 'r%@pidoyido.app') then raise exception 'not_allowed'; end if;
  if length(coalesce(p_pass, '')) < 6 then return 'clave_corta'; end if;
  update auth.users set encrypted_password = crypt(p_pass, gen_salt('bf')), updated_at = now() where id = u;
  delete from auth.sessions where user_id = u and id::text <> sid;
  delete from public.rest_recovery where owner = u;
  delete from public.pyi_clave_temp where uid = u;
  return 'ok';
end $$;
revoke execute on function public.rest_clave_propia(text) from public, anon;
grant execute on function public.rest_clave_propia(text) to authenticated;

-- Pido y Ido da una clave temporal nueva al dueño de un negocio. Devuelve { clave, phone, expira }.
create or replace function public.admin_clave_temporal(p_key text, p_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare o uuid; ph text; c text; e timestamptz := now() + interval '7 days';
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select r.owner, coalesce(nullif(c2.phone, ''), r.phone) into o, ph
    from public.restaurants r left join public.rest_contact c2 on c2.rest_id = r.id where r.id = p_id;
  if o is null then raise exception 'no_existe'; end if;
  -- 4 letras + 4 números, sin letras que se confunden (0/O, 1/I/L).
  c := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ', 1 + (get_byte(b, i) % 23), 1), '') from (select gen_random_bytes(4) b) x, generate_series(0, 3) i)
    || '-' || lpad(((('x' || encode(gen_random_bytes(3), 'hex'))::bit(24)::int) % 10000)::text, 4, '0');
  update auth.users set encrypted_password = crypt(c, gen_salt('bf')), updated_at = now() where id = o;
  delete from auth.sessions where user_id = o;
  delete from public.rest_recovery where owner = o;
  insert into public.pyi_clave_temp (uid, expira, origen) values (o, e, 'admin')
    on conflict (uid) do update set expira = excluded.expira, origen = excluded.origen, vencida = false;
  return jsonb_build_object('clave', c, 'phone', right(regexp_replace(coalesce(ph, ''), '\D', '', 'g'), 10), 'expira', e);
end $$;
revoke execute on function public.admin_clave_temporal(text, text) from public;
grant execute on function public.admin_clave_temporal(text, text) to anon, authenticated;

-- Claves temporales vencidas: se cambian por una clave al azar que nadie conoce y se cierran las sesiones.
-- El dueño pide entonces una clave temporal nueva a Pido y Ido.
create or replace function public.clave_temporal_vencer() returns integer
language plpgsql security definer set search_path = public, extensions as $$
declare n integer := 0; t record;
begin
  for t in select uid from public.pyi_clave_temp where not vencida and expira < now() for update loop
    update auth.users set encrypted_password = crypt(encode(gen_random_bytes(24), 'base64'), gen_salt('bf')), updated_at = now() where id = t.uid;
    delete from auth.sessions where user_id = t.uid;
    update public.pyi_clave_temp set vencida = true where uid = t.uid;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.clave_temporal_vencer() from public, anon, authenticated;

do $$ begin
  perform cron.unschedule('pyi-clave-temporal');
exception when others then null; end $$;
select cron.schedule('pyi-clave-temporal', '*/15 * * * *', $c$select public.clave_temporal_vencer()$c$);

notify pgrst, 'reload schema';
