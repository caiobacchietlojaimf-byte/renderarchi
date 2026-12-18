# RenderAI

Transforma o print de um modelo 3D em render fotorrealista. React + Vite, Supabase e VideoAPI.

## Configurar

1. Copie `.env.example` para `.env` e preencha.
2. No SQL Editor do Supabase, execute, em ordem, os arquivos de `supabase/migrations`.
3. Em Authentication > URL Configuration, informe o endereço do site em Site URL e adicione `https://SEU-DOMINIO/**` em Redirect URLs.
4. `npm install` e `npm run dev`.

Na Vercel, cadastre as mesmas seis variáveis. As quatro secretas nunca levam o prefixo `VITE_`.

## Estúdio

A área logada fica em `/app` (`src/studio`). A fila do render em massa roda no navegador, dois pedidos por vez, que é o limite da chave da VideoAPI.
O navegador só altera projetos, nome, favorito e projeto de um render; créditos, geração e exclusão passam por `/api`.
Antes de publicar uma versão com migração nova, execute a migração.

## Vídeo realista

`/app/video` é só do plano Max (`VIDEO_PLAN` em `src/lib/plans.ts` e `PLAN` em `api/video.ts`). Parte de uma imagem: um render da biblioteca ou uma imagem enviada, que fica como capa. O prompt e os movimentos de câmera estão em `api/_video.ts` (rótulos em `src/lib/motions.ts`). O painel do SketchUp usa a mesma rota.
Só um vídeo é gerado por vez no site inteiro, para sobrar uma das duas vagas da chave para as imagens.

## Planos e painel adm

O saldo (`credits.balance`) e os limites são guardados em imagens; o site mostra 10 créditos por imagem (`CREDITS` em `src/lib/plans.ts` e `api/admin.ts`). Créditos avulsos são linhas de `plans` com `kind = 'avulso'`, vendidas só a quem tem plano ativo com limite.
Planos, preços e limites ficam na tabela `plans` e são editados em `/app/admin/planos`. Quem é administrador se define só no banco (`credits.admin`).
Assinar cria um pedido `pendente` e um código Pix na Sync Pay. O aviso assinado que chega em `/api/syncpay` ativa o plano por um mês (`settle_payment`); se ele não chegar, a tela de pagamento consulta a Sync Pay. Confirmar à mão em `/app/admin/pedidos` continua possível.
Depois de cadastrar as credenciais, abra `/app/admin`, teste o pagamento e clique em Ligar avisos.

## Plugin para SketchUp

O código fica em `sketchup` e vira `public/renderai-sketchup.rbz` com `npm run plugin`. Ao mudar o Ruby, suba a versão em `sketchup/renderai.rb` e em `src/lib/plugin.ts`.
O painel é a página `sketchup.html` (`src/plugin`), aberta do próprio site, então mudanças nele não pedem reinstalação. Ele usa CSS simples porque o navegador embutido do SketchUp pode ser antigo.
O endereço do site está em `SITE`, em `sketchup/renderai/main.rb`. Se o domínio mudar, gere e distribua uma versão nova do plugin.
