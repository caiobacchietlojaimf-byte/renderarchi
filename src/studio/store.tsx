import type { Session } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ApiError, checkRender, listProjects, listRenders, startRender, type Project, type Render, type Usage,
} from '../lib/api'
import { startVideo, uploadClip, type Clip } from '../lib/clip'
import { readPrint, type Print } from '../lib/print'

// A chave da VideoAPI aceita dois pedidos por vez.
const PARALLEL = 2
const POLL_MS = 5000
const BUSY_RETRY_MS = 15_000
const URL_LIFE_MS = 45 * 60_000

export interface Job {
  key: string
  name: string
  thumb: string | null
  light: string
  notes: string
  extras: string[]
  projectId: string | null
  status: 'waiting' | 'sending' | 'running' | 'done' | 'failed'
  file?: File
  print?: Print
  source?: string
  mode?: 'edit'
  clip?: Clip
  /** Vídeo já enviado ao gerador: ao esperar na fila, não precisa subir de novo. */
  uploaded?: string
  /** Porcentagem do envio do vídeo. */
  sent?: number
  renderId?: string
  startedAt?: number
  error?: string
}
export type NewJob = Omit<Job, 'key' | 'status' | 'uploaded' | 'sent'>

export interface Staged { key: string; file: File; url: string; notes: string }

interface Store {
  session: Session
  balance: number | null
  /** Quantos renders cabem agora: o saldo, ou infinito no plano sem limite e enquanto o saldo não carregou. */
  room: number
  usage: Usage
  renders: Render[]
  more: boolean
  projects: Project[]
  ready: boolean
  error: string
  jobs: Job[]
  staged: Staged[]
  setStaged: (change: (list: Staged[]) => Staged[]) => void
  refresh: () => Promise<void>
  loadMore: () => Promise<void>
  refreshProjects: () => Promise<void>
  patchRenders: (ids: string[], change: Partial<Render> | null) => void
  enqueue: (jobs: NewJob[]) => string[]
  retry: (key: string) => void
  clearQueue: () => void
}

const Context = createContext<Store | null>(null)
export const useStudio = () => useContext(Context)!

export function StudioProvider({ session, children }: { session: Session; children: ReactNode }) {
  const [balance, setBalance] = useState<number | null>(null)
  const [usage, setUsage] = useState<Usage>({
    plan: 'gratis', planName: 'Grátis', planUntil: null, unlimited: false, admin: false, used: 0, month: 0, refunded: 0,
  })
  const [renders, setRenders] = useState<Render[]>([])
  const [more, setMore] = useState(false)
  const [projects, setProjects] = useState<Project[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [jobs, setJobs] = useState<Job[]>([])
  const [staged, setStaged] = useState<Staged[]>([])
  const [resumeAt, setResumeAt] = useState(0)
  const launched = useRef(new Set<string>())
  const loadedAt = useRef(0)

  const refresh = useCallback(async () => {
    const data = await listRenders()
    setBalance(data.balance)
    setUsage(data.usage)
    setRenders((old) => {
      // Mantém as páginas mais antigas que já foram carregadas.
      const last = data.renders.at(-1)
      return data.more && last ? [...data.renders, ...old.filter((r) => r.createdAt < last.createdAt)] : data.renders
    })
    setMore((old) => old || data.more)
    loadedAt.current = Date.now()
  }, [])

  const loadMore = useCallback(async () => {
    const last = renders.at(-1)
    if (!last) return
    const data = await listRenders(last.createdAt)
    setRenders((old) => [...old, ...data.renders.filter((r) => !old.some((o) => o.id === r.id))])
    setMore(data.more)
  }, [renders])

  const refreshProjects = useCallback(async () => setProjects(await listProjects()), [])

  useEffect(() => {
    Promise.all([refresh(), refreshProjects()])
      .catch((failure: Error) => setError(failure.message))
      .finally(() => setReady(true))
  }, [refresh, refreshProjects])

  // Os endereços das imagens valem uma hora; renova quando a pessoa volta à aba.
  useEffect(() => {
    const renew = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > URL_LIFE_MS) refresh().catch(() => {})
    }
    const timer = window.setInterval(renew, 60_000)
    document.addEventListener('visibilitychange', renew)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', renew)
    }
  }, [refresh])

  const patchJob = useCallback((key: string, change: Partial<Job>) =>
    setJobs((list) => list.map((job) => (job.key === key ? { ...job, ...change } : job))), [])

  const { unlimited } = usage
  const launch = useCallback(async (job: Job) => {
    patchJob(job.key, { status: 'sending', error: undefined })
    try {
      if (job.clip) {
        const path = job.uploaded ?? await uploadClip(job.clip, (sent) => patchJob(job.key, { sent }))
        patchJob(job.key, { uploaded: path, sent: undefined })
        const { id } = await startVideo(job.clip, path, { notes: job.notes, name: job.name, projectId: job.projectId })
        patchJob(job.key, { status: 'running', renderId: id, startedAt: Date.now() })
        return
      }
      const print = job.print ?? (job.file ? await readPrint(job.file) : undefined)
      const { id } = await startRender({
        image: print?.base64, aspect: print?.aspect, source: job.source, mode: job.mode,
        light: job.light, notes: job.notes, extras: job.extras, name: job.name, projectId: job.projectId,
      })
      patchJob(job.key, { status: 'running', renderId: id, startedAt: Date.now() })
      if (!unlimited) setBalance((value) => (value === null ? value : Math.max(0, value - 1)))
      setUsage((value) => ({ ...value, used: value.used + 1, month: value.month + 1 }))
    } catch (failure) {
      launched.current.delete(job.key)
      const status = failure instanceof ApiError ? failure.status : 0
      if (status === 429) {
        setResumeAt(Date.now() + BUSY_RETRY_MS)
        patchJob(job.key, { status: 'waiting' })
        return
      }
      const message = (failure as Error).message
      // Sem crédito, o resto da fila também não vai andar.
      if (status === 402) {
        setBalance(0)
        setJobs((list) => list.map((item) =>
          item.key === job.key || item.status === 'waiting' ? { ...item, status: 'failed', error: message } : item))
      } else patchJob(job.key, { status: 'failed', error: message })
    }
  }, [patchJob, unlimited])

  const running = useMemo(() => {
    const ids = new Set(jobs.flatMap((job) => (job.status === 'running' && job.renderId ? [job.renderId] : [])))
    for (const render of renders) if (render.status === 'processing') ids.add(render.id)
    return [...ids]
  }, [jobs, renders])
  const sending = jobs.filter((job) => job.status === 'sending').length
  const active = running.length + sending

  // Puxa os próximos da fila sempre que abre uma vaga.
  useEffect(() => {
    const wait = resumeAt - Date.now()
    if (wait > 0) {
      const timer = window.setTimeout(() => setResumeAt(0), wait)
      return () => window.clearTimeout(timer)
    }
    const next = jobs.filter((job) => job.status === 'waiting' && !launched.current.has(job.key)).slice(0, Math.max(0, PARALLEL - active))
    for (const job of next) {
      launched.current.add(job.key)
      void launch(job)
    }
  }, [jobs, active, resumeAt, launch])

  const runningKey = running.join()
  useEffect(() => {
    if (!runningKey) return
    let alive = true
    let timer = 0
    const poll = async () => {
      const finished = (await Promise.all(runningKey.split(',').map(async (id) => {
        const result = await checkRender(id).catch((failure) =>
          failure instanceof ApiError && failure.status === 404 ? { status: 'failed' as const, error: failure.message } : null)
        return result && result.status !== 'processing' ? { id, ...result } : null
      }))).filter((item) => item !== null)
      if (!alive) return
      if (finished.length) {
        // Atualiza a lista antes de marcar como pronto, para a imagem já existir na tela.
        await refresh().catch(() => {})
        setJobs((list) => list.map((job) => {
          const end = finished.find((item) => item.id === job.renderId)
          return end && job.status === 'running'
            ? { ...job, status: end.status === 'done' ? 'done' : 'failed', error: end.error }
            : job
        }))
      }
      if (alive) timer = window.setTimeout(poll, POLL_MS)
    }
    timer = window.setTimeout(poll, POLL_MS)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [runningKey, refresh])

  // O que ainda não foi enviado vive só nesta página.
  const pending = jobs.some((job) => job.status === 'waiting' || job.status === 'sending')
  useEffect(() => {
    if (!pending) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending])

  const enqueue = useCallback((items: NewJob[]) => {
    const created = items.map((item): Job => ({ ...item, key: crypto.randomUUID(), status: 'waiting' }))
    setJobs((list) => [...list, ...created])
    return created.map((job) => job.key)
  }, [])
  const retry = useCallback((key: string) => {
    launched.current.delete(key)
    patchJob(key, { status: 'waiting', error: undefined, renderId: undefined, uploaded: undefined, sent: undefined })
  }, [patchJob])
  const clearQueue = useCallback(() =>
    setJobs((list) => list.filter((job) => job.status === 'sending' || job.status === 'running')), [])
  const patchRenders = useCallback((ids: string[], change: Partial<Render> | null) =>
    setRenders((list) => change
      ? list.map((render) => (ids.includes(render.id) ? { ...render, ...change } : render))
      : list.filter((render) => !ids.includes(render.id))), [])

  return (
    <Context value={{
      session, balance, usage, renders, room: unlimited || balance === null ? Infinity : balance, more, projects, ready, error, jobs, staged, setStaged,
      refresh, loadMore, refreshProjects, patchRenders, enqueue, retry, clearQueue,
    }}>
      {children}
    </Context>
  )
}
