import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface Plan {
  id: string
  name: string
  cents: number
  /** Imagens que libera; null é sem limite. */
  images: number | null
  highlight: boolean
  /** 'avulso' só soma créditos a quem já tem plano. */
  kind: 'plano' | 'avulso'
}

// Os planos são editados no painel adm. Estes valores só aparecem enquanto o banco não responde.
const FALLBACK: Plan[] = [
  { id: 'starter', name: 'Starter', cents: 1990, images: 50, highlight: false, kind: 'plano' },
  { id: 'pro', name: 'Pro', cents: 3990, images: 100, highlight: true, kind: 'plano' },
  { id: 'max', name: 'Max', cents: 12990, images: null, highlight: false, kind: 'plano' },
]

/** Único plano com vídeo por enquanto. O servidor confere em `api/video.ts`. */
export const VIDEO_PLAN = 'max'

export const INCLUDES = ['Mesma câmera e mesma geometria do print', 'Cinco luzes e ajustes por texto', 'Pastas inteiras de uma vez', 'Biblioteca, projetos e download']

const number = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const price = (cents: number) => number.format(cents / 100)
export const money = (cents: number) => `R$ ${price(cents)}`

/** O banco guarda o saldo em imagens; na tela, cada imagem vale 10 créditos. */
export const CREDITS = 10
export const creditCount = (images: number) => (images * CREDITS).toLocaleString('pt-BR')
export const credits = (images: number) => `${creditCount(images)} créditos`
export const pictures = (images: number) => `${images.toLocaleString('pt-BR')} ${images === 1 ? 'imagem' : 'imagens'}`
export const monthly = (images: number | null) => (images === null ? 'Imagens sem limite' : `${credits(images)} por mês`)

let known: Plan[] | null = null

/** Planos e créditos avulsos à venda, na ordem definida no painel. */
export function useOffers() {
  const [plans, setPlans] = useState(known ?? FALLBACK)
  useEffect(() => {
    let alive = true
    supabase.from('plans').select('id, name, price_cents, images, highlight, kind').eq('active', true).order('sort').then(({ data }) => {
      if (!data) return
      known = data.map(({ price_cents, ...plan }) => ({ ...plan, cents: price_cents }))
      if (alive) setPlans(known)
    })
    return () => { alive = false }
  }, [])
  return plans
}

export const usePlans = () => useOffers().filter((plan) => plan.kind === 'plano')
