-- Plano da conta e total de créditos usados, que não diminui quando um render é excluído.

alter table public.credits
  add column plan text not null default 'gratis',
  add column used integer not null default 0 check (used >= 0);

update public.credits c
  set used = (select count(*) from public.renders r where r.user_id = c.user_id and r.status <> 'failed');

create or replace function public.start_render(
  p_user uuid, p_light text, p_notes text, p_aspect text,
  p_name text, p_project uuid, p_kind text, p_extras text[]
) returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  update public.credits set balance = balance - 1, used = used + 1 where user_id = p_user and balance > 0;
  if not found then return null; end if;
  insert into public.renders (user_id, light, notes, aspect_ratio, name, project_id, kind, extras)
    values (
      p_user, p_light, p_notes, p_aspect, p_name,
      (select id from public.projects where id = p_project and user_id = p_user),
      p_kind, p_extras
    ) returning id into v_id;
  return v_id;
end $$;

create or replace function public.fail_render(p_render uuid, p_error text)
returns void language plpgsql set search_path = '' as $$
declare v_user uuid;
begin
  update public.renders set status = 'failed', error = p_error
    where id = p_render and status = 'processing' returning user_id into v_user;
  if v_user is not null then
    update public.credits set balance = balance + 1, used = greatest(used - 1, 0) where user_id = v_user;
  end if;
end $$;

-- A versão do site que usava esta função já saiu do ar.
drop function public.reserve_render(uuid, text, text, text);
