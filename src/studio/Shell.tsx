import { FolderKanban, House, Images, Layers, LogOut, Menu, Monitor, Moon, Settings, Sparkles, Sun, UserRound, X } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { keepPrint, keptPrint } from '../lib/print'
import { supabase } from '../lib/supabase'
import { setTheme, THEMES, useApplyTheme, useTheme } from '../lib/theme'
import { useSession } from '../lib/useSession'
import { credits, Failure } from './parts'
import { StudioProvider, useStudio } from './store'

const NAV = [
  { title: '', items: [{ to: '/app', label: 'Início', icon: House }] },
  { title: 'Criar', items: [
    { to: '/app/render', label: 'Novo render', icon: Sparkles },
    { to: '/app/massa', label: 'Render em massa', icon: Layers },
  ] },
  { title: 'Acervo', items: [
    { to: '/app/biblioteca', label: 'Biblioteca', icon: Images },
    { to: '/app/projetos', label: 'Projetos', icon: FolderKanban },
  ] },
  { title: 'Você', items: [
    { to: '/app/conta', label: 'Conta', icon: UserRound },
    { to: '/app/configuracoes', label: 'Configurações', icon: Settings },
  ] },
]

const ICONS = { sistema: Monitor, claro: Sun, escuro: Moon }

export function ThemePicker({ compact }: { compact?: boolean }) {
  const theme = useTheme()
  return (
    <div className="flex rounded-full border border-line p-1" role="group" aria-label="Tema">
      {THEMES.map(({ id, label }) => {
        const Icon = ICONS[id]
        return (
          <button
            key={id} onClick={() => setTheme(id)} aria-pressed={theme === id} aria-label={`Tema: ${label}`} title={label}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-1.5 text-[15px] font-medium transition-colors ${theme === id ? 'bg-ink text-sheet' : 'text-soft hover:text-ink'}`}
          >
            <Icon className="size-4" /> {!compact && label}
          </button>
        )
      })}
    </div>
  )
}

export default function Shell() {
  useApplyTheme()
  const session = useSession()
  if (session === undefined) return <div className="min-h-svh" aria-busy="true" />
  if (!session) return <Navigate to={`/auth?modo=${keptPrint() ? 'criar' : 'entrar'}`} replace />
  return <StudioProvider key={session.user.id} session={session}><Frame /></StudioProvider>
}

function Frame() {
  const { pathname } = useLocation()
  const { ready, error } = useStudio()
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    if (!menu) return
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [menu])

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-paper px-5 lg:hidden">
        <Logo to="/app" />
        <button onClick={() => setMenu(true)} aria-label="Abrir menu" aria-expanded={menu} className="-mr-2 p-2"><Menu className="size-6" /></button>
      </header>
      {menu && <button className="fixed inset-0 z-40 bg-black/50 lg:hidden" aria-label="Fechar menu" onClick={() => setMenu(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 w-[264px] overflow-y-auto border-r border-line bg-paper lg:sticky lg:top-0 lg:z-auto lg:block lg:h-svh ${menu ? '' : 'hidden'}`}>
        <Sidebar onNavigate={() => setMenu(false)} />
      </aside>
      <main key={pathname} className="mx-auto w-full max-w-[1440px] min-w-0 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        {error && (
          <div className="mb-8 rounded-xl border border-clay p-5">
            <Failure>{error}</Failure>
            <button className="mt-2 font-medium underline underline-offset-4" onClick={() => window.location.reload()}>Tentar de novo</button>
          </div>
        )}
        {ready ? <Suspense><Outlet /></Suspense> : <Loading />}
      </main>
    </div>
  )
}

function Loading() {
  return (
    <div role="status" aria-label="Carregando" className="grid animate-pulse gap-6">
      <div className="h-11 w-64 rounded-lg bg-sheet" />
      <div className="h-72 rounded-2xl bg-sheet" />
    </div>
  )
}

function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const navigate = useNavigate()
  const { session, balance, jobs } = useStudio()
  const open = jobs.filter((job) => job.status !== 'done' && job.status !== 'failed')
  const finished = jobs.length - open.length
  const name: string = session.user.user_metadata.name || session.user.email || ''

  const signOut = async () => {
    keepPrint(null)
    await supabase.auth.signOut({ scope: 'local' })
    navigate('/')
  }

  return (
    <div className="flex min-h-full flex-col p-4">
      <div className="flex items-center justify-between px-2 pt-2 pb-6">
        <Logo to="/app" />
        <button onClick={onNavigate} aria-label="Fechar menu" className="p-1 lg:hidden"><X className="size-5" /></button>
      </div>
      <nav aria-label="Menu do estúdio" className="grid gap-5">
        {NAV.map(({ title, items }) => (
          <div key={title}>
            {title && <p className="px-3 pb-1.5 text-sm text-soft">{title}</p>}
            <ul className="grid gap-0.5">
              {items.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to} end={to === '/app'} onClick={onNavigate}
                    className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium transition-colors ${isActive ? 'bg-ink text-sheet' : 'hover:bg-sheet'}`}
                  >
                    <Icon className="size-[18px]" strokeWidth={1.9} /> {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mt-auto grid gap-4 pt-8">
        {open.length > 0 && (
          <NavLink to="/app/massa" onClick={onNavigate} className="rounded-xl bg-sheet p-4">
            <span className="flex justify-between text-[15px] font-medium"><span>Gerando renders</span><span className="tabular-nums">{finished}/{jobs.length}</span></span>
            <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-line">
              <span className="block h-full rounded-full bg-clay transition-[width] duration-500" style={{ width: `${(finished / jobs.length) * 100}%` }} />
            </span>
          </NavLink>
        )}
        <ThemePicker compact />
        <div className="flex items-center justify-between gap-3 border-t border-line px-2 pt-4">
          <NavLink to="/app/conta" onClick={onNavigate} className="min-w-0">
            <span className="block truncate text-[15px] font-medium">{name}</span>
            {balance !== null && <span className="block text-[15px] text-soft tabular-nums">{credits(balance)}</span>}
          </NavLink>
          <button onClick={() => void signOut()} aria-label="Sair" title="Sair" className="rounded-lg p-2 text-soft hover:bg-sheet hover:text-ink"><LogOut className="size-[18px]" /></button>
        </div>
      </div>
    </div>
  )
}
