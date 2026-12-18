-- 060-admin-entrar.sql: Pido y Ido entra al panel de un negocio para dar soporte («Entrar como este negocio» en #/admin),
-- sin cambiar ni ver la clave del dueño. La sesión la crea la Edge Function admin-entrar. Aquí solo el registro de entradas.
create table if not exists public.pyi_admin_entradas (
  id bigint generated always as identity primary key,
  rest_id text not null,
  quien text not null default '',      -- correo del admin, o 'clave' si entró con la clave vieja de #/admin/<clave>
  created_at timestamptz not null default now()
);
alter table public.pyi_admin_entradas enable row level security;
revoke all on public.pyi_admin_entradas from anon, authenticated;
create index if not exists pyi_admin_entradas_rest on public.pyi_admin_entradas (rest_id, created_at desc);
