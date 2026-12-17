-- Vídeo realista, liberado no plano Max. Pode ser executado mais de uma vez.

alter table public.renders drop constraint if exists renders_kind_check;
alter table public.renders add constraint renders_kind_check check (kind in ('render', 'edit', 'video'));
alter table public.renders drop constraint if exists renders_format_check;
alter table public.renders add constraint renders_format_check check (format in ('png', 'webp', 'jpeg', 'mp4'));

-- No log, vídeo tem tipo próprio e não entra na conta de imagens do dashboard.
create or replace function public.log_render() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'done' then
    insert into public.logs (type, user_id, detail) values (
      case new.kind when 'video' then 'video' else 'render' end, new.user_id,
      case new.kind when 'video' then 'Vídeo realista' when 'edit' then 'Ajuste por texto' else 'Render, luz ' || new.light end
    );
  -- Fila cheia não é falha: o site tenta de novo sozinho.
  elsif new.error is null or new.error not like 'Gerador recusou: 429%' or new.error like '%daily_limit%' then
    insert into public.logs (type, user_id, detail) values ('falha', new.user_id, coalesce(new.error, ''));
  end if;
  return new;
end $$;
revoke execute on function public.log_render() from public, anon, authenticated;
grant execute on function public.log_render() to service_role;

notify pgrst, 'reload schema';

-- Confirmação: a linha deve mostrar "video" na lista.
select pg_get_constraintdef(oid) as tipos_aceitos from pg_constraint where conname = 'renders_kind_check';
