# RenderAI

Transforma o print de um modelo 3D em render fotorrealista. React + Vite, Supabase e VideoAPI.

## Configurar

1. Copie `.env.example` para `.env` e preencha.
2. No SQL Editor do Supabase, execute `supabase/migrations/20261217120000_renders.sql`.
3. Em Authentication > URL Configuration, informe o endereço do site em Site URL e adicione `https://SEU-DOMINIO/**` em Redirect URLs.
4. `npm install` e `npm run dev`.

Na Vercel, cadastre as mesmas quatro variáveis. `VIDEOAPI_KEY` e `SUPABASE_SECRET_KEY` nunca levam o prefixo `VITE_`.
