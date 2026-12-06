-- Assistente IA: controle de uso (atômico) e histórico protegido por RLS.
-- Idempotente: pode ser rodado mais de uma vez. Não altera tabelas existentes.

-- 1) Contagem diária por usuário
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  calls   int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;   -- sem policy: ninguém lê/escreve direto
revoke all on public.ai_usage from anon, authenticated;

-- 2) Consumo atômico: um único comando; duas chamadas simultâneas não passam do limite.
--    Retorna true se consumiu uma chamada, false se o limite do dia já foi atingido.
create or replace function public.ai_consume_quota(p_uid uuid, p_limit int)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.ai_usage(user_id, day, calls)
  values (p_uid, (now() at time zone 'America/Sao_Paulo')::date, 1)
  on conflict (user_id, day) do update
    set calls = public.ai_usage.calls + 1
    where public.ai_usage.calls < p_limit
  returning calls into n;
  return n is not null;
end $$;
revoke all on function public.ai_consume_quota(uuid, int) from public, anon, authenticated;
grant execute on function public.ai_consume_quota(uuid, int) to service_role;


-- 2b) Devolve uma chamada quando o provedor falha (o usuário não recebeu resposta). Nunca abaixo de zero.
create or replace function public.ai_refund_quota(p_uid uuid)
returns void language sql security definer set search_path = public as $$
  update public.ai_usage set calls = calls - 1
   where user_id = p_uid
     and day = (now() at time zone 'America/Sao_Paulo')::date
     and calls > 0
$$;
revoke all on function public.ai_refund_quota(uuid) from public, anon, authenticated;
grant execute on function public.ai_refund_quota(uuid) to service_role;

-- 3) Leitura do uso de hoje (usada pelo indicador do chat, via Edge Function)
create or replace function public.ai_usage_today(p_uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select calls from public.ai_usage
                    where user_id = p_uid
                      and day = (now() at time zone 'America/Sao_Paulo')::date), 0)
$$;
revoke all on function public.ai_usage_today(uuid) from public, anon, authenticated;
grant execute on function public.ai_usage_today(uuid) to service_role;

-- 4) Histórico: cada pessoa vê e grava só as próprias mensagens, e só se estiver ativa na liderança
create table if not exists public.ai_messages (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null check (role in ('user','assistant')),
  content    text not null check (length(content) <= 4000),
  charts     jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_user_idx on public.ai_messages(user_id, created_at);
alter table public.ai_messages enable row level security;
revoke all on public.ai_messages from anon;
grant select, insert on public.ai_messages to authenticated;

drop policy if exists ai_messages_sel on public.ai_messages;
create policy ai_messages_sel on public.ai_messages for select to authenticated
  using (user_id = auth.uid() and public.me_role() in ('admin','op'));
drop policy if exists ai_messages_ins on public.ai_messages;
create policy ai_messages_ins on public.ai_messages for insert to authenticated
  with check (user_id = auth.uid() and public.me_role() in ('admin','op'));
-- sem policy de update/delete: o histórico não pode ser alterado nem apagado pelo app
