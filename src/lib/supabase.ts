import { createClient } from '@supabase/supabase-js'

// Valores públicos: vão para o navegador de qualquer forma, e quem protege os dados é a RLS.
// Ficam aqui para o login não depender das variáveis da hospedagem. A chave secreta nunca entra em src/.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://jceazvyggxnoflmrgciq.supabase.co'
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_TxTOpgKLcmSaGh_FXd2ZgQ_OVUu1WQX'

export const supabase = createClient(url, key)
