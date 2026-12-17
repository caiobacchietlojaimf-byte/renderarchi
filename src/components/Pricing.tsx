import { Check } from 'lucide-react'
import { motion } from 'framer-motion'

const plans = [
  {
    name: 'Starter',
    price: 'Grátis',
    desc: 'Para testar a plataforma',
    features: ['3 renders gratuitos', 'Resolução padrão', 'Suporte por email'],
    cta: 'Começar grátis',
    featured: false,
  },
  {
    name: 'Pro',
    price: 'R$ 97',
    period: '/mês',
    desc: 'Para profissionais de arquitetura',
    features: [
      '50 renders/mês',
      'Alta resolução (8K)',
      'Todos os estilos',
      'Suporte prioritário',
      'Download sem marca d\'água',
    ],
    cta: 'Assinar Pro',
    featured: true,
  },
  {
    name: 'Escritório',
    price: 'R$ 297',
    period: '/mês',
    desc: 'Para equipes e escritórios',
    features: [
      'Renders ilimitados',
      'Ultra alta resolução',
      'API de integração',
      'Suporte dedicado',
      'Múltiplos usuários',
      'Prioridade no processamento',
    ],
    cta: 'Falar com vendas',
    featured: false,
  },
]

export default function Pricing() {
  return (
    <section id="precos" className="py-32 relative">
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-20">
          <span className="text-xs uppercase tracking-[0.2em] text-brand-400 mb-4 block">
            Planos
          </span>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Preços simples
          </h2>
          <p className="text-white/40 max-w-lg mx-auto">
            Escolha o plano ideal para o seu fluxo de trabalho
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {plans.map((plan, i) => (
            <motion.div
              key={i}
              className={`relative rounded-2xl p-8 transition-all duration-500 ${
                plan.featured
                  ? 'bg-gradient-to-b from-brand-500/10 to-transparent border-2 border-brand-500/30'
                  : 'bg-white/[0.02] border border-white/5 hover:border-white/10'
              }`}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              {plan.featured && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-brand-500 text-xs text-white font-medium">
                  Mais popular
                </div>
              )}

              <div className="mb-6">
                <h3 className="text-lg font-semibold text-white mb-1">{plan.name}</h3>
                <p className="text-white/30 text-sm">{plan.desc}</p>
              </div>

              <div className="mb-8">
                <span className="text-4xl font-bold text-white">{plan.price}</span>
                {plan.period && (
                  <span className="text-white/30 text-sm">{plan.period}</span>
                )}
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((f, j) => (
                  <li key={j} className="flex items-center gap-3 text-sm text-white/50">
                    <Check className="w-4 h-4 text-brand-400 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>

              <button
                className={`w-full py-3 rounded-xl font-medium text-sm transition-all ${
                  plan.featured
                    ? 'bg-brand-500 text-white hover:bg-brand-400'
                    : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                }`}
              >
                {plan.cta}
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
