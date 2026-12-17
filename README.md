# RenderAI

Transforma o print de um modelo 3D em render fotorrealista. React + Vite, Supabase e VideoAPI.

## Configurar

1. Copie `.env.example` para `.env` e preencha.
2. No SQL Editor do Supabase, execute, em ordem, os arquivos de `supabase/migrations`.
3. Em Authentication > URL Configuration, informe o endereço do site em Site URL e adicione `https://SEU-DOMINIO/**` em Redirect URLs.
4. `npm install` e `npm run dev`.

Na Vercel, cadastre as mesmas quatro variáveis. `VIDEOAPI_KEY` e `SUPABASE_SECRET_KEY` nunca levam o prefixo `VITE_`.

## Estúdio

A área logada fica em `/app` (`src/studio`). A fila do render em massa roda no navegador, dois pedidos por vez, que é o limite da chave da VideoAPI.
O navegador só altera projetos, nome, favorito e projeto de um render; créditos, geração e exclusão passam por `/api`.
Antes de publicar uma versão com migração nova, execute a migração.
