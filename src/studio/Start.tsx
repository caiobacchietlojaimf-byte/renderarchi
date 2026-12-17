import { ArrowRight, FolderOpen, Sparkles, Wand2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CreditBar, RenderGrid } from './parts'
import { creditCount } from '../lib/plans'
import { useStudio } from './store'

const hello = () => {
  const hour = new Date().getHours()
  return hour < 5 || hour >= 18 ? 'Boa noite' : hour < 12 ? 'Bom dia' : 'Boa tarde'
}

export default function Start() {
  const { session, balance, usage, renders, more } = useStudio()
  const first = String(session.user.user_metadata.name ?? '').trim().split(/\s+/)[0]
  const latest = renders.find((render) => render.status === 'done')
  const kept = renders.filter((render) => render.status === 'done').length
  const numbers = [
    { label: 'Imagens geradas', value: usage.used, note: 'desde o começo' },
    { label: 'Imagens neste mês', value: usage.month, note: 'renders e ajustes' },
    { label: 'Créditos devolvidos', value: creditCount(usage.refunded), note: 'por falha na geração' },
    { label: 'Na biblioteca', value: `${kept}${more ? '+' : ''}`, note: 'imagens guardadas' },
  ]
  const tools = [
    { to: '/app/render', icon: Sparkles, title: 'Novo render', text: 'Um print, uma luz e pronto.' },
    { to: '/app/massa', icon: FolderOpen, title: 'Renderizar uma pasta', text: 'Todos os prints de uma vez.' },
    ...(latest ? [{ to: `/app/imagem/${latest.id}`, icon: Wand2, title: 'Ajustar o último render', text: 'Peça a mudança por escrito.' }] : []),
  ]

  return (
    <>
      <h1 className="title mb-8 text-[clamp(2.1rem,3.6vw,3rem)]">{hello()}{first && `, ${first}`}</h1>

      <section aria-label="Plano e créditos" className="grid overflow-hidden rounded-2xl border border-line bg-sheet xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="flex flex-col bg-slab p-6 text-white sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <p className="text-white/80">{usage.unlimited ? 'Imagens disponíveis' : 'Créditos disponíveis'}</p>
            <p className="rounded-full border border-white/35 px-3 py-1 text-[15px] font-medium">Plano {usage.planName}</p>
          </div>
          <p className={`mt-2 font-semibold tracking-tight tabular-nums ${usage.unlimited ? 'text-6xl' : 'text-7xl'}`}>{usage.unlimited ? 'Sem limite' : balance === null ? '–' : creditCount(balance)}</p>
          <div className="mt-6"><CreditBar onDark /></div>
          <div className="mt-7"><Link to="/app/planos" className="btn bg-white !px-5 !py-3 text-[#121211] hover:bg-white/85">{usage.planUntil && !usage.unlimited ? 'Comprar créditos' : 'Ver planos'}</Link></div>
        </div>
        <dl className="grid grid-cols-2 gap-px border-t border-line bg-line xl:border-t-0 xl:border-l">
          {numbers.map(({ label, value, note }) => (
            <div key={label} className="flex flex-col justify-center bg-sheet p-5 sm:p-7">
              <dt className="text-soft">{label}</dt>
              <dd className="mt-1 text-3xl font-semibold tabular-nums">{value}</dd>
              <dd className="mt-1 text-[15px] text-soft">{note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <ul className="mt-5 grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
        {tools.map(({ to, icon: Icon, title, text }) => (
          <li key={title}>
            <Link to={to} className="group flex h-full items-center gap-4 rounded-2xl border border-line p-5 transition-colors hover:border-ink">
              <Icon className="size-6 shrink-0" strokeWidth={1.6} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{title}</span>
                <span className="block text-[15px] text-soft">{text}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" />
            </Link>
          </li>
        ))}
      </ul>

      <section className="mt-12">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="text-2xl font-semibold">Renders recentes</h2>
          {renders.length > 0 && <Link to="/app/biblioteca" className="font-medium underline underline-offset-4">Ver todos</Link>}
        </div>
        {renders.length
          ? <RenderGrid renders={renders.slice(0, 8)} />
          : <p className="max-w-[34rem] leading-relaxed text-soft">Seu primeiro render aparece aqui.</p>}
      </section>
    </>
  )
}
