-- 082-avisos-dueno.sql (2026-12-22)
-- «Avisos de pedidos» (Mi negocio): el dueño recibe cada pedido nuevo en su propio celular, aunque no haya entrado al panel ahí.
-- El celular se une con un código de 8 letras/números que crea el dueño (sirve 2 días y una sola vez), o directo desde el panel.
-- Recibir no da permiso de nada: para aceptar pedidos hay que entrar con la clave.
-- Nadie lee estas tablas directamente: todo pasa por las funciones de abajo. El id del celular (uuid) solo lo conocen ese celular y el dueño.

create table if not exists public.push_dueno (
  id uuid primary key default gen_random_uuid(),
  rest_id text not null references public.restaurants(id) on delete cascade,
  nombre text not null default '',
  platform text not null default 'web',
  endpoint text unique,
  p256dh text,
  auth text,
  token text unique,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  check (token is not null or (endpoint is not null and p256dh is not null and auth is not null))
);
create index if not exists push_dueno_rest on public.push_dueno(rest_id);
alter table public.push_dueno enable row level security;
revoke all on public.push_dueno from public, anon, authenticated;

create table if not exists public.push_dueno_codes (
  code text primary key,
  rest_id text not null references public.restaurants(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '2 days'
);
create index if not exists push_dueno_codes_rest on public.push_dueno_codes(rest_id);
alter table public.push_dueno_codes enable row level security;
revoke all on public.push_dueno_codes from public, anon, authenticated;

-- El negocio del dueño que llama (no empleados).
create or replace function public.pyi_mi_negocio() returns text
language sql stable security definer set search_path = '' as $$
  select id from public.restaurants where owner = auth.uid() order by created_at limit 1
$$;

-- El dueño crea un código. Uno por negocio: el anterior deja de servir.
create or replace function public.dueno_codigo() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rest text := public.pyi_mi_negocio();
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
  v_code text := '';
begin
  if v_rest is null then raise exception 'no_owner'; end if;
  -- Bytes 0-3 y 16-19: todos al azar en un uuid v4.
  for i in 0..7 loop
    v_code := v_code || substr(abc, 1 + get_byte(b, case when i < 4 then i else i + 12 end) % 31, 1);
  end loop;
  delete from public.push_dueno_codes where rest_id = v_rest or expires_at < now();
  insert into public.push_dueno_codes (code, rest_id) values (v_code, v_rest);
  return v_code;
end $$;

-- Nombre del negocio de un código que todavía sirve (null = no sirve).
create or replace function public.dueno_codigo_ver(p_code text) returns text
language sql stable security definer set search_path = '' as $$
  select r.name from public.push_dueno_codes c join public.restaurants r on r.id = c.rest_id
  where c.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) and c.expires_at > now()
$$;

-- Une este celular. Con código: cualquier celular. Sin código: el dueño, desde su panel.
create or replace function public.dueno_unir(p_code text, p_nombre text, p_sub jsonb, p_token text, p_platform text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rest text; v_id uuid; v_name text;
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_tok text := nullif(btrim(coalesce(p_token, '')), '');
  v_end text := nullif(p_sub->>'endpoint', '');
begin
  if auth.uid() is null then raise exception 'no_session'; end if;
  if v_tok is not null then
    if v_tok !~ '^[A-Za-z0-9_:.-]+$' or length(v_tok) not between 20 and 600 then return jsonb_build_object('error', 'bad'); end if;
    v_end := null;
  elsif v_end is null or v_end !~ '^https://' or length(v_end) > 600
    or coalesce(p_sub->'keys'->>'p256dh', '') = '' or coalesce(p_sub->'keys'->>'auth', '') = '' then
    return jsonb_build_object('error', 'bad');
  end if;
  if v_code = '' then
    v_rest := public.pyi_mi_negocio();
    if v_rest is null then return jsonb_build_object('error', 'no_owner'); end if;
  else
    select rest_id into v_rest from public.push_dueno_codes where code = v_code and expires_at > now() for update;
    if v_rest is null then return jsonb_build_object('error', 'codigo'); end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('push_dueno:' || v_rest));
  delete from public.push_dueno where (v_tok is not null and token = v_tok) or (v_end is not null and endpoint = v_end);
  if (select count(*) from public.push_dueno where rest_id = v_rest) >= 5 then return jsonb_build_object('error', 'max'); end if;
  insert into public.push_dueno (rest_id, nombre, platform, endpoint, p256dh, auth, token)
  values (v_rest, coalesce(nullif(left(public.pyi_clean(btrim(coalesce(p_nombre, ''))), 40), ''), 'Celular del dueño'),
    case when p_platform in ('ios', 'android', 'web-ios', 'web-android') then p_platform else 'web' end,
    v_end, case when v_end is not null then left(p_sub->'keys'->>'p256dh', 200) end, case when v_end is not null then left(p_sub->'keys'->>'auth', 100) end, v_tok)
  returning id into v_id;
  if v_code <> '' then delete from public.push_dueno_codes where code = v_code; end if;
  select name into v_name from public.restaurants where id = v_rest;
  return jsonb_build_object('id', v_id, 'rest', v_name);
end $$;

-- El celular cambió de dirección de avisos (el sistema la renueva a veces): se guarda la nueva. Devuelve si sigue unido.
create or replace function public.dueno_renovar(p_id uuid, p_sub jsonb, p_token text) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if coalesce(p_token, '') ~ '^[A-Za-z0-9_:.-]+$' and length(p_token) between 20 and 600 then
    delete from public.push_dueno where token = p_token and id <> p_id and exists (select 1 from public.push_dueno x where x.id = p_id);
    update public.push_dueno set token = p_token, endpoint = null, p256dh = null, auth = null where id = p_id;
  elsif coalesce(p_sub->>'endpoint', '') ~ '^https://' and length(p_sub->>'endpoint') <= 600
    and coalesce(p_sub->'keys'->>'p256dh', '') <> '' and coalesce(p_sub->'keys'->>'auth', '') <> '' then
    delete from public.push_dueno where endpoint = p_sub->>'endpoint' and id <> p_id and exists (select 1 from public.push_dueno x where x.id = p_id);
    update public.push_dueno set token = null, endpoint = p_sub->>'endpoint', p256dh = left(p_sub->'keys'->>'p256dh', 200), auth = left(p_sub->'keys'->>'auth', 100) where id = p_id;
  end if;
  return case when exists (select 1 from public.push_dueno where id = p_id) then 'ok' else 'no' end;
end $$;

-- Lo que ve el dueño en «Avisos de pedidos». duenos = sus celulares; otros = los que ya suenan por haber entrado al panel.
create or replace function public.dueno_lista() returns jsonb
language sql stable security definer set search_path = '' as $$
  with m as (select public.pyi_mi_negocio() as id)
  select jsonb_build_object(
    'duenos', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'nombre', d.nombre, 'platform', d.platform, 'activo', d.activo) order by d.created_at)
      from public.push_dueno d, m where d.rest_id = m.id), '[]'::jsonb),
    'otros', coalesce((select jsonb_agg(jsonb_build_object('nombre', x.nombre, 'platform', x.platform) order by x.nombre nulls first)
      from (
        select (select nullif(s.name, '') from public.rest_staff s where s.uid = p.uid and s.rest_id = p.rest_id) as nombre,
            case when p.endpoint like 'https://web.push.apple.com/%' then 'web-ios' else 'web' end as platform
          from public.push_subs p, m where p.rest_id = m.id and not exists (select 1 from public.push_dueno d where d.endpoint = p.endpoint)
        union all
        select (select nullif(s.name, '') from public.rest_staff s where s.uid = n.uid and s.rest_id = n.rest_id), n.platform
          from public.push_native n, m where n.rest_id = m.id and not exists (select 1 from public.push_dueno d where d.token = n.token)
      ) x), '[]'::jsonb))
$$;

-- El interruptor «Avisarme de cada pedido»: prende o apaga todos los celulares del dueño.
create or replace function public.dueno_activo(p_on boolean) returns integer
language sql volatile security definer set search_path = '' as $$
  with u as (update public.push_dueno set activo = coalesce(p_on, false) where rest_id = public.pyi_mi_negocio() returning 1)
  select count(*)::integer from u
$$;

-- Quitar un celular: el dueño desde la lista, o el mismo celular (conoce su id).
create or replace function public.dueno_quitar(p_id uuid) returns text
language sql volatile security definer set search_path = '' as $$
  with d as (delete from public.push_dueno where id = p_id returning 1)
  select case when exists (select 1 from d) then 'ok' else 'no' end
$$;

revoke all on function public.pyi_mi_negocio(), public.dueno_codigo(), public.dueno_codigo_ver(text), public.dueno_unir(text, text, jsonb, text, text),
  public.dueno_renovar(uuid, jsonb, text), public.dueno_lista(), public.dueno_activo(boolean), public.dueno_quitar(uuid) from public, anon, authenticated;
grant execute on function public.dueno_codigo(), public.dueno_codigo_ver(text), public.dueno_unir(text, text, jsonb, text, text),
  public.dueno_renovar(uuid, jsonb, text), public.dueno_lista(), public.dueno_activo(boolean), public.dueno_quitar(uuid) to authenticated;

-- Administración: un negocio con el celular del dueño activo sí recibe avisos (admin_list y admin_sin_avisos, versión viva).
do $$
declare f text; d text; n text;
begin
  foreach f in array array['public.admin_list(text)', 'public.admin_operacion(text,integer)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('push_dueno' in d) > 0 then continue; end if;
    n := replace(d, 'exists (select 1 from public.push_native p where p.rest_id = r.id)',
      'exists (select 1 from public.push_native p where p.rest_id = r.id) or exists (select 1 from public.push_dueno pd where pd.rest_id = r.id and pd.activo)');
    if n = d then raise exception '%: no se encontró la condición de avisos', f; end if;
    execute n;
  end loop;
  d := pg_get_functiondef('public.admin_sin_avisos(text)'::regprocedure);
  if position('push_dueno' in d) = 0 then
    n := replace(d, 'and not exists (select 1 from public.push_native n where n.rest_id = r.id)',
      'and not exists (select 1 from public.push_native n where n.rest_id = r.id) and not exists (select 1 from public.push_dueno pd where pd.rest_id = r.id and pd.activo)');
    if n = d then raise exception 'admin_sin_avisos: no se encontró la condición de avisos'; end if;
    execute n;
  end if;
end $$;
