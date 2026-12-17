import { supabase } from './supabase'

export interface Render {
  id: string
  name: string | null
  light: string
  notes: string | null
  extras: string[]
  kind: 'render' | 'edit'
  aspect: string
  status: 'processing' | 'done'
  format: string | null
  favorite: boolean
  projectId: string | null
  createdAt: string
  print: string | null
  result: string | null
  thumb: string | null
}

export interface Usage { plan: string; admin: boolean; used: number; month: number; refunded: number }

export interface Project {
  id: string
  name: string
  client: string | null
  created_at: string
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function call<T>(path: string, method = 'GET', payload?: object): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const response = await fetch(path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session?.access_token ?? ''}`,
    },
    body: payload && JSON.stringify(payload),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) throw new ApiError(response.status, body?.error ?? 'Sem resposta do servidor. Tente de novo.')
  return body
}

export interface RenderRequest {
  image?: string
  aspect?: string
  source?: string
  mode?: 'edit'
  light: string
  notes: string
  extras: string[]
  name?: string
  projectId?: string | null
}

export const startRender = (request: RenderRequest) => call<{ id: string }>('/api/render', 'POST', request)
export const checkRender = (id: string) =>
  call<{ status: 'processing' | 'done' | 'failed'; error?: string }>(`/api/render?id=${id}`)
export const listRenders = (before?: string) =>
  call<{ balance: number; usage: Usage; more: boolean; renders: Render[] }>(`/api/renders${before ? `?before=${encodeURIComponent(before)}` : ''}`)
export const deleteRenders = (ids: string[]) => call<{ deleted: string[] }>('/api/renders', 'DELETE', { ids })
export const deleteAccount = () => call<{ deleted: boolean }>('/api/account', 'DELETE')

export interface AdminTotals { users: number; done: number; month: number; failed: number; running: number }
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
  admin: boolean
}
export const listUsers = (page: number) =>
  call<{ totals: AdminTotals; failures: { id: string; error: string; createdAt: string }[]; more: boolean; users: AdminUser[] }>(`/api/admin?page=${page}`)
export const testGenerator = () => call<{ ok: boolean; detail: string }>('/api/admin?gerador')
export const adjustCredits = (userId: string, amount: number) =>
  call<{ balance: number }>('/api/admin', 'POST', { userId, amount })

// Organização: o navegador fala direto com o banco, protegido pela RLS.
const check = ({ error }: { error: { message: string } | null }) => {
  if (!error) return
  console.error(error)
  throw new Error('Não foi possível salvar. Tente de novo.')
}

export async function listProjects(): Promise<Project[]> {
  const result = await supabase.from('projects').select('id, name, client, created_at').order('created_at', { ascending: false })
  check(result)
  return result.data ?? []
}
export async function createProject(name: string, client = ''): Promise<Project> {
  const result = await supabase.from('projects')
    .insert({ name: name.trim().slice(0, 80), client: client.trim().slice(0, 80) || null })
    .select('id, name, client, created_at').single()
  check(result)
  return result.data!
}
export const updateProject = async (id: string, name: string, client: string) =>
  check(await supabase.from('projects').update({ name: name.trim(), client: client.trim() || null }).eq('id', id))
export const deleteProject = async (id: string) => check(await supabase.from('projects').delete().eq('id', id))

export async function organize(ids: string[], change: { name?: string; favorite?: boolean; projectId?: string | null }) {
  const { projectId, ...rest } = change
  check(await supabase.from('renders')
    .update(projectId === undefined ? rest : { ...rest, project_id: projectId }).in('id', ids))
}
