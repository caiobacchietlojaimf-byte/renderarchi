import { Search } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { adjustCredits, listUsers, type AdminTotals, type AdminUser } from '../lib/api'
import { planOf } from '../lib/plans'
import { Failure, PageHead } from './parts'
import { useStudio } from './store'

const date = (value: string | null) =>
  value ? new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Nunca'

export default function AdminPanel() {
  const { usage } = useStudio()
  return usage.admin ? <Panel /> : <Navigate to="/app" replace />
}

function Panel() {
  const { session, refresh } = useStudio()
  const [totals, setTotals] = useState<AdminTotals | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [page, setPage] = useState(1)
  const [more, setMore] = useState(false)
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async (next: number) => {
    try {
      const data = await listUsers(next)
      setTotals(data.totals)
      setUsers((old) => (next === 1 ? data.users : [...old, ...data.users.filter((user) => !old.some((other) => other.id === user.id))]))
      setMore(data.more)
      setPage(next)
      setError('')
    } catch (failure) {
      setError((failure as Error).message)
    }
  }, [])
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- o estado só muda depois da resposta do servidor
    void load(1)
  }, [load])

  const term = search.trim().toLocaleLowerCase('pt-BR')
  const list = users.filter((user) => `${user.email} ${user.name}`.toLocaleLowerCase('pt-BR').includes(term))
  const attempts = totals ? totals.done + totals.failed : 0
  const numbers = totals && [
    { label: 'Contas', value: totals.users },
    { label: 'Imagens neste mês', value: totals.month },
    { label: 'Imagens no total', value: totals.done },
    { label: 'Falhas', value: attempts ? `${((totals.failed / attempts) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '0%' },
    { label: 'Gerando agora', value: totals.running },
  ]

  const changed = (id: string, balance: number) => {
    setUsers((old) => old.map((user) => (user.id === id ? { ...user, balance } : user)))
    if (id === session.user.id) refresh().catch(() => {})
  }

  return (
    <>
      <PageHead title="Painel adm" />
      <div className="mb-6 empty:hidden"><Failure>{error}</Failure></div>
      {numbers && (
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-5">
          {numbers.map(({ label, value }) => (
            <div key={label} className="bg-sheet p-5 last:max-lg:col-span-2">
              <dt className="text-soft">{label}</dt>
              <dd className="mt-1 text-3xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <section className="mt-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl font-semibold">Contas</h2>
          <label className="relative w-full sm:w-[320px]">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-soft" />
            <input type="search" className="field !py-2.5 !pl-11" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por e-mail ou nome" aria-label="Buscar conta" />
          </label>
        </div>
        {totals && !list.length && <p className="py-10 text-center text-soft">Nenhuma conta encontrada.</p>}
        <ul className="divide-y divide-line rounded-2xl border border-line empty:hidden">
          {list.map((user) => (
            <li key={user.id} className="p-5">
              <div className="grid items-center gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_110px_110px_130px_auto]">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{user.email}</p>
                  <p className="truncate text-[15px] text-soft">
                    {[user.name, user.admin ? 'Administrador' : '', `Plano ${planOf(user.plan).name}`, user.confirmed ? '' : 'E-mail não confirmado'].filter(Boolean).join(', ')}
                  </p>
                </div>
                <Cell label="Créditos" value={user.balance} />
                <Cell label="Usados" value={user.used} />
                <Cell label="Último acesso" value={date(user.lastSeen)} />
                <button className="btn btn-line !px-4 !py-2.5" aria-expanded={openId === user.id} onClick={() => setOpenId(openId === user.id ? '' : user.id)}>Créditos</button>
              </div>
              {openId === user.id && <Adjust user={user} onDone={(balance) => changed(user.id, balance)} />}
            </li>
          ))}
        </ul>
        {more && <div className="mt-8 text-center"><button className="btn btn-line" onClick={() => void load(page + 1)}>Carregar mais contas</button></div>}
      </section>
    </>
  )
}

function Cell({ label, value }: { label: string; value: string | number }) {
  return (
    <p className="flex justify-between gap-3 text-[15px] md:block">
      <span className="text-soft md:block">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </p>
  )
}

function Adjust({ user, onDone }: { user: AdminUser; onDone: (balance: number) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const remove = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'tirar'
    const amount = Number(new FormData(form).get('amount'))
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { balance } = await adjustCredits(user.id, remove ? -amount : amount)
      onDone(balance)
      setNotice(`Saldo atualizado para ${balance}.`)
      form.reset()
    } catch (failure) {
      setError((failure as Error).message)
    }
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-sheet p-4">
      <input name="amount" type="number" min={1} max={10000} step={1} required autoFocus className="field !w-36 !bg-lift !py-2.5" placeholder="Quantidade" aria-label={`Créditos para ${user.email}`} />
      <button name="action" value="somar" disabled={busy} className="btn btn-ink !px-5 !py-2.5">Adicionar</button>
      <button name="action" value="tirar" disabled={busy} className="btn btn-line !px-5 !py-2.5">Tirar</button>
      <p role="status" className="text-soft">{notice}</p>
      <Failure>{error}</Failure>
    </form>
  )
}
