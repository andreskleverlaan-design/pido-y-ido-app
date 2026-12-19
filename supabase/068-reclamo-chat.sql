-- 068-reclamo-chat.sql — Reclamo con chat por pedido (19-12-2026).
-- «¿Algo salió mal?» abre un chat del pedido entre cliente y negocio (sin números; Pido y Ido puede leerlo).
-- El negocio propone una solución, el cliente la acepta o no. Sin respuesta en 24 h o sin acuerdo: Pido y Ido lo revisa.
-- El chat vive en el mismo pedido (orders.chat), así llega con la sincronización de siempre.

alter table public.orders
  add column if not exists issue_foto text,
  add column if not exists chat jsonb not null default '[]'::jsonb,
  add column if not exists chat_visto jsonb not null default '{}'::jsonb,
  add column if not exists sol jsonb,
  add column if not exists sol_resp text,
  add column if not exists issue_esc timestamptz,
  add column if not exists issue_fin text,
  add column if not exists bono_usado bigint,
  add column if not exists bono_desc integer not null default 0,
  add column if not exists recl_push_n integer,
  add column if not exists recl_adm_at timestamptz;
grant select (issue_foto, chat, chat_visto, sol, sol_resp, issue_esc, issue_fin, bono_usado, bono_desc) on public.orders to anon, authenticated;
create index if not exists orders_issue_idx on public.orders (issue_at desc) where issue is not null;

-- Fotos del reclamo: carpeta pública con nombre imposible de adivinar; cada quien sube solo a su carpeta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reclamos', 'reclamos', true, 1048576, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];
drop policy if exists reclamos_insert_own_folder on storage.objects;
create policy reclamos_insert_own_folder on storage.objects for insert to authenticated
  with check (bucket_id = 'reclamos' and (storage.foldername(name))[1] = ((select auth.uid()))::text);

create or replace function public.recl_ms() returns bigint language sql volatile as
$$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;
-- Solo fotos de nuestra carpeta «reclamos».
create or replace function public.recl_foto_ok(p text) returns text language sql immutable as
$$ select case when p ~ '^https://wzhedbeefiudwafxrynh\.supabase\.co/storage/v1/object/public/reclamos/[0-9a-f-]{36}/[A-Za-z0-9._-]{5,80}$' then p else null end $$;
create or replace function public.recl_txt(p text, n integer) returns text language sql stable as
$$ select left(btrim(public.pyi_clean(coalesce(p, ''))), n) $$;

-- El cliente abre el reclamo (ahora con foto). Sustituye a la de 016.
drop function if exists public.report_issue(bigint, text, text);
create or replace function public.report_issue(p_id bigint, p_kind text, p_note text, p_foto text default '')
returns text language plpgsql security definer set search_path to 'public' as $$
declare o public.orders;
begin
  if auth.uid() is null then return 'no_session'; end if;
  select * into o from public.orders where id = p_id and customer_uid = auth.uid() for update;
  if not found then return 'no_existe'; end if;
  if o.status <> 'entregado' then return 'cerrado'; end if;
  if o.issue is not null then return 'ya'; end if;
  if coalesce(o.delivered_at, o.created_at) < now() - interval '24 hours' then return 'tarde'; end if;
  if coalesce(btrim(p_kind), '') = '' then return 'vacio'; end if;
  update public.orders set issue = left(btrim(p_kind), 60), issue_note = nullif(left(btrim(coalesce(p_note, '')), 300), ''),
    issue_foto = public.recl_foto_ok(p_foto), issue_at = now(), chat = '[]'::jsonb,
    chat_visto = jsonb_build_object('cli', public.recl_ms())
  where id = p_id;
  return 'ok';
end $$;

-- Mensaje en el chat. p_quien: 'cli' (el cliente del pedido) o 'neg' (el negocio del pedido).
create or replace function public.recl_msg(p_id bigint, p_quien text, p_texto text, p_foto text default '')
returns text language plpgsql security definer set search_path to 'public' as $$
declare o public.orders; v_t text := public.recl_txt(p_texto, 500); v_f text := public.recl_foto_ok(p_foto); v_ms bigint := public.recl_ms(); m jsonb;
begin
  if auth.uid() is null then return 'no_session'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found or o.issue is null then return 'no_existe'; end if;
  if p_quien = 'cli' then if o.customer_uid is distinct from auth.uid() then return 'no_existe'; end if;
  elsif p_quien = 'neg' then if o.rest_id not in (select public.my_rest_ids()) then return 'no_existe'; end if;
  else return 'no_existe'; end if;
  if o.issue_done_at is not null then return 'cerrado'; end if;
  if v_t = '' and v_f is null then return 'vacio'; end if;
  if jsonb_array_length(o.chat) >= 200 then return 'lleno'; end if;
  m := jsonb_build_object('de', p_quien, 'at', v_ms);
  if v_t <> '' then m := m || jsonb_build_object('t', v_t); end if;
  if v_f is not null then m := m || jsonb_build_object('foto', v_f); end if;
  update public.orders set chat = chat || jsonb_build_array(m), chat_visto = chat_visto || jsonb_build_object(p_quien, v_ms) where id = p_id;
  return 'ok';
end $$;

create or replace function public.recl_visto(p_id bigint, p_quien text)
returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if p_quien = 'cli' then
    update public.orders set chat_visto = chat_visto || jsonb_build_object('cli', public.recl_ms()) where id = p_id and customer_uid = auth.uid() and issue is not null;
  elsif p_quien = 'neg' then
    update public.orders set chat_visto = chat_visto || jsonb_build_object('neg', public.recl_ms()) where id = p_id and rest_id in (select public.my_rest_ids()) and issue is not null;
  end if;
  return case when found then 'ok' else 'no' end;
end $$;

-- El negocio propone una solución: reenviar | bono (descuento en el próximo pedido) | devolver | otro.
create or replace function public.recl_sol(p_id bigint, p_sol jsonb)
returns text language plpgsql security definer set search_path to 'public' as $$
declare o public.orders; v_tipo text := coalesce(p_sol->>'tipo', ''); v_monto integer := 0; v_ms bigint := public.recl_ms(); s jsonb;
  v_txt text := public.recl_txt(p_sol->>'txt', 300);
begin
  if auth.uid() is null then return 'no_session'; end if;
  select * into o from public.orders where id = p_id and rest_id in (select public.my_rest_ids()) for update;
  if not found or o.issue is null then return 'no_existe'; end if;
  if o.issue_done_at is not null then return 'cerrado'; end if;
  if o.sol is not null and o.sol_resp is null then return 'pendiente'; end if;
  if v_tipo not in ('reenviar', 'bono', 'devolver', 'otro') then return 'tipo'; end if;
  if jsonb_array_length(o.chat) >= 200 then return 'lleno'; end if;
  if v_tipo in ('bono', 'devolver') then
    begin v_monto := coalesce((p_sol->>'monto')::integer, 0); exception when others then v_monto := 0; end;
    if v_monto < 500 or v_monto > greatest(o.total * 2, 20000) then return 'monto'; end if;
  end if;
  if v_tipo = 'otro' and length(v_txt) < 4 then return 'vacio'; end if;
  s := jsonb_build_object('tipo', v_tipo, 'txt', v_txt, 'at', v_ms);
  if v_monto > 0 then s := s || jsonb_build_object('monto', v_monto); end if;
  if v_tipo = 'devolver' then s := s || jsonb_build_object('medio', case when p_sol->>'medio' in ('Nequi', 'Daviplata', 'Efectivo') then p_sol->>'medio' else 'Nequi' end); end if;
  update public.orders set sol = s, sol_resp = null,
    chat = chat || jsonb_build_array(jsonb_build_object('de', 'neg', 'sol', s, 'at', v_ms)),
    chat_visto = chat_visto || jsonb_build_object('neg', v_ms)
  where id = p_id;
  return 'ok';
end $$;

-- El cliente acepta la solución o dice que no está de acuerdo (pasa a Pido y Ido).
create or replace function public.recl_resp(p_id bigint, p_ok boolean, p_texto text default '')
returns text language plpgsql security definer set search_path to 'public' as $$
declare o public.orders; v_ms bigint := public.recl_ms(); v_t text := public.recl_txt(p_texto, 300); v_nom text;
begin
  if auth.uid() is null then return 'no_session'; end if;
  select * into o from public.orders where id = p_id and customer_uid = auth.uid() for update;
  if not found or o.issue is null then return 'no_existe'; end if;
  if o.issue_done_at is not null then return 'cerrado'; end if;
  if o.sol is null or o.sol_resp is not null then return 'sin_propuesta'; end if;
  v_nom := coalesce(nullif(split_part(btrim(coalesce(o.customer->>'name', '')), ' ', 1), ''), 'El cliente');
  if p_ok then
    update public.orders set sol_resp = 'ok', issue_done_at = now(), issue_fin = 'acepto',
      chat = chat || jsonb_build_array(jsonb_build_object('de', 'sys', 't', v_nom || ' aceptó la solución. Reclamo resuelto.', 'at', v_ms)),
      chat_visto = chat_visto || jsonb_build_object('cli', v_ms)
    where id = p_id;
  else
    if length(v_t) < 3 then return 'vacio'; end if;
    update public.orders set sol_resp = 'no', issue_esc = coalesce(issue_esc, now()),
      chat = chat || jsonb_build_array(jsonb_build_object('de', 'cli', 't', v_t, 'at', v_ms),
        jsonb_build_object('de', 'sys', 't', 'No aceptó la propuesta. Pido y Ido revisa el reclamo.', 'at', v_ms + 1)),
      chat_visto = chat_visto || jsonb_build_object('cli', v_ms)
    where id = p_id;
  end if;
  return 'ok';
end $$;

-- Pido y Ido: todos los reclamos de los últimos 90 días, con el nombre del negocio.
create or replace function public.admin_reclamos(p_key text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(x order by x.issue_at desc) from (
    select o.id, o.rest_id, r.name as rest_name, coalesce(nullif(r.short, ''), r.name) as rest_short,
      jsonb_build_object('name', o.customer->>'name') as customer, o.items, o.total, o.subtotal, o.fee, o.mode, o.pay, o.status, o.wish,
      o.created_at, o.delivered_at, o.issue, o.issue_note, o.issue_foto, o.issue_at, o.issue_done_at, o.issue_esc, o.issue_fin,
      o.chat, o.chat_visto, o.sol, o.sol_resp
    from public.orders o join public.restaurants r on r.id = o.rest_id
    where o.issue is not null and o.issue_at > now() - interval '90 days'
    order by o.issue_at desc limit 300) x), '[]'::jsonb);
end $$;

create or replace function public.admin_recl_msg(p_key text, p_id bigint, p_texto text, p_foto text default '')
returns text language plpgsql security definer set search_path to 'public' as $$
declare v_t text := public.recl_txt(p_texto, 500); v_f text := public.recl_foto_ok(p_foto); v_ms bigint := public.recl_ms(); m jsonb;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if v_t = '' and v_f is null then return 'vacio'; end if;
  m := jsonb_build_object('de', 'pyi', 'at', v_ms);
  if v_t <> '' then m := m || jsonb_build_object('t', v_t); end if;
  if v_f is not null then m := m || jsonb_build_object('foto', v_f); end if;
  update public.orders set chat = chat || jsonb_build_array(m)
  where id = p_id and issue is not null and issue_done_at is null and jsonb_array_length(chat) < 220;
  return case when found then 'ok' else 'no' end;
end $$;

-- Cierre por Pido y Ido: cliente (a favor del cliente) | negocio | acepto (se arreglaron).
create or replace function public.admin_recl_cerrar(p_key text, p_id bigint, p_fin text, p_texto text default '')
returns text language plpgsql security definer set search_path to 'public' as $$
declare v_t text := public.recl_txt(p_texto, 300); v_ms bigint := public.recl_ms(); c jsonb := '[]'::jsonb;
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  if p_fin not in ('cliente', 'negocio', 'acepto') then return 'tipo'; end if;
  if v_t <> '' then c := c || jsonb_build_array(jsonb_build_object('de', 'pyi', 't', v_t, 'at', v_ms)); end if;
  c := c || jsonb_build_array(jsonb_build_object('de', 'sys', 'at', v_ms + 1, 't', 'Pido y Ido cerró el reclamo' ||
    case p_fin when 'cliente' then ' a favor del cliente.' when 'negocio' then ' a favor del negocio.' else ': se arreglaron.' end));
  update public.orders set issue_fin = p_fin, issue_done_at = now(), chat = chat || c
  where id = p_id and issue is not null and issue_done_at is null;
  return case when found then 'ok' else 'no' end;
end $$;

-- El botón viejo «Resuelto» (apps sin actualizar) sigue cerrando el reclamo; queda anotado que lo cerró el negocio.
create or replace function public.rest_issue_done(p_id bigint)
returns text language plpgsql security definer set search_path to 'public' as $$
begin
  update public.orders set issue_done_at = now(), issue_fin = coalesce(issue_fin, 'negocio_solo'),
    chat = chat || jsonb_build_array(jsonb_build_object('de', 'sys', 't', 'El negocio marcó el reclamo como resuelto.', 'at', public.recl_ms()))
  where id = p_id and rest_id in (select public.my_rest_ids()) and issue is not null and issue_done_at is null;
  return case when found then 'ok' else 'no' end;
end $$;

-- Los clientes no pueden tocar estas columnas por la puerta de atrás (el negocio tiene UPDATE por columnas, estas no están).
-- Descuento aceptado en un reclamo («bono»): se descuenta solo en el siguiente pedido del mismo cliente en el mismo negocio.
create or replace function public.orders_recl_bono() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare b record; v integer;
begin
  if new.customer_uid is null or new.wish is not null or coalesce(new.total, 0) <= 0 then return new; end if;
  select o.id, (o.sol->>'monto')::integer as monto into b from public.orders o
  where o.customer_uid = new.customer_uid and o.rest_id = new.rest_id and o.issue_fin = 'acepto' and o.sol->>'tipo' = 'bono'
    and (o.bono_usado is null or exists (select 1 from public.orders u where u.id = o.bono_usado
      and u.status in ('rechazado', 'cancelado', 'no_entregado', 'sin_respuesta')))
  order by o.id limit 1 for update;
  if not found or coalesce(b.monto, 0) <= 0 then return new; end if;
  v := least(b.monto, new.total);
  if new.pay = 'ef' and coalesce(new.cash_given, 0) = new.total then new.cash_given := new.total - v; end if;
  new.total := new.total - v; new.bono_desc := v;
  update public.orders set bono_usado = new.id where id = b.id;
  return new;
end $$;
drop trigger if exists orders_recl_bono on public.orders;
create trigger orders_recl_bono before insert on public.orders for each row execute function public.orders_recl_bono();

revoke all on function public.report_issue(bigint, text, text, text), public.recl_msg(bigint, text, text, text), public.recl_visto(bigint, text),
  public.recl_sol(bigint, jsonb), public.recl_resp(bigint, boolean, text), public.admin_reclamos(text), public.admin_recl_msg(text, bigint, text, text),
  public.admin_recl_cerrar(text, bigint, text, text), public.orders_recl_bono(), public.recl_ms(), public.recl_foto_ok(text), public.recl_txt(text, integer) from public, anon;
grant execute on function public.report_issue(bigint, text, text, text), public.recl_msg(bigint, text, text, text), public.recl_visto(bigint, text),
  public.recl_sol(bigint, jsonb), public.recl_resp(bigint, boolean, text), public.admin_reclamos(text), public.admin_recl_msg(text, bigint, text, text),
  public.admin_recl_cerrar(text, bigint, text, text) to authenticated;
