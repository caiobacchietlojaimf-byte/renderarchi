import { ArrowLeft, Columns2, Download, Pin, Trash2, Video, Wand2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { deleteRenders, organize, type Render } from '../lib/api'
import { extraLabel } from '../lib/extras'
import { download, downloadBeforeAfter, renderName } from '../lib/files'
import { lightLabel, type LightId } from '../lib/lights'
import Generating from './Generating'
import { credits } from '../lib/plans'
import { Confirm, ExtrasPicker, Failure, LightPicker, Notes } from './parts'
import { RenderStage } from './Stage'
import { useStudio } from './store'

export default function ImagePage() {
  const { id } = useParams()
  const { renders, more, loadMore } = useStudio()
  const render = renders.find((item) => item.id === id)
  const [failed, setFailed] = useState(false)
  const searching = !render && more && !failed
  useEffect(() => {
    if (searching) loadMore().catch(() => setFailed(true))
  }, [searching, loadMore])
  if (render) return <Detail key={render.id} render={render} />
  if (searching) return <p role="status" className="text-soft">Procurando o render…</p>
  return <p className="text-lg">Não encontramos este render. <Link to="/app/biblioteca" className="underline underline-offset-4">Ir para a biblioteca</Link></p>
}

const TABS = [['ajustar', 'Ajustar'], ['luz', 'Outra luz'], ['dados', 'Detalhes']] as const

function Detail({ render }: { render: Render }) {
  const navigate = useNavigate()
  const { room, usage, projects, jobs, enqueue, patchRenders } = useStudio()
  const video = render.kind === 'video'
  const [tab, setTab] = useState<(typeof TABS)[number][0]>(video ? 'dados' : 'ajustar')
  const [request, setRequest] = useState('')
  const [lights, setLights] = useState<LightId[]>([render.light === 'dourada' ? 'noite' : 'dourada'])
  const [extras, setExtras] = useState<string[]>(render.extras)
  const [notes, setNotes] = useState(render.notes ?? '')
  const [name, setName] = useState(render.name ?? '')
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')
  const done = render.status === 'done'
  // De um ajuste, refazer a luz partiria da imagem anterior e perderia o ajuste.
  const tabs = video ? [] : TABS.filter(([key]) => key !== 'luz' || render.kind === 'render')
  const children = jobs.filter((job) => job.source === render.id)

  const attempt = (work: Promise<unknown>) => {
    setError('')
    work.catch((failure: Error) => setError(failure.message))
  }
  const save = (change: { name?: string; favorite?: boolean; projectId?: string | null }) =>
    attempt(organize([render.id], change).then(() => patchRenders([render.id], change)))

  const base = { name: render.name ?? '', thumb: render.thumb ?? render.result, source: render.id, projectId: render.projectId }
  const edit = () => {
    enqueue([{ ...base, mode: 'edit', light: render.light, notes: request.trim(), extras: [] }])
    setRequest('')
  }
  const relight = () => enqueue(lights.map((light) => ({ ...base, light, notes, extras })))
  const cost = tab === 'luz' ? lights.length : 1
  const short = room < cost

  return (
    <>
      <Link to="/app/biblioteca" className="mb-5 inline-flex items-center gap-2 text-soft hover:text-ink"><ArrowLeft className="size-4" /> Biblioteca</Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 text-2xl font-semibold break-words">{renderName(render)}</h1>
        {done && (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => save({ favorite: !render.favorite })} aria-pressed={render.favorite} aria-label="Fixar" title={render.favorite ? 'Desafixar' : 'Fixar'} className="rounded-full p-3 hover:bg-sheet">
              <Pin className={`size-5 ${render.favorite ? 'fill-current' : ''}`} />
            </button>
            <button onClick={() => setRemoving(true)} aria-label="Excluir" title="Excluir" className="rounded-full p-3 hover:bg-sheet"><Trash2 className="size-5" /></button>
            {!video && <Link to={`/app/video?de=${render.id}`} className="btn btn-line !px-5 !py-3"><Video className="size-4" /> Criar vídeo</Link>}
            {!video && <button onClick={() => attempt(downloadBeforeAfter(render))} className="btn btn-line !px-5 !py-3"><Columns2 className="size-4" /> Antes e depois</button>}
            <button onClick={() => attempt(download(render))} className="btn btn-ink !px-5 !py-3"><Download className="size-4" /> Baixar</button>
          </div>
        )}
      </div>
      <div className="mb-4 empty:hidden"><Failure>{error}</Failure></div>

      <div className={`grid gap-10 ${done ? 'xl:grid-cols-[minmax(0,1fr)_400px]' : ''}`}>
        <div className="min-w-0">
          {done ? <RenderStage render={render} /> : <Generating video={video} image={render.print} status="running" since={Date.parse(render.createdAt)} detail={lightLabel(render.light)} />}
          {children.length > 0 && (
            <ul className="mt-5 divide-y divide-line rounded-2xl border border-line" aria-label="Versões pedidas a partir desta">
              {children.map((job) => (
                <li key={job.key} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <span className="min-w-0 truncate">{job.mode === 'edit' ? job.notes : lightLabel(job.light)}</span>
                  {job.status === 'done'
                    ? <Link to={`/app/imagem/${job.renderId}`} className="shrink-0 font-semibold underline underline-offset-4">Ver resultado</Link>
                    : <span role="status" className={`shrink-0 ${job.status === 'failed' ? 'text-clay' : 'text-soft'}`}>{job.status === 'failed' ? job.error : job.status === 'waiting' ? 'Na fila' : 'Gerando…'}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        {done && (
          <div className="min-w-0">
            {tabs.length > 0 && (
              <div className="mb-6 flex gap-2" role="group" aria-label="Painel">
                {tabs.map(([key, label]) => <button key={key} className="chip" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
              </div>
            )}

            {tab === 'ajustar' && (
              <div className="grid gap-5">
                <label className="grid gap-2 font-medium">O que mudar nesta imagem?
                  <textarea className="field min-h-32 resize-y font-normal" maxLength={600} value={request} onChange={(event) => setRequest(event.target.value)} placeholder="Ex.: troque o piso por cimento queimado" />
                </label>
                <p className="text-[15px] leading-relaxed text-soft">Peça uma mudança por vez. O resto da imagem é mantido e o original continua salvo.</p>
                <button onClick={edit} disabled={!request.trim() || short} className="btn btn-ink !py-4"><Wand2 className="size-5" /> Aplicar ajuste</button>
              </div>
            )}
            {tab === 'luz' && (
              <div className="grid gap-7">
                <LightPicker multiple value={lights} onChange={setLights} />
                <ExtrasPicker value={extras} onChange={setExtras} />
                <Notes value={notes} onChange={setNotes} />
                <button onClick={relight} disabled={short} className="btn btn-ink !py-4">{lights.length > 1 ? `Gerar ${lights.length} versões` : 'Gerar nova versão'}</button>
              </div>
            )}
            {tab !== 'dados' && (
              <p className="mt-3 text-center text-[15px] text-soft">{short ? `Precisa de ${credits(cost)} e você tem ${credits(room)}.` : usage.unlimited ? 'Seu plano não tem limite de imagens.' : `Usa ${credits(cost)}.`}</p>
            )}

            {tab === 'dados' && (
              <div className="grid gap-6">
                <label className="grid gap-2 font-medium">Nome
                  <input
                    className="field font-normal" maxLength={120} value={name} onChange={(event) => setName(event.target.value)}
                    onBlur={() => { if (name.trim() !== (render.name ?? '')) save({ name: name.trim() }) }}
                    onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
                  />
                </label>
                <label className="grid gap-2 font-medium">Projeto
                  <select className="field font-normal" value={render.projectId ?? ''} onChange={(event) => save({ projectId: event.target.value || null })}>
                    <option value="">Sem projeto</option>
                    {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                  </select>
                </label>
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 border-t border-line pt-6">
                  <dt className="text-soft">Criado em</dt><dd>{new Date(render.createdAt).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })}</dd>
                  <dt className="text-soft">{video ? 'Tipo' : 'Luz'}</dt><dd>{lightLabel(render.light)}</dd>
                  <dt className="text-soft">Proporção</dt><dd>{render.aspect}</dd>
                  {render.extras.length > 0 && <><dt className="text-soft">Detalhes</dt><dd>{render.extras.map(extraLabel).join(', ')}</dd></>}
                  {render.notes && <><dt className="text-soft">{render.kind === 'edit' ? 'Ajuste' : 'Observações'}</dt><dd className="break-words">{render.notes}</dd></>}
                </dl>
              </div>
            )}
          </div>
        )}
      </div>
      {removing && (
        <Confirm
          title={video ? 'Excluir este vídeo?' : 'Excluir este render?'} text={video ? 'O arquivo é apagado de vez.' : 'A imagem e o print são apagados de vez. Os créditos usados não voltam.'} action="Excluir"
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            await deleteRenders([render.id])
            navigate('/app/biblioteca')
            patchRenders([render.id], null)
          }}
        />
      )}
    </>
  )
}
