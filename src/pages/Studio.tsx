import { Download, LogOut, RefreshCw, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Compare from '../components/Compare'
import Dropzone from '../components/Dropzone'
import Logo from '../components/Logo'
import { checkRender, listRenders, startRender, type Render } from '../lib/api'
import { LIGHTS, lightLabel, type LightId } from '../lib/lights'
import { keepPrint, keptPrint, type Print } from '../lib/print'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/useSession'

const POLL_MS = 5000

export default function Studio() {
  const navigate = useNavigate()
  const session = useSession()
  const userId = session?.user.id
  const [print, setPrint] = useState<Print | null>(keptPrint)
  const [light, setLight] = useState<LightId>('dia')
  const [notes, setNotes] = useState('')
  const [jobId, setJobId] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const [balance, setBalance] = useState<number | null>(null)
  const [renders, setRenders] = useState<Render[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const stage = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async () => {
    const data = await listRenders()
    setBalance(data.balance)
    setRenders(data.renders)
    return data.renders
  }, [])

  // Ao entrar, retoma um render que tenha ficado em andamento.
  useEffect(() => {
    if (!userId) return
    refresh()
      .then((list) => {
        const running = list.find((r) => r.status === 'processing')
        if (running) setJobId((current) => current ?? running.id)
      })
      .catch((failure: Error) => setError(failure.message))
  }, [userId, refresh])

  useEffect(() => {
    if (!jobId) return
    let active = true
    let timer = 0
    const poll = async () => {
      try {
        const job = await checkRender(jobId)
        if (!active) return
        if (job.status !== 'processing') {
          await refresh()
          if (!active) return
          if (job.status === 'done') setOpenId(jobId)
          else setError(job.error ?? 'Não conseguimos gerar esta cena.')
          setJobId(null)
          return
        }
      } catch {
        // Falha de rede: a próxima consulta tenta de novo.
      }
      if (active) timer = window.setTimeout(poll, POLL_MS)
    }
    timer = window.setTimeout(poll, POLL_MS)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [jobId, refresh])

  const choose = (next: Print | null) => {
    keepPrint(next)
    setPrint(next)
    setOpenId(null)
    setError('')
  }

  const generate = async () => {
    if (!print) return
    if (!session) {
      navigate('/auth?modo=criar')
      return
    }
    setStarting(true)
    setError('')
    setOpenId(null)
    try {
      const { id } = await startRender(print, light, notes)
      setJobId(id)
      setBalance((value) => (value === null ? value : value - 1))
    } catch (failure) {
      setError((failure as Error).message)
    }
    setStarting(false)
  }

  const signOut = async () => {
    keepPrint(null)
    await supabase.auth.signOut()
    navigate('/')
  }

  const open = renders.find((r) => r.id === openId && r.result)
  const running = renders.find((r) => r.id === jobId)
  const busy = starting || !!jobId
  const done = renders.filter((r) => r.result)
  const preview = print?.url ?? running?.print
  const empty = !preview && !open && !busy

  return (
    <div className="min-h-svh">
      <header className="border-b border-line">
        <div className="mx-auto flex h-[72px] max-w-[1600px] items-center justify-between px-5 sm:px-8">
          <Logo />
          <div className="flex items-center gap-5 text-[15px]">
            {session && balance !== null && (
              <span className="font-medium tabular-nums">{balance} {balance === 1 ? 'crédito' : 'créditos'}</span>
            )}
            {session && (
              <button onClick={() => void signOut()} className="inline-flex items-center gap-2 text-soft hover:text-ink">
                <LogOut className="size-4" /> Sair
              </button>
            )}
            {session === null && (
              <button onClick={() => navigate('/auth')} className="font-medium underline-offset-8 hover:underline">Entrar</button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1600px] gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
        <div ref={stage} className="min-w-0 scroll-mt-6">
          {empty && <Dropzone onPrint={choose} className="min-h-[min(64svh,620px)]" />}

          {open && (
            <Compare
              key={open.id} label="Comparar o print com o render" start={35}
              className="w-full rounded-2xl bg-ink"
              style={{ aspectRatio: open.aspect.replace(':', '/'), maxHeight: '76svh' }}
              before={<img src={open.print ?? ''} alt="Seu print" className="size-full object-cover" draggable={false} />}
              after={<img src={open.result ?? ''} alt="Seu render" className="size-full object-cover" draggable={false} />}
            />
          )}

          {!open && !empty && (
            <div className="relative overflow-hidden rounded-2xl bg-ink">
              {preview
                ? <img src={preview} alt="Print enviado" className={`mx-auto max-h-[76svh] w-full object-contain transition-opacity ${busy ? 'opacity-55' : ''}`} />
                : <div className="aspect-video" />}
              {busy && <Progress key={jobId ?? 'start'} since={running?.createdAt} />}
            </div>
          )}

          {!empty && !busy && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {open?.download && <a href={open.download} className="btn btn-ink"><Download className="size-5" /> Baixar imagem</a>}
              <button onClick={() => choose(null)} className="btn btn-line"><RefreshCw className="size-4" /> Enviar outro print</button>
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <h1 className="title text-4xl">{open && print ? 'Teste outra luz' : 'Monte a cena'}</h1>
          <fieldset className="mt-7" disabled={busy}>
            <legend className="mb-3 font-medium">Luz</legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 lg:grid-cols-2">
              {LIGHTS.map(({ id, label }) => (
                <label key={id} className="relative cursor-pointer">
                  <input type="radio" name="light" className="peer sr-only" checked={light === id} onChange={() => setLight(id)} />
                  <span className="block overflow-hidden rounded-xl border-2 border-transparent bg-sheet peer-checked:border-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-clay">
                    <img src={`/cenas/casa-${id}-960.webp`} alt="" loading="lazy" className="aspect-[2/1] w-full object-cover" />
                    <span className="block px-3 py-2 text-[15px] font-medium">{label}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-6 grid gap-2 font-medium">Observações (opcional)
            <textarea
              className="field min-h-24 resize-y font-normal" maxLength={600} value={notes} disabled={busy}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Ex.: piso em carvalho claro, parede de tijolo aparente"
            />
          </label>

          {error && <p role="alert" className="mt-5 font-medium text-clay">{error}</p>}
          <button onClick={() => void generate()} disabled={!print || busy || balance === 0} className="btn btn-ink mt-6 w-full !py-4">
            <Sparkles className="size-5" /> {busy ? 'Gerando…' : session === null ? 'Criar conta e gerar' : 'Gerar render'}
          </button>
          <p className="mt-3 text-center text-[15px] text-soft">
            {balance === 0 && !busy
              ? 'Você usou todos os seus créditos.'
              : !print && !busy ? 'Envie um print para começar.' : 'Usa 1 crédito. Se falhar, ele volta.'}
          </p>
        </aside>

        {done.length > 0 && (
          <section className="border-t border-line pt-8 lg:col-span-2">
            <h2 className="title text-3xl">Seus renders</h2>
            <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 xl:grid-cols-4">
              {done.map((render) => (
                <li key={render.id}>
                  <button
                    className="block w-full text-left" disabled={busy} aria-current={render.id === openId}
                    onClick={() => { setOpenId(render.id); stage.current?.scrollIntoView({ block: 'start' }) }}
                  >
                    <img
                      src={render.result ?? ''} alt={`Render, luz: ${lightLabel(render.light)}`} loading="lazy"
                      className={`aspect-[4/3] w-full rounded-xl object-cover ${render.id === openId ? 'outline-2 outline-offset-3 outline-ink' : ''}`}
                    />
                    <span className="mt-2.5 flex justify-between gap-2 text-[15px]">
                      <span className="font-medium">{lightLabel(render.light)}</span>
                      <span className="text-soft">{new Date(render.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}

function Progress({ since }: { since?: string }) {
  const [start] = useState(() => (since ? Date.parse(since) : Date.now()))
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.round((now - start) / 1000))
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return (
    <div className="absolute inset-0 grid place-items-center text-center text-white">
      <div className="scan absolute inset-x-0 h-px bg-clay shadow-[0_0_24px_6px_rgb(194_73_42/.6)]" />
      <div className="rounded-2xl bg-black/65 px-8 py-6" role="status">
        <p className="title text-3xl">Gerando o render</p>
        <p className="mt-2 tabular-nums" aria-hidden="true">{time}</p>
        <p className="mt-2 max-w-72 text-[15px] text-white/85">
          {seconds < 90 ? 'Costuma levar cerca de um minuto.' : 'Este está demorando mais que o normal. Mantenha a página aberta.'}
        </p>
      </div>
    </div>
  )
}
