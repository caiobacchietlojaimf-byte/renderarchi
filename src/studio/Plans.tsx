import { Check } from 'lucide-react'
import { PLANS, planOf } from '../lib/plans'
import { CreditBar, credits, PageHead } from './parts'
import { useStudio } from './store'

export default function Plans() {
  const { balance, usage } = useStudio()
  const current = planOf(usage.plan)
  const others = PLANS.filter((plan) => plan.id !== current.id)

  return (
    <>
      <PageHead title="Planos" />
      <section className="grid gap-8 rounded-2xl border border-line bg-sheet p-6 sm:p-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <p className="text-soft">Seu plano</p>
          <h2 className="mt-1 text-4xl font-semibold">{current.name}</h2>
          <ul className="mt-6 grid gap-3">
            {current.includes.map((item) => (
              <li key={item} className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-navy" /> {item}</li>
            ))}
          </ul>
        </div>
        <div className="lg:border-l lg:border-line lg:pl-14">
          <p className="text-soft">Disponível agora</p>
          <p className="mt-1 text-4xl font-semibold text-navy tabular-nums">{balance === null ? 'Indisponível' : credits(balance)}</p>
          <div className="mt-7"><CreditBar /></div>
          <p className="mt-6 leading-relaxed text-soft">Cada render, ajuste ou versão em outra luz usa 1 crédito. Se a geração falhar, ele volta sozinho.</p>
        </div>
      </section>

      {others.length > 0 ? (
        <ul className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {others.map((plan) => (
            <li key={plan.id} className="flex flex-col rounded-2xl border border-line p-6">
              <h2 className="text-2xl font-semibold">{plan.name}</h2>
              <p className="mt-2 text-lg">{plan.price}</p>
              <ul className="mt-5 mb-7 grid gap-3">
                {plan.includes.map((item) => (
                  <li key={item} className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-navy" /> {item}</li>
                ))}
              </ul>
              {plan.checkout && <a href={plan.checkout} className="btn btn-ink mt-auto">Assinar</a>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 text-soft">Os planos pagos ainda não estão à venda.</p>
      )}
    </>
  )
}
