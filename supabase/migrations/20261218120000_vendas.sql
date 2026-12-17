-- Planos mensais, pedidos e log de uso. Pode ser executado mais de uma vez.

create table if not exists public.plans (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$' and id <> 'gratis'),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  price_cents integer not null check (price_cents between 0 and 10000000),
  images integer check (images > 0), -- vazio = sem limite
  active boolean not null default true,
  highlight boolean not null default false,
  sort integer not null default 0
);

-- O pedido guarda o preço e o limite do dia da compra; mudar o plano depois não altera vendas antigas.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity,
  user_id uuid references auth.users (id) on delete set null,
  plan_id text not null references public.plans (id),
  plan_name text not null,
  images integer,
  price_cents integer not null,
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'cancelado', 'reembolsado')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  closed_at timestamptz
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_user_idx on public.orders (user_id);
create unique index if not exists orders_one_pending_idx on public.orders (user_id) where status = 'pendente';

create table if not exists public.logs (
  id bigint generated always as identity primary key,
  type text not null,
  user_id uuid references auth.users (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists logs_created_idx on public.logs (created_at desc);
create index if not exists logs_type_idx on public.logs (type, created_at desc);
create index if not exists logs_user_idx on public.logs (user_id);

alter table public.credits
  add column if not exists plan_until timestamptz,
  add column if not exists unlimited boolean not null default false,
  add column if not exists blocked boolean not null default false;
-- Render feito em plano sem limite não gasta crédito, então também não devolve.
alter table public.renders add column if not exists charged boolean not null default true;

alter table public.plans enable row level security;
alter table public.orders enable row level security;
alter table public.logs enable row level security;
revoke all on public.plans, public.orders, public.logs from anon, authenticated;
grant select on public.plans to anon, authenticated;
grant select on public.orders to authenticated;
grant all on public.plans, public.orders, public.logs to service_role;

drop policy if exists "ver os planos à venda" on public.plans;
create policy "ver os planos à venda" on public.plans for select to anon, authenticated using (active);
drop policy if exists "ver os próprios pedidos" on public.orders;
create policy "ver os próprios pedidos" on public.orders
  for select to authenticated using ((select auth.uid()) = user_id);

insert into public.plans (id, name, price_cents, images, highlight, sort) values
  ('starter', 'Starter', 1990, 20, false, 1),
  ('pro', 'Pro', 3990, 50, true, 2),
  ('max', 'Max', 14990, null, false, 3)
on conflict (id) do nothing;

-- Log: conta criada e fim de cada geração entram sozinhos; o resto o servidor registra.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.credits (user_id) values (new.id) on conflict do nothing;
  insert into public.logs (type, user_id, detail) values ('conta', new.id, 'Conta criada');
  return new;
end $$;

create or replace function public.log_render() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'done' then
    insert into public.logs (type, user_id, detail)
      values ('render', new.user_id, case new.kind when 'edit' then 'Ajuste por texto' else 'Render, luz ' || new.light end);
  -- Fila cheia não é falha: o site tenta de novo sozinho.
  elsif new.error is null or new.error not like 'Gerador recusou: 429%' or new.error like '%daily_limit%' then
    insert into public.logs (type, user_id, detail) values ('falha', new.user_id, coalesce(new.error, ''));
  end if;
  return new;
end $$;
drop trigger if exists on_render_finished on public.renders;
create trigger on_render_finished after update of status on public.renders
  for each row when (old.status = 'processing' and new.status <> 'processing')
  execute function public.log_render();

-- O que aconteceu antes de existir o log.
do $$
begin
  if not exists (select 1 from public.logs) then
    insert into public.logs (type, user_id, detail, created_at)
      select * from (
        select 'conta', id, 'Conta criada', created_at from auth.users
        union all
        select case status when 'done' then 'render' else 'falha' end, user_id,
          case when status = 'failed' then coalesce(error, '') when kind = 'edit' then 'Ajuste por texto' else 'Render, luz ' || light end,
          created_at
        from public.renders where status <> 'processing'
      ) old order by 4;
  end if;
end $$;

-- Retorna null quando a conta está bloqueada ou sem saldo.
create or replace function public.start_render(
  p_user uuid, p_light text, p_notes text, p_aspect text,
  p_name text, p_project uuid, p_kind text, p_extras text[]
) returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid; v_free boolean;
begin
  update public.credits set
      balance = case when unlimited and plan_until > now() then balance else balance - 1 end,
      used = used + 1
    where user_id = p_user and not blocked and (balance > 0 or (unlimited and plan_until > now()))
    returning unlimited and coalesce(plan_until > now(), false) into v_free;
  if not found then return null; end if;
  insert into public.renders (user_id, light, notes, aspect_ratio, name, project_id, kind, extras, charged)
    values (
      p_user, p_light, p_notes, p_aspect, p_name,
      (select id from public.projects where id = p_project and user_id = p_user),
      p_kind, p_extras, not v_free
    ) returning id into v_id;
  return v_id;
end $$;

create or replace function public.fail_render(p_render uuid, p_error text)
returns void language plpgsql set search_path = '' as $$
declare v_user uuid; v_charged boolean;
begin
  update public.renders set status = 'failed', error = p_error
    where id = p_render and status = 'processing' returning user_id, charged into v_user, v_charged;
  if v_user is not null then
    update public.credits set balance = balance + v_charged::int, used = greatest(used - 1, 0) where user_id = v_user;
  end if;
end $$;

-- Um pedido em aberto por conta: pedir de novo o mesmo plano devolve o que já existe.
create or replace function public.create_order(p_user uuid, p_plan text)
returns uuid language plpgsql set search_path = '' as $$
declare v_plan public.plans; v_id uuid;
begin
  perform 1 from public.credits where user_id = p_user for update;
  select * into v_plan from public.plans where id = p_plan and active;
  if not found then return null; end if;
  select id into v_id from public.orders
    where user_id = p_user and status = 'pendente' and plan_id = p_plan
      and price_cents = v_plan.price_cents and images is not distinct from v_plan.images;
  if found then return v_id; end if;
  update public.orders set status = 'cancelado', closed_at = now() where user_id = p_user and status = 'pendente';
  insert into public.orders (user_id, plan_id, plan_name, images, price_cents)
    values (p_user, v_plan.id, v_plan.name, v_plan.images, v_plan.price_cents) returning id into v_id;
  insert into public.logs (type, user_id, detail) values ('pedido', p_user, 'Pediu o plano ' || v_plan.name);
  return v_id;
end $$;

-- Põe um mês do plano na conta e soma as imagens dele.
create or replace function public.activate_order(p_order public.orders)
returns void language sql set search_path = '' as $$
  update public.credits set
    plan_until = (case when plan = p_order.plan_id and plan_until > now() then plan_until else now() end) + interval '1 month',
    plan = p_order.plan_id,
    unlimited = p_order.images is null,
    balance = balance + coalesce(p_order.images, 0)
  where user_id = p_order.user_id;
$$;

-- Muda a situação do pedido e, com ela, o plano da conta. Retorna false se a mudança não cabe mais.
create or replace function public.settle_order(p_order uuid, p_status text, p_actor uuid)
returns boolean language plpgsql set search_path = '' as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order for update;
  if not found or v_order.user_id is null and p_status = 'pago' then return false; end if;

  if p_status = 'pago' and v_order.status = 'pendente' then
    update public.orders set status = 'pago', paid_at = now() where id = p_order;
    perform public.activate_order(v_order);
  elsif p_status = 'cancelado' and v_order.status = 'pendente' then
    update public.orders set status = 'cancelado', closed_at = now() where id = p_order;
  elsif p_status = 'reembolsado' and v_order.status = 'pago' then
    update public.orders set status = 'reembolsado', closed_at = now() where id = p_order;
    update public.credits set balance = greatest(balance - coalesce(v_order.images, 0), 0) where user_id = v_order.user_id;
    update public.credits set plan_until = plan_until - interval '1 month'
      where user_id = v_order.user_id and plan = v_order.plan_id;
    update public.credits set plan = 'gratis', plan_until = null, unlimited = false
      where user_id = v_order.user_id and plan = v_order.plan_id and plan_until <= now();
  else
    return false;
  end if;

  insert into public.logs (type, user_id, actor_id, detail)
    values ('pedido', v_order.user_id, p_actor, 'Pedido ' || v_order.number || ' (' || v_order.plan_name || ') ' || p_status);
  return true;
end $$;

-- Um mês de plano sem cobrança: entra nos pedidos com valor zero, então não conta como venda.
create or replace function public.gift_plan(p_user uuid, p_plan text, p_actor uuid)
returns boolean language plpgsql set search_path = '' as $$
declare v_plan public.plans; v_order public.orders;
begin
  perform 1 from public.credits where user_id = p_user for update;
  if not found then return false; end if;
  select * into v_plan from public.plans where id = p_plan;
  if not found then return false; end if;
  insert into public.orders (user_id, plan_id, plan_name, images, price_cents, status, paid_at)
    values (p_user, v_plan.id, v_plan.name, v_plan.images, 0, 'pago', now()) returning * into v_order;
  perform public.activate_order(v_order);
  insert into public.logs (type, user_id, actor_id, detail)
    values ('pedido', p_user, p_actor, 'Pedido ' || v_order.number || ' (' || v_plan.name || ') dado como cortesia');
  return true;
end $$;

-- Plano que vale hoje: depois do vencimento a conta volta ao Grátis.
create or replace function public.current_plan(p_credits public.credits)
returns text language sql stable set search_path = '' as $$
  select case when p_credits.plan <> 'gratis' and p_credits.plan_until <= now() then 'gratis' else p_credits.plan end;
$$;

-- Leituras do painel. Usam o e-mail da conta, por isso rodam com o dono do banco e só o servidor as chama.
create or replace function public.admin_dashboard(p_days integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  z constant text := 'America/Sao_Paulo';
  v_today date := (now() at time zone z)::date;
  v_first date := v_today - (least(greatest(p_days, 1), 366) - 1);
  v_from timestamptz := v_first::timestamp at time zone z;
  v_before timestamptz := (v_first - (v_today - v_first + 1))::timestamp at time zone z;
begin
  return jsonb_build_object(
    'revenue', (select coalesce(sum(price_cents), 0) from public.orders where status = 'pago' and paid_at >= v_from),
    'revenueBefore', (select coalesce(sum(price_cents), 0) from public.orders where status = 'pago' and paid_at >= v_before and paid_at < v_from),
    'sales', (select count(*) from public.orders where status = 'pago' and price_cents > 0 and paid_at >= v_from),
    'pending', (select count(*) from public.orders where status = 'pendente'),
    'pendingCents', (select coalesce(sum(price_cents), 0) from public.orders where status = 'pendente'),
    'users', (select count(*) from auth.users),
    'newUsers', (select count(*) from auth.users where created_at >= v_from),
    'subscribers', (select count(*) from public.credits c where public.current_plan(c) <> 'gratis'),
    'images', (select count(*) from public.logs where type = 'render' and created_at >= v_from),
    'failed', (select count(*) from public.logs where type = 'falha' and created_at >= v_from),
    'running', (select count(*) from public.renders where status = 'processing'),
    'days', (
      select jsonb_agg(jsonb_build_object(
        'day', d::date,
        'cents', (select coalesce(sum(price_cents), 0) from public.orders
          where status = 'pago' and paid_at >= d at time zone z and paid_at < (d + interval '1 day') at time zone z),
        'images', (select count(*) from public.logs
          where type = 'render' and created_at >= d at time zone z and created_at < (d + interval '1 day') at time zone z)
      ) order by d)
      from generate_series(v_first::timestamp, v_today::timestamp, interval '1 day') d
    ),
    'plans', (
      select coalesce(jsonb_agg(jsonb_build_object('name', name, 'count', n) order by place), '[]') from (
        select 'Grátis' as name, -1 as place, (select count(*) from public.credits c where public.current_plan(c) = 'gratis') as n
        union all
        select p.name, p.sort, (select count(*) from public.credits c where public.current_plan(c) = p.id) from public.plans p
      ) t where n > 0 or place >= 0
    ),
    'lights', (
      select coalesce(jsonb_agg(jsonb_build_object('light', light, 'count', n) order by n desc), '[]') from (
        select light, count(*) n from public.renders
        where status = 'done' and kind = 'render' and created_at >= v_from group by light
      ) t
    ),
    'top', (
      select coalesce(jsonb_agg(jsonb_build_object('email', u.email, 'count', t.n) order by t.n desc), '[]') from (
        select user_id, count(*) n from public.logs
        where type = 'render' and user_id is not null and created_at >= v_from
        group by user_id order by n desc limit 5
      ) t join auth.users u on u.id = t.user_id
    )
  );
end $$;

create or replace function public.admin_orders(p_status text, p_search text, p_offset integer, p_limit integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(t) order by t.number desc), '[]') from (
    select o.id, o.number, u.email, o.plan_name as plan, o.images, o.price_cents as cents, o.status,
      o.created_at as "createdAt", o.paid_at as "paidAt"
    from public.orders o left join auth.users u on u.id = o.user_id
    where (p_status = '' or o.status = p_status)
      and (p_search = '' or o.number::text = p_search or strpos(lower(coalesce(u.email, '')), lower(p_search)) > 0)
    order by o.number desc offset p_offset limit p_limit
  ) t;
$$;

create or replace function public.admin_users(p_filter text, p_search text, p_offset integer, p_limit integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(t) order by t."createdAt" desc, t.id), '[]') from (
    select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'name', '') as name, u.email_confirmed_at is not null as confirmed,
      u.created_at as "createdAt", u.last_sign_in_at as "lastSeen",
      coalesce(c.balance, 0) as balance, coalesce(c.used, 0) as used,
      coalesce(p.name, 'Grátis') as plan, case when p.id is not null then c.plan_until end as "planUntil",
      coalesce(p.id is not null and c.unlimited, false) as unlimited,
      coalesce(c.blocked, false) as blocked, coalesce(c.admin, false) as admin
    from auth.users u
    left join public.credits c on c.user_id = u.id
    left join public.plans p on p.id = public.current_plan(c)
    where (p_search = '' or strpos(lower(coalesce(u.email, '') || ' ' || coalesce(u.raw_user_meta_data ->> 'name', '')), lower(p_search)) > 0)
      and case p_filter when 'assinantes' then p.id is not null when 'bloqueadas' then c.blocked else true end
    order by u.created_at desc, u.id offset p_offset limit p_limit
  ) t;
$$;

create or replace function public.admin_logs(p_type text, p_search text, p_offset integer, p_limit integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(t) order by t."createdAt" desc, t.id desc), '[]') from (
    select l.id, l.type, u.email, a.email as actor, l.detail, l.created_at as "createdAt"
    from public.logs l left join auth.users u on u.id = l.user_id left join auth.users a on a.id = l.actor_id
    where (p_type = '' or l.type = p_type)
      and (p_search = '' or strpos(lower(coalesce(u.email, '') || ' ' || l.detail), lower(p_search)) > 0)
    order by l.created_at desc, l.id desc offset p_offset limit p_limit
  ) t;
$$;

create or replace function public.admin_plans()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.id), '[]') from (
    select p.id, p.name, p.price_cents as cents, p.images, p.active, p.highlight, p.sort,
      (select count(*) from public.credits c where public.current_plan(c) = p.id) as subscribers
    from public.plans p
  ) t;
$$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'handle_new_user', 'log_render', 'start_render', 'fail_render', 'create_order', 'activate_order', 'settle_order',
      'gift_plan', 'current_plan', 'admin_dashboard', 'admin_orders', 'admin_users', 'admin_logs', 'admin_plans')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- Confirmação: deve listar Starter, Pro e Max.
select name as plano, price_cents / 100.0 as preco, images as imagens from public.plans order by price_cents;
