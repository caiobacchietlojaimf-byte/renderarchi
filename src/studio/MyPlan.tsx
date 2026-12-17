import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cancelOrder, listOrders, type Order } from '../lib/api'
import { credits, money, type Plan } from '../lib/plans'
import { CreditBar, Failure, longDate } from './parts'
import { useStudio } from './store'

const STATUS = { pendente: 'Aguardando pagamento', pago: 'Pago', cancelado: 'Cancelado', reembolsado: 'Reembolsado' }

/** Como o item comprado aparece escrito: "Plano Pro" ou "300 créditos". */
export const itemName = (kind: Plan['kind'], name: string) => (kind === 'avulso' ? name : `Plano ${name}`)

export function useOrders() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loaded, setLoaded] = useState(false)
  const load = useCallback(() => listOrders().then((list) => {
    setOrders(list)
    setLoaded(true)
  }), [])
  useEffect(() => {
    void load()
  }, [load])
  return { orders, loaded, load, pending: orders.find((order) => order.status === 'pendente') }
}

export function PendingOrder({ order, reload }: { order: Order; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cancel = async () => {
    setBusy(true)
    setError('')
    await cancelOrder(order.id).catch((failure: Error) => setError(failure.message))
    await reload()
    setBusy(false)
  }
  return (
    <section role="status" className="mb-5 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-ink p-6">
      <div className="max-w-[44rem]">
        <h2 className="text-xl font-semibold">Pedido {order.number}: {itemName(order.kind, order.plan_name)}, {money(order.price_cents)}</h2>
        <p className="mt-1.5 leading-relaxed text-soft">Falta o pagamento. Assim que o Pix entrar, tudo é liberado sozinho.</p>
        <Failure>{error}</Failure>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link to={`/app/pagamento/${order.plan_id}`} className="btn btn-ink !px-5 !py-3">Pagar com Pix</Link>
        <button className="btn btn-line !px-5 !py-3" disabled={busy} onClick={() => void cancel()}>Cancelar pedido</button>
      </div>
    </section>
  )
}

export function PlanSummary() {
  const { balance, usage } = useStudio()
  return (
    <section aria-label="Seu plano" className="grid items-center gap-x-14 gap-y-7 rounded-2xl border border-line bg-sheet p-6 sm:p-8 lg:grid-cols-2">
      <div>
        <p className="text-soft">Seu plano</p>
        <h2 className="mt-1 text-4xl font-semibold">{usage.planName}</h2>
        <p className="mt-2 text-soft">{usage.planUntil ? `Vale até ${longDate(usage.planUntil)}` : 'Sem mensalidade'}</p>
      </div>
      <div>
        <p className="text-soft">Disponível agora</p>
        <p className="mt-1 mb-4 text-4xl font-semibold tabular-nums">{usage.unlimited ? 'Sem limite' : balance === null ? 'Indisponível' : credits(balance)}</p>
        <CreditBar />
      </div>
    </section>
  )
}

export function OrderList({ orders }: { orders: Order[] }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line">
      {orders.map((order) => (
        <li key={order.id} className="grid grid-cols-2 gap-x-6 gap-y-1 px-5 py-4 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <span className="font-medium">{itemName(order.kind, order.plan_name)}</span>
          <span className="tabular-nums max-sm:text-right">{order.price_cents ? money(order.price_cents) : 'Cortesia'}</span>
          <span className="text-soft">{longDate(order.created_at)}</span>
          <span className="text-right">{STATUS[order.status]}</span>
        </li>
      ))}
    </ul>
  )
}
