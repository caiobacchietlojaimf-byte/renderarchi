import { Navigate, useParams } from 'react-router-dom'
import { PageHead } from '../parts'
import { useStudio } from '../store'
import Tabs from '../Tabs'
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
  if (!usage.admin) return <Navigate to="/app" replace />
  if (!current) return <Navigate to="/app/admin" replace />
  const View = current.view
  return (
    <>
      <PageHead title="Painel adm" />
      <Tabs base="/app/admin" label="Áreas do painel" tabs={AREAS} />
      <View />
    </>
  )
}
