import { ArrowLeft, Film, RefreshCw, RotateCcw, Video as VideoIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Link, useNavigate } from 'react-router-dom'
import Compare from '../components/Compare'
import { readClip, type Clip } from '../lib/clip'
import { baseName } from '../lib/files'
import { VIDEO_PLAN, money, usePlans } from '../lib/plans'
import Generating from './Generating'
import { Failure, MoreDetails, Notes, PageHead, ProjectField, useProjectChoice } from './parts'
import { useStudio } from './store'

const LEAD = 'Envie um vídeo curto da sua cena renderizada e receba a mesma cena com realismo fotográfico profissional. A geometria, as texturas e a composição são preservadas.'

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
      <Demo />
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

/** O mesmo trecho antes e depois, tocando junto. */
function Demo() {
  const before = useRef<HTMLVideoElement>(null)
  const follow = (time: number) => {
    if (before.current && Math.abs(before.current.currentTime - time) > 0.12) before.current.currentTime = time
  }
  const clip = { muted: true, loop: true, autoPlay: true, playsInline: true, className: 'size-full object-cover' } as const
  return (
    <Compare
      label="Comparar o vídeo original e o realista" tags={['Modelo 3D', 'Vídeo realista']} className="aspect-video w-full rounded-2xl bg-black"
      before={<video ref={before} src="/cenas/video-antes.mp4" {...clip} aria-label="Animação do modelo 3D" />}
      after={<video src="/cenas/video-depois.mp4" {...clip} onTimeUpdate={(event) => follow(event.currentTarget.currentTime)} aria-label="A mesma cena com realismo fotográfico" />}
    />
  )
}

function Create() {
  const navigate = useNavigate()
  const { jobs, enqueue, retry } = useStudio()
  const [clip, setClip] = useState<Clip | null>(null)
  const [notes, setNotes] = useState('')
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const project = useProjectChoice()
  const job = jobs.find((item) => item.key === key)
  const readyId = job?.status === 'done' ? job.renderId : undefined

  useEffect(() => {
    if (readyId) navigate('/app/biblioteca', { state: { fresh: [readyId] } })
  }, [readyId, navigate])
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url) }, [clip])

  const generate = async () => {
    if (!clip) return
    setError('')
    try {
      const projectId = await project.resolve()
      setKey(enqueue([{ name: name.trim(), thumb: clip.poster, light: 'video', notes: notes.trim(), extras: [], projectId, clip }])[0])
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
            <button onClick={() => setKey('')} className="btn btn-line"><ArrowLeft className="size-4" /> Mudar o vídeo</button>
          </div>
        </div>
      </>
    )
  }
  if (job && job.status !== 'done') {
    return <Generating key={job.status === 'running' ? 'g' : 'e'} video image={job.thumb} status={job.status} since={job.startedAt} sent={job.sent} detail={job.name || undefined} />
  }

  return (
    <>
      <PageHead title="Vídeo realista">
        {clip && <button onClick={() => setClip(null)} className="btn btn-line !px-5 !py-3"><RefreshCw className="size-4" /> Enviar outro vídeo</button>}
      </PageHead>
      <p className="-mt-3 mb-8 max-w-[44rem] text-lg leading-relaxed text-soft">{LEAD}</p>
      <div className="grid gap-7">
        {clip
          ? <video src={clip.url} controls muted loop autoPlay playsInline aria-label="Vídeo enviado" className="mx-auto max-h-[56svh] w-full rounded-2xl bg-black object-contain" />
          : <ClipDropzone onClip={(next) => { setClip(next); setName((old) => old || baseName(next.file.name)) }} />}
        {clip && (
          <MoreDetails filled={[notes.trim(), name.trim(), project.value].filter(Boolean).length}>
            <Notes value={notes} onChange={setNotes} />
            <div className="grid items-start gap-5 sm:grid-cols-2">
              <label className="grid gap-2 font-medium">Nome do vídeo
                <input className="field font-normal" maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Passeio pela sala" />
              </label>
              <ProjectField choice={project} />
            </div>
          </MoreDetails>
        )}
        <div>
          <Failure>{error}</Failure>
          <button onClick={() => void generate()} disabled={!clip} className="btn btn-ink w-full !py-4"><VideoIcon className="size-5" /> Gerar vídeo realista</button>
          <p className="mt-3 text-center text-[15px] text-soft">{clip ? `Sai em HD, com ${clip.seconds} segundos. Leva de 2 a 5 minutos.` : 'Envie um vídeo para começar.'}</p>
        </div>
        {!clip && (
          <div className="border-t border-line pt-7">
            <h2 className="font-semibold">Para o melhor resultado</h2>
            <ul className="mt-3 grid list-disc gap-2 pl-5 leading-relaxed text-soft marker:text-line">
              <li>Exporte exatamente 5 ou 10 segundos: o vídeo pronto sai em uma dessas durações.</li>
              <li>Use uma cena só, sem cortes, com a câmera andando devagar.</li>
              <li>Prefira 1080p em MP4, com as texturas e as sombras do programa 3D ligadas.</li>
            </ul>
          </div>
        )}
      </div>
    </>
  )
}

function ClipDropzone({ onClip }: { onClip: (clip: Clip) => void }) {
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const accept = async (file?: File) => {
    if (!file) return
    setError('')
    setReading(true)
    try {
      onClip(await readClip(file))
    } catch (failure) {
      setError((failure as Error).message)
      setReading(false)
    }
  }
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'video/mp4': ['.mp4'], 'video/quicktime': ['.mov'], 'video/webm': ['.webm'] },
    multiple: false, disabled: reading,
    onDropAccepted: ([file]) => void accept(file),
    onDropRejected: () => setError('Envie um único vídeo MP4, MOV ou WEBM.'),
  })
  return (
    <div>
      <div
        {...getRootProps({ role: 'button', 'aria-label': 'Escolher o vídeo da cena' })}
        className={`frame grid min-h-[min(42svh,420px)] place-items-center rounded-2xl border border-dashed px-8 py-14 text-center transition-colors ${
          isDragActive ? 'border-clay bg-lift text-clay' : 'border-soft/50 bg-sheet text-ink hover:border-ink hover:bg-lift'
        }`}
      >
        <input {...getInputProps()} />
        <div>
          <Film className="mx-auto size-9" strokeWidth={1.4} />
          <p className="mt-5 text-xl font-semibold text-ink">{reading ? 'Lendo o vídeo…' : isDragActive ? 'Solte para enviar' : 'Arraste o vídeo ou clique para escolher'}</p>
          <p className="mt-2 text-soft">MP4, MOV ou WEBM, até 10 segundos e 50 MB.</p>
        </div>
      </div>
      <div className="mt-3 empty:hidden"><Failure>{error}</Failure></div>
    </div>
  )
}
