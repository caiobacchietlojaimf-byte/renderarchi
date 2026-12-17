-- Estúdio: projetos, nome, favorito, tipo e detalhes de cada render.
-- Só acrescenta: a versão anterior do site continua funcionando depois deste arquivo.

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  client text check (char_length(client) <= 80),
  created_at timestamptz not null default now()
);
create index projects_user_idx on public.projects (user_id, created_at desc);

alter table public.renders
  add column name text check (char_length(name) <= 120),
  add column project_id uuid references public.projects (id) on delete set null,
  add column favorite boolean not null default false,
  add column kind text not null default 'render' check (kind in ('render', 'edit')),
  add column extras text[] not null default '{}';
create index renders_project_idx on public.renders (project_id);

-- O navegador cuida dos próprios projetos; a RLS impede ver ou mexer nos de outra conta.
alter table public.projects enable row level security;
create policy "cuidar dos próprios projetos" on public.projects
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.projects from anon, authenticated;
grant select, delete on public.projects to authenticated;
grant insert (name, client), update (name, client) on public.projects to authenticated;
grant all on public.projects to service_role;

-- Do render, o navegador só altera nome, favorito e projeto (e o projeto precisa ser dele).
create policy "organizar os próprios renders" on public.renders
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (project_id is null or exists (
      select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())
    ))
  );
grant update (name, favorite, project_id) on public.renders to authenticated;

-- Substitui reserve_render, que fica até a versão nova do site estar no ar.
create function public.start_render(
  p_user uuid, p_light text, p_notes text, p_aspect text,
  p_name text, p_project uuid, p_kind text, p_extras text[]
) returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  update public.credits set balance = balance - 1 where user_id = p_user and balance > 0;
  if not found then return null; end if;
  insert into public.renders (user_id, light, notes, aspect_ratio, name, project_id, kind, extras)
    values (
      p_user, p_light, p_notes, p_aspect, p_name,
      (select id from public.projects where id = p_project and user_id = p_user),
      p_kind, p_extras
    ) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.start_render(uuid, text, text, text, text, uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.start_render(uuid, text, text, text, text, uuid, text, text[]) to service_role;
