import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { connectPayment, readDashboard, testGenerator, testPayment, type Dashboard as Data } from '../../lib/admin'
import { lightLabel } from '../../lib/lights'
import { money } from '../../lib/plans'
import { Failure } from '../parts'
import { Columns, Rows } from './charts'

const PERIODS = [7, 30, 90]
const day = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const count = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
const percent = (part: number, whole: number) => `${(whole ? (part / whole) * 100 : 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
const short = (cents: number) => `R$ ${(cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`

// Em 90 dias, uma coluna por semana continua legível no celular.
function series(days: Data['days'], key: 'cents' | 'images') {
  const size = days.length > 31 ? 7 : 1
  const groups: Data['days'][] = []
  for (let end = days.length; end > 0; end -= size) groups.unshift(days.slice(Math.max(0, end - size), end))
  return groups.map((group) => ({
    label: group.length > 1 ? `${day(group[0].day)} a ${day(group.at(-1)!.day)}` : day(group[0].day),
    value: group.reduce((sum, item) => sum + item[key], 0),
  }))
}

function change(now: number, before: number) {
  if (!before) return now ? 'Nenhuma no período anterior' : 'Nenhuma no período'
  const difference = Math.round(((now - before) / before) * 100)
  return difference === 0 ? 'Igual ao período anterior' : `${Math.abs(difference)}% ${difference > 0 ? 'acima' : 'abaixo'} do período anterior`
}

export default function Dashboard() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    readDashboard(days).then((next) => {
      if (!alive) return
      setData(next)
      setError('')
    }, (failure: Error) => alive && setError(failure.message))
    return () => { alive = false }
  }, [days])

  const attempts = data ? data.images + data.failed : 0
  const tiles = data && [
    { label: 'Vendas', value: money(data.revenue), note: change(data.revenue, data.revenueBefore), to: '/app/admin/pedidos?filtro=pago' },
    { label: 'Pedidos pendentes', value: count(data.pending), note: data.pending ? `${money(data.pendingCents)} a confirmar` : 'Nada a confirmar', to: '/app/admin/pedidos?filtro=pendente' },
    { label: 'Assinantes', value: count(data.subscribers), note: `${percent(data.subscribers, data.users)} das contas`, to: '/app/admin/usuarios?filtro=assinantes' },
    { label: 'Contas', value: count(data.users), note: `${count(data.newUsers)} ${data.newUsers === 1 ? 'nova' : 'novas'} no período`, to: '/app/admin/usuarios' },
    { label: 'Imagens geradas', value: count(data.images), note: data.running ? `${data.running} gerando agora` : 'Nenhuma gerando agora', to: '/app/admin/log?filtro=render' },
    { label: 'Falhas na geração', value: percent(data.failed, attempts), note: `${count(data.failed)} de ${count(attempts)} tentativas`, to: '/app/admin/log?filtro=falha' },
  ]

  return (
    <>
      <div className="mb-5 flex gap-2" role="group" aria-label="Período">
        {PERIODS.map((value) => <button key={value} className="chip" aria-pressed={days === value} onClick={() => setDays(value)}>{value} dias</button>)}
      </div>
      <div className="mb-5 empty:hidden"><Failure>{error}</Failure></div>
      {!data && !error && <div role="status" aria-label="Carregando" className="h-96 animate-pulse rounded-2xl bg-sheet" />}
      {data && tiles && (
        <>
          <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-3">
            {tiles.map(({ label, value, note, to }) => (
              <li key={label} className="bg-sheet">
                <Link to={to} className="block h-full p-4 transition-colors hover:bg-lift focus-visible:-outline-offset-2 sm:p-6">
                  <span className="block text-soft">{label}</span>
                  <span className="mt-1 block text-2xl font-semibold tabular-nums sm:text-3xl">{value}</span>
                  <span className="mt-1 block text-[15px] text-soft">{note}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
            <Columns title="Vendas" points={series(data.days, 'cents')} format={short} unit={100} />
            <Columns title="Imagens geradas" points={series(data.days, 'images')} format={count} />
          </div>
          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <Rows title="Contas por plano" points={data.plans.map((item) => ({ label: item.name, value: item.count }))} />
            <Rows title="Luz mais pedida" points={data.lights.map((item) => ({ label: lightLabel(item.light), value: item.count }))} empty="Nenhum render no período." />
            <Rows title="Quem mais gera" points={data.top.map((item) => ({ label: item.email, value: item.count }))} empty="Nenhuma imagem no período." />
          </div>
        </>
      )}
      <Generator />
      <Payment />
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

function Generator() {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; detail: string } | null>(null)
  const help = result && !result.ok && HELP.find(([code]) => result.detail.includes(code))?.[1]
  const test = async () => {
    setBusy(true)
    setResult(await testGenerator().catch((failure: Error) => ({ ok: false, detail: failure.message })))
    setBusy(false)
  }
  return (
    <section className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line p-5 sm:p-6">
      <div>
        <h2 className="font-semibold">Gerador de imagens</h2>
        <p role="status" className={result && !result.ok ? 'mt-1 font-medium text-clay' : 'mt-1 text-soft'}>
          {!result ? 'Confira se o site está conseguindo falar com a VideoAPI.' : result.ok ? 'Funcionando.' : `Recusou a conexão: ${result.detail}`}
        </p>
        {help && <p className="mt-1">{help}</p>}
      </div>
      <button onClick={() => void test()} disabled={busy} className="btn btn-line !px-5 !py-2.5">{busy ? 'Testando…' : 'Testar gerador'}</button>
    </section>
  )
}

const FIXED_IP = 'A Sync Pay só aceita IPs autorizados, e o IP da Vercel muda. Peça ao suporte dela para liberar sua chave sem trava de IP.'
const PAYMENT_HELP: [string, string][] = [
  ['Faltam', 'Cadastre as duas na Vercel e publique de novo.'],
  ['invalid_client', 'Confira as duas credenciais na Vercel.'],
  ['authentication failed', 'Confira as duas credenciais na Vercel.'],
  ['wait_for_approval', 'Sua conta na Sync Pay ainda está em análise.'],
  ['terms_acceptance', 'Entre na Sync Pay e aceite os termos de uso.'],
  ['401', FIXED_IP],
  ['403', FIXED_IP],
]

function Payment() {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; detail: string; webhook?: boolean } | null>(null)
  const help = result && !result.ok && PAYMENT_HELP.find(([code]) => result.detail.includes(code))?.[1]
  const missing = result?.ok && !result.webhook
  const run = async (connect: boolean) => {
    setBusy(true)
    setResult(await (connect ? connectPayment().then(testPayment) : testPayment())
      .catch((failure: Error) => ({ ok: false, detail: failure.message })))
    setBusy(false)
  }
  return (
    <section className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line p-5 sm:p-6">
      <div className="max-w-[46rem]">
        <h2 className="font-semibold">Pagamento por Pix</h2>
        <p role="status" className={result && (!result.ok || missing) ? 'mt-1 font-medium text-clay' : 'mt-1 text-soft'}>
          {!result ? 'Confira se o site está conseguindo cobrar pela Sync Pay.'
            : !result.ok ? `Sem conexão: ${result.detail}`
              : missing ? 'Conectado, mas os avisos de pagamento estão desligados.' : 'Funcionando, com os avisos de pagamento ligados.'}
        </p>
        {help && <p className="mt-1">{help}</p>}
        {missing && <p className="mt-1">Sem os avisos, o plano só é liberado alguns minutos depois do Pix, e se a pessoa estiver na tela de pagamento.</p>}
      </div>
      <button onClick={() => void run(!!missing)} disabled={busy} className={`btn !px-5 !py-2.5 ${missing ? 'btn-ink' : 'btn-line'}`}>
        {busy ? 'Um instante…' : missing ? 'Ligar avisos' : 'Testar pagamento'}
      </button>
    </section>
  )
}
