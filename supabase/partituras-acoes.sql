-- Permite à liderança (admin) mover partituras entre naipes. Idempotente.
drop policy if exists partituras_upd on public.partituras;
create policy partituras_upd on public.partituras for update to authenticated
  using (public.me_role() = 'admin') with check (public.me_role() = 'admin');
grant update on public.partituras to authenticated;

drop policy if exists partituras_obj_upd on storage.objects;
create policy partituras_obj_upd on storage.objects for update to authenticated
  using (bucket_id = 'partituras' and public.me_role() = 'admin')
  with check (bucket_id = 'partituras' and public.me_role() = 'admin');
