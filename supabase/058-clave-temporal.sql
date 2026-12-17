-- 058-clave-temporal.sql: clave temporal para ayudar a un negocio a registrarse.
-- Un embajador aprobado registra el negocio con el WhatsApp del dueño y una clave temporal.
-- Pido y Ido mismo usa el botón «Clave temporal» en #/admin.
-- * La clave temporal vale 7 días. Después deja de funcionar sola (reloj cada 15 min).
-- * Cuando el dueño entra, la app le pide crear su propia clave. Al cambiarla se cierran las demás sesiones
--   (el ayudante queda afuera) y se borra un código de recuperación que el ayudante hubiera podido ver.
-- * Desde #/admin, Pido y Ido puede dar una clave temporal nueva a cualquier negocio (por ejemplo si olvidó la suya).

create table if not exists public.pyi_clave_temp (
  uid uuid primary key references auth.users(id) on delete cascade,
  expira timestamptz not null,
  origen text not null default 'embajador',  -- 'embajador' (registro asistido) o 'admin'
  vencida boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.pyi_clave_temp enable row level security;
revoke all on public.pyi_clave_temp from anon, authenticated;

-- Solo un EMBAJADOR APROBADO puede marcar una cuenta como temporal (no cualquiera que abra la app).
-- Lo llama la app con la sesión de embajador justo después de crear el negocio. Queda anotado quién ayudó
-- y el negocio queda unido a ese embajador (el dueño igual confirma «Te ayudó X. ¿Es correcto?»).
alter table public.pyi_clave_temp add column if not exists ayudante uuid references public.vendedores(id) on delete set null;
drop function if exists public.rest_clave_temporal_marcar();
create or replace function public.vend_ayuda_marcar(p_rest text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare v public.vendedores; r public.restaurants; u auth.users; e timestamptz := now() + interval '7 days';
begin
  select * into v from public.vendedores where id = auth.uid() and activo and estado = 'aprobado';
  if v.id is null then raise exception 'no_embajador'; end if;
  select * into r from public.restaurants where id = p_rest;
  if r.id is null then raise exception 'no_existe'; end if;
  select * into u from auth.users where id = r.owner;
  -- Solo una cuenta de negocio recién creada (última hora), que todavía no tenga clave temporal.
  if u.id is null or u.email not like 'r%@pidoyido.app' or u.created_at < now() - interval '1 hour' or r.created_at < now() - interval '1 hour' then raise exception 'cuenta_vieja'; end if;
  if exists (select 1 from public.pyi_clave_temp where uid = u.id) then raise exception 'ya'; end if;
  if public.vend_rest_phone(r.id) = v.phone then raise exception 'propio'; end if;
  -- Máximo 15 negocios ayudados por embajador por día.
  if (select count(*) from public.pyi_clave_temp where ayudante = v.id and created_at > now() - interval '1 day') >= 15 then raise exception 'limite'; end if;
  insert into public.pyi_clave_temp (uid, expira, origen, ayudante) values (u.id, e, 'embajador', v.id);
  insert into public.vendedor_negocios (rest_id, vendedor_id, meses)
    values (r.id, v.id, case when public.vend_es_oro(v.id) then 18 else 12 end) on conflict (rest_id) do nothing;
  return e;
end $$;
revoke execute on function public.vend_ayuda_marcar(text) from public, anon;
grant execute on function public.vend_ayuda_marcar(text) to authenticated;

-- ¿Mi clave es temporal? null = no; si sí: { expira, origen }.
create or replace function public.rest_clave_estado() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('expira', t.expira, 'origen', t.origen, 'ayudante', coalesce(v.nombre, ''))
  from public.pyi_clave_temp t left join public.vendedores v on v.id = t.ayudante where t.uid = auth.uid() and not t.vencida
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
  insert into public.pyi_clave_temp (uid, expira, origen, ayudante) values (o, e, 'admin', null)
    on conflict (uid) do update set expira = excluded.expira, origen = excluded.origen, ayudante = null, vencida = false, created_at = now();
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
