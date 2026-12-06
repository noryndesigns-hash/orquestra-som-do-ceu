# Orquestra Som do Céu · Gestão de Presença (celular + Supabase)

Pacote: `index.html` (o app, feito para celular), **`config.js` (o único arquivo que você edita)**, `manifest.webmanifest`, `sw.js` e `icons/` (instalação no celular), `_headers` (segurança na hospedagem), `supabase/schema.sql` (banco, segurança, configuração inicial), `supabase/config.toml` e `supabase/templates/` (opcional: Autenticação por comando).
Mantenha `index.html`, `config.js`, `manifest.webmanifest`, `sw.js` e `icons/` na mesma pasta ao publicar. Só funciona em HTTPS (ou `localhost`).

> **Estado real:** o site já aponta para o seu projeto Supabase. Faltam: rodar o `schema.sql`, configurar a autenticação e o e-mail (SMTP), hospedar e criar o primeiro administrador. **Atenção:** a chave `anon` fica visível no site por definição; os dados só ficam protegidos depois de rodar o `schema.sql` (RLS). Se o projeto tiver outras tabelas, confirme que todas têm RLS ligado. O código foi testado contra um Supabase **simulado em memória** (70 verificações). O `schema.sql`, o RLS, os e-mails, o Storage e o tempo real **nunca rodaram num projeto real**. Use o verificador (passo 7) e a lista final antes de usar com dados reais.

## Configuração em 7 passos (cerca de 20 minutos)
**1. Projeto.** Em supabase.com crie conta e um projeto (plano Free). Em **Project Settings → API** copie a **Project URL** e a chave **anon public**. (A chave `service_role` e a senha do banco **nunca** vão para o site.)

**2. Banco.** **SQL Editor → New query**, cole `supabase/schema.sql` e rode **uma vez**. Isso cria tabelas, RLS, o bucket privado `photos`, as funções e a configuração inicial do grupo (sem dados de pessoas).

**3. Autenticação** (painel **Authentication**), ou rode `supabase/config.toml` pela CLI (opcional, não testado):
- **Providers → Email:** *Confirm email* ligado · *Minimum password length* 8 · *Email OTP length* **6**.
- **URL Configuration:** *Site URL* e *Redirect URLs* = o endereço do site (passo 5).
- **SMTP próprio** (obrigatório para uso real; o e-mail padrão é só para testes e limitado): Resend, Brevo etc. em **Project Settings → Authentication → SMTP**.
- **Attack Protection → Enable Captcha protection:** provedor **hCaptcha** e cole a **Secret key** da sua conta hCaptcha (nunca no site). A sitekey pública já está em `config.js` (`hcaptchaSiteKey`); o site envia o token do CAPTCHA em cadastro, login, reenvio de código e recuperação de senha. Para desligar o CAPTCHA no site, deixe `hcaptchaSiteKey` vazio **e** desligue a proteção no painel.
- **Email Templates → Confirm signup:** use o conteúdo de `supabase/templates/confirmation.html` (precisa de `{{ .Token }}`). **Reset Password:** `recovery.html`.

**4. Ligar o site.** O `config.js` **já vem preenchido** com o projeto `cbijjlyhxxkmywfalnqv` (URL derivada da chave anon; confira se é a mesma de **Project Settings → API**). Se você trocar de projeto, edite `url` e `anonKey`.

**5. Publicar.** Arraste a pasta inteira para Cloudflare Pages, Netlify ou GitHub Pages (todos têm plano gratuito com HTTPS). Volte ao passo 3 e informe o endereço em *Site URL*.

**6. Primeiro administrador.** Ninguém vira administrador sozinho: toda conta nova entra como **Aguardando**. Crie a conta do proprietário (e-mail `nicolasayardesramos@gmail.com`) em **Authentication → Users → Add user**, com uma senha nova e **Auto Confirm User** marcado (não precisa de SMTP para o primeiro acesso), e rode `supabase/primeiro-admin.sql` no **SQL Editor**: ele promove essa conta a administrador geral e mostra uma linha de conferência. (Alternativa: criar a conta pelo site, com o código por e-mail.) Os demais líderes criam conta e você libera em **Centro de Contas → Usuários e permissões** (perfis: Administrador, Responsável pela chamada, Consulta).

**7. Verificar.** Abra `https://SEU-SITE/?diag=1`: o app testa URL, autenticação, confirmação de e-mail ligada, tabelas protegidas e funções criadas, e diz o que falta. (Não dá para checar daqui: tamanho do código OTP, SMTP, modelos de e-mail e o bucket de fotos.)

## Migrar os dados do app atual
1. No app atual: **Centro de Contas → Backup e exportação**, marque tudo **incluindo “Fotos (dentro do arquivo)”** e crie o backup (`.json`).
2. No site novo: **Centro de Contas → Restaurar dados**, escolha o arquivo, confira a prévia e use **“Importar sem substituir”**. O histórico de auditoria antigo não é importado.

## Celular
Barra inferior com 4 abas + **Mais**, janelas que sobem de baixo (arraste para fechar), botões de 48 px, campos de 16 px (sem zoom no iPhone), chamada com barra fixa de **Finalizar** e contador. **Instalar:** Android/Chrome: **Mais → Instalar no celular**; iPhone/Safari: **Compartilhar → Adicionar à Tela de Início**. O modo instalado guarda só a “casca” da tela; **dados e login nunca ficam em cache**. Ao publicar versão nova, troque `gdi-v1` por `gdi-v2` em `sw.js`. Não foi testado em aparelhos reais.

## Como o app trabalha
- **Salvamento automático:** o selo no topo mostra *Salvando…*, *Salvo na nuvem* (só após a confirmação do servidor), *Sem conexão*, *Falha ao salvar* ou *N alterações pendentes*. Sem internet, a alteração fica guardada neste aparelho e é reenviada sem duplicar; isso **não** substitui a nuvem e some se o navegador limpar os dados. Fotos não entram na fila.
- **Conflitos:** integrantes, configurações e presenças têm versão; se outro líder alterou o mesmo registro, a gravação é recusada e nada é sobrescrito.
- **Fotos:** bucket privado, URLs assinadas de 1 hora. Remover só marca como removida; a exclusão definitiva é uma ação à parte em **Centro de Contas → Armazenamento**.
- **Armazenamento:** mede o banco (`pg_database_size`) e os arquivos (`storage.objects`) por uma função restrita a administradores, a cada 15 minutos e depois de fotos e restaurações. Alertas em 70/85/95% (configuráveis). Se a medição falhar, aparece “desconhecida”, nunca um número inventado. Nada é apagado automaticamente.

## Limites do plano gratuito (guias de 2026; confirme no painel)
Banco 500 MB · arquivos 1 GB (uma fonte cita 500 MB: o app usa **500 MB** por padrão, ajustável) · transferência 5 GB/mês · 50 mil usuários ativos/mês · projeto **pausado após cerca de 1 semana sem atividade** (reative no painel) · **sem backup automático**: use o botão de backup com regularidade (o app lembra). Opção futura sem custo: rotina externa agendada (ex.: GitHub Actions com `pg_dump`), não incluída.

## Segurança: o que está e o que não está
- RLS em todas as tabelas; visitantes sem login não leem nada; conta pendente ou suspensa perde o acesso na hora, mesmo com sessão aberta. Auditoria em tabela **só de inclusão**. O último administrador ativo não pode ser removido.
- **Troca de privacidade:** o login por *nome de usuário* usa `login_email`, que revela o e-mail de quem tem aquele usuário a qualquer visitante que o adivinhe. Para desligar: `drop function public.login_email(text);` e use só o e-mail.
- Corrigir chamada finalizada e exportar CSV são restritos pela interface; no banco, quem registra chamadas pode regravá-las. Não há login com Google nem autenticação multifator. Cadastro com e-mail já existente não recebe código (o Supabase não revela se o e-mail existe).

## Testes no seu projeto (faça antes de usar)
Cadastro com código por e-mail · login errado/certo · conta pendente sem acesso · aprovação pelo administrador · cadastro de integrante e leitura em outro aparelho · chamada e correção · foto (enviar, ver, remover) · desligar a internet e religar · duas pessoas editando o mesmo integrante · conta **Consulta** tentando gravar (deve ser recusada) · alertas (reduza os limites em Armazenamento para forçar 70/85/95%) · backup, abrir o arquivo em **Restaurar dados** e restaurar num projeto de teste · recuperação de senha.
