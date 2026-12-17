import { useEffect, useRef } from 'react'
import { Navigate, NavLink, useParams } from 'react-router-dom'
import { PageHead } from '../parts'
import { useStudio } from '../store'
import Dashboard from './Dashboard'
import Orders from './Orders'
import PlanEditor from './PlanEditor'
import UsageLog from './UsageLog'
import Users from './Users'

const AREAS = [
  { id: 'dashboard', label: 'Dashboard', view: Dashboard },
  { id: 'pedidos', label: 'Pedidos', view: Orders },
  { id: 'usuarios', label: 'Usuários', view: Users },
  { id: 'planos', label: 'Planos', view: PlanEditor },
  { id: 'log', label: 'Log de uso', view: UsageLog },
]

export default function Admin() {
  const { usage } = useStudio()
  const { area = 'dashboard' } = useParams()
  const current = AREAS.find(({ id }) => id === area)
  const tabs = useRef<HTMLElement>(null)
  // No celular as abas rolam: a atual fica sempre à vista.
  useEffect(() => {
    const box = tabs.current
    const tab = box?.querySelector<HTMLElement>('[aria-current]')
    if (box && tab) box.scrollLeft = tab.offsetLeft - 24
  }, [area])
  if (!usage.admin) return <Navigate to="/app" replace />
  if (!current) return <Navigate to="/app/admin" replace />
  const View = current.view
  return (
    <>
      <PageHead title="Painel adm" />
      <nav ref={tabs} aria-label="Áreas do painel" className="relative -mx-5 mb-8 overflow-x-auto border-b border-line px-5 sm:mx-0 sm:px-0">
        <ul className="flex gap-7">
          {AREAS.map(({ id, label }) => (
            <li key={id}>
              <NavLink
                to={id === 'dashboard' ? '/app/admin' : `/app/admin/${id}`} end
                className={({ isActive }) => `block border-b-2 py-3 font-medium whitespace-nowrap ${isActive ? 'border-navy text-ink' : 'border-transparent text-soft hover:text-ink'}`}
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <View />
    </>
  )
}
