import { motion, useReducedMotion } from 'framer-motion'
import { Check, Star } from 'lucide-react'
import type { ReactNode } from 'react'
import { INCLUDES, VIDEO_PLAN, money, monthly, pictures, price, type Plan } from '../lib/plans'

/** Cartões de preço do site e do estúdio. `action` recebe as classes do botão de cada plano. */
export default function PlanCards({ plans, current, action }: {
  plans: Plan[]
  current?: string
  action: (plan: Plan, className: string) => ReactNode
}) {
  const still = useReducedMotion()
  // Com três planos e o do meio em destaque, os das pontas ficam por trás dele.
  const stacked = plans.length === 3 && plans[1].highlight
  const side = ['@3xl:translate-x-7 @3xl:scale-94 @3xl:origin-right', 'z-10 @3xl:-translate-y-5', '@3xl:-translate-x-7 @3xl:scale-94 @3xl:origin-left']
  return (
    <div className="@container">
      <ul className={`grid gap-5 ${stacked ? '@3xl:grid-cols-3 @3xl:gap-3' : '@xl:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]'}`}>
        {plans.map((plan, index) => (
          <li key={plan.id} className={`relative ${stacked ? side[index] : ''}`}>
            <motion.div
              initial={still ? false : { y: 50 }} whileInView={{ y: 0 }} viewport={{ once: true }}
              transition={{ type: 'spring', stiffness: 100, damping: 22, delay: index * 0.08 }}
              className={`relative flex h-full flex-col overflow-hidden rounded-2xl bg-sheet px-6 pt-12 pb-7 text-center @5xl:px-9 ${plan.highlight ? 'border-2 border-ink' : 'border border-line'}`}
            >
              {plan.id === current
                ? <p className={`absolute top-0 bg-ink px-3.5 py-1.5 text-[15px] font-semibold text-sheet ${stacked && index === 0 ? 'left-0 rounded-br-xl' : 'right-0 rounded-bl-xl'}`}>Seu plano</p>
                : plan.highlight && (
                  <p className="absolute top-0 right-0 flex items-center gap-1.5 rounded-bl-xl bg-ink px-3.5 py-1.5 text-[15px] font-semibold text-sheet">
                    <Star className="size-4 fill-current" aria-hidden="true" /> Recomendado
                  </p>
                )}
              <h3 className="text-lg font-semibold text-soft uppercase">{plan.name}</h3>
              <p className="mt-6 flex items-baseline justify-center gap-1.5 whitespace-nowrap">
                <span className="text-xl font-semibold">R$</span>
                <span className="title text-6xl tabular-nums">{price(plan.cents)}</span>
                <span className="font-semibold text-soft">/ mês</span>
              </p>
              <p className="mt-3 text-[15px] text-soft">
                {plan.images === null ? 'gere quantas precisar' : `${money(Math.round(plan.cents / plan.images))} por imagem`}
              </p>
              <ul className="mt-8 mb-8 grid gap-3.5 text-left">
                {[monthly(plan.images), ...(plan.images === null ? [] : [`Gera ${pictures(plan.images)}`]), ...(plan.id === VIDEO_PLAN ? ['Vídeo realista das suas cenas'] : []), ...INCLUDES].map((item, i) => (
                  <li key={item} className={`flex gap-3 ${i ? '' : 'font-semibold'}`}><Check className="mt-1 size-4 shrink-0 text-ink" strokeWidth={2.4} aria-hidden="true" /> {item}</li>
                ))}
              </ul>
              <div className="mt-auto border-t border-line pt-6">
                {action(plan, `btn w-full !py-4 ${plan.highlight ? 'btn-ink' : 'border border-ink hover:bg-ink hover:text-sheet'}`)}
              </div>
            </motion.div>
          </li>
        ))}
      </ul>
    </div>
  )
}
