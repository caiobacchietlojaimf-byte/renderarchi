import { call, type Order } from './api'
import type { Plan } from './plans'

export interface Dashboard {
  revenue: number
  revenueBefore: number
  sales: number
  pending: number
  pendingCents: number
  users: number
  newUsers: number
  subscribers: number
  images: number
  failed: number
  running: number
  days: { day: string; cents: number; images: number }[]
  plans: { name: string; count: number }[]
  lights: { light: string; count: number }[]
  top: { email: string; count: number }[]
}
export interface AdminOrder {
  id: string
  number: number
  email: string | null
  plan: string
  images: number | null
  cents: number
  status: Order['status']
  createdAt: string
  paidAt: string | null
}
export interface AdminUser {
  id: string
  email: string
  name: string
  confirmed: boolean
  createdAt: string
  lastSeen: string | null
  balance: number
  used: number
  plan: string
  planUntil: string | null
  unlimited: boolean
  blocked: boolean
  admin: boolean
}
export interface AdminLog { id: number; type: string; email: string | null; actor: string | null; detail: string; createdAt: string }
export interface AdminPlan {
  id: string
  name: string
  cents: number
  images: number | null
  active: boolean
  highlight: boolean
  sort: number
  kind: Plan['kind']
  subscribers: number
}

export const readDashboard = (days: number) => call<Dashboard>(`/api/admin?area=dashboard&dias=${days}`)
export const readPlans = () => call<{ items: AdminPlan[] }>('/api/admin?area=planos')
export const readPage = <T>(area: string, filter: string, search: string, page: number) =>
  call<{ items: T[]; more: boolean }>(`/api/admin?${new URLSearchParams({ area, filtro: filter, busca: search, pagina: String(page) })}`)
export const testGenerator = () => call<{ ok: boolean; detail: string }>('/api/admin?area=gerador')

export const testPayment = () => call<{ ok: boolean; detail: string; webhook?: boolean }>('/api/admin?area=pagamento')

const post = <T>(body: object) => call<T>('/api/admin', 'POST', body)
export const settleOrder = (id: string, status: 'pago' | 'cancelado' | 'reembolsado') => post<{ done: boolean }>({ action: 'pedido', id, status })
export const connectPayment = () => post<{ done: boolean }>({ action: 'avisos' })
export const giftPlan = (id: string, plan: string) => post<{ done: boolean }>({ action: 'cortesia', id, plan })
export const blockUser = (id: string, blocked: boolean) => post<{ done: boolean }>({ action: 'bloqueio', id, blocked })
export const adjustCredits = (id: string, amount: number) => post<{ balance: number }>({ action: 'creditos', id, amount })
export const savePlan = (plan: Omit<AdminPlan, 'id' | 'sort' | 'subscribers'> & { id?: string }) => post<{ id: string }>({ action: 'plano', plan })
