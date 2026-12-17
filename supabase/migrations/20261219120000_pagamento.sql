-- Pagamento por Pix com a Sync Pay. Pode ser executado mais de uma vez.

-- Uma linha por código Pix gerado. Um pedido pode ter mais de um, se a pessoa pedir outro código.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  identifier text unique, -- identificador da cobrança na Sync Pay
  pix_code text,
  price_cents integer not null,
  status text not null default 'criando',
  activated boolean not null default false, -- foi este pagamento que liberou o plano
  checks integer not null default 0,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payments_order_idx on public.payments (order_id, created_at desc);

-- Segredo que prova que um aviso de pagamento veio da Sync Pay. Uma linha só.
create table if not exists public.payment_webhook (
  one boolean primary key default true check (one),
  webhook_id bigint not null,
  secret text not null,
  created_at timestamptz not null default now()
);

-- Só o servidor lê e escreve aqui.
alter table public.payments enable row level security;
alter table public.payment_webhook enable row level security;
revoke all on public.payments, public.payment_webhook from anon, authenticated;
grant all on public.payments, public.payment_webhook to service_role;

-- Decide se dá para cobrar. A Sync Pay cria uma cobrança nova a cada chamada, então só 'novo' autoriza chamar.
create or replace function public.open_payment(p_order uuid, p_user uuid, p_new boolean)
returns jsonb language plpgsql set search_path = '' as $$
declare v_order public.orders; v_last public.payments; v_id uuid;
begin
  select * into v_order from public.orders where id = p_order and user_id = p_user for update;
  if not found or v_order.status <> 'pendente' then return jsonb_build_object('state', 'fechado'); end if;

  select * into v_last from public.payments
    where order_id = p_order and status in ('criando', 'pending') order by created_at desc limit 1;
  if v_last.status = 'criando' and v_last.created_at > now() - interval '1 minute' then
    return jsonb_build_object('state', 'aguarde');
  end if;
  if v_last.status = 'pending' and not p_new then
    return jsonb_build_object('state', 'pronto', 'code', v_last.pix_code);
  end if;
  if (select count(*) from public.payments p join public.orders o on o.id = p.order_id
      where o.user_id = p_user and p.created_at > now() - interval '1 hour') >= 6 then
    return jsonb_build_object('state', 'limite');
  end if;

  insert into public.payments (order_id, price_cents) values (p_order, v_order.price_cents) returning id into v_id;
  return jsonb_build_object('state', 'novo', 'id', v_id, 'cents', v_order.price_cents, 'number', v_order.number, 'plan', v_order.plan_name);
end $$;

-- A Sync Pay aceita 5 consultas por cobrança. Elas são espaçadas e só cobrem um aviso que não chegou.
create or replace function public.claim_check(p_order uuid)
returns text language sql set search_path = '' as $$
  update public.payments set checks = checks + 1
    where id = (
      select id from public.payments
      where order_id = p_order and status = 'pending' and checks < 5
        and created_at < now() - (array['3 minutes', '8 minutes', '25 minutes', '3 hours', '20 hours']::interval[])[checks + 1]
      order by created_at desc limit 1 for update skip locked
    ) returning identifier;
$$;

-- Aplica o que a Sync Pay informou sobre uma cobrança. Pode receber o mesmo aviso várias vezes.
create or replace function public.settle_payment(p_identifier text, p_status text, p_cents integer)
returns text language plpgsql set search_path = '' as $$
declare v_payment public.payments; v_order public.orders; v_price text;
begin
  select * into v_payment from public.payments where identifier = p_identifier for update;
  if not found then return 'desconhecido'; end if;
  if v_payment.status = 'refunded' or v_payment.status = p_status then return 'repetido'; end if;
  select * into v_order from public.orders where id = v_payment.order_id for update;
  v_price := 'R$ ' || replace(to_char(v_payment.price_cents / 100.0, 'FM9999990.00'), '.', ',');

  if p_status = 'completed' then
    if v_payment.paid_at is not null then
      update public.payments set status = 'completed' where id = v_payment.id;
      return 'repetido';
    end if;
    if p_cents is distinct from v_payment.price_cents then
      insert into public.logs (type, user_id, detail) values ('pedido', v_order.user_id,
        'Pix do pedido ' || v_order.number || ' chegou com valor diferente do cobrado. O plano não foi liberado; confira na Sync Pay');
      return 'valor';
    end if;
    update public.payments set status = 'completed', paid_at = now() where id = v_payment.id;
    -- Quem cancelou o pedido e pagou o código mesmo assim recebe o plano que pagou.
    if v_order.user_id is not null and v_order.status in ('pendente', 'cancelado') then
      update public.orders set status = 'pago', paid_at = now(), closed_at = null where id = v_order.id;
      perform public.activate_order(v_order);
      update public.payments set activated = true where id = v_payment.id;
      insert into public.logs (type, user_id, detail) values ('pedido', v_order.user_id,
        'Pedido ' || v_order.number || ' (' || v_order.plan_name || ') pago por Pix, ' || v_price);
      return 'pago';
    end if;
    insert into public.logs (type, user_id, detail) values ('pedido', v_order.user_id,
      'Devolver ' || v_price || ': o Pix do pedido ' || v_order.number || ' entrou depois de ele já estar '
      || case when v_order.user_id is null then 'sem conta' else v_order.status end);
    return 'sobra';
  end if;

  if p_status = 'refunded' then
    update public.payments set status = 'refunded' where id = v_payment.id;
    -- Devolver um pagamento em duplicidade não tira o plano.
    if v_payment.activated then perform public.settle_order(v_order.id, 'reembolsado', null); end if;
  elsif p_status = 'med' then
    update public.payments set status = 'med' where id = v_payment.id;
    insert into public.logs (type, user_id, detail) values ('pedido', v_order.user_id,
      'Pix do pedido ' || v_order.number || ' contestado no banco. Veja na Sync Pay');
  elsif p_status in ('failed', 'refused') and v_payment.paid_at is null then
    update public.payments set status = 'failed' where id = v_payment.id;
  else
    return 'ignorado';
  end if;
  return p_status;
end $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('open_payment', 'claim_check', 'settle_payment')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- Confirmação: deve mostrar "pronto".
select case when to_regclass('public.payments') is not null and to_regclass('public.payment_webhook') is not null
  then 'pronto' else 'faltou algo' end as pagamento;
