import { Download, RefreshCw, RotateCcw, Sparkles, Wand2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Dropzone from '../components/Dropzone'
import { download } from '../lib/files'
import { lightLabel, type LightId } from '../lib/lights'
import { readPrefs } from '../lib/prefs'
import { keepPrint, keptPrint, type Print } from '../lib/print'
import { credits, ExtrasPicker, Failure, LightPicker, Notes, PageHead, ProjectField, useProjectChoice } from './parts'
import { RenderStage, WaitingStage } from './Stage'
import { useStudio } from './store'

export default function NewRender() {
  const { session, balance, jobs, renders, enqueue, retry } = useStudio()
  const [prefs] = useState(() => readPrefs(session))
  const [print, setPrint] = useState<Print | null>(keptPrint)
  const [lights, setLights] = useState<LightId[]>([prefs.light])
  const [extras, setExtras] = useState<string[]>([])
  const [notes, setNotes] = useState(prefs.notes)
  const [name, setName] = useState('')
  const [keys, setKeys] = useState<string[]>([])
  const [openKey, setOpenKey] = useState('')
  const [error, setError] = useState('')
  const project = useProjectChoice()

  const mine = jobs.filter((job) => keys.includes(job.key))
  const shown = mine.find((job) => job.key === openKey) ?? mine[0]
  const result = shown?.status === 'done' ? renders.find((render) => render.id === shown.renderId) : undefined
  const busy = mine.some((job) => job.status !== 'done' && job.status !== 'failed')
  const short = balance !== null && lights.length > balance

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
      const created = enqueue(lights.map((light) => ({
        name: name.trim(), thumb: print.url, print, light, notes, extras, projectId,
      })))
      setKeys(created)
      setOpenKey(created[0])
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (failure) {
      setError((failure as Error).message)
    }
  }

  return (
    <>
      <PageHead title="Novo render">
        {print && !busy && <button onClick={() => choose(null)} className="btn btn-line !px-5 !py-3"><RefreshCw className="size-4" /> Enviar outro print</button>}
      </PageHead>
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 xl:sticky xl:top-10 xl:self-start">
          {!print && <Dropzone onPrint={choose} className="min-h-[min(60svh,560px)]" />}
          {print && !shown && <img src={print.url} alt="Print enviado" className="mx-auto max-h-[74svh] w-full rounded-2xl bg-black object-contain" />}
          {shown && result && <RenderStage render={result} />}
          {shown && !result && shown.status !== 'failed' && (
            <WaitingStage key={shown.key} image={print?.url} since={shown.startedAt} queued={shown.status === 'waiting'} />
          )}
          {shown?.status === 'failed' && (
            <div className="grid min-h-72 place-items-center rounded-2xl border border-line p-8 text-center">
              <div>
                <Failure>{shown.error}</Failure>
                <button onClick={() => retry(shown.key)} className="btn btn-ink mt-5"><RotateCcw className="size-4" /> Tentar de novo</button>
              </div>
            </div>
          )}

          {mine.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Versões geradas">
              {mine.map((job) => (
                <button key={job.key} className="chip" aria-pressed={job.key === shown?.key} onClick={() => setOpenKey(job.key)}>
                  {lightLabel(job.light)}
                  <span className="font-normal opacity-75">{{ waiting: 'na fila', sending: 'enviando', running: 'gerando', done: 'pronto', failed: 'falhou' }[job.status]}</span>
                </button>
              ))}
            </div>
          )}
          {result && (
            <div className="mt-5 flex flex-wrap gap-3">
              <button onClick={() => void download(result).catch((failure: Error) => setError(failure.message))} className="btn btn-ink"><Download className="size-5" /> Baixar imagem</button>
              <Link to={`/app/imagem/${result.id}`} className="btn btn-line"><Wand2 className="size-5" /> Abrir e ajustar</Link>
            </div>
          )}
        </div>

        <div className="grid content-start gap-7">
          <LightPicker value={lights} onChange={setLights} />
          <ExtrasPicker value={extras} onChange={setExtras} />
          <Notes value={notes} onChange={setNotes} />
          <label className="grid gap-2 font-medium">Nome do ambiente (opcional)
            <input className="field font-normal" maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Sala de jantar" />
          </label>
          <ProjectField choice={project} />
          <div className="sticky bottom-0 -mx-1 bg-paper px-1 pt-3 pb-5">
            <Failure>{error}</Failure>
            <button onClick={() => void generate()} disabled={!print || busy || short} className="btn btn-ink mt-2 w-full !py-4">
              <Sparkles className="size-5" /> {busy ? 'Gerando…' : lights.length > 1 ? `Gerar ${lights.length} renders` : 'Gerar render'}
            </button>
            <p className="mt-3 text-center text-[15px] text-soft">
              {short && !busy
                ? `Você tem ${credits(balance)} e esta cena usa ${lights.length}.`
                : !print ? 'Envie um print para começar.' : `Usa ${credits(lights.length)}. Se falhar, ${lights.length > 1 ? 'eles voltam' : 'ele volta'}.`}
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
