-- 041-tipo-otro.sql · «Otro negocio»: quien lo elige escribe qué tipo de negocio es (ej.: Papelería, Óptica).
-- Negocios: columna restaurants.tipo (la llena el dueño al registrarse o en Mi negocio > Datos).
-- Sugerencias de clientes: pronto_suggest.tipo (formulario «Sugerir un negocio»).
alter table public.restaurants add column if not exists tipo text;
alter table public.restaurants drop constraint if exists restaurants_tipo_len;
alter table public.restaurants add constraint restaurants_tipo_len check (tipo is null or length(tipo) <= 40);
grant insert (tipo), update (tipo) on public.restaurants to authenticated;

alter table public.pronto_suggest add column if not exists tipo text;
alter table public.pronto_suggest drop constraint if exists pronto_suggest_tipo_len;
alter table public.pronto_suggest add constraint pronto_suggest_tipo_len check (tipo is null or length(tipo) <= 40);

drop function if exists public.suggest_biz(text, text, text, text, text);
create or replace function public.suggest_biz(p_slug text, p_name text, p_kind text, p_town text, p_note text, p_tipo text default '')
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'no_session'; end if;
  if (select count(*) from public.pronto_suggest where uid = auth.uid() and created_at > now() - interval '1 day') >= 5 then return 'limite'; end if;
  insert into public.pronto_suggest (slug, name, kind, town, note, tipo)
  values (p_slug, btrim(p_name), p_kind, btrim(p_town), nullif(btrim(coalesce(p_note, '')), ''),
          case when p_kind = 'otro' then nullif(left(btrim(coalesce(p_tipo, '')), 40), '') end)
  on conflict (slug, uid) do nothing;
  insert into public.pronto_votes (slug, uid) values (p_slug, auth.uid()) on conflict do nothing;
  return 'ok';
end $$;
revoke execute on function public.suggest_biz(text, text, text, text, text, text) from public;
grant execute on function public.suggest_biz(text, text, text, text, text, text) to authenticated;

drop function if exists public.pronto_extra();
create function public.pronto_extra()
returns table(slug text, name text, kind text, town text, tipo text)
language sql stable security definer set search_path = public as $$
  with agg as (
    select s.slug, bool_or(s.status = 'aprobado') ok, bool_or(s.status = 'rechazado') no, count(distinct s.uid) n
    from public.pronto_suggest s group by s.slug
  )
  select distinct on (s.slug) s.slug, s.name, s.kind, s.town, s.tipo
  from public.pronto_suggest s join agg on agg.slug = s.slug
  where not agg.no and (agg.ok or agg.n >= 3)
  order by s.slug, (s.status = 'aprobado') desc, s.id;
$$;
grant execute on function public.pronto_extra() to anon, authenticated;

-- Admin: el tipo escrito también sale en Negocios y Lo piden.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.admin_list(text)'::regprocedure);
  if d not like '%''tipo'', r.tipo%' then
    d := replace(d, '''kind'', r.kind,', '''kind'', r.kind, ''tipo'', r.tipo,');
    execute d;
  end if;
  d := pg_get_functiondef('public.admin_pronto(text)'::regprocedure);
  if d not like '%''tipo'', g.tipo%' then
    d := replace(d, '''kind'', g.kind,', '''kind'', g.kind, ''tipo'', g.tipo,');
    execute d;
  end if;
end $$;
