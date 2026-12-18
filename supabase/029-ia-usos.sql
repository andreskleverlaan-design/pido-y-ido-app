-- 029: registro de lecturas de carta con IA por negocio (límite 10 al día en la Edge Function leer-carta).
-- Ya aplicado en Supabase el 2026-12-09 (apply_migration).
create table if not exists public.ia_usos (
  id bigserial primary key,
  rest_id text not null,
  fotos int not null default 1,
  platos int,
  at timestamptz not null default now()
);
create index if not exists ia_usos_rest_at on public.ia_usos (rest_id, at);
alter table public.ia_usos enable row level security;
revoke all on public.ia_usos from anon, authenticated;
