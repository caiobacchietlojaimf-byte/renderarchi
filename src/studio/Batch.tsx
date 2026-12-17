import { Archive, FolderOpen, ImagePlus, LoaderCircle, RotateCcw, Sparkles, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Link } from 'react-router-dom'
import { baseName, downloadZip, folderName, MAX_BATCH, pickImages } from '../lib/files'
import { lightLabel, type LightId } from '../lib/lights'
import { readPrefs } from '../lib/prefs'
import { credits } from '../lib/plans'
import { ExtrasPicker, Failure, LightPicker, MoreDetails, Notes, PageHead, ProjectField, useProjectChoice } from './parts'
import { useStudio, type Job } from './store'

export default function Batch() {
  const { session, room, usage, staged, setStaged, enqueue, jobs } = useStudio()
  const [prefs] = useState(() => readPrefs(session))
  const [lights, setLights] = useState<LightId[]>([prefs.light])
  const [extras, setExtras] = useState<string[]>([])
  const [notes, setNotes] = useState(prefs.notes)
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const folder = useRef<HTMLInputElement>(null)
  const queue = useRef<HTMLElement>(null)
  const project = useProjectChoice()

  const add = (files: File[]) => {
    if (!files.length) return
    const { images, ignored } = pickImages(files)
    const room = MAX_BATCH - staged.length
    setError(images.length ? '' : 'Não achamos imagens PNG, JPG ou WEBP de até 20 MB aí.')
    const skipped = ignored + Math.max(0, images.length - room)
    setInfo(images.length && skipped ? `${skipped} ${skipped === 1 ? 'arquivo ficou' : 'arquivos ficaram'} de fora: só entram imagens de até 20 MB, no máximo ${MAX_BATCH} por vez.` : '')
    setStaged((list) => [...list, ...images.slice(0, room).map((file) => ({ key: crypto.randomUUID(), file, url: URL.createObjectURL(file), notes: '' }))])
    const name = folderName(files)
    if (name && images.length && !project.value) project.suggest(name)
  }
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({ onDrop: add, noClick: true, noKeyboard: true })

  const total = staged.length * lights.length
  const allowed = Math.min(total, room)

  const remove = (key: string) => setStaged((list) => list.filter((item) => {
    if (item.key === key) URL.revokeObjectURL(item.url)
    return item.key !== key
  }))

  const start = async () => {
    setStarting(true)
    setError('')
    try {
      const projectId = await project.resolve()
      const all = staged.flatMap((item) => lights.map((light) => ({
        key: item.key, name: baseName(item.file.name), file: item.file, thumb: item.url, light, extras, projectId,
        notes: [notes.trim(), item.notes.trim()].filter(Boolean).join('. ').slice(0, 600),
      }))).slice(0, allowed)
      const used = new Set(all.map((item) => item.key))
      enqueue(all.map(({ name, file, thumb, light, extras, projectId, notes }) => ({ name, file, thumb, light, extras, projectId, notes })))
      setStaged((list) => list.filter((item) => !used.has(item.key)))
      window.setTimeout(() => queue.current?.scrollIntoView({ block: 'start' }), 50)
    } catch (failure) {
      setError((failure as Error).message)
    }
    setStarting(false)
  }

  return (
    <div {...getRootProps()}>
      <input {...getInputProps()} accept="image/png,image/jpeg,image/webp" />
      <input ref={folder} type="file" multiple hidden {...{ webkitdirectory: '' }} onChange={(event) => { add([...(event.target.files ?? [])]); event.target.value = '' }} />
      <PageHead title="Render em massa">
        {staged.length > 0 && (
          <>
            <button onClick={open} className="btn btn-line !px-5 !py-3"><ImagePlus className="size-4" /> Adicionar imagens</button>
            <button onClick={() => folder.current?.click()} className="btn btn-line !px-5 !py-3"><FolderOpen className="size-4" /> Abrir outra pasta</button>
          </>
        )}
      </PageHead>

      {jobs.length > 0 && <Queue anchor={queue} />}

      {staged.length === 0 ? (
        <div className={`frame grid min-h-[min(58svh,520px)] place-items-center rounded-2xl border border-dashed px-6 py-14 text-center transition-colors ${isDragActive ? 'border-clay bg-lift' : 'border-soft/50 bg-sheet'}`}>
          <div>
            <FolderOpen className="mx-auto size-10" strokeWidth={1.4} />
            <p className="mt-5 text-xl font-semibold">{isDragActive ? 'Solte para adicionar' : 'Arraste a pasta com os prints do projeto'}</p>
            <p className="mx-auto mt-2 max-w-[30rem] leading-relaxed text-soft">Entram todas as imagens PNG, JPG e WEBP, até {MAX_BATCH} por vez. Você escolhe a luz e confere a lista antes de gerar.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button onClick={() => folder.current?.click()} className="btn btn-ink"><FolderOpen className="size-5" /> Abrir pasta</button>
              <button onClick={open} className="btn btn-line"><ImagePlus className="size-5" /> Escolher imagens</button>
            </div>
            <div className="mt-5"><Failure>{error}</Failure></div>
          </div>
        </div>
      ) : (
        <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
          <section className="min-w-0" aria-label="Prints escolhidos">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 className="text-xl font-semibold">{staged.length} {staged.length === 1 ? 'print' : 'prints'}</h2>
              <button onClick={() => setStaged((list) => { list.forEach((item) => URL.revokeObjectURL(item.url)); return [] })} className="font-medium text-soft underline underline-offset-4 hover:text-ink">Limpar lista</button>
            </div>
            {info && <p className="mb-4 text-[15px] text-soft">{info}</p>}
            <ul className={`divide-y divide-line rounded-2xl border ${isDragActive ? 'border-clay' : 'border-line'}`}>
              {staged.map((item) => (
                <li key={item.key} className="flex items-center gap-4 p-3">
                  <img src={item.url} alt="" loading="lazy" className="h-16 w-24 shrink-0 rounded-lg bg-sheet object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" title={item.file.name}>{baseName(item.file.name)}</p>
                    <input
                      value={item.notes} maxLength={300} aria-label={`Observação de ${item.file.name}`} placeholder="Observação só desta imagem"
                      onChange={(event) => setStaged((list) => list.map((other) => (other.key === item.key ? { ...other, notes: event.target.value } : other)))}
                      className="mt-1 w-full border-b border-transparent bg-transparent py-1 text-[15px] placeholder:text-soft hover:border-line focus:border-ink focus:outline-none"
                    />
                  </div>
                  <button onClick={() => remove(item.key)} aria-label={`Tirar ${item.file.name}`} className="rounded-lg p-2 text-soft hover:bg-sheet hover:text-ink"><X className="size-5" /></button>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid content-start gap-7">
            <LightPicker multiple value={lights} onChange={setLights} />
            <ProjectField choice={project} />
            <MoreDetails filled={Number(extras.length > 0) + Number(!!notes.trim())}>
              <Notes value={notes} onChange={setNotes} />
              <ExtrasPicker value={extras} onChange={setExtras} />
            </MoreDetails>
            <div className="sticky bottom-0 -mx-1 bg-paper px-1 pt-3 pb-5">
              <Failure>{error}</Failure>
              <button onClick={() => void start()} disabled={starting || allowed === 0} className="btn btn-ink mt-2 w-full !py-4">
                <Sparkles className="size-5" /> {allowed < total && allowed > 0 ? `Gerar ${allowed} de ${total}` : `Gerar ${total} ${total === 1 ? 'render' : 'renders'}`}
              </button>
              <p className="mt-3 text-center text-[15px] text-soft">
                {allowed < total
                  ? `São ${total} renders e você tem ${credits(room)}.`
                  : `${staged.length} × ${lights.length} ${lights.length === 1 ? 'luz' : 'luzes'}.${usage.unlimited ? '' : ` Usa ${credits(total)}.`}`}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const STATUS = { waiting: 'Na fila', sending: 'Enviando', running: 'Gerando', done: 'Pronto', failed: 'Falhou' }

function Queue({ anchor }: { anchor: React.RefObject<HTMLElement | null> }) {
  const { jobs, renders, retry, clearQueue } = useStudio()
  const [zipping, setZipping] = useState('')
  const [error, setError] = useState('')
  const done = jobs.filter((job) => job.status === 'done')
  const failed = jobs.filter((job) => job.status === 'failed')
  const left = jobs.length - done.length - failed.length
  const ready = renders.filter((render) => done.some((job) => job.renderId === render.id))

  const zip = async () => {
    setError('')
    try {
      await downloadZip(ready, 'RenderAI', (count) => setZipping(`Juntando ${count} de ${ready.length}`))
    } catch (failure) {
      setError((failure as Error).message)
    }
    setZipping('')
  }

  return (
    <section ref={anchor} className="mb-12 scroll-mt-20 rounded-2xl bg-sheet p-5 sm:p-7" aria-label="Fila de geração">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold" aria-live="polite">{left ? `${done.length} de ${jobs.length} prontos` : failed.length ? `${done.length} prontos, ${failed.length} com falha` : 'Tudo pronto'}</h2>
          <p className="mt-1 text-[15px] text-soft">{left ? 'Dois por vez. Pode navegar pelo estúdio, mas não feche esta aba.' : 'Os renders já estão na sua biblioteca.'}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {ready.length > 0 && <button onClick={() => void zip()} disabled={!!zipping} className="btn btn-ink !px-5 !py-3"><Archive className="size-4" /> {zipping || 'Baixar prontos (.zip)'}</button>}
          {left < jobs.length && !left && <button onClick={clearQueue} className="btn btn-line !px-5 !py-3">Limpar fila</button>}
        </div>
      </div>
      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${((jobs.length - left) / jobs.length) * 100}%` }} />
      </div>
      <div className="mt-3"><Failure>{error}</Failure></div>
      <ul className="mt-3 grid max-h-[460px] grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-x-6 overflow-y-auto">
        {jobs.map((job) => <QueueItem key={job.key} job={job} image={renders.find((render) => render.id === job.renderId && render.thumb)?.thumb ?? job.thumb} onRetry={() => retry(job.key)} />)}
      </ul>
    </section>
  )
}

function QueueItem({ job, image, onRetry }: { job: Job; image: string | null; onRetry: () => void }) {
  const body = (
    <>
      {image ? <img src={image} alt="" loading="lazy" className={`h-12 w-18 shrink-0 rounded-md object-cover ${job.status === 'done' ? '' : 'opacity-60'}`} /> : <span className="h-12 w-18 shrink-0 rounded-md bg-line" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{job.name || (job.mode === 'edit' ? 'Ajuste' : 'Sem nome')}</span>
        <span className={`flex items-center gap-1.5 text-[15px] ${job.status === 'failed' ? 'text-clay' : 'text-soft'}`}>
          {(job.status === 'running' || job.status === 'sending') && <LoaderCircle className="size-3.5 animate-spin" />}
          <span className={job.status === 'failed' ? '' : 'truncate'}>{lightLabel(job.light)}, {job.status === 'failed' ? job.error : STATUS[job.status].toLowerCase()}</span>
        </span>
      </span>
    </>
  )
  return (
    <li className="flex items-center gap-2 py-2">
      {job.status === 'done' ? <Link to={`/app/imagem/${job.renderId}`} className="flex min-w-0 flex-1 items-center gap-3">{body}</Link> : <span className="flex min-w-0 flex-1 items-center gap-3">{body}</span>}
      {job.status === 'failed' && <button onClick={onRetry} aria-label="Tentar de novo" title="Tentar de novo" className="rounded-lg p-2 hover:bg-lift"><RotateCcw className="size-4" /></button>}
    </li>
  )
}
