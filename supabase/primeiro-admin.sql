-- PRIMEIRO ADMINISTRADOR GERAL (proprietário)
-- Rode no SQL Editor do Supabase DEPOIS de rodar o schema.sql e de criar a conta.
--
-- Como criar a conta (escolha UMA):
--  A) Recomendado: Authentication > Users > Add user > Create new user
--     e-mail: nicolasayardesramos@gmail.com · senha NOVA que só você sabe · marque "Auto Confirm User"
--     (assim o primeiro acesso não depende do envio de e-mail/SMTP).
--  B) Pelo próprio site: "Começar agora" > cadastro > código enviado por e-mail (exige o SMTP configurado).
--
-- A senha NÃO fica em nenhum arquivo deste pacote.

update public.profiles
   set role = 'admin', status = 'active', is_owner = true
 where id = (select id from auth.users where email = 'nicolasayardesramos@gmail.com');

-- (opcional) nome e usuário exibidos no app: edite e rode.
-- update public.profiles set full_name = 'Seu Nome Completo', username = 'seu.usuario'
--  where id = (select id from auth.users where email = 'nicolasayardesramos@gmail.com');

-- Conferência: deve mostrar 1 linha com role = admin, status = active, is_owner = true.
select id, email, full_name, username, role, status, is_owner
  from public.profiles
 where email = 'nicolasayardesramos@gmail.com';
