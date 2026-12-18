import { ArrowLeft, Camera, Check, Download, ExternalLink, Eye, Frame, Layers, LoaderCircle, LogOut, MoveVertical, Play, RotateCcw, Sparkles, Video } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Render } from '../lib/api'
import { EXTRAS } from '../lib/extras'
import { fileName, renderName } from '../lib/files'
import { LIGHTS, lightLabel, type LightId } from '../lib/lights'
import { MOTIONS, type MotionId } from '../lib/motions'
import { VIDEO_PLAN, creditCount, credits } from '../lib/plans'
import { PLUGIN_VERSION } from '../lib/plugin'
import { readPrefs } from '../lib/prefs'
import type { Print } from '../lib/print'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/useSession'
import { StudioProvider, useStudio, type Job } from '../studio/store'
import { ask, inSketchUp, openSite, type Warning } from './bridge'

const ASPECTS = [
  ['16:9', '16:9, paisagem'], ['4:3', '4:3, clássico'], ['1:1', '1:1, quadrado'],
  ['3:4', '3:4, retrato'], ['9:16', '9:16, vertical'], ['21:9', '21:9, panorâmico'],
]

const WARNINGS: Record<Warning, string> = {
  perspectiva: 'A câmera está em projeção paralela.',
  inclinada: 'A câmera está inclinada e as paredes saem tortas.',
  aberta: 'O campo de visão está muito aberto e distorce as bordas.',
  raiox: 'O modo raio X está ligado.',
  texturas: 'As texturas estão desligadas no estilo atual.',
  nevoa: 'A névoa está ligada.',
}

const outdated = new URLSearchParams(window.location.search).get('v') !== PLUGIN_VERSION

export default function Panel() {
  const session = useSession()
  if (!inSketchUp()) {
    return (
      <main className="center">
        <Mark />
        <h1>Painel do SketchUp</h1>
        <p className="soft">Esta página abre dentro do SketchUp, pelo botão RenderAI. Se você ainda não tem o plugin, baixe no estúdio.</p>
        <a className="btn" href="/app/plugin">Ver como instalar</a>
      </main>
    )
  }
  if (session === undefined) return <main className="center" aria-busy="true"><Mark /></main>
  if (!session) return <Login />
  return <StudioProvider key={session.user.id} session={session}><Studio /></StudioProvider>
}

const Mark = () => (
  <span className="mark">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 3.75h9v16.5H3z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 3h9.5v18H12z" fill="currentColor" />
      <circle cx="16.75" cy="9" r="2.3" fill="#c2492a" />
    </svg>
    RenderAI
  </span>
)

const Failure = ({ children }: { children: string }) => <p className="failure" role="alert">{children}</p>

function Login() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    const result = await supabase.auth.signInWithPassword({ email: String(form.get('email')).trim(), password: String(form.get('password')) })
    setBusy(false)
    if (!result.error) return
    setError(result.error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.'
      : result.error.code === 'email_not_confirmed' ? 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
        : 'Não foi possível entrar agora. Confira a internet e tente de novo.')
  }

  return (
    <main className="center">
      <Mark />
      <h1>Entre com a sua conta</h1>
      <p className="soft">É a mesma conta do site, com os mesmos créditos.</p>
      <form onSubmit={(event) => void submit(event)}>
        <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
        <label>Senha<input name="password" type="password" autoComplete="current-password" required /></label>
        <Failure>{error}</Failure>
        <button className="btn" disabled={busy}>{busy ? 'Entrando' : 'Entrar'}</button>
      </form>
      <p className="links">
        <button className="link" onClick={() => openSite('/auth?modo=criar')}>Criar conta</button>
        <button className="link" onClick={() => openSite('/auth?modo=recuperar')}>Esqueci a senha</button>
      </p>
    </main>
  )
}

function Studio() {
  const { balance, usage, ready, error, renders, jobs } = useStudio()
  const [tab, setTab] = useState<'criar' | 'renders'>('criar')
  const [open, setOpen] = useState<string | null>(null)
  const shown = renders.find((render) => render.id === open)
  const running = jobs.filter((job) => job.status !== 'done' && job.status !== 'failed').length

  return (
    <>
      <header>
        <Mark />
        <span>
          <button className="pill" onClick={() => openSite('/app/planos')} title="Ver planos e créditos no site">
            {usage.unlimited ? 'Sem limite' : balance === null ? '–' : `${creditCount(balance)} créditos`}
          </button>
          <button className="icon" onClick={() => void supabase.auth.signOut({ scope: 'local' })} aria-label="Sair da conta" title="Sair da conta"><LogOut /></button>
        </span>
      </header>
      {outdated && (
        <p className="update">Há uma versão nova do plugin. <button className="link" onClick={() => openSite('/app/plugin')}>Baixar</button></p>
      )}
      {error && <div className="pad"><Failure>{error}</Failure><button className="link" onClick={() => window.location.reload()}>Tentar de novo</button></div>}
      {!ready ? <p className="loading" role="status"><LoaderCircle className="spin" /> Carregando a sua conta</p> : shown ? (
        <Viewer render={shown} onBack={() => setOpen(null)} onEdit={() => { setOpen(null); setTab('renders') }} />
      ) : (
        <>
          <nav>
            <button aria-pressed={tab === 'criar'} onClick={() => setTab('criar')}>Criar</button>
            <button aria-pressed={tab === 'renders'} onClick={() => setTab('renders')}>Renders{running > 0 && <i>{running}</i>}</button>
          </nav>
          {/* Continua montada para a captura e as escolhas não se perderem ao trocar de aba. */}
          <div hidden={tab !== 'criar'}><Create onSent={() => setTab('renders')} /></div>
          {tab === 'renders' && <Renders onOpen={setOpen} />}
        </>
      )}
    </>
  )
}

function Create({ onSent }: { onSent: () => void }) {
  const { session, room, usage, enqueue } = useStudio()
  const [prefs] = useState(() => readPrefs(session))
  const [print, setPrint] = useState<Print | null>(null)
  const [title, setTitle] = useState('')
  const [scenes, setScenes] = useState<string[]>([])
  const [picked, setPicked] = useState<number[]>([])
  // Prévia das cenas: a captura já feita é a mesma que vai para o render.
  const [shots, setShots] = useState<Record<string, Print>>({})
  const [focus, setFocus] = useState<number | null>(null)
  const [mode, setMode] = useState<'vista' | 'cenas'>('vista')
  const [aspect, setAspect] = useState('16:9')
  const [framed, setFramed] = useState(false)
  const [warnings, setWarnings] = useState<Warning[]>([])
  const [light, setLight] = useState<LightId>(prefs.light)
  const [extras, setExtras] = useState<string[]>([])
  const [notes, setNotes] = useState(prefs.notes)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const read = useCallback(async () => {
    const model = await ask('model')
    setTitle(model.title)
    setScenes(model.scenes)
    setPicked((list) => list.filter((index) => index < model.scenes.length))
    setWarnings(model.warnings)
  }, [])
  useEffect(() => { read().catch((failure: Error) => setError(failure.message)) }, [read])

  const run = async (label: string, work: () => Promise<void>) => {
    setBusy(label)
    setError('')
    try {
      await work()
    } catch (failure) {
      setError((failure as Error).message)
    }
    setBusy('')
  }

  const take = async (shape: string, scene?: number): Promise<Print> => {
    const shot = await ask('capture', { aspect: shape, scene })
    if (scene === undefined) setWarnings(shot.warnings)
    return { url: `data:image/jpeg;base64,${shot.image}`, base64: shot.image, aspect: shape }
  }
  const capture = (shape = aspect) => run('Capturando', async () => {
    await read()
    setPrint(await take(shape))
  })
  const change = (shape: string) => {
    setAspect(shape)
    if (framed) void ask('frame', { aspect: shape }).catch(() => {})
    if (mode === 'cenas') { if (focus !== null && !shots[`${focus}|${shape}`]) void preview(focus, shape) } else if (print) void capture(shape)
  }
  // Mexer na câmera muda a vista, então a captura é refeita.
  const move = (name: 'level' | 'eye') => run('Ajustando a câmera', async () => {
    setWarnings((await ask(name)).warnings)
    if (print) setPrint(await take(aspect))
  })
  const fix = (warning: Warning) => run('Corrigindo', async () => {
    setWarnings((await ask('fix', { warning })).warnings)
    if (print) setPrint(await take(aspect))
  })

  const batch = mode === 'cenas'
  const shown = focus === null ? undefined : shots[`${focus}|${aspect}`]
  const preview = (index: number, shape = aspect) => run('Carregando a prévia', async () => {
    setFocus(index)
    const shot = await take(shape, index)
    setShots((old) => ({ ...old, [`${index}|${shape}`]: shot }))
  })
  const mark = (index: number) => {
    const next = toggle(picked, index).sort((a, b) => a - b)
    setPicked(next)
    if (next.includes(index)) {
      if (shots[`${index}|${aspect}`]) setFocus(index)
      else void preview(index)
    } else if (focus === index) setFocus(next.length ? next[next.length - 1] : null)
  }
  const total = batch ? picked.length : 1
  const allowed = Math.min(total, room)

  const generate = () => run(batch ? 'Capturando as cenas' : 'Enviando', async () => {
    const common = { light, notes: notes.trim(), extras, projectId: null }
    if (!batch) {
      const shot = print ?? await take(aspect)
      setPrint(shot)
      enqueue([{ ...common, name: title, print: shot, thumb: shot.url }])
    } else {
      for (const [count, index] of picked.slice(0, allowed).entries()) {
        setBusy(`Capturando a cena ${count + 1} de ${allowed}`)
        const shot = shots[`${index}|${aspect}`] ?? await take(aspect, index)
        enqueue([{ ...common, name: scenes[index], print: shot, thumb: shot.url }])
      }
    }
    onSent()
  })

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item])

  return (
    <div className="pad">
      {scenes.length > 0 && (
        <div className="switch" role="group" aria-label="O que renderizar">
          <button aria-pressed={!batch} onClick={() => setMode('vista')}><Camera /> Vista atual</button>
          <button aria-pressed={batch} onClick={() => { setMode('cenas'); setShots({}); setFocus(null); void read().catch(() => {}) }}><Layers /> Cenas salvas</button>
        </div>
      )}

      {batch ? (
        <section>
          {shown
            ? <img className="print" src={shown.url} alt={`Prévia da cena ${scenes[focus!] ?? ''}`} />
            : <p className="print empty hint">{busy === 'Carregando a prévia' ? <LoaderCircle className="spin" /> : <Layers />}{busy === 'Carregando a prévia' ? 'Carregando a prévia' : 'Marque uma cena para ver a prévia'}</p>}
          {shown && <p className="soft caption">Prévia: {scenes[focus!]}</p>}
          <div className="row">
            <h2>Cenas do modelo</h2>
            <button className="link" onClick={() => setPicked(picked.length === scenes.length ? [] : scenes.map((_, index) => index))}>{picked.length === scenes.length ? 'Desmarcar todas' : 'Marcar todas'}</button>
          </div>
          <ul className="scenes">
            {scenes.map((name, index) => (
              <li key={index} className={focus === index ? 'on' : undefined}>
                <label><input type="checkbox" checked={picked.includes(index)} disabled={!!busy} onChange={() => mark(index)} /> {name}</label>
                <button className="icon" onClick={() => void preview(index)} disabled={!!busy} aria-label={`Ver a prévia de ${name}`} title="Ver a prévia"><Eye /></button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section>
          {print
            ? <img className="print" src={print.url} alt="Vista capturada do modelo" />
            : <button className="print empty" onClick={() => void capture()} disabled={!!busy}><Camera /> Capturar a vista do modelo</button>}
          {print && <button className="btn line" onClick={() => void capture()} disabled={!!busy}><RotateCcw /> Capturar de novo</button>}
        </section>
      )}

      <section>
        <label>Enquadramento
          <select value={aspect} onChange={(event) => change(event.target.value)}>
            {ASPECTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <div className="tools">
          <button aria-pressed={framed} onClick={() => { setFramed(!framed); void ask('frame', { aspect: framed ? null : aspect }).catch(() => {}) }} title="Mostra no SketchUp o que entra na imagem"><Frame /> Ver área</button>
          {!batch && <button onClick={() => void move('level')} disabled={!!busy} title="Deixa a câmera na horizontal e as paredes retas"><MoveVertical /> Nivelar</button>}
          {!batch && <button onClick={() => void move('eye')} disabled={!!busy} title="Coloca a câmera na altura dos olhos, a partir do piso abaixo dela"><Eye /> Olho a 1,60 m</button>}
        </div>
      </section>

      {!batch && warnings.length > 0 && (
        <section className="warnings" aria-label="Para melhorar o render">
          <h2>Para melhorar o render</h2>
          <ul>
            {warnings.map((warning) => (
              <li key={warning}><span>{WARNINGS[warning]}</span><button className="link" onClick={() => void fix(warning)} disabled={!!busy}>Corrigir</button></li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Luz</h2>
        <div className="chips" role="group" aria-label="Luz">
          {LIGHTS.map(({ id, label }) => <button key={id} aria-pressed={light === id} onClick={() => setLight(id)}>{label}</button>)}
        </div>
      </section>

      <section>
        <label><span>Observações <small>opcional</small></span>
          <textarea value={notes} maxLength={600} rows={3} onChange={(event) => setNotes(event.target.value)} placeholder="Ex.: o piso da varanda é madeira cumaru" />
        </label>
      </section>

      <details>
        <summary>Toques de vida{extras.length > 0 && <small>{extras.length} {extras.length === 1 ? 'escolhido' : 'escolhidos'}</small>}</summary>
        <div className="chips" role="group" aria-label="Toques de vida">
          {EXTRAS.map(({ id, label }) => <button key={id} aria-pressed={extras.includes(id)} onClick={() => setExtras(toggle(extras, id))}>{label}</button>)}
        </div>
      </details>

      <footer>
        <Failure>{error}</Failure>
        {room === 0 ? (
          <button className="btn" onClick={() => openSite('/app/planos')}>Comprar créditos no site <ExternalLink /></button>
        ) : (
          <button className="btn" onClick={() => void generate()} disabled={!!busy || allowed === 0}>
            {busy ? <><LoaderCircle className="spin" /> {busy}</> : <><Sparkles /> {batch ? total === 0 ? 'Gerar cenas' : `Gerar ${allowed} ${allowed === 1 ? 'cena' : 'cenas'}` : 'Gerar render'}</>}
          </button>
        )}
        <p className="soft">
          {room === 0 ? 'Seus créditos acabaram.'
            : total === 0 ? 'Marque as cenas que você quer renderizar.'
              : allowed < total ? `Você escolheu ${total} cenas e tem ${credits(room)}.`
                : usage.unlimited ? 'Seu plano não tem limite.' : `Usa ${credits(allowed)}. Se falhar, eles voltam.`}
        </p>
      </footer>
    </div>
  )
}

const STATUS = { waiting: 'Na fila', sending: 'Enviando', running: 'Gerando', done: 'Pronto', failed: 'Falhou' }

function Renders({ onOpen }: { onOpen: (id: string) => void }) {
  const { jobs, renders, retry } = useStudio()
  const listed = new Set(renders.map((render) => render.id))
  // Depois de pronto, o trabalho aparece como render.
  const queue = jobs.filter((job) => job.status !== 'done' && !(job.renderId && listed.has(job.renderId)))
  const recent = renders.slice(0, 30)

  if (!queue.length && !recent.length) return <p className="none soft">Seus renders aparecem aqui assim que você gerar o primeiro.</p>
  return (
    <div className="pad">
      <ul className="grid" aria-live="polite">
        {queue.map((job) => <QueueItem key={job.key} job={job} onRetry={() => retry(job.key)} />)}
        {recent.map((render) => {
          const ready = render.status === 'done'
          const image = render.thumb ?? render.result ?? render.print
          return (
            <li key={render.id}>
              <button onClick={() => onOpen(render.id)} disabled={!ready}>
                <span className="thumb">{image && <img src={render.kind === 'video' ? render.print ?? '' : image} alt="" loading="lazy" />}{!ready ? <LoaderCircle className="spin" /> : render.kind === 'video' && <Play />}</span>
                <b>{renderName(render)}</b>
                <small>{ready ? lightLabel(render.light) : 'Gerando'}</small>
              </button>
            </li>
          )
        })}
      </ul>
      <button className="btn line" onClick={() => openSite('/app/biblioteca')}>Abrir a biblioteca no site <ExternalLink /></button>
    </div>
  )
}

const QueueItem = ({ job, onRetry }: { job: Job; onRetry: () => void }) => (
  <li>
    <span className="thumb">{job.thumb && <img src={job.thumb} alt="" />}{job.status !== 'failed' && <LoaderCircle className="spin" />}</span>
    <b>{job.name || (job.video ? 'Vídeo' : 'Ajuste')}</b>
    {job.status === 'failed'
      ? <><Failure>{job.error ?? 'Falhou'}</Failure><button className="link" onClick={onRetry}>Tentar de novo</button></>
      : <small>{STATUS[job.status]}</small>}
  </li>
)

function Viewer({ render, onBack, onEdit }: { render: Render; onBack: () => void; onEdit: () => void }) {
  const { enqueue, room, usage } = useStudio()
  const video = render.kind === 'video'
  const [motion, setMotion] = useState<MotionId>('avanco')
  const [seconds, setSeconds] = useState<5 | 10>(5)
  const [x, setX] = useState(50)
  const [request, setRequest] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState('')
  const [error, setError] = useState('')

  const save = async () => {
    setBusy(true)
    setError('')
    setSaved('')
    try {
      const result = await ask('save', { url: render.result, name: fileName(render) })
      if (result.saved) setSaved(`Salvo como ${result.saved}`)
    } catch (failure) {
      setError((failure as Error).message)
    }
    setBusy(false)
  }
  const edit = (event: FormEvent) => {
    event.preventDefault()
    enqueue([{ name: render.name ?? '', thumb: render.thumb ?? render.result, light: render.light, notes: request.trim(), extras: [], projectId: render.projectId, source: render.id, mode: 'edit' }])
    onEdit()
  }

  const film = () => {
    enqueue([{ name: render.name ?? '', thumb: render.thumb ?? render.result, light: 'video', notes: '', extras: [], projectId: render.projectId, source: render.id, video: { motion, seconds } }])
    onEdit()
  }

  let picture: ReactNode = <img src={render.result ?? ''} alt={`Render ${renderName(render)}`} />
  // Se o navegador do SketchUp não tocar o arquivo, fica a imagem de partida.
  if (video) picture = <><img src={render.print ?? ''} alt="Imagem de partida do vídeo" /><video src={render.result ?? undefined} poster={render.print ?? undefined} controls muted loop autoPlay playsInline aria-label={`Vídeo ${renderName(render)}`} /></>
  else if (render.print && render.kind === 'render') {
    picture = (
      <>
        {picture}
        <img src={render.print} alt="Vista do modelo" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />
        <i style={{ left: `${x}%` }} />
        <input type="range" min={0} max={100} value={x} onChange={(event) => setX(event.target.valueAsNumber)} aria-label="Comparar o modelo com o render" />
      </>
    )
  }

  return (
    <div className="pad">
      <button className="link back" onClick={onBack}><ArrowLeft /> Voltar</button>
      <div className="compare" style={{ paddingTop: `${100 / shape(render.aspect)}%` }}>{picture}</div>
      <div>
        <h2>{renderName(render)}</h2>
        <p className="soft">{lightLabel(render.light)}</p>
      </div>
      <button className="btn" onClick={() => void save()} disabled={busy}>{busy ? <><LoaderCircle className="spin" /> Salvando</> : <><Download /> Salvar no computador</>}</button>
      {saved && <p className="saved" role="status"><Check /> {saved}</p>}
      <Failure>{error}</Failure>
      {video && <p className="soft">Se o vídeo não tocar aqui, salve no computador ou abra no site.</p>}
      {!video && (
        <section>
          <h2>Criar vídeo desta imagem</h2>
          {usage.plan === VIDEO_PLAN ? (
            <>
              <div className="chips" role="group" aria-label="Movimento da câmera">
                {MOTIONS.map(({ id, label }) => <button key={id} aria-pressed={motion === id} onClick={() => setMotion(id)}>{label}</button>)}
              </div>
              <div className="chips" role="group" aria-label="Duração">
                {([5, 10] as const).map((value) => <button key={value} aria-pressed={seconds === value} onClick={() => setSeconds(value)}>{value} segundos</button>)}
              </div>
              <button className="btn line" onClick={film}><Video /> Gerar vídeo</button>
              <p className="soft">Leva de 2 a 5 minutos e aparece na aba Renders.</p>
            </>
          ) : (
            <>
              <p className="soft">A câmera se move pela cena do render. Faz parte do plano Max.</p>
              <button className="btn line" onClick={() => openSite('/app/video')}>Conhecer o vídeo no site <ExternalLink /></button>
            </>
          )}
        </section>
      )}
      {!video && <form onSubmit={edit}>
        <label>Pedir um ajuste
          <textarea value={request} maxLength={600} rows={3} required onChange={(event) => setRequest(event.target.value)} placeholder="Ex.: troque o sofá por um de linho bege" />
        </label>
        <button className="btn line" disabled={!request.trim() || room === 0}><Sparkles /> {room === 0 ? 'Sem créditos para ajustar' : 'Gerar ajuste'}</button>
      </form>}
      <button className="link" onClick={() => openSite(`/app/imagem/${render.id}`)}>Abrir no site <ExternalLink /></button>
    </div>
  )
}

const shape = (aspect: string) => {
  const [width, height] = aspect.split(':').map(Number)
  return width / height
}
