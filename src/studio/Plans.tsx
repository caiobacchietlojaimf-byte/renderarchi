import { Link } from 'react-router-dom'
import PlanCards from '../components/PlanCards'
import { usePlans } from '../lib/plans'
import { PendingOrder, PlanSummary, useOrders } from './MyPlan'
import { PageHead } from './parts'
import { useStudio } from './store'

export default function Plans() {
  const { usage } = useStudio()
  const plans = usePlans()
  const { load, pending } = useOrders()

  return (
    <>
      <PageHead title="Planos" />
      {pending && <PendingOrder order={pending} reload={load} />}
      <div className="mb-10"><PlanSummary /></div>

      <PlanCards plans={plans} current={usage.plan} action={(plan, className) => (
        <Link className={className} to={`/app/pagamento/${plan.id}`}>
          {pending?.plan_id === plan.id ? 'Pagar com Pix' : plan.id === usage.plan ? 'Renovar por mais um mês' : `Assinar ${plan.name}`}
        </Link>
      )} />
      <p className="mt-7 max-w-[46rem] leading-relaxed text-soft">
        Cada render, ajuste ou versão em outra luz usa 1 imagem. Se a geração falhar, ela volta sozinha. O que sobrar no fim do mês continua na sua conta.
      </p>
    </>
  )
}
