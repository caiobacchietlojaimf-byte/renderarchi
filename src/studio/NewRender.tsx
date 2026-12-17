import { ArrowLeft, RefreshCw, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Dropzone from '../components/Dropzone'
import { extraLabel } from '../lib/extras'
import { lightLabel, type LightId } from '../lib/lights'
import { readPrefs } from '../lib/prefs'
import { keepPrint, keptPrint, type Print } from '../lib/print'
import Generating from './Generating'
import { credits, ExtrasPicker, Failure, LightPicker, MoreDetails, Notes, PageHead, ProjectField, useProjectChoice } from './parts'
import { useStudio } from './store'

const STATUS = { waiting: 'na fila', sending: 'enviando', running: 'gerando', done: 'pronto', failed: 'falhou' }

export default function NewRender() {
  const navigate = useNavigate()
  const { session, room, usage, jobs, enqueue, retry } = useStudio()
  const [prefs] = useState(() => readPrefs(session))
  const [print, setPrint] = useState<Print | null>(keptPrint)
  const [lights, setLights] = useState<LightId[]>([prefs.light])
  const [several, setSeveral] = useState(false)
  const [extras, setExtras] = useState<string[]>([])
  const [notes, setNotes] = useState(prefs.notes)
  const [name, setName] = useState('')
  const [keys, setKeys] = useState<string[]>([])
  const [error, setError] = useState('')
  const project = useProjectChoice()

  const mine = jobs.filter((job) => keys.includes(job.key))
  const pending = mine.find((job) => job.status === 'running') ?? mine.find((job) => job.status === 'sending' || job.status === 'waiting')
  const failed = mine.filter((job) => job.status === 'failed')
  const ready = mine.flatMap((job) => (job.status === 'done' && job.renderId ? [job.renderId] : []))
  const finished = mine.length > 0 && !pending && ready.length > 0
  const readyKey = ready.join()
  const short = lights.length > room

  // Pronto: o resultado abre em destaque na biblioteca.
  useEffect(() => {
    if (!finished) return
    keepPrint(null)
    navigate('/app/biblioteca', { state: { fresh: readyKey.split(','), failed: failed.length } })
  }, [finished, readyKey, failed.length, navigate])

  const choose = (next: Print | null) => {
    keepPrint(next)
    setPrint(next)
    setKeys([])
    setError('')
  }

  const generate = async () => {
    if (!print) return
    setError('')
    try {
      const projectId = await project.resolve()
      setKeys(enqueue(lights.map((light) => ({
        name: name.trim(), thumb: print.url, print, light, notes, extras, projectId,
      }))))
      window.scrollTo(0, 0)
    } catch (failure) {
      setError((failure as Error).message)
    }
  }

  if (pending && pending.status !== 'done' && pending.status !== 'failed') {
    return (
      <div className="mx-auto max-w-[1040px]">
        <Generating
          key={pending.key} image={print?.url} status={pending.status} since={pending.startedAt}
          detail={[lightLabel(pending.light), ...pending.extras.map(extraLabel)].join(', ')}
        />
        {mine.length > 1 && (
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Versões pedidas">
            {mine.map((job) => (
              <li key={job.key} className={`rounded-full border px-4 py-2 text-[15px] ${job.key === pending.key ? 'border-ink' : 'border-line'}`}>
                <span className="font-medium">{lightLabel(job.light)}</span> <span className="text-soft">{STATUS[job.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  if (failed.length > 0 && !finished) {
    return (
      <div className="mx-auto max-w-[960px]">
        <PageHead title="Não deu certo" />
        <div className="rounded-2xl border border-line bg-sheet p-6 sm:p-8">
          <Failure>{failed[0].error}</Failure>
          <div className="mt-6 flex flex-wrap gap-3">
            <button onClick={() => failed.forEach((job) => retry(job.key))} className="btn btn-ink"><RotateCcw className="size-4" /> Tentar de novo</button>
            <button onClick={() => setKeys([])} className="btn btn-line"><ArrowLeft className="size-4" /> Mudar as opções</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[960px]">
      <PageHead title="Novo render">
        {print && <button onClick={() => choose(null)} className="btn btn-line !px-5 !py-3"><RefreshCw className="size-4" /> Enviar outro print</button>}
      </PageHead>
      <div className="grid gap-7">
        {print
          ? <img src={print.url} alt="Print enviado" className="mx-auto max-h-[52svh] w-full rounded-2xl bg-black object-contain" />
          : <Dropzone onPrint={choose} className="min-h-[min(42svh,420px)]" />}
        <LightPicker row multiple={several} value={lights} onChange={setLights} />
        <MoreDetails filled={[notes.trim(), extras.length, name.trim(), project.value, several].filter(Boolean).length}>
          <Notes value={notes} onChange={setNotes} />
          <ExtrasPicker value={extras} onChange={setExtras} />
          <label className="flex items-center gap-3 font-medium">
            <input
              type="checkbox" className="size-5 accent-navy" checked={several}
              onChange={() => { setSeveral(!several); if (several) setLights(lights.slice(0, 1)) }}
            />
            Gerar em várias luzes de uma vez
          </label>
          <div className="grid items-start gap-5 sm:grid-cols-2">
            <label className="grid gap-2 font-medium">Nome do ambiente
              <input className="field font-normal" maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Sala de jantar" />
            </label>
            <ProjectField choice={project} />
          </div>
        </MoreDetails>
        <div>
          <Failure>{error}</Failure>
          <button onClick={() => void generate()} disabled={!print || short} className="btn btn-ink w-full !py-4">
            <Sparkles className="size-5" /> {lights.length > 1 ? `Gerar ${lights.length} renders` : 'Gerar render'}
          </button>
          <p className="mt-3 text-center text-[15px] text-soft">
            {short
              ? `Você tem ${credits(room)} e esta cena usa ${lights.length}.`
              : !print ? 'Envie um print para começar.' : usage.unlimited ? 'Seu plano não tem limite de imagens.' : `Usa ${credits(lights.length)}. Se falhar, ${lights.length > 1 ? 'eles voltam' : 'ele volta'}.`}
          </p>
        </div>
      </div>
    </div>
  )
}
