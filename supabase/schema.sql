-- =====================================================================
-- Orquestra Som do Céu · Gestão de presença · Esquema do Supabase
-- Rode este arquivo UMA vez em: Supabase > SQL Editor > New query > Run.
-- NÃO foi executado contra um projeto real por quem o escreveu: veja o README.
-- Revisado: pode ser rodado de novo sem erro de política/publicação duplicada (as tabelas usam "if not exists").
-- =====================================================================

-- ---------- Perfis (1 por usuário do Supabase Auth) ----------
create table if not exists public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  full_name      text not null,
  username       text not null,
  email          text,
  phone          text,
  birth          date,
  sex            text,
  requested_role text check (requested_role in ('admin','op','view')),
  role           text not null default 'view' check (role in ('admin','op','view')),
  status         text not null default 'pending' check (status in ('pending','active','suspended')),
  cargo          text,
  is_owner       boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  last_seen      timestamptz
);
create unique index if not exists profiles_username_key on public.profiles (lower(username));

-- Papel do usuário logado SOMENTE se a conta estiver ativa (usado em todas as políticas)
create or replace function public.me_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and status = 'active'
$$;

-- Cria o perfil quando alguém se cadastra (sempre como "pending": ninguém vira admin sozinho)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, username, email, phone, birth, sex, requested_role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'Sem nome'),
    lower(coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(new.email,'@',1) || '-' || substr(new.id::text,1,4))),
    new.email,
    nullif(new.raw_user_meta_data->>'phone', ''),
    nullif(new.raw_user_meta_data->>'birth', '')::date,
    nullif(new.raw_user_meta_data->>'sex', ''),
    case when new.raw_user_meta_data->>'requested_role' in ('admin','op','view') then new.raw_user_meta_data->>'requested_role' end
  );
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Dados do grupo ----------
create table if not exists public.members (
  id          text primary key,                       -- id estável (preserva ids da migração)
  name        text not null check (length(trim(name)) >= 3),
  birth       date not null,
  phone       text not null default '',
  email       text not null default '',
  joined      date,
  notes       text not null default '',
  active      boolean not null default true,
  photo_path  text,                                   -- caminho no Storage (bucket "photos")
  version     int  not null default 1,                -- controle de conflito de edição
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid default auth.uid()
);
create unique index if not exists members_name_birth_key on public.members (lower(name), birth);

create table if not exists public.member_photos (
  path        text primary key,
  member_id   text references public.members(id) on delete set null,
  size_bytes  bigint not null default 0,
  mime        text,
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  removed_at  timestamptz                              -- remoção lógica: o arquivo só sai por ação expressa
);

create table if not exists public.rehearsals (
  date        date primary key,
  status      text not null check (status in ('cancelled','extra')),
  reason      text not null default '',
  extra       boolean not null default false,
  ts          bigint,
  created_by  uuid default auth.uid()
);

create table if not exists public.attendance (
  rehearsal_date date not null,
  member_id      text not null references public.members(id) on delete restrict,
  status         text not null check (status in ('P','F','J')),
  reason         text not null default '',
  obs            text not null default '',
  by_user        uuid,
  ts             bigint,
  version        int not null default 1,
  updated_at     timestamptz not null default now(),
  primary key (rehearsal_date, member_id)              -- impede registro duplicado
);
create table if not exists public.attendance_meta (
  rehearsal_date date primary key,
  meta           jsonb not null default '{}',
  updated_at     timestamptz not null default now()
);

create table if not exists public.settings (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null default '{}',
  version    int not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

-- Configuração inicial do grupo (sem dados de pessoas): o app já abre configurado
insert into public.settings (id, data) values (1, '{"appName":"Gestão de Presença","groupName":"Orquestra Som do Céu","days":[1,5],"y":2,"o":3,"r":4,"minPct":70,"minN":3,"bday":7,"theme":"auto","al1":70,"al2":85,"al3":95,"stLimDb":500,"stLimFiles":500,"bkDays":7}'::jsonb)
on conflict (id) do nothing;

-- Auditoria: tabela SÓ DE INCLUSÃO (não há política de update/delete)
create table if not exists public.audit_events (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users(id),
  ts        bigint not null,
  cat       text not null,
  act       text not null,
  ent       text,
  eid       text,
  ok        boolean not null default true,
  summary   text not null,
  why       text,
  old_data  jsonb,
  new_data  jsonb,
  op        text
);
create index if not exists audit_events_ts on public.audit_events (ts desc);
create index if not exists audit_events_user on public.audit_events (user_id, ts desc);

create table if not exists public.backup_log  (id text primary key, at bigint not null, uid uuid default auth.uid(), body jsonb not null default '{}');
create table if not exists public.restore_log (id text primary key, at bigint not null, uid uuid default auth.uid(), body jsonb not null default '{}');

-- Versão + carimbo de edição (conflitos: o app só grava se a versão lida ainda for a atual)
create or replace function public.bump() returns trigger language plpgsql as $$
begin new.version := old.version + 1; new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;
drop trigger if exists t_members_bump on public.members;
create trigger t_members_bump before update on public.members for each row execute function public.bump();
drop trigger if exists t_settings_bump on public.settings;
create trigger t_settings_bump before update on public.settings for each row execute function public.bump();

-- ---------- Segurança: RLS ligado em TODAS as tabelas ----------
alter table public.profiles        enable row level security;
alter table public.members         enable row level security;
alter table public.member_photos   enable row level security;
alter table public.rehearsals      enable row level security;
alter table public.attendance      enable row level security;
alter table public.attendance_meta enable row level security;
alter table public.settings        enable row level security;
alter table public.audit_events    enable row level security;
alter table public.backup_log      enable row level security;
alter table public.restore_log     enable row level security;

revoke all on all tables in schema public from anon;      -- visitantes sem login não enxergam nada
revoke update, delete on public.audit_events from authenticated;

-- profiles: cada um vê o próprio; admin vê todos; ninguém altera direto (só pelas funções abaixo)
drop policy if exists profiles_sel_self  on public.profiles;
create policy profiles_sel_self  on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists profiles_sel_admin on public.profiles;
create policy profiles_sel_admin on public.profiles for select to authenticated using (public.me_role() = 'admin');

-- leitura: qualquer usuário ATIVO; escrita: conforme o perfil
drop policy if exists members_sel on public.members;
create policy members_sel on public.members for select to authenticated using (public.me_role() is not null);
drop policy if exists members_ins on public.members;
create policy members_ins on public.members for insert to authenticated with check (public.me_role() = 'admin');
drop policy if exists members_upd on public.members;
create policy members_upd on public.members for update to authenticated using (public.me_role() = 'admin') with check (public.me_role() = 'admin');
drop policy if exists members_del on public.members;
create policy members_del on public.members for delete to authenticated using (public.me_role() = 'admin');

drop policy if exists photos_sel on public.member_photos;
create policy photos_sel on public.member_photos for select to authenticated using (public.me_role() is not null);
drop policy if exists photos_ins on public.member_photos;
create policy photos_ins on public.member_photos for insert to authenticated with check (public.me_role() = 'admin');
drop policy if exists photos_upd on public.member_photos;
create policy photos_upd on public.member_photos for update to authenticated using (public.me_role() = 'admin') with check (public.me_role() = 'admin');
drop policy if exists photos_del on public.member_photos;
create policy photos_del on public.member_photos for delete to authenticated using (public.me_role() = 'admin');

drop policy if exists reh_sel on public.rehearsals;
create policy reh_sel on public.rehearsals for select to authenticated using (public.me_role() is not null);
drop policy if exists reh_ins on public.rehearsals;
create policy reh_ins on public.rehearsals for insert to authenticated with check (public.me_role() = 'admin');
drop policy if exists reh_upd on public.rehearsals;
create policy reh_upd on public.rehearsals for update to authenticated using (public.me_role() = 'admin') with check (public.me_role() = 'admin');
drop policy if exists reh_del on public.rehearsals;
create policy reh_del on public.rehearsals for delete to authenticated using (public.me_role() = 'admin');

drop policy if exists att_sel on public.attendance;
create policy att_sel on public.attendance for select to authenticated using (public.me_role() is not null);
drop policy if exists att_ins on public.attendance;
create policy att_ins on public.attendance for insert to authenticated with check (public.me_role() in ('admin','op'));
drop policy if exists att_upd on public.attendance;
create policy att_upd on public.attendance for update to authenticated using (public.me_role() in ('admin','op')) with check (public.me_role() in ('admin','op'));
drop policy if exists att_del on public.attendance;
create policy att_del on public.attendance for delete to authenticated using (public.me_role() = 'admin');

drop policy if exists meta_sel on public.attendance_meta;
create policy meta_sel on public.attendance_meta for select to authenticated using (public.me_role() is not null);
drop policy if exists meta_ins on public.attendance_meta;
create policy meta_ins on public.attendance_meta for insert to authenticated with check (public.me_role() in ('admin','op'));
drop policy if exists meta_upd on public.attendance_meta;
create policy meta_upd on public.attendance_meta for update to authenticated using (public.me_role() in ('admin','op')) with check (public.me_role() in ('admin','op'));
drop policy if exists meta_del on public.attendance_meta;
create policy meta_del on public.attendance_meta for delete to authenticated using (public.me_role() = 'admin');

drop policy if exists set_sel on public.settings;
create policy set_sel on public.settings for select to authenticated using (public.me_role() is not null);
drop policy if exists set_ins on public.settings;
create policy set_ins on public.settings for insert to authenticated with check (public.me_role() = 'admin');
drop policy if exists set_upd on public.settings;
create policy set_upd on public.settings for update to authenticated using (public.me_role() = 'admin') with check (public.me_role() = 'admin');

drop policy if exists audit_sel on public.audit_events;
create policy audit_sel on public.audit_events for select to authenticated using (public.me_role() = 'admin');
drop policy if exists audit_ins on public.audit_events;
create policy audit_ins on public.audit_events for insert to authenticated with check (public.me_role() in ('admin','op') and user_id = auth.uid());

drop policy if exists bklog_all on public.backup_log;
create policy bklog_all on public.backup_log  for all to authenticated using (public.me_role() = 'admin') with check (public.me_role() = 'admin');
drop policy if exists rslog_all on public.restore_log;
create policy rslog_all on public.restore_log for all to authenticated using (public.me_role() = 'admin') with check (public.me_role() = 'admin');

-- Equipe: nomes e perfis visíveis a quem está ativo (sem e-mail, telefone ou nascimento)
create or replace view public.team with (security_invoker = false) as
  select id, full_name, username, role, status, cargo, last_seen from public.profiles where public.me_role() is not null;
revoke all on public.team from anon;
grant select on public.team to authenticated;

-- ---------- Funções (RPC) ----------
-- Grava a chamada de uma data com checagem de conflito por integrante (tudo ou nada)
create or replace function public.att_write(p_date date, p_rows jsonb, p_expected jsonb, p_meta jsonb, p_replace boolean default false)
returns jsonb language plpgsql as $$
declare r record; cur int; res jsonb := '{}'::jsonb;
begin
  if public.me_role() not in ('admin','op') then raise exception 'forbidden' using errcode = '42501'; end if;
  for r in select key as mid, value as v from jsonb_each(p_rows) loop
    select version into cur from public.attendance where rehearsal_date = p_date and member_id = r.mid;
    if found and coalesce((p_expected ->> r.mid)::int, -1) <> cur then
      raise exception 'conflict' using errcode = '40001';   -- outro líder alterou este registro
    end if;
    insert into public.attendance (rehearsal_date, member_id, status, reason, obs, by_user, ts)
    values (p_date, r.mid, r.v->>'s', coalesce(r.v->>'reason',''), coalesce(r.v->>'obs',''), auth.uid(), nullif(r.v->>'ts','')::bigint)
    on conflict (rehearsal_date, member_id) do update
      set status = excluded.status, reason = excluded.reason, obs = excluded.obs,
          by_user = auth.uid(), ts = excluded.ts, version = public.attendance.version + 1, updated_at = now()
    returning version into cur;
    res := res || jsonb_build_object(r.mid, cur);
  end loop;
  if p_replace then
    delete from public.attendance where rehearsal_date = p_date and member_id not in (select jsonb_object_keys(p_rows));
  end if;
  if p_meta is not null then
    insert into public.attendance_meta (rehearsal_date, meta) values (p_date, p_meta)
    on conflict (rehearsal_date) do update set meta = public.attendance_meta.meta || excluded.meta, updated_at = now();
  end if;
  return res;
end $$;

-- Aprova/altera/suspende usuários (só admin) e protege o último administrador ativo
create or replace function public.admin_set_user(p_id uuid, p_role text, p_status text, p_cargo text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.me_role() <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_role not in ('admin','op','view') or p_status not in ('pending','active','suspended') then raise exception 'invalid'; end if;
  if (p_role <> 'admin' or p_status <> 'active')
     and exists (select 1 from public.profiles where id = p_id and role = 'admin' and status = 'active')
     and (select count(*) from public.profiles where role = 'admin' and status = 'active') <= 1 then
    raise exception 'last_admin' using errcode = 'P0001';
  end if;
  update public.profiles set role = p_role, status = p_status, cargo = coalesce(p_cargo, cargo), updated_at = now() where id = p_id;
  insert into public.audit_events (user_id, ts, cat, act, ent, eid, summary, new_data)
  values (auth.uid(), (extract(epoch from now()) * 1000)::bigint, 'usuarios', 'user.set', 'profiles', p_id::text,
          'Alterou o acesso de um usuário', jsonb_build_object('role', p_role, 'status', p_status));
end $$;

create or replace function public.touch_me() returns void
language sql security definer set search_path = public as $$
  update public.profiles set last_seen = now() where id = auth.uid() and status = 'active'
$$;

-- Usada na tela de cadastro e no login por nome de usuário (veja o README sobre a troca de privacidade)
create or replace function public.username_available(p_u text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(trim(p_u)))
$$;
create or replace function public.login_email(p_login text) returns text
language sql stable security definer set search_path = public as $$
  select case when position('@' in p_login) > 0 then trim(p_login)
              else (select email from public.profiles where lower(username) = lower(trim(p_login))) end
$$;

-- Medição REAL de uso (só admin): banco via pg_database_size, arquivos via storage.objects
create or replace function public.storage_report() returns jsonb
language plpgsql security definer set search_path = public, storage as $$
declare d bigint; f bigint; n bigint; rb bigint; rn bigint;
begin
  if public.me_role() <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  select pg_database_size(current_database()) into d;
  select coalesce(sum((metadata->>'size')::bigint), 0), count(*) into f, n from storage.objects where bucket_id = 'photos';
  select coalesce(sum(size_bytes), 0), count(*) into rb, rn from public.member_photos where removed_at is not null;
  return jsonb_build_object('db_bytes', d, 'files_bytes', f, 'files_count', n,
                            'removed_bytes', rb, 'removed_count', rn,
                            'checked_at', (extract(epoch from now()) * 1000)::bigint);
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.username_available(text), public.login_email(text) to anon, authenticated;
grant execute on function public.me_role(), public.att_write(date,jsonb,jsonb,jsonb,boolean), public.admin_set_user(uuid,text,text,text),
                          public.touch_me(), public.storage_report() to authenticated;

-- ---------- Fotos: bucket PRIVADO ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists photos_read on storage.objects;
create policy photos_read   on storage.objects for select to authenticated using (bucket_id = 'photos' and public.me_role() is not null);
drop policy if exists photos_insert on storage.objects;
create policy photos_insert on storage.objects for insert to authenticated with check (bucket_id = 'photos' and public.me_role() = 'admin');
drop policy if exists photos_update on storage.objects;
create policy photos_update on storage.objects for update to authenticated using (bucket_id = 'photos' and public.me_role() = 'admin');
drop policy if exists photos_delete on storage.objects;
create policy photos_delete on storage.objects for delete to authenticated using (bucket_id = 'photos' and public.me_role() = 'admin');

-- ---------- Atualização em tempo real entre dispositivos ----------
do $$
declare t text;
begin
  foreach t in array array['members','rehearsals','attendance','attendance_meta','settings','backup_log','restore_log','profiles'] loop
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- =====================================================================
-- PRIMEIRO ADMINISTRADOR (rode depois de criar sua conta pelo site e confirmar o código):
--   update public.profiles
--      set role = 'admin', status = 'active', is_owner = true
--    where id = (select id from auth.users where email = 'SEU_EMAIL_AQUI');
-- =====================================================================
