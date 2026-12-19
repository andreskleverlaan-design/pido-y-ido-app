-- 028: Mis domiciliarios: quién trabaja hoy, nota privada y nombre propio por negocio. (Aplicado 2026-12-09 vía apply_migration.)
alter table public.rest_riders add column if not exists hoy date;
alter table public.rest_riders add column if not exists nota text;
alter table public.rest_riders add column if not exists alias text;
do $$ begin
  alter table public.rest_riders add constraint rest_riders_nota_len check (char_length(coalesce(nota, '')) <= 200 and char_length(coalesce(alias, '')) <= 60);
exception when duplicate_object then null; end $$;
grant select, insert, update, delete on public.rest_riders to authenticated;
