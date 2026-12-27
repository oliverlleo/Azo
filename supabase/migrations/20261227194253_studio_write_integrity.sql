-- Contagem por administrador e minuto. Não grava conteúdo, arquivos ou dados de sessão.
create table azo_studio_private.write_windows (
  actor uuid not null,
  minute_start timestamptz not null,
  total integer not null check (total > 0),
  operations jsonb not null,
  primary key (actor, minute_start)
);
alter table azo_studio_private.write_windows enable row level security;
revoke all on azo_studio_private.write_windows from public, anon, authenticated;

create function azo_studio_private.count_studio_writes()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  window_start timestamptz := date_trunc('minute', clock_timestamp());
  op text := tg_table_name || '.' || tg_op;
  amount integer;
begin
  if auth.role() is distinct from 'authenticated' or actor_id is null then
    return null;
  end if;

  insert into azo_studio_private.write_windows as w(actor, minute_start, total, operations)
  values (actor_id, window_start, 1, jsonb_build_object(op, 1))
  on conflict (actor, minute_start) do update
    set total = w.total + 1,
        operations = jsonb_set(w.operations, array[op], to_jsonb(coalesce((w.operations ->> op)::integer, 0) + 1))
  returning total into amount;

  if amount > 600 then
    raise exception using errcode = 'PT429', message = 'Limite de alterações do painel atingido. Tente no próximo minuto.';
  end if;
  if amount = 1 then
    delete from azo_studio_private.write_windows
    where actor = actor_id and minute_start < window_start - interval '30 days';
  end if;
  return null;
end;
$$;
revoke all on function azo_studio_private.count_studio_writes() from public, anon, authenticated;

-- AFTER contabiliza uma vez por linha, inclusive no caso de UPSERT.
create trigger studio_write_count after insert or update or delete on public.site_pages
for each row execute function azo_studio_private.count_studio_writes();
create trigger studio_write_count after insert or update or delete on public.projects
for each row execute function azo_studio_private.count_studio_writes();
create trigger studio_write_count after insert or update or delete on public.assets
for each row execute function azo_studio_private.count_studio_writes();
create trigger studio_write_count after insert or update or delete on public.project_settings
for each row execute function azo_studio_private.count_studio_writes();
