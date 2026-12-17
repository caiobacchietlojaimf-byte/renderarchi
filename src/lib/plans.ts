import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface Plan {
  id: string
  name: string
  cents: number
  /** Imagens por mês; null é sem limite. */
  images: number | null
  highlight: boolean
}

// Os planos são editados no painel adm. Estes valores só aparecem enquanto o banco não responde.
const FALLBACK: Plan[] = [
  { id: 'starter', name: 'Starter', cents: 1990, images: 50, highlight: false },
  { id: 'pro', name: 'Pro', cents: 3990, images: 100, highlight: true },
  { id: 'max', name: 'Max', cents: 12990, images: null, highlight: false },
]

export const INCLUDES = ['Mesma câmera e mesma geometria do print', 'Cinco luzes e ajustes por texto', 'Pastas inteiras de uma vez', 'Biblioteca, projetos e download']

const number = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const price = (cents: number) => number.format(cents / 100)
export const money = (cents: number) => `R$ ${price(cents)}`
export const monthly = (images: number | null) => (images === null ? 'Imagens sem limite' : `${images} ${images === 1 ? 'imagem' : 'imagens'} por mês`)

let known: Plan[] | null = null

/** Planos à venda, na ordem definida no painel. */
export function usePlans() {
  const [plans, setPlans] = useState(known ?? FALLBACK)
  useEffect(() => {
    let alive = true
    supabase.from('plans').select('id, name, price_cents, images, highlight').eq('active', true).order('sort').then(({ data }) => {
      if (!data) return
      known = data.map(({ price_cents, ...plan }) => ({ ...plan, cents: price_cents }))
      if (alive) setPlans(known)
    })
    return () => { alive = false }
  }, [])
  return plans
}
