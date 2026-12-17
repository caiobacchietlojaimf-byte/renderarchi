import { ChevronUp, CreditCard, House, Images, Layers, LogOut, Menu, Monitor, Moon, Settings, ShieldCheck, Sparkles, Sun, UserRound, X } from 'lucide-react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { planOf } from '../lib/plans'
import { keepPrint, keptPrint } from '../lib/print'
import { supabase } from '../lib/supabase'
import { setTheme, THEMES, useApplyTheme, useTheme } from '../lib/theme'
import { useSession } from '../lib/useSession'
import { CreditBar, Failure } from './parts'
import { StudioProvider, useStudio } from './store'

const NAV = [
  { to: '/app', label: 'Início', icon: House },
  { to: '/app/render', label: 'Novo render', icon: Sparkles },
  { to: '/app/massa', label: 'Render em massa', icon: Layers },
  { to: '/app/biblioteca', label: 'Biblioteca', icon: Images },
  { to: '/app/planos', label: 'Planos', icon: CreditCard },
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
    <div className="min-h-svh lg:grid lg:grid-cols-[288px_minmax(0,1fr)]">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-paper px-5 lg:hidden">
        <Logo to="/app" />
        <button onClick={() => setMenu(true)} aria-label="Abrir menu" aria-expanded={menu} className="-mr-2 p-2"><Menu className="size-6" /></button>
      </header>
      {menu && <button className="fixed inset-0 z-40 bg-black/50 lg:hidden" aria-label="Fechar menu" onClick={() => setMenu(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 w-[280px] overflow-y-auto border-r border-line bg-sheet lg:sticky lg:top-3 lg:z-20 lg:my-3 lg:ml-3 lg:block lg:h-[calc(100svh-24px)] lg:w-auto lg:rounded-2xl lg:border ${menu ? '' : 'hidden'}`}>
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
  const { jobs } = useStudio()
  const open = jobs.filter((job) => job.status !== 'done' && job.status !== 'failed')
  const finished = jobs.length - open.length

  return (
    <div className="flex min-h-full flex-col p-3">
      <div className="flex items-center justify-between px-3 pt-3 pb-7">
        <Logo to="/app" />
        <button onClick={onNavigate} aria-label="Fechar menu" className="p-1 lg:hidden"><X className="size-5" /></button>
      </div>
      <nav aria-label="Menu do estúdio">
        <ul className="grid gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to} end={to === '/app'} onClick={onNavigate}
                className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3.5 py-3 font-medium transition-colors ${isActive ? 'bg-ink text-sheet' : 'text-soft hover:bg-paper hover:text-ink'}`}
              >
                <Icon className="size-[19px] shrink-0" strokeWidth={1.8} /> {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-auto pt-8">
        {open.length > 0 && (
          <NavLink to="/app/massa" onClick={onNavigate} className="mb-3 block rounded-xl bg-paper p-4">
            <span className="flex justify-between text-[15px] font-medium"><span>Gerando renders</span><span className="tabular-nums">{finished}/{jobs.length}</span></span>
            <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-line">
              <span className="block h-full rounded-full bg-navy transition-[width] duration-500" style={{ width: `${(finished / jobs.length) * 100}%` }} />
            </span>
          </NavLink>
        )}
        <AccountMenu onNavigate={onNavigate} />
      </div>
    </div>
  )
}

function AccountMenu({ onNavigate }: { onNavigate: () => void }) {
  const navigate = useNavigate()
  const { session, balance, usage } = useStudio()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const email = session.user.email ?? ''
  const name: string = session.user.user_metadata.name || email

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape)
    }
  }, [open])

  const signOut = async () => {
    keepPrint(null)
    await supabase.auth.signOut({ scope: 'local' })
    navigate('/')
  }
  const links = [
    { to: '/app/planos', label: 'Créditos e planos', icon: CreditCard },
    { to: '/app/conta', label: 'Conta', icon: UserRound },
    { to: '/app/configuracoes', label: 'Configurações', icon: Settings },
    ...(usage.admin ? [{ to: '/app/admin', label: 'Painel adm', icon: ShieldCheck }] : []),
  ]
  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left font-medium hover:bg-paper'

  return (
    <div ref={box} className="relative">
      {open && (
        <div id="menu-conta" className="absolute inset-x-0 bottom-full z-10 mb-2 rounded-2xl border border-line bg-lift p-2 shadow-[0_16px_48px_rgb(0_0_0/.2)]">
          <div className="px-3 pt-2 pb-3">
            {name !== email && <p className="mb-3 truncate text-[15px] text-soft">{email}</p>}
            <p className="mb-3 flex items-baseline justify-between gap-3"><span className="text-soft">Créditos</span><span className="text-lg font-semibold text-navy tabular-nums">{balance ?? '–'}</span></p>
            <CreditBar />
          </div>
          <div className="grid gap-0.5 border-t border-line py-2">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} onClick={() => { setOpen(false); onNavigate() }} className={({ isActive }) => `${item} ${isActive ? 'bg-paper' : ''}`}>
                <Icon className="size-[18px]" strokeWidth={1.8} /> {label}
              </NavLink>
            ))}
            <div className="flex items-center justify-between gap-2 py-1 pr-1 pl-3 font-medium">Tema <ThemePicker compact /></div>
          </div>
          <div className="border-t border-line pt-2">
            <button onClick={() => void signOut()} className={`${item} text-soft`}><LogOut className="size-[18px]" strokeWidth={1.8} /> Sair</button>
          </div>
        </div>
      )}
      <button
        onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu-conta" aria-label={`Menu da conta de ${name}`}
        className="flex w-full items-center gap-3 rounded-2xl border border-line bg-paper p-2.5 text-left transition-colors hover:border-ink"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-navy text-lg font-semibold text-sheet uppercase" aria-hidden="true">{name.charAt(0)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{name}</span>
          <span className="block truncate text-[15px] text-soft">Plano {planOf(usage.plan).name}</span>
        </span>
        <ChevronUp className={`size-4 shrink-0 text-soft transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
    </div>
  )
}
