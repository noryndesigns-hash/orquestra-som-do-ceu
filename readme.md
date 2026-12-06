# Orquestra Som do Céu · Gestão de Presença

Sistema para a liderança da Orquestra Som do Céu: chamada, frequência, integrantes, aniversários, partituras, relatórios e um assistente de IA. Funciona no celular e no computador, instalável como aplicativo. Os dados ficam no Supabase, protegidos por RLS.

## Arquivos

| Arquivo | Função |
|---|---|
| `index.html` | O sistema inteiro (interface, lógica e estilos) |
| `config.js` | Liga o site ao seu projeto Supabase (URL, chave anon, sitekey do captcha). É o único arquivo que você edita |
| `sw.js` | Cache da "casca" do app. Não guarda dados nem login |
| `manifest.webmanifest`, `icons/` | Instalação no celular |
| `_headers` | Cabeçalhos de segurança (CSP, HSTS, etc.) lidos pelo Cloudflare Pages |
| `fundo-aniversario.jpg` | Foto usada na aba de Aniversários |
| `supabase/schema.sql` | Banco, RLS, funções e bucket de fotos |
| `supabase/primeiro-admin.sql` | Promove a primeira conta a administrador |
| `supabase/ai-usage.sql` | Limite diário de perguntas à IA e histórico |
| `supabase/ai-config.sql` | Memória da IA e permissão para apagar o histórico |
| `supabase/partituras.sql` | Tabela e armazenamento privado das partituras |
| `supabase/partituras-acoes.sql` | Permite mover partituras entre naipes |
| `supabase/excluir-integrante.sql` | Exclusão de integrante com histórico (somente administradores) |
| `supabase/functions/assistente-ia/index.ts` | Edge Function da IA (chave do provedor fica nos secrets) |
| `supabase/templates/` | Modelos de e-mail de confirmação e recuperação de senha |
| `supabase/config.toml` | Configuração opcional pela CLI do Supabase |

**Nunca publique** arquivos `.env`, chaves `service_role`, senhas do banco ou tokens. A chave `anon` no `config.js` é pública por definição; a segurança dos dados depende do RLS.

## Passo a passo para colocar no ar

### 1. Projeto no Supabase
Crie um projeto (plano gratuito). Em **Project Settings → API** confira se a URL e a chave `anon` batem com as do `config.js`.

### 2. Banco de dados (SQL Editor, uma aba por arquivo, nesta ordem)
1. `supabase/schema.sql`
2. `supabase/primeiro-admin.sql` (depois de criar a conta do administrador, passo 4)
3. `supabase/ai-usage.sql`
4. `supabase/ai-config.sql`
5. `supabase/partituras.sql`
6. `supabase/partituras-acoes.sql`
7. `supabase/excluir-integrante.sql`

Todos podem ser executados mais de uma vez sem erro.

### 3. Autenticação (Authentication)
- **Providers → Email:** *Confirm email* ligado, *Email OTP length* = 6, *Minimum password length* = 8.
- **URL Configuration:** *Site URL* e *Redirect URLs* = endereço final do site (passo 5).
- **SMTP:** obrigatório para uso real. Recomendado Resend (`smtp.resend.com`, porta 465, usuário `resend`, senha = chave API). Sem domínio próprio, o remetente é `onboarding@resend.dev`.
- **Email Templates:** use `supabase/templates/confirmation.html` (precisa de `{{ .Token }}`) e `recovery.html`.
- **Attack Protection:** ative o captcha com **hCaptcha** e cole a *Secret key* no painel. A *site key* pública já está no `config.js`. A secreta nunca vai para o site.

### 4. Primeiro administrador
1. Em **Authentication → Users → Add user**, crie a conta do proprietário com uma senha nova e marque *Auto Confirm User*.
2. No SQL Editor, rode `supabase/primeiro-admin.sql` (ajuste o e-mail dentro do arquivo, se necessário).
3. Os demais líderes criam conta pelo site. Quem aprova e define o perfil é o administrador, em **Centro de Contas → Usuários e permissões**.

### 5. Assistente de IA (opcional)
Em **Edge Functions**, publique a função `assistente-ia` (conteúdo de `supabase/functions/assistente-ia/index.ts`). Depois, em **Secrets**, cadastre:
- `AI_BASE_URL` (ex.: `https://api.groq.com/openai/v1`)
- `AI_MODEL` (ex.: `openai/gpt-oss-20b`)
- `AI_API_KEY` (chave do provedor)
- `AI_MODELS` (opcional, lista de modelos separada por vírgula)
- `ALLOWED_ORIGINS` (endereço do site, separado por vírgula; inclua `http://localhost:8080` para testar localmente)

Sem esses secrets, a aba mostra "não configurado" e nenhuma resposta é simulada.

### 6. Publicar o site
Use o Cloudflare Pages conectado ao repositório do GitHub, com **Framework: None**, sem build command, sem output directory e sem root directory. Cada envio ao GitHub publica a versão nova. Anote o endereço gerado (`https://nome.pages.dev`) e atualize-o no passo 3 e no secret `ALLOWED_ORIGINS`.

### 7. Verificar
Abra `https://SEU-ENDERECO/?diag=1`. A tela testa a conexão, a autenticação, as tabelas protegidas e as funções. Itens que só podem ser conferidos no painel (SMTP, tamanho do código, modelos de e-mail e bucket de fotos) aparecem como informação.

## Atualizações do site

Ao publicar uma versão nova, troque o nome do cache em `sw.js` (`gdi-vN` para `gdi-vN+1`) para que os aparelhos baixem a versão atual. A versão atual usa `gdi-v4`.

## Uso no celular

- **Android (Chrome):** menu ⋮ → *Instalar aplicativo*.
- **iPhone (Safari):** Compartilhar → *Adicionar à Tela de Início*.

A barra inferior tem as abas principais; *Mais* abre as demais. Segure um ícone do menu e arraste para trocar de aba.

## Dados e segurança

- **Salvamento automático:** o selo do topo mostra se a alteração já está na nuvem. Sem internet, a alteração fica guardada neste aparelho e é enviada quando a conexão volta.
- **Conflitos:** se outro líder alterou o mesmo registro, a gravação é recusada e nada é sobrescrito.
- **Exclusão:** integrantes são arquivados por padrão. A exclusão definitiva é restrita a administradores; se houver histórico de presença, o sistema pede uma confirmação explícita, porque o histórico também é apagado.
- **Termos e cookies:** o aviso de cookies permite escolher somente os necessários. Os termos de uso são aceitos pela primeira vez em cada conta e podem ser consultados em *Preferências → Privacidade*.
- **Backups:** o plano gratuito do Supabase não tem backup automático. Exporte regularmente em **Centro de Contas → Backup e exportação**.

## Limites e cuidados

- **Plano gratuito:** banco de 500 MB, arquivos de 1 GB, projeto pausado após cerca de uma semana sem acesso. Entre no site ao menos uma vez por semana.
- **Limites de IA:** o plano gratuito de provedores tem limite de tokens por minuto. Em uso intenso, as respostas podem falhar temporariamente.
- **Login por nome de usuário:** revela o e-mail de quem tem aquele usuário. Para desativar, rode `drop function public.login_email(text);` e use somente o e-mail.
- **Partituras escaneadas** (feitas de foto) não têm texto, então o naipe não é sugerido automaticamente.
- **O que não foi testado em um projeto real:** cadastro com código por e-mail, Storage, tempo real e a aplicação dos SQLs. Confira com a lista de testes antes de usar com dados reais.

## Testes recomendados (no seu projeto, antes de usar)

Cadastro e confirmação por e-mail · login correto e errado · conta pendente sem acesso · aprovação pelo administrador · cadastro de integrante e leitura em outro aparelho · chamada e correção · foto · desligar a internet e religar · edição simultânea do mesmo registro · conta de Consulta tentando gravar (deve ser recusada) · alertas de armazenamento · backup e restauração num projeto de teste · recuperação de senha · assistente de IA e limite diário · partituras (envio, busca, movimentação, exclusão).
