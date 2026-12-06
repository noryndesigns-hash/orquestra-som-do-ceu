-- Exclusão definitiva de integrante (somente administradores). Idempotente.
-- Apaga as presenças registradas do integrante e depois o cadastro, numa única operação.
create or replace function public.member_excluir(p_id text)
returns int language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  if public.me_role() <> 'admin' then
    raise exception 'sem_permissao';
  end if;
  delete from public.attendance where member_id = p_id;
  get diagnostics n = row_count;
  delete from public.member_photos where member_id = p_id;
  delete from public.members where id = p_id;
  return n;
end $$;
revoke all on function public.member_excluir(text) from public, anon;
grant execute on function public.member_excluir(text) to authenticated;
