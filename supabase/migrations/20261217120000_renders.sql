-- Créditos e histórico de renders. O navegador só lê; toda escrita passa pelo servidor.

create table public.credits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance integer not null default 3 check (balance >= 0)
);

create table public.renders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id text,
  light text not null,
  notes text,
  aspect_ratio text not null,
  status text not null default 'processing' check (status in ('processing', 'done', 'failed')),
  format text check (format in ('png', 'webp', 'jpeg')),
  error text,
  created_at timestamptz not null default now()
);

create index renders_user_created_idx on public.renders (user_id, created_at desc);

alter table public.credits enable row level security;
alter table public.renders enable row level security;

create policy "ler os próprios créditos" on public.credits
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "ler os próprios renders" on public.renders
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.credits, public.renders from anon, authenticated;
grant select on public.credits, public.renders to authenticated;
grant all on public.credits, public.renders to service_role;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.credits (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.credits (user_id) select id from auth.users on conflict do nothing;

-- Desconta 1 crédito e abre o render na mesma transação. Retorna null sem saldo.
create function public.reserve_render(p_user uuid, p_light text, p_notes text, p_aspect text)
returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  update public.credits set balance = balance - 1 where user_id = p_user and balance > 0;
  if not found then return null; end if;
  insert into public.renders (user_id, light, notes, aspect_ratio)
    values (p_user, p_light, p_notes, p_aspect) returning id into v_id;
  return v_id;
end $$;

-- Marca a falha e devolve o crédito uma única vez.
create function public.fail_render(p_render uuid, p_error text)
returns void language plpgsql set search_path = '' as $$
declare v_user uuid;
begin
  update public.renders set status = 'failed', error = p_error
    where id = p_render and status = 'processing' returning user_id into v_user;
  if v_user is not null then
    update public.credits set balance = balance + 1 where user_id = v_user;
  end if;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.reserve_render(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.fail_render(uuid, text) from public, anon, authenticated;
grant execute on function public.reserve_render(uuid, text, text, text) to service_role;
grant execute on function public.fail_render(uuid, text) to service_role;

insert into storage.buckets (id, name, public) values ('renders', 'renders', false)
  on conflict (id) do nothing;
