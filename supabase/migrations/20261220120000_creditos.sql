-- Créditos avulsos para quem tem plano ativo. Pode ser executado mais de uma vez.
-- O saldo continua guardado em imagens; o site mostra 10 créditos para cada imagem.

alter table public.plans add column if not exists kind text not null default 'plano' check (kind in ('plano', 'avulso'));
alter table public.orders add column if not exists kind text not null default 'plano' check (kind in ('plano', 'avulso'));
alter table public.plans drop constraint if exists plans_avulso_check;
alter table public.plans add constraint plans_avulso_check check (kind = 'plano' or images is not null);

-- Entram fora da venda: confira os preços no painel adm e marque "À venda no site".
insert into public.plans (id, name, price_cents, images, kind, active, sort) values
  ('avulso-100', '100 créditos', 490, 10, 'avulso', false, 101),
  ('avulso-300', '300 créditos', 1390, 30, 'avulso', false, 102),
  ('avulso-500', '500 créditos', 2190, 50, 'avulso', false, 103)
on conflict (id) do nothing;

-- Um pedido em aberto por conta. Crédito avulso só para quem tem plano ativo com limite.
create or replace function public.create_order(p_user uuid, p_plan text)
returns uuid language plpgsql set search_path = '' as $$
declare v_plan public.plans; v_credits public.credits; v_id uuid;
begin
  select * into v_credits from public.credits where user_id = p_user for update;
  select * into v_plan from public.plans where id = p_plan and active;
  if not found then return null; end if;
  if v_plan.kind = 'avulso' and (public.current_plan(v_credits) = 'gratis' or v_credits.unlimited) is not false then return null; end if;
  select id into v_id from public.orders
    where user_id = p_user and status = 'pendente' and plan_id = p_plan
      and price_cents = v_plan.price_cents and images is not distinct from v_plan.images;
  if found then return v_id; end if;
  update public.orders set status = 'cancelado', closed_at = now() where user_id = p_user and status = 'pendente';
  insert into public.orders (user_id, plan_id, plan_name, images, price_cents, kind)
    values (p_user, v_plan.id, v_plan.name, v_plan.images, v_plan.price_cents, v_plan.kind) returning id into v_id;
  insert into public.logs (type, user_id, detail)
    values ('pedido', p_user, case v_plan.kind when 'avulso' then 'Pediu ' else 'Pediu o plano ' end || v_plan.name);
  return v_id;
end $$;

-- Plano: põe um mês na conta e soma as imagens. Avulso: só soma as imagens, sem mexer no plano.
create or replace function public.activate_order(p_order public.orders)
returns void language plpgsql set search_path = '' as $$
begin
  if p_order.kind = 'avulso' then
    update public.credits set balance = balance + p_order.images where user_id = p_order.user_id;
    return;
  end if;
  update public.credits set
    plan_until = (case when plan = p_order.plan_id and plan_until > now() then plan_until else now() end) + interval '1 month',
    plan = p_order.plan_id,
    unlimited = p_order.images is null,
    balance = balance + coalesce(p_order.images, 0)
  where user_id = p_order.user_id;
end $$;

create or replace function public.admin_plans()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.id), '[]') from (
    select p.id, p.name, p.price_cents as cents, p.images, p.active, p.highlight, p.sort, p.kind,
      (select count(*) from public.credits c where public.current_plan(c) = p.id) as subscribers
    from public.plans p
  ) t;
$$;

-- Igual ao anterior, sem contar os créditos avulsos como plano.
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
        select p.name, p.sort, (select count(*) from public.credits c where public.current_plan(c) = p.id) from public.plans p where p.kind = 'plano'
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

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('create_order', 'activate_order', 'admin_plans', 'admin_dashboard')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- Confirmação: deve listar 100, 300 e 500 créditos.
select name as creditos_avulsos, price_cents / 100.0 as preco, images as imagens from public.plans where kind = 'avulso' order by sort;
