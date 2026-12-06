-- Partituras (PDF do MuseScore) por naipe. Idempotente: pode rodar mais de uma vez.
-- Acesso: somente administradores (me_role() = 'admin'), no banco e no armazenamento.

create table if not exists public.partituras (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null check (length(titulo) between 1 and 200),
  compositor  text check (compositor is null or length(compositor) <= 200),
  naipe       text not null check (naipe in ('Violinos','Violoncelos','Sax alto','Flauta','Clarinete','Trompete','Trombone','Cozinha','Partitura geral')),
  caminho     text not null unique,
  criado_em   timestamptz not null default now(),
  criado_por  uuid references auth.users(id) on delete set null
);
alter table public.partituras enable row level security;
revoke all on public.partituras from anon;
grant select, insert, delete on public.partituras to authenticated;

drop policy if exists partituras_sel on public.partituras;
create policy partituras_sel on public.partituras for select to authenticated
  using (public.me_role() = 'admin');
drop policy if exists partituras_ins on public.partituras;
create policy partituras_ins on public.partituras for insert to authenticated
  with check (public.me_role() = 'admin' and criado_por = auth.uid());
drop policy if exists partituras_del on public.partituras;
create policy partituras_del on public.partituras for delete to authenticated
  using (public.me_role() = 'admin');

-- Armazenamento privado: só PDF, até 10 MB, sem link público
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('partituras', 'partituras', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = 10485760, allowed_mime_types = array['application/pdf'];

drop policy if exists partituras_obj_sel on storage.objects;
create policy partituras_obj_sel on storage.objects for select to authenticated
  using (bucket_id = 'partituras' and public.me_role() = 'admin');
drop policy if exists partituras_obj_ins on storage.objects;
create policy partituras_obj_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'partituras' and public.me_role() = 'admin');
drop policy if exists partituras_obj_del on storage.objects;
create policy partituras_obj_del on storage.objects for delete to authenticated
  using (bucket_id = 'partituras' and public.me_role() = 'admin');
