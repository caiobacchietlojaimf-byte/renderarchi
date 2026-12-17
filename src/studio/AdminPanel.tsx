import { Search } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { adjustCredits, listUsers, testGenerator, type AdminTotals, type AdminUser } from '../lib/api'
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
  const [failures, setFailures] = useState<{ id: string; error: string; createdAt: string }[]>([])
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
      setFailures(data.failures)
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

      <Generator failures={failures} />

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

// O que fazer diante de cada recusa documentada pela VideoAPI.
const HELP: [string, string][] = [
  ['network_limit', 'A chave foi usada em redes demais nas últimas 24 h. Peça à VideoAPI para aumentar o limite de redes desta chave.'],
  ['daily_limit', 'A chave atingiu o limite de gerações em 24 h.'],
  ['401', 'A chave está errada ou bloqueada. Confira a variável VIDEOAPI_KEY na Vercel.'],
  ['402', 'A chave está sem saldo na VideoAPI.'],
  ['503', 'O serviço da VideoAPI está instável. Tente mais tarde.'],
]
const helpFor = (detail: string) => HELP.find(([code]) => detail.includes(code))?.[1]

function Generator({ failures }: { failures: { id: string; error: string; createdAt: string }[] }) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; detail: string } | null>(null)
  const test = async () => {
    setBusy(true)
    setResult(await testGenerator().catch((failure: Error) => ({ ok: false, detail: failure.message })))
    setBusy(false)
  }
  return (
    <section className="mt-5 rounded-2xl border border-line p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Gerador</h2>
          <p role="status" className={result && !result.ok ? 'mt-1 font-medium text-clay' : 'mt-1 text-soft'}>
            {!result ? 'Confira se o site está conseguindo falar com a VideoAPI.' : result.ok ? 'Funcionando.' : `Recusou a conexão: ${result.detail}`}
          </p>
          {result && !result.ok && helpFor(result.detail) && <p className="mt-1">{helpFor(result.detail)}</p>}
        </div>
        <button onClick={() => void test()} disabled={busy} className="btn btn-line !px-5 !py-2.5">{busy ? 'Testando…' : 'Testar gerador'}</button>
      </div>
      {failures.length > 0 && (
        <details className="mt-4 border-t border-line pt-4">
          <summary className="font-medium">Últimas falhas</summary>
          <ul className="mt-3 grid gap-2 text-[15px]">
            {failures.map((item) => (
              <li key={item.id} className="flex flex-wrap gap-x-4">
                <span className="text-soft tabular-nums">{new Date(item.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                <span className="min-w-0 break-words">{item.error}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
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
