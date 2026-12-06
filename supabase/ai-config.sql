-- Configurações da IA: memória por usuário e apagar o próprio histórico. Idempotente.
create table if not exists public.ai_memoria (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  instrucoes    text not null default '' check (length(instrucoes) <= 1000),
  atualizado_em timestamptz not null default now()
);
alter table public.ai_memoria enable row level security;
revoke all on public.ai_memoria from anon;
grant select, insert, update on public.ai_memoria to authenticated;

drop policy if exists ai_memoria_sel on public.ai_memoria;
create policy ai_memoria_sel on public.ai_memoria for select to authenticated
  using (user_id = auth.uid() and public.me_role() in ('admin','op'));
drop policy if exists ai_memoria_ins on public.ai_memoria;
create policy ai_memoria_ins on public.ai_memoria for insert to authenticated
  with check (user_id = auth.uid() and public.me_role() in ('admin','op'));
drop policy if exists ai_memoria_upd on public.ai_memoria;
create policy ai_memoria_upd on public.ai_memoria for update to authenticated
  using (user_id = auth.uid() and public.me_role() in ('admin','op'))
  with check (user_id = auth.uid() and public.me_role() in ('admin','op'));

-- Apagar o próprio histórico de conversa
grant delete on public.ai_messages to authenticated;
drop policy if exists ai_messages_del on public.ai_messages;
create policy ai_messages_del on public.ai_messages for delete to authenticated
  using (user_id = auth.uid());
