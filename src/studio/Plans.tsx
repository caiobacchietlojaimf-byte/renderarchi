import { Link } from 'react-router-dom'
import PlanCards from '../components/PlanCards'
import { credits, money, pictures, useOffers } from '../lib/plans'
import { PendingOrder, PlanSummary, useOrders } from './MyPlan'
import { PageHead } from './parts'
import { useStudio } from './store'

export default function Plans() {
  const { usage } = useStudio()
  const offers = useOffers()
  const packs = offers.filter((offer) => offer.kind === 'avulso')
  // No plano sem limite não há o que somar; no Grátis, primeiro vem o plano.
  const canTopUp = Boolean(usage.planUntil) && !usage.unlimited
  const { load, pending } = useOrders()

  return (
    <>
      <PageHead title="Planos" />
      {pending && <PendingOrder order={pending} reload={load} />}
      <PlanSummary />

      {canTopUp && packs.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl font-semibold">Comprar créditos avulsos</h2>
          <p className="mt-1.5 text-soft">Somam ao seu saldo, não mudam o seu plano e não vencem.</p>
          <ul className="mt-5 divide-y divide-line rounded-2xl border border-line bg-sheet">
            {packs.map((pack) => (
              <li key={pack.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 p-5 sm:grid-cols-[1fr_auto_150px] sm:px-8">
                <div>
                  <h3 className="text-xl font-semibold tabular-nums">{credits(pack.images!)}</h3>
                  <p className="text-soft">Gera {pictures(pack.images!)}, {money(Math.round(pack.cents / pack.images!))} por imagem</p>
                </div>
                <p className="text-2xl font-semibold tabular-nums">{money(pack.cents)}</p>
                <Link to={`/app/pagamento/${pack.id}`} aria-label={`Comprar ${credits(pack.images!)}`} className="btn btn-ink !px-5 !py-3 max-sm:col-span-2">
                  {pending?.plan_id === pack.id ? 'Pagar com Pix' : 'Comprar'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 className={`mt-12 text-2xl font-semibold ${canTopUp && packs.length ? 'mb-12' : 'sr-only'}`}>Planos mensais</h2>

      <PlanCards plans={offers.filter((offer) => offer.kind === 'plano')} current={usage.plan} action={(plan, className) => (
        <Link className={className} to={`/app/pagamento/${plan.id}`}>
          {pending?.plan_id === plan.id ? 'Pagar com Pix' : plan.id === usage.plan ? 'Renovar por mais um mês' : `Assinar ${plan.name}`}
        </Link>
      )} />
      <p className="mt-7 max-w-[46rem] leading-relaxed text-soft">
        Cada render, ajuste ou versão em outra luz usa 10 créditos. Se a geração falhar, eles voltam sozinhos. O que sobrar no fim do mês continua na sua conta.{!canTopUp && !usage.unlimited && packs.length > 0 && ' Com um plano ativo, você também pode comprar créditos avulsos.'}
      </p>
    </>
  )
}
