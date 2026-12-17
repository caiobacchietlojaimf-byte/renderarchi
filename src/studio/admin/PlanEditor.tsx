import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { readPlans, savePlan, type AdminPlan } from '../../lib/admin'
import { price } from '../../lib/plans'
import { Failure } from '../parts'

export default function PlanEditor() {
  const [plans, setPlans] = useState<AdminPlan[] | null>(null)
  const [adding, setAdding] = useState(false)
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
        {plans && !adding && <button className="btn btn-ink !px-5 !py-3" onClick={() => setAdding(true)}><Plus className="size-4" /> Novo plano</button>}
      </div>
      <div className="mb-5 empty:hidden"><Failure>{error}</Failure></div>
      {!plans && !error && <div role="status" aria-label="Carregando" className="h-96 animate-pulse rounded-2xl bg-sheet" />}
      <ul className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        {adding && <li><PlanForm onSaved={async () => { await load(); setAdding(false) }} onCancel={() => setAdding(false)} /></li>}
        {plans?.map((plan) => <li key={plan.id}><PlanForm plan={plan} onSaved={load} /></li>)}
      </ul>
    </>
  )
}

function PlanForm({ plan, onSaved, onCancel }: { plan?: AdminPlan; onSaved: () => Promise<void>; onCancel?: () => void }) {
  const [unlimited, setUnlimited] = useState(plan ? plan.images === null : false)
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
        id: plan?.id, name: String(form.get('name')), cents, images: unlimited ? null : Number(form.get('images')),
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
    <form onSubmit={submit} onChange={() => setNotice('')} className="grid gap-5 rounded-2xl border border-line bg-sheet p-6" aria-label={plan ? `Plano ${plan.name}` : 'Novo plano'}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold">{plan?.name ?? 'Novo plano'}</h2>
        {plan && <span className="text-[15px] text-soft">{plan.subscribers} {plan.subscribers === 1 ? 'assinante' : 'assinantes'}</span>}
      </div>
      <label className="grid gap-2 font-medium">Nome
        <input name="name" required maxLength={40} defaultValue={plan?.name} className="field !bg-lift font-normal" />
      </label>
      <label className="grid gap-2 font-medium">Preço por mês (R$)
        <input name="price" required inputMode="decimal" defaultValue={plan && price(plan.cents)} placeholder="39,90" className="field !bg-lift font-normal tabular-nums" />
      </label>
      <div className="grid gap-3">
        <label className="grid gap-2 font-medium">Imagens por mês
          <input
            name="images" type="number" min={1} max={100000} required={!unlimited} disabled={unlimited}
            defaultValue={plan?.images ?? ''} placeholder={unlimited ? 'Sem limite' : '50'} className="field !bg-lift font-normal tabular-nums disabled:opacity-60"
          />
        </label>
        <label className={box}><input type="checkbox" className="size-5 accent-navy" checked={unlimited} onChange={() => setUnlimited(!unlimited)} /> Sem limite</label>
      </div>
      <div className="grid gap-3 border-t border-line pt-5">
        <label className={box}><input name="active" type="checkbox" className="size-5 accent-navy" defaultChecked={plan?.active ?? true} /> À venda no site</label>
        {/* A chave refaz a caixa quando outro plano assume o destaque. */}
        <label key={String(plan?.highlight)} className={box}><input name="highlight" type="checkbox" className="size-5 accent-navy" defaultChecked={plan?.highlight} /> Mostrar como recomendado</label>
      </div>
      <Failure>{error}</Failure>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy} className="btn btn-ink !px-5 !py-3">{busy ? 'Salvando…' : plan ? 'Salvar' : 'Criar plano'}</button>
        {onCancel && <button type="button" className="btn btn-line !px-5 !py-3" onClick={onCancel}>Cancelar</button>}
        <p role="status" className="text-soft">{notice}</p>
      </div>
    </form>
  )
}
