import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PlanCards from '../components/PlanCards'
import { cancelOrder, createOrder, listOrders, type Order } from '../lib/api'
import { money, monthly, usePlans } from '../lib/plans'
import { Confirm, CreditBar, credits, Failure, longDate, PageHead } from './parts'
import { useStudio } from './store'

const STATUS = { pendente: 'Aguardando pagamento', pago: 'Pago', cancelado: 'Cancelado', reembolsado: 'Reembolsado' }

export default function Plans() {
  const { balance, usage } = useStudio()
  const plans = usePlans()
  const [params, setParams] = useSearchParams()
  const [orders, setOrders] = useState<Order[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const pending = orders.find((order) => order.status === 'pendente')
  const wanted = plans.find((plan) => plan.id === params.get('plano'))

  const load = useCallback(() => listOrders().then((list) => {
    setOrders(list)
    setLoaded(true)
  }), [])
  useEffect(() => {
    void load()
  }, [load])

  const cancel = async (id: string) => {
    setError('')
    await cancelOrder(id).catch((failure: Error) => setError(failure.message))
    await load()
  }

  return (
    <>
      <PageHead title="Planos" />
      <div className="mb-5 empty:hidden"><Failure>{error}</Failure></div>

      {pending && (
        <section role="status" className="mb-5 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-navy p-6">
          <div className="max-w-[44rem]">
            <h2 className="text-xl font-semibold">Pedido {pending.number}: plano {pending.plan_name}, {money(pending.price_cents)}</h2>
            <p className="mt-1.5 leading-relaxed text-soft">Seu pedido está registrado. O pagamento online ainda não está disponível no site; o plano começa assim que o pagamento for confirmado.</p>
          </div>
          <button className="btn btn-line !px-5 !py-3" onClick={() => void cancel(pending.id)}>Cancelar pedido</button>
        </section>
      )}

      <section aria-label="Seu plano" className="mb-10 grid items-center gap-x-14 gap-y-7 rounded-2xl border border-line bg-sheet p-6 sm:p-8 lg:grid-cols-2">
        <div>
          <p className="text-soft">Seu plano</p>
          <h2 className="mt-1 text-4xl font-semibold">{usage.planName}</h2>
          <p className="mt-2 text-soft">{usage.planUntil ? `Vale até ${longDate(usage.planUntil)}` : 'Sem mensalidade'}</p>
        </div>
        <div>
          <p className="text-soft">Disponível agora</p>
          <p className="mt-1 mb-4 text-4xl font-semibold text-navy tabular-nums">{usage.unlimited ? 'Sem limite' : balance === null ? 'Indisponível' : credits(balance)}</p>
          <CreditBar />
        </div>
      </section>

      <PlanCards plans={plans} current={usage.plan} action={(plan, className) => (
        <button className={className} onClick={() => setParams({ plano: plan.id })} disabled={pending?.plan_name === plan.name}>
          {pending?.plan_name === plan.name ? 'Pedido registrado' : plan.id === usage.plan ? 'Renovar por mais um mês' : `Assinar ${plan.name}`}
        </button>
      )} />
      <p className="mt-7 max-w-[46rem] leading-relaxed text-soft">
        Cada render, ajuste ou versão em outra luz usa 1 imagem. Se a geração falhar, ela volta sozinha. O que sobrar no fim do mês continua na sua conta.
      </p>

      {orders.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold">Seus pedidos</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {orders.map((order) => (
              <li key={order.id} className="grid grid-cols-2 gap-x-6 gap-y-1 px-5 py-4 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <span className="font-medium">Plano {order.plan_name}</span>
                <span className="tabular-nums max-sm:text-right">{order.price_cents ? money(order.price_cents) : 'Cortesia'}</span>
                <span className="text-soft">{longDate(order.created_at)}</span>
                <span className="text-right">{STATUS[order.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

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
