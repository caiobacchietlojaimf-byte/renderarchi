import { useSearchParams } from 'react-router-dom'
import PlanCards from '../components/PlanCards'
import { createOrder } from '../lib/api'
import { money, monthly, usePlans } from '../lib/plans'
import { PendingOrder, PlanSummary, useOrders } from './MyPlan'
import { Confirm, PageHead } from './parts'
import { useStudio } from './store'

export default function Plans() {
  const { usage } = useStudio()
  const plans = usePlans()
  const [params, setParams] = useSearchParams()
  const { loaded, load, pending } = useOrders()
  const wanted = plans.find((plan) => plan.id === params.get('plano'))

  return (
    <>
      <PageHead title="Planos" />
      {pending && <PendingOrder order={pending} reload={load} />}
      <div className="mb-10"><PlanSummary /></div>

      <PlanCards plans={plans} current={usage.plan} action={(plan, className) => (
        <button className={className} onClick={() => setParams({ plano: plan.id })} disabled={pending?.plan_name === plan.name}>
          {pending?.plan_name === plan.name ? 'Pedido registrado' : plan.id === usage.plan ? 'Renovar por mais um mês' : `Assinar ${plan.name}`}
        </button>
      )} />
      <p className="mt-7 max-w-[46rem] leading-relaxed text-soft">
        Cada render, ajuste ou versão em outra luz usa 1 imagem. Se a geração falhar, ela volta sozinha. O que sobrar no fim do mês continua na sua conta.
      </p>

      {wanted && loaded && pending?.plan_name !== wanted.name && (
        <Confirm
          key={wanted.id} title={`Pedir o plano ${wanted.name}?`} action="Confirmar pedido" onClose={() => setParams({}, { replace: true })}
          text={`${money(wanted.cents)} por mês, ${monthly(wanted.images).toLowerCase()}. ${pending ? `Ele substitui o pedido ${pending.number}, do plano ${pending.plan_name}. ` : ''}O pedido fica registrado e o plano começa quando o pagamento for confirmado. Nada é cobrado agora.`}
          onConfirm={async () => {
            await createOrder(wanted.id)
            await load()
            window.scrollTo(0, 0)
          }}
        />
      )}
    </>
  )
}
