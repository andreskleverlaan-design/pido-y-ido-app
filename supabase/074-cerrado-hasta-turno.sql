-- 074 · «Cerrado» puesto a mano dura solo hasta el próximo turno (2026-12-19).
-- Julio's quedó días en «Cerrado» porque alguien tocó el botón. Ahora:
--   * al pasar open de true a false se guarda cerrado_at (trigger, sirve para rest_estado y para el PATCH del panel);
--   * el cron pyi-reabrir (cada 5 min) marca reabrir = true cuando el negocio está fuera de su horario,
--     y lo vuelve a abrir cuando empieza su siguiente turno;
--   * sin horario: se abre al día siguiente (hora Colombia).
-- Para cerrar varios días: «Días cerrado» (cerrado_dias) en el horario. Pausa (pausa_hasta) no cambia.
-- No toca negocios en revisión (aprobado = false) ni cuentas eliminadas.

alter table public.restaurants add column if not exists cerrado_at timestamptz;
alter table public.restaurants add column if not exists reabrir boolean not null default false;

create or replace function public.rest_cerrado_marca() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.open is distinct from old.open then
    new.cerrado_at := case when new.open then null else now() end;
    new.reabrir := false;
  end if;
  return new;
end $$;

drop trigger if exists zzz_cerrado on public.restaurants;
create trigger zzz_cerrado before update of open on public.restaurants
  for each row execute function public.rest_cerrado_marca();

create or replace function public.rest_reabrir() returns integer
language plpgsql security definer set search_path = public as $$
declare
  l timestamp := now() at time zone 'America/Bogota';
  n integer;
begin
  update public.restaurants r set reabrir = true
   where not r.open and r.cerrado_at is not null and not r.reabrir
     and r.horario is not null and not public.rest_turno(r, l, false);
  update public.restaurants r set open = true
   where not r.open and r.cerrado_at is not null and r.aprobado and r.eliminar_at is null
     and ((r.horario is not null and r.reabrir and public.rest_turno(r, l, false))
       or (r.horario is null and (r.cerrado_at at time zone 'America/Bogota')::date < l::date));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.rest_reabrir() from public, anon, authenticated;

select cron.unschedule('pyi-reabrir') where exists (select 1 from cron.job where jobname = 'pyi-reabrir');
select cron.schedule('pyi-reabrir', '*/5 * * * *', 'select public.rest_reabrir()');
