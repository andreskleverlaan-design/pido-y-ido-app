-- 086-fallos-app.sql · La app avisa sola cuando algo falla (dic 2026)
-- Una pantalla que se cae, datos que no cargan o la base de datos que rechaza algo: queda en app_fallos (una fila por fallo distinto),
-- sale en #/admin > En vivo y en beheer/, y suena en los celulares de la administración (push_admin, Edge Function avisos-fallos).
-- Sin datos personales: solo pantalla (sin números ni claves), mensaje técnico limpio, versión y tipo de celular.
-- Los celulares se cuentan con un número al azar que no está unido a ninguna cuenta; aquí solo queda su huella por fallo.

create table if not exists public.app_fallos (
  id bigint generated always as identity primary key,
  huella text not null unique,
  tipo text not null, pantalla text not null default '', mensaje text not null default '', donde text not null default '',
  version text not null default '', plataforma text not null default '',
  veces integer not null default 0, celulares integer not null default 0,
  primera timestamptz not null default now(), ultima timestamptz not null default now(),
  pedir_at timestamptz, avisado_at timestamptz, resuelto_at timestamptz
);
create table if not exists public.app_fallos_cel (
  fallo_id bigint not null references public.app_fallos(id) on delete cascade, cel text not null,
  primary key (fallo_id, cel)
);
create index if not exists app_fallos_ultima on public.app_fallos (ultima desc);
create index if not exists app_fallos_pedir on public.app_fallos (pedir_at desc) where pedir_at is not null;
alter table public.app_fallos enable row level security;
alter table public.app_fallos_cel enable row level security;
revoke all on public.app_fallos, public.app_fallos_cel from anon, authenticated;

-- Por si la app dejó pasar algo: fuera correos, números de 3 cifras o más y valores «=(…)».
create or replace function public.fallo_limpio(p text, p_max integer) returns text
language sql immutable set search_path = public as $$
  -- El código del error de la base de datos al principio (23514, PGRST202) sí se deja.
  select left(btrim(coalesce(substring(p from '^((PGRST\d{3}|[0-9A-Z]{5}) )'), '') ||
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(coalesce(p, ''), '^(PGRST\d{3}|[0-9A-Z]{5}) ', ''),
    '[^\s@]+@[^\s@]+', '…', 'g'), '=\([^)]*\)', '=(…)', 'g'), '\d{3,}', '#', 'g'), '\s+', ' ', 'g')), p_max)
$$;

-- La llama la app. No contesta nada y nunca falla hacia afuera.
create or replace function public.app_fallo(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_tipo text; v_pant text; v_msg text; v_donde text; v_ver text; v_h text; f public.app_fallos; v_nuevo integer; v_min integer; v_avisar boolean;
begin
  v_tipo := p->>'tipo';
  if v_tipo is null or v_tipo not in ('pantalla', 'carga', 'base', 'js', 'lento') then return; end if;
  v_pant := public.fallo_limpio(p->>'pantalla', 60); v_msg := public.fallo_limpio(p->>'mensaje', 200);
  v_donde := left(regexp_replace(coalesce(p->>'donde', ''), '[^\w.:-]', '', 'g'), 60);
  v_ver := left(regexp_replace(coalesce(p->>'version', ''), '[^\w.-]', '', 'g'), 30);
  if v_msg = '' then return; end if;
  -- El mismo error en varias pantallas es un solo fallo, menos cuando la pantalla es lo que falla.
  v_h := md5(v_tipo || '|' || v_msg || '|' || case when v_tipo in ('pantalla', 'lento') then v_pant else '' end);
  -- Tope por si alguien manda basura: 200 fallos distintos al día.
  if not exists (select 1 from public.app_fallos where huella = v_h)
     and (select count(*) from public.app_fallos where primera > now() - interval '1 day') >= 200 then return; end if;

  insert into public.app_fallos as a (huella, tipo, pantalla, mensaje, donde, version, plataforma, veces)
  values (v_h, v_tipo, v_pant, v_msg, v_donde, v_ver, left(regexp_replace(coalesce(p->>'plataforma', ''), '[^\w -]', '', 'g'), 20), 1)
  on conflict (huella) do update set veces = a.veces + 1, ultima = now(), donde = excluded.donde, version = excluded.version, plataforma = excluded.plataforma, pantalla = excluded.pantalla
  returning * into f;

  if f.celulares < 500 then
    insert into public.app_fallos_cel (fallo_id, cel) values (f.id, md5(f.id || '|' || left(coalesce(p->>'cel', ''), 40))) on conflict do nothing;
    get diagnostics v_nuevo = row_count;
    if v_nuevo > 0 then update public.app_fallos set celulares = celulares + 1 where id = f.id returning * into f; end if;
  end if;

  -- Ya estaba marcado como arreglado y volvió (con más de 1 hora de diferencia): cuenta como nuevo.
  if f.resuelto_at is not null and f.resuelto_at < now() - interval '1 hour' then
    update public.app_fallos set resuelto_at = null, avisado_at = null, pedir_at = null where id = f.id returning * into f;
  end if;

  -- Pantalla caída, datos que no cargan o la base de datos: aviso de una vez. Errores sueltos y lentitud: desde 3 celulares.
  v_min := case when v_tipo in ('js', 'lento') then 3 else 1 end;
  v_avisar := f.resuelto_at is null and f.pedir_at is null and f.celulares >= v_min
    and (select count(*) from public.app_fallos where pedir_at > now() - interval '1 hour') < 5;
  if v_avisar then
    update public.app_fallos set pedir_at = now() where id = f.id and pedir_at is null;
    if found then
      -- Si el aviso no sale, el fallo queda guardado igual.
      begin perform net.http_post(url := 'https://wzhedbeefiudwafxrynh.supabase.co/functions/v1/avisos-fallos',
        headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('id', f.id), timeout_milliseconds := 8000);
      exception when others then null; end;
    end if;
  end if;
exception when others then return;
end $$;

create or replace function public.admin_fallos(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.ultima desc) from (
    select id, tipo, pantalla, mensaje, donde, version, plataforma, veces, celulares, primera, ultima, avisado_at
    from public.app_fallos where resuelto_at is null and ultima > now() - interval '14 days' order by ultima desc limit 50) x), '[]'::jsonb);
end $$;

create or replace function public.admin_fallo_listo(p_key text, p_id bigint) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_ok(p_key) then raise exception 'not_admin'; end if;
  update public.app_fallos set resuelto_at = now() where id = p_id;
  return 'ok';
end $$;

revoke all on function public.fallo_limpio(text, integer), public.app_fallo(jsonb), public.admin_fallos(text), public.admin_fallo_listo(text, bigint) from public, anon, authenticated;
grant execute on function public.app_fallo(jsonb), public.admin_fallos(text), public.admin_fallo_listo(text, bigint) to anon, authenticated;

-- A los 30 días sin repetirse se borra.
do $$ begin perform cron.unschedule('pyi-fallos-limpia'); exception when others then null; end $$;
select cron.schedule('pyi-fallos-limpia', '27 4 * * *', $c$delete from public.app_fallos where ultima < now() - interval '30 days'$c$);
