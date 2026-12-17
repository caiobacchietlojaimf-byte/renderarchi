export interface Plan {
  id: string
  name: string
  price?: string
  includes: string[]
  checkout?: string
}

// Para vender um plano, acrescente-o aqui com preço e link de pagamento.
// O id é o mesmo da coluna `plan` da tabela credits.
export const PLANS: Plan[] = [
  {
    id: 'gratis',
    name: 'Grátis',
    includes: ['3 créditos ao criar a conta', 'Render único e em massa', 'Ajustes por texto e todas as luzes', 'Biblioteca, projetos e download em zip'],
  },
]

export const planOf = (id: string) => PLANS.find((plan) => plan.id === id) ?? { ...PLANS[0], id, name: id }
