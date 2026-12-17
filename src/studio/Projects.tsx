import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createProject, deleteProject, updateProject, type Project } from '../lib/api'
import RenderBrowser from './Browser'
import { Confirm, Failure, PageHead, Thumb } from './parts'
import { useStudio } from './store'

function ProjectForm({ project, onDone, onCancel }: { project?: Project; onDone: (id: string) => void; onCancel: () => void }) {
  const { refreshProjects } = useStudio()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    const client = String(form.get('client')).trim()
    if (!name) return setError('Dê um nome ao projeto.')
    setBusy(true)
    setError('')
    try {
      if (project) await updateProject(project.id, name, client)
      const id = project?.id ?? (await createProject(name, client)).id
      await refreshProjects()
      onDone(id)
    } catch (failure) {
      setError((failure as Error).message)
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="mb-10 rounded-2xl bg-sheet p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="grid gap-2 font-medium">Nome do projeto
          <input name="name" className="field !bg-lift font-normal" required maxLength={80} autoFocus defaultValue={project?.name} placeholder="Ex.: Casa Jardim Botânico" />
        </label>
        <label className="grid gap-2 font-medium">Cliente (opcional)
          <input name="client" className="field !bg-lift font-normal" maxLength={80} defaultValue={project?.client ?? ''} />
        </label>
      </div>
      <div className="mt-4 empty:hidden"><Failure>{error}</Failure></div>
      <div className="mt-5 flex gap-3">
        <button className="btn btn-ink !px-5 !py-3" disabled={busy}>{project ? 'Salvar' : 'Criar projeto'}</button>
        <button type="button" className="btn btn-line !px-5 !py-3" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  )
}

export default function Projects() {
  const navigate = useNavigate()
  const { projects, renders, more } = useStudio()
  const [creating, setCreating] = useState(false)
  return (
    <>
      <PageHead title="Projetos">
        {!creating && <button className="btn btn-ink !px-5 !py-3" onClick={() => setCreating(true)}><Plus className="size-4" /> Novo projeto</button>}
      </PageHead>
      {creating && <ProjectForm onDone={(id) => navigate(`/app/projetos/${id}`)} onCancel={() => setCreating(false)} />}
      {!projects.length && !creating && (
        <p className="max-w-[34rem] text-lg leading-relaxed text-soft">Crie um projeto por obra ou cliente e guarde os renders de cada um juntos. Ao abrir uma pasta no render em massa, o projeto já é criado com o nome dela.</p>
      )}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-x-5 gap-y-9">
        {projects.map((project) => {
          const own = renders.filter((render) => render.projectId === project.id)
          return (
            <li key={project.id} className="min-w-0">
              <Link to={`/app/projetos/${project.id}`} className="block">
                <span className="grid aspect-[4/3] grid-cols-3 grid-rows-2 gap-1 overflow-hidden rounded-2xl bg-sheet">
                  {own.slice(0, 3).map((render, index, { length }) => (
                    <Thumb
                      key={render.id} render={render}
                      className={`size-full min-h-0 ${length === 1 ? 'col-span-3 row-span-2' : index === 0 ? 'col-span-2 row-span-2' : length === 2 ? 'row-span-2' : ''}`}
                    />
                  ))}
                  {!own.length && <span className="col-span-3 row-span-2 grid place-items-center text-soft">Ainda sem renders</span>}
                </span>
                <span className="mt-3 block truncate text-lg font-semibold">{project.name}</span>
                <span className="block truncate text-soft">
                  {[project.client, own.length ? `${own.length}${more ? '+' : ''} ${own.length === 1 ? 'render' : 'renders'}` : ''].filter(Boolean).join(', ')}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}

export function ProjectPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { projects, renders, patchRenders, refreshProjects } = useStudio()
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const project = projects.find((item) => item.id === id)
  const back = <Link to="/app/projetos" className="mb-5 inline-flex items-center gap-2 text-soft hover:text-ink"><ArrowLeft className="size-4" /> Projetos</Link>
  if (!project) return <>{back}<p className="text-lg">Este projeto não existe mais.</p></>
  return (
    <>
      {back}
      <PageHead title={project.name}>
        <button className="btn btn-line !px-5 !py-3" onClick={() => setEditing(!editing)}><Pencil className="size-4" /> Editar</button>
        <button className="btn btn-line !px-5 !py-3" onClick={() => setRemoving(true)}><Trash2 className="size-4" /> Excluir</button>
      </PageHead>
      {project.client && !editing && <p className="-mt-5 mb-8 text-lg text-soft">{project.client}</p>}
      {editing && <ProjectForm project={project} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />}
      <RenderBrowser
        projectId={project.id} zipName={project.name}
        empty={<p className="max-w-[34rem] text-lg leading-relaxed text-soft">Ainda não há renders aqui. Escolha este projeto ao gerar, ou mova imagens da <Link to="/app/biblioteca" className="text-ink underline underline-offset-4">biblioteca</Link>.</p>}
      />
      {removing && (
        <Confirm
          title={`Excluir ${project.name}?`} text="Só o projeto é excluído. Os renders dele continuam na biblioteca, sem projeto."
          action="Excluir projeto" onClose={() => setRemoving(false)}
          onConfirm={async () => {
            await deleteProject(project.id)
            patchRenders(renders.filter((render) => render.projectId === project.id).map((render) => render.id), { projectId: null })
            navigate('/app/projetos')
            await refreshProjects()
          }}
        />
      )}
    </>
  )
}
