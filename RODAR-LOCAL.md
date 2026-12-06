# Rodar o sistema no seu computador (localhost)

O sistema é um site estático. Ele se conecta ao Supabase pela internet, então você precisa de conexão, mas não precisa de Netlify nem Cloudflare para testar.

## Opção 1: Python (mais simples, já vem instalado na maioria dos computadores)

Abra o terminal dentro desta pasta e rode:

    python -m http.server 8080

Depois abra no navegador: **http://localhost:8080**

## Opção 2: Node.js

    npx serve -l 8080

Depois abra: **http://localhost:8080**

## Antes de entrar pelo localhost (importante)

O login envia link de confirmação por e-mail. Para o link voltar para o localhost, no painel do Supabase vá em
**Authentication → URL Configuration** e adicione em **Redirect URLs**:

    http://localhost:8080

Não mude a Site URL de produção. Só acrescente o localhost na lista.

## Limitações do modo local

- O **Assistente IA** só responde se a Edge Function estiver publicada e os secrets do provedor estiverem definidos. Sem isso, a aba mostra "não configurado", o que é o comportamento esperado.
- Os cabeçalhos de segurança (CSP, HSTS) só valem na versão publicada, porque ficam no arquivo `_headers` que o servidor local não lê.
- O service worker funciona em localhost, mas para testar atualizações use **Ctrl+Shift+R** para recarregar sem cache.

## Testar o celular na mesma rede Wi-Fi

Descubra o IP do seu computador (no Windows: `ipconfig`; no Mac/Linux: `ifconfig`), e no celular abra `http://IP-DO-COMPUTADOR:8080`. Esse endereço também precisa estar nas Redirect URLs do Supabase para o login funcionar.
