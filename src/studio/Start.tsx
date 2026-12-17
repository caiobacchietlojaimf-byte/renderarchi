import { ArrowRight, FolderOpen, Images, Wand2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Dropzone from '../components/Dropzone'
import { keepPrint } from '../lib/print'
import { RenderGrid, Thumb } from './parts'
import { useStudio } from './store'

const hello = () => {
  const hour = new Date().getHours()
  return hour < 5 || hour >= 18 ? 'Boa noite' : hour < 12 ? 'Bom dia' : 'Boa tarde'
}

export default function Start() {
  const navigate = useNavigate()
  const { session, renders, projects } = useStudio()
  const first = String(session.user.user_metadata.name ?? '').trim().split(/\s+/)[0]
  const latest = renders.find((render) => render.status === 'done')
  const tools = [
    { to: '/app/massa', icon: FolderOpen, title: 'Renderizar uma pasta', text: 'Abra a pasta do projeto e gere todos os prints de uma vez.' },
    latest
      ? { to: `/app/imagem/${latest.id}`, icon: Wand2, title: 'Ajustar o último render', text: 'Peça por escrito: troque o piso, mude a parede, acenda as luzes.' }
      : { to: '/app/projetos', icon: Wand2, title: 'Criar um projeto', text: 'Agrupe os renders por obra ou cliente.' },
    { to: '/app/biblioteca', icon: Images, title: 'Abrir a biblioteca', text: 'Encontre, compare, baixe e organize o que já foi gerado.' },
  ]

  return (
    <>
      <h1 className="title mb-8 text-[clamp(2.1rem,3.6vw,3rem)]">{hello()}{first && `, ${first}`}</h1>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Dropzone className="min-h-[340px] xl:min-h-full" onPrint={(print) => { keepPrint(print); navigate('/app/render') }} />
        <ul className="grid divide-y divide-line rounded-2xl border border-line">
          {tools.map(({ to, icon: Icon, title, text }) => (
            <li key={title} className="grid">
              <Link to={to} className="group flex items-center gap-5 px-6 py-6">
                <Icon className="size-7 shrink-0" strokeWidth={1.5} />
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold">{title}</span>
                  <span className="mt-0.5 block text-soft">{text}</span>
                </span>
                <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <section className="mt-14">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="text-2xl font-semibold">Renders recentes</h2>
          {renders.length > 0 && <Link to="/app/biblioteca" className="font-medium underline underline-offset-4">Ver todos</Link>}
        </div>
        {renders.length
          ? <RenderGrid renders={renders.slice(0, 8)} />
          : <p className="max-w-[34rem] leading-relaxed text-soft">Seu primeiro render aparece aqui. Comece arrastando um print do SketchUp, Revit ou do programa que você usa.</p>}
      </section>

      {projects.length > 0 && (
        <section className="mt-14">
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 className="text-2xl font-semibold">Projetos</h2>
            <Link to="/app/projetos" className="font-medium underline underline-offset-4">Ver todos</Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {projects.slice(0, 6).map((project) => {
              const cover = renders.find((render) => render.projectId === project.id)
              return (
                <li key={project.id}>
                  <Link to={`/app/projetos/${project.id}`} className="flex items-center gap-4 rounded-xl bg-sheet p-3 hover:bg-lift">
                    {cover ? <Thumb render={cover} className="h-14 w-20 rounded-lg" /> : <span className="h-14 w-20 rounded-lg bg-line/50" />}
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{project.name}</span>
                      {project.client && <span className="block truncate text-[15px] text-soft">{project.client}</span>}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}
