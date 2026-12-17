import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { readPlans, savePlan, type AdminPlan } from '../../lib/admin'
import { CREDITS, pictures, price, type Plan } from '../../lib/plans'
import { Failure } from '../parts'

const GROUPS: { kind: Plan['kind']; title: string; text: string; add: string }[] = [
  { kind: 'plano', title: 'Planos mensais', text: 'Cada imagem usa 10 créditos.', add: 'Novo plano' },
  { kind: 'avulso', title: 'Créditos avulsos', text: 'Só aparecem para quem tem um plano ativo com limite.', add: 'Nova opção' },
]

export default function PlanEditor() {
  const [plans, setPlans] = useState<AdminPlan[] | null>(null)
  const [adding, setAdding] = useState<Plan['kind'] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => readPlans().then((data) => {
    setPlans(data.items)
    setError('')
  }, (failure: Error) => setError(failure.message)), [])
  useEffect(() => {
    void load()
  }, [load])

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-[40rem] leading-relaxed text-soft">O que você salvar aqui passa a valer no site na hora. Quem já assinou mantém o preço e o limite do mês que pagou.</p>
      </div>
      <div className="mb-5 empty:hidden"><Failure>{error}</Failure></div>
      {!plans && !error && <div role="status" aria-label="Carregando" className="h-96 animate-pulse rounded-2xl bg-sheet" />}
      {plans && GROUPS.map(({ kind, title, text, add }) => (
        <section key={kind} className="mb-12">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold">{title}</h2>
              <p className="mt-1 text-soft">{text}</p>
            </div>
            {adding !== kind && <button className="btn btn-line !px-5 !py-3" onClick={() => setAdding(kind)}><Plus className="size-4" /> {add}</button>}
          </div>
          <ul className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
            {adding === kind && <li><PlanForm kind={kind} onSaved={async () => { await load(); setAdding(null) }} onCancel={() => setAdding(null)} /></li>}
            {plans.filter((plan) => plan.kind === kind).map((plan) => <li key={plan.id}><PlanForm kind={kind} plan={plan} onSaved={load} /></li>)}
          </ul>
        </section>
      ))}
    </>
  )
}

function PlanForm({ kind, plan, onSaved, onCancel }: { kind: Plan['kind']; plan?: AdminPlan; onSaved: () => Promise<void>; onCancel?: () => void }) {
  const [unlimited, setUnlimited] = useState(plan ? plan.images === null : false)
  const [amount, setAmount] = useState(plan?.images ? String(plan.images * CREDITS) : '')
  const avulso = kind === 'avulso'
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    // Aceita 39,90, 39.90 e 1.499,90.
    const typed = String(form.get('price')).replace(/[^\d.,]/g, '')
    const cents = Math.round(Number(typed.includes(',') ? typed.replaceAll('.', '').replace(',', '.') : typed) * 100)
    setBusy(true)
    setNotice('')
    setError('')
    try {
      if (!Number.isFinite(cents)) throw new Error('Confira o preço. Exemplo: 39,90.')
      await savePlan({
        id: plan?.id, kind, name: String(form.get('name')), cents, images: unlimited ? null : Number(amount) / CREDITS,
        active: form.has('active'), highlight: form.has('highlight'),
      })
      setNotice('Salvo.')
      await onSaved()
    } catch (failure) {
      setError((failure as Error).message)
    }
    setBusy(false)
  }

  const box = 'flex items-center gap-3 font-medium'
  return (
    <form onSubmit={submit} onChange={() => setNotice('')} className="grid gap-5 rounded-2xl border border-line bg-sheet p-6" aria-label={plan?.name ?? (avulso ? 'Nova opção' : 'Novo plano')}>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-xl font-semibold">{plan?.name ?? (avulso ? 'Nova opção' : 'Novo plano')}</h3>
        {plan && !avulso && <span className="text-[15px] text-soft">{plan.subscribers} {plan.subscribers === 1 ? 'assinante' : 'assinantes'}</span>}
      </div>
      <label className="grid gap-2 font-medium">Nome
        <input name="name" required maxLength={40} defaultValue={plan?.name} className="field !bg-lift font-normal" />
      </label>
      <label className="grid gap-2 font-medium">{avulso ? 'Preço (R$)' : 'Preço por mês (R$)'}
        <input name="price" required inputMode="decimal" defaultValue={plan && price(plan.cents)} placeholder="39,90" className="field !bg-lift font-normal tabular-nums" />
      </label>
      <div className="grid gap-3">
        <label className="grid gap-2 font-medium">{avulso ? 'Créditos' : 'Créditos por mês'}
          <input
            type="number" min={10} max={1000000} step={10} required={!unlimited} disabled={unlimited}
            value={unlimited ? '' : amount} onChange={(event) => setAmount(event.target.value)} placeholder={unlimited ? 'Sem limite' : '500'} className="field !bg-lift font-normal tabular-nums disabled:opacity-60"
          />
        </label>
        {!unlimited && Number(amount) >= CREDITS && <p className="text-[15px] text-soft">Gera {pictures(Math.floor(Number(amount) / CREDITS))}.</p>}
        {!avulso && <label className={box}><input type="checkbox" className="size-5 accent-ink" checked={unlimited} onChange={() => setUnlimited(!unlimited)} /> Sem limite</label>}
      </div>
      <div className="grid gap-3 border-t border-line pt-5">
        <label className={box}><input name="active" type="checkbox" className="size-5 accent-ink" defaultChecked={plan?.active ?? true} /> À venda no site</label>
        {!avulso && (
        /* A chave refaz a caixa quando outro plano assume o destaque. */
        <label key={String(plan?.highlight)} className={box}><input name="highlight" type="checkbox" className="size-5 accent-ink" defaultChecked={plan?.highlight} /> Mostrar como recomendado</label>
        )}
      </div>
      <Failure>{error}</Failure>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy} className="btn btn-ink !px-5 !py-3">{busy ? 'Salvando…' : plan ? 'Salvar' : 'Criar'}</button>
        {onCancel && <button type="button" className="btn btn-line !px-5 !py-3" onClick={onCancel}>Cancelar</button>}
        <p role="status" className="text-soft">{notice}</p>
      </div>
    </form>
  )
}
