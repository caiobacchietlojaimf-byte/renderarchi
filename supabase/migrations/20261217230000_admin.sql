-- Painel administrativo. Quem é admin se define só pelo banco; o site apenas lê.

alter table public.credits add column admin boolean not null default false;

-- Soma (ou tira, com valor negativo) créditos de uma conta e devolve o novo saldo.
create function public.adjust_credits(p_user uuid, p_amount integer)
returns integer language sql set search_path = '' as $$
  update public.credits set balance = greatest(balance + p_amount, 0) where user_id = p_user returning balance;
$$;
revoke execute on function public.adjust_credits(uuid, integer) from public, anon, authenticated;
grant execute on function public.adjust_credits(uuid, integer) to service_role;
