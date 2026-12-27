-- O Studio usa a identidade verificada pelo Supabase e exige a sessão ainda ativa.
-- As políticas restritivas só reduzem permissões. As políticas atuais continuam necessárias.
set local lock_timeout = '3s';
create schema azo_studio_private;
revoke all on schema azo_studio_private from public, anon, authenticated;

-- Somente o resultado booleano da sessão corrente sai deste escopo.
create function azo_studio_private.current_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admins a
    join auth.users u on u.id = a.id
    join auth.sessions s on s.user_id = a.id
    where a.id = auth.uid()
      and a.active is true
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and s.id = nullif(auth.jwt()->>'session_id', '')::uuid
      and (s.not_after is null or s.not_after > now())
      and (auth.jwt()->>'exp')::bigint > extract(epoch from now())
  )
$$;
revoke all on function azo_studio_private.current_admin() from public, anon, authenticated;
grant usage on schema azo_studio_private to authenticated;
grant execute on function azo_studio_private.current_admin() to authenticated;

-- A gestão de contas permanece nos canais administrativos do servidor.
revoke insert, update, delete, truncate, references, trigger on public.admins from public, anon, authenticated;
create policy studio_guest_profile on public.admins as restrictive for select to anon using (false);
create policy studio_own_profile on public.admins as restrictive for select to authenticated
  using (id = (select auth.uid()) and (select azo_studio_private.current_admin()));
create policy studio_no_profile_changes on public.admins as restrictive for insert to authenticated, anon
  with check (false);
create policy studio_no_profile_updates on public.admins as restrictive for update to authenticated, anon
  using (false) with check (false);
create policy studio_no_profile_deletes on public.admins as restrictive for delete to authenticated, anon
  using (false);

revoke truncate, references, trigger on public.site_pages, public.assets, public.projects,
  public.project_settings, public.obras, public.obra_redirects from public, anon, authenticated;

do $guard$
declare
  target regclass;
  allowed text;
  public_write text;
begin
  foreach target in array array[
    'public.site_pages'::regclass, 'public.assets'::regclass,
    'public.projects'::regclass, 'public.project_settings'::regclass,
    'public.obras'::regclass, 'public.obra_redirects'::regclass,
    'storage.objects'::regclass
  ] loop
    if not (select relrowsecurity from pg_catalog.pg_class where oid = target) then
      raise exception 'RLS deve estar habilitado em %',target;
    end if;
    public_write := case when target = 'storage.objects'::regclass
      then 'bucket_id <> ''azo-media''' else 'false' end;
    allowed := public_write || ' or (select azo_studio_private.current_admin())';
    execute format('create policy studio_insert on %s as restrictive for insert to authenticated with check (%s)',target,allowed);
    execute format('create policy studio_update on %s as restrictive for update to authenticated using (%s) with check (%s)',target,allowed,allowed);
    execute format('create policy studio_delete on %s as restrictive for delete to authenticated using (%s)',target,allowed);
    execute format('create policy studio_guest_insert on %s as restrictive for insert to anon with check (%s)',target,public_write);
    execute format('create policy studio_guest_update on %s as restrictive for update to anon using (%s) with check (%s)',target,public_write,public_write);
    execute format('create policy studio_guest_delete on %s as restrictive for delete to anon using (%s)',target,public_write);
  end loop;
end;
$guard$;

-- Conteúdo fora de publicação exige a mesma sessão válida.
create policy studio_project_read on public.projects as restrictive for select to authenticated
  using (published is true or (select azo_studio_private.current_admin()));
create policy studio_work_read on public.obras as restrictive for select to authenticated
  using ((published is true and archived is false) or (select azo_studio_private.current_admin()));
create policy studio_redirect_read on public.obra_redirects as restrictive for select to authenticated
  using (active is true or (select azo_studio_private.current_admin()));
create policy studio_guest_project_read on public.projects as restrictive for select to anon using (published is true);
create policy studio_guest_work_read on public.obras as restrictive for select to anon using (published is true and archived is false);
create policy studio_guest_redirect_read on public.obra_redirects as restrictive for select to anon using (active is true);
