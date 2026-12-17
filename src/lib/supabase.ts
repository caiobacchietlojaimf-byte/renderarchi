import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

function offline() {
  console.error('Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY e publique de novo: login e renders estão desligados.')
  // createClient lança erro sem URL e derrubaria o site inteiro. Assim a página inicial abre
  // e só as ações de conta falham, na hora, com mensagem na tela.
  return createClient('https://nao-configurado.invalid', 'nao-configurado', {
    global: { fetch: () => Promise.reject(new TypeError('Supabase não configurado')) },
  })
}

export const supabase = url && key ? createClient(url, key) : offline()
