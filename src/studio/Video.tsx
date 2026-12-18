import { ArrowLeft, RefreshCw, RotateCcw, Video as VideoIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Dropzone from '../components/Dropzone'
import { renderName } from '../lib/files'
import { MOTIONS, type MotionId } from '../lib/motions'
import { VIDEO_PLAN, money, usePlans } from '../lib/plans'
import type { Print } from '../lib/print'
import Generating from './Generating'
import { Failure, MoreDetails, Notes, PageHead, ProjectField, Thumb, useProjectChoice } from './parts'
import { useStudio } from './store'

const LEAD = 'Escolha a imagem de um render e receba um vídeo da mesma cena, com a câmera em movimento e realismo de filmagem. A geometria, as texturas e a composição são preservadas.'

export default function Video() {
  const { usage } = useStudio()
  return (
    <div className="mx-auto max-w-[960px]">
      {usage.plan === VIDEO_PLAN ? <Create /> : <Offer />}
    </div>
  )
}

function Offer() {
  const plan = usePlans().find((item) => item.id === VIDEO_PLAN)
  return (
    <>
      <PageHead title="Vídeo realista" />
      <p className="-mt-3 mb-8 max-w-[44rem] text-lg leading-relaxed text-soft">{LEAD}</p>
      <figure>
        <video src="/cenas/video-exemplo.mp4" poster="/cenas/casa-dia-1920.webp" muted loop autoPlay playsInline aria-label="Vídeo gerado a partir de um render da casa" className="aspect-video w-full rounded-2xl bg-black object-cover" />
        <figcaption className="mt-3 text-[15px] text-soft">Vídeo gerado a partir de uma única imagem de render.</figcaption>
      </figure>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-2xl border border-line bg-sheet p-6 sm:px-8">
        <div>
          <h2 className="text-xl font-semibold">Faz parte do plano Max</h2>
          <p className="mt-1 text-soft">{plan ? `${money(plan.cents)} por mês, com imagens sem limite.` : 'Veja os planos disponíveis.'}</p>
        </div>
        <Link to={plan ? `/app/pagamento/${plan.id}` : '/app/planos'} className="btn btn-ink max-sm:w-full">{plan ? 'Assinar Max' : 'Ver planos'}</Link>
      </div>
    </>
  )
}

function Create() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { renders, jobs, enqueue, retry } = useStudio()
  const [print, setPrint] = useState<Print | null>(null)
  const [motion, setMotion] = useState<MotionId>('avanco')
  const [seconds, setSeconds] = useState<5 | 10>(5)
  const [notes, setNotes] = useState('')
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const project = useProjectChoice()
  const images = renders.filter((render) => render.status === 'done' && render.kind !== 'video')
  const source = images.find((render) => render.id === params.get('de'))
  const picture = source?.result ?? print?.url
  const job = jobs.find((item) => item.key === key)
  const readyId = job?.status === 'done' ? job.renderId : undefined

  useEffect(() => {
    if (readyId) navigate('/app/biblioteca', { state: { fresh: [readyId] } })
  }, [readyId, navigate])

  const pick = (id?: string) => {
    setPrint(null)
    setParams(id ? { de: id } : {}, { replace: true })
  }

  const generate = async () => {
    setError('')
    try {
      const common = { light: 'video', notes: notes.trim(), extras: [], video: { motion, seconds } }
      if (source) setKey(enqueue([{ ...common, name: source.name ?? '', thumb: source.thumb ?? source.result, source: source.id, projectId: source.projectId }])[0])
      else if (print) setKey(enqueue([{ ...common, name: name.trim(), thumb: print.url, print, projectId: await project.resolve() }])[0])
      window.scrollTo(0, 0)
    } catch (failure) {
      setError((failure as Error).message)
    }
  }

  if (job?.status === 'failed') {
    return (
      <>
        <PageHead title="Não deu certo" />
        <div className="rounded-2xl border border-line bg-sheet p-6 sm:p-8">
          <Failure>{job.error}</Failure>
          <div className="mt-6 flex flex-wrap gap-3">
            <button onClick={() => retry(job.key)} className="btn btn-ink"><RotateCcw className="size-4" /> Tentar de novo</button>
            <button onClick={() => setKey('')} className="btn btn-line"><ArrowLeft className="size-4" /> Mudar as opções</button>
          </div>
        </div>
      </>
    )
  }
  if (job && job.status !== 'done') {
    return <Generating video image={picture} status={job.status} since={job.startedAt} detail={`${MOTIONS.find((item) => item.id === job.video?.motion)?.label ?? ''}${job.tries ? ', nova tentativa' : ''}`} />
  }

  return (
    <>
      <PageHead title="Vídeo realista">
        {picture && <button onClick={() => pick()} className="btn btn-line !px-5 !py-3"><RefreshCw className="size-4" /> Trocar a imagem</button>}
      </PageHead>
      <p className="-mt-3 mb-8 max-w-[44rem] text-lg leading-relaxed text-soft">{LEAD}</p>
      <div className="grid gap-7">
        {picture ? (
          <img src={picture} alt={source ? `Render ${renderName(source)}` : 'Imagem enviada'} className="mx-auto max-h-[52svh] w-full rounded-2xl bg-black object-contain" />
        ) : (
          <>
            {images.length > 0 && (
              <section>
                <h2 className="mb-3 font-medium">Escolha um render da biblioteca</h2>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2.5">
                  {images.slice(0, 12).map((render) => (
                    <li key={render.id}>
                      <button onClick={() => pick(render.id)} aria-label={`Usar ${renderName(render)}`} title={renderName(render)} className="block w-full overflow-hidden rounded-xl border-2 border-transparent hover:border-ink">
                        <Thumb render={render} className="aspect-[4/3] w-full" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section>
              {images.length > 0 && <h2 className="mb-3 font-medium">Ou envie a imagem de um render</h2>}
              <Dropzone what="a imagem" onPrint={setPrint} className={images.length ? '' : 'min-h-[min(42svh,420px)]'} />
            </section>
          </>
        )}

        <fieldset>
          <legend className="mb-3 font-medium">Movimento da câmera</legend>
          <div className="flex flex-wrap gap-2">
            {MOTIONS.map(({ id, label }) => <button key={id} className="chip" aria-pressed={motion === id} onClick={() => setMotion(id)}>{label}</button>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-3 font-medium">Duração</legend>
          <div className="flex flex-wrap gap-2">
            {([5, 10] as const).map((value) => <button key={value} className="chip" aria-pressed={seconds === value} onClick={() => setSeconds(value)}>{value} segundos</button>)}
          </div>
        </fieldset>
        <MoreDetails filled={[notes.trim(), !source && name.trim(), !source && project.value].filter(Boolean).length}>
          <Notes value={notes} onChange={setNotes} />
          {!source && (
            <div className="grid items-start gap-5 sm:grid-cols-2">
              <label className="grid gap-2 font-medium">Nome do vídeo
                <input className="field font-normal" maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Fachada ao entardecer" />
              </label>
              <ProjectField choice={project} />
            </div>
          )}
        </MoreDetails>
        <div>
          <Failure>{error}</Failure>
          <button onClick={() => void generate()} disabled={!picture} className="btn btn-ink w-full !py-4"><VideoIcon className="size-5" /> Gerar vídeo realista</button>
          <p className="mt-3 text-center text-[15px] text-soft">{picture ? 'Sai em HD e leva de 2 a 5 minutos. Um vídeo é gerado por vez.' : 'Escolha uma imagem para começar.'}</p>
        </div>
      </div>
    </>
  )
}
