import type { Print } from './print'
import { supabase } from './supabase'

export interface Render {
  id: string
  light: string
  aspect: string
  status: 'processing' | 'done'
  createdAt: string
  print: string | null
  result: string | null
  download: string | null
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session?.access_token ?? ''}`,
    },
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) throw new Error(body?.error ?? 'Sem resposta do servidor. Tente de novo.')
  return body
}

export const startRender = (print: Print, light: string, notes: string) =>
  call<{ id: string }>('/api/render', {
    method: 'POST',
    body: JSON.stringify({ image: print.base64, aspect: print.aspect, light, notes }),
  })

export const checkRender = (id: string) =>
  call<{ status: 'processing' | 'done' | 'failed'; error?: string }>(`/api/render?id=${id}`)

export const listRenders = () => call<{ balance: number; renders: Render[] }>('/api/renders')
