-- 063-controle.sql (controle 17 dic 2026). NOG NIET TOEGEPAST: alleen na «ja» van de eigenaar.
-- 1) rest_clave_propia alleen voor een cuenta met een clave temporal (anders kon iedereen met een open sessie
--    de clave veranderen zonder de oude te kennen en de dueño buitensluiten).
-- 2) Logboek pyi_audit voor gevoelige admin-acties (clave temporal, clave de facturación borrar, eigen clave gemaakt).
-- 3) Ontbrekende indexen op foreign keys (Supabase performance advisor).
-- 4) Vaste search_path op 3 functies (Supabase security advisor).
-- 5) riders: anon (zonder sessie) gaf «permission denied for function my_rest_ids_ok»; anon hoeft riders niet te lezen.

create table if not exists public.pyi_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null default '',     -- admin-correo, 'clave' (oude admin-link), of uid
  accion text not null,
  rest_id text,
  detalle jsonb not null default '{}'::jsonb
);
alter table public.pyi_audit enable row level security;
revoke all on public.pyi_audit from anon, authenticated;
create index if not exists pyi_audit_at on public.pyi_audit (at desc);

create or replace function public.pyi_actor() returns text
language sql stable security definer set search_path = public, auth as $$
  select case when public.admin_correo_ok() then coalesce((select email from auth.users where id = auth.uid()), 'correo')
              when auth.uid() is not null then auth.uid()::text else 'clave' end
$$;
revoke execute on function public.pyi_actor() from public, anon, authenticated;

create or replace function public.rest_clave_propia(p_pass text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := auth.uid(); sid text := coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'session_id', '');
begin
  if u is null or not exists (select 1 from auth.users where id = u and email like 'r%@pidoyido.app') then raise exception 'not_allowed'; end if;
  if not exists (select 1 from public.pyi_clave_temp where uid = u and not vencida) then raise exception 'not_allowed'; end if;
  if length(coalesce(p_pass, '')) < 6 then return 'clave_corta'; end if;
  update auth.users set encrypted_password = crypt(p_pass, gen_salt('bf')), updated_at = now() where id = u;
  delete from auth.sessions where user_id = u and id::text <> sid;
  delete from public.rest_recovery where owner = u;
  delete from public.pyi_clave_temp where uid = u;
  insert into public.pyi_audit (actor, accion, rest_id) select u::text, 'clave_propia', id from public.restaurants where owner = u limit 1;
  return 'ok';
end $$;
revoke execute on function public.rest_clave_propia(text) from public, anon;
grant execute on function public.rest_clave_propia(text) to authenticated;

create or replace function public.admin_clave_temporal(p_key text, p_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare o uuid; ph text; c text; e timestamptz := now() + interval '7 days';
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select r.owner, coalesce(nullif(c2.phone, ''), r.phone) into o, ph
    from public.restaurants r left join public.rest_contact c2 on c2.rest_id = r.id where r.id = p_id;
  if o is null then raise exception 'no_existe'; end if;
  c := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ', 1 + (get_byte(b, i) % 23), 1), '') from (select gen_random_bytes(4) b) x, generate_series(0, 3) i)
    || '-' || lpad(((('x' || encode(gen_random_bytes(3), 'hex'))::bit(24)::int) % 10000)::text, 4, '0');
  update auth.users set encrypted_password = crypt(c, gen_salt('bf')), updated_at = now() where id = o;
  delete from auth.sessions where user_id = o;
  delete from public.rest_recovery where owner = o;
  insert into public.pyi_clave_temp (uid, expira, origen, ayudante) values (o, e, 'admin', null)
    on conflict (uid) do update set expira = excluded.expira, origen = excluded.origen, ayudante = null, vencida = false, created_at = now();
  insert into public.pyi_audit (actor, accion, rest_id) values (public.pyi_actor(), 'admin_clave_temporal', p_id);
  return jsonb_build_object('clave', c, 'phone', right(regexp_replace(coalesce(ph, ''), '\D', '', 'g'), 10), 'expira', e);
end $$;

create or replace function public.admin_fact_clave_borrar(p_key text, p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  select owner into o from public.restaurants where id = p_id;
  if o is null then raise exception 'no_existe'; end if;
  delete from public.rest_fact_clave where owner = o;
  insert into public.pyi_audit (actor, accion, rest_id) values (public.pyi_actor(), 'admin_fact_clave_borrar', p_id);
  return true;
end $$;

create index if not exists pronto_links_rest_id_idx on public.pronto_links (rest_id);
create index if not exists push_subs_rest_id_idx on public.push_subs (rest_id);
create index if not exists pyi_clave_temp_ayudante_idx on public.pyi_clave_temp (ayudante);
create index if not exists rest_invites_rest_id_idx on public.rest_invites (rest_id);
create index if not exists rest_riders_rider_id_idx on public.rest_riders (rider_id);
create index if not exists rider_interes_rider_id_idx on public.rider_interes (rider_id);

alter function public.pyi_phone10(jsonb) set search_path = public;
alter function public.pyi_no_pago(public.orders) set search_path = public;
alter function public.vend_conf(text) set search_path = public;

revoke select on public.riders from anon;

notify pgrst, 'reload schema';
