import { Check, Copy } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { isDocument, maskDocument } from '../../api/_document'
import { createPayment, readPayment } from '../lib/api'
import { credits, money, monthly, pictures, useOffers } from '../lib/plans'
import { itemName, useOrders } from './MyPlan'
import { Failure, PageHead, longDate } from './parts'
import { useStudio } from './store'

interface Bill { id: string; code: string }

const LOADING = <div role="status" aria-label="Carregando" className="h-96 animate-pulse rounded-2xl bg-sheet" />

export default function Checkout() {
  const { plan: planId } = useParams()
  // Trocar de plano começa um pagamento do zero.
  return <Payment key={planId} planId={planId!} />
}

function Payment({ planId }: { planId: string }) {
  const { usage, refresh } = useStudio()
  const plan = useOffers().find((item) => item.id === planId)
  const { loaded, load, pending } = useOrders()
  const order = pending?.plan_id === planId ? pending : undefined
  const orderId = order?.id
  const [bill, setBill] = useState<Bill | null>(null)
  const [asked, setAsked] = useState(false)
  const [paid, setPaid] = useState(false)
  const [fresh, setFresh] = useState(false)
  const [notice, setNotice] = useState('')

  const check = useCallback(async (id: string) => {
    const { status, code } = await readPayment(id)
    if (status === 'pago') {
      setPaid(true)
      refresh().catch(() => {})
    } else if (code) {
      setBill((old) => (old?.code === code ? old : { id, code }))
    } else {
      setBill((old) => {
        if (old) setNotice('Este código não vale mais. Gere outro para pagar.')
        return null
      })
      if (status !== 'pendente') await load()
    }
  }, [load, refresh])

  // Pedido deixado em aberto antes: mostra o mesmo código.
  useEffect(() => {
    if (!orderId || asked) return
    void check(orderId).catch((failure: Error) => setNotice(failure.message)).finally(() => setAsked(true))
  }, [orderId, asked, check])

  const billId = bill?.id
  useEffect(() => {
    if (!billId || paid) return
    const started = Date.now()
    let timer = 0
    let alive = true
    const tick = async () => {
      window.clearTimeout(timer)
      await check(billId).catch(() => {})
      if (alive) timer = window.setTimeout(() => void tick(), Date.now() - started < 300_000 ? 5000 : 20_000)
    }
    timer = window.setTimeout(() => void tick(), 5000)
    // Quem foi ao app do banco e voltou vê o resultado na hora.
    const back = () => { if (!document.hidden) void tick() }
    document.addEventListener('visibilitychange', back)
    return () => {
      alive = false
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', back)
    }
  }, [billId, paid, check])

  const avulso = (order?.kind ?? plan?.kind) === 'avulso'
  if (paid) return <Done avulso={avulso} />
  if (!loaded || (order && !asked && !bill)) return LOADING

  const name = order?.plan_name ?? plan?.name
  const cents = order?.price_cents ?? plan?.cents
  const images = order ? order.images : plan?.images ?? null
  if (!name || cents === undefined) {
    return (
      <>
        <PageHead title="Pagamento" />
        <p className="mb-6 text-soft">Este item não está à venda.</p>
        <Link to="/app/planos" className="btn btn-ink">Ver planos</Link>
      </>
    )
  }

  const create = async (person: { name: string; document: string }) => {
    const next = await createPayment({ plan: planId, ...person, fresh })
    setAsked(true)
    setBill(next)
    setFresh(false)
    setNotice('')
    await load()
  }

  return (
    <>
      <PageHead title="Pagar com Pix" />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-2xl border border-line bg-sheet p-6 sm:p-8 max-lg:order-last">
          {bill && !fresh
            ? <Code code={bill.code} onFresh={() => setFresh(true)} />
            : <Payer notice={notice} onBack={bill ? () => setFresh(false) : undefined} create={create} />}
        </section>
        <aside className="rounded-2xl border border-line p-6">
          <h2 className="text-xl font-semibold">{itemName(avulso ? 'avulso' : 'plano', name)}</h2>
          <p className="mt-3 text-4xl font-semibold tabular-nums">{money(cents)}</p>
          <ul className="mt-4 grid gap-1.5 text-soft">
            {!avulso && <li>{monthly(images)}</li>}
            {images !== null && <li>Gera {pictures(images)}</li>}
            <li>{avulso ? 'Somam ao saldo e não vencem' : 'Vale por um mês'}</li>
            <li>Sem cobrança automática depois</li>
          </ul>
          {usage.plan === planId && usage.planUntil && (
            <p className="mt-4 border-t border-line pt-4">Seu plano vai até {longDate(usage.planUntil)}. Este pagamento soma mais um mês.</p>
          )}
          {!avulso && usage.plan !== planId && usage.planUntil && (
            <p className="mt-4 border-t border-line pt-4">Troca o plano {usage.planName}, que iria até {longDate(usage.planUntil)}. O novo mês conta a partir do pagamento.</p>
          )}
          {pending && !order && (
            <p className="mt-4 border-t border-line pt-4">Substitui o pedido {pending.number}: {itemName(pending.kind, pending.plan_name)}.</p>
          )}
          <Link to="/app/planos" className="mt-5 inline-block font-medium underline underline-offset-4">{avulso ? 'Escolher outra quantidade' : 'Escolher outro plano'}</Link>
        </aside>
      </div>
    </>
  )
}

function Payer({ notice, onBack, create }: {
  notice: string
  onBack?: () => void
  create: (person: { name: string; document: string }) => Promise<void>
}) {
  const { session } = useStudio()
  const [name, setName] = useState(String(session.user.user_metadata.name ?? ''))
  const [number, setNumber] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(notice)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const digits = number.replace(/\D/g, '')
    if (!isDocument(digits)) return setError('Confira o CPF ou CNPJ.')
    setBusy(true)
    setError('')
    await create({ name: name.trim(), document: digits }).catch((failure: Error) => {
      setError(failure.message)
      setBusy(false)
    })
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="grid max-w-[460px] gap-5">
      <h2 className="text-2xl font-semibold">Quem vai pagar?</h2>
      <label className="grid gap-2 font-medium">Nome completo
        <input className="field font-normal" required maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="grid gap-2 font-medium">CPF ou CNPJ
        <input className="field font-normal tabular-nums" required inputMode="numeric" value={number} onChange={(event) => setNumber(maskDocument(event.target.value))} />
      </label>
      <p className="text-[15px] leading-relaxed text-soft">Nome, e-mail e documento vão para a Sync Pay, que processa o Pix. Não guardamos o seu documento.</p>
      <div className="empty:hidden"><Failure>{error}</Failure></div>
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-ink" disabled={busy}>{busy ? 'Gerando o código…' : 'Gerar código Pix'}</button>
        {onBack && <button type="button" className="btn btn-line" disabled={busy} onClick={onBack}>Voltar ao código atual</button>}
      </div>
    </form>
  )
}

function Code({ code, onFresh }: { code: string; onFresh: () => void }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2500)
    return () => window.clearTimeout(timer)
  }, [copied])
  const copy = () => navigator.clipboard.writeText(code).then(() => setCopied(true), () => {
    // Navegadores dentro de outros apps bloqueiam a cópia direta; o código ao menos fica selecionado.
    document.querySelector<HTMLInputElement>('#pix')?.select()
    setCopied(document.execCommand('copy'))
  })
  return (
    <div className="grid items-center gap-x-10 gap-y-7 md:grid-cols-[auto_minmax(0,1fr)]">
      {/* Fundo branco também no tema escuro: é o que a câmera do banco lê melhor. */}
      <div className="w-fit rounded-2xl border border-line bg-white p-4 max-md:order-last max-md:mx-auto">
        <QRCodeSVG value={code} size={232} level="M" title="QR Code do Pix" />
      </div>
      <div className="min-w-0">
        <p role="status" className="flex items-center gap-2.5 font-medium">
          <span className="size-2.5 animate-pulse rounded-full bg-clay" aria-hidden="true" /> Aguardando o pagamento
        </p>
        <h2 className="mt-4 text-2xl font-semibold">Leia o QR Code ou copie o código</h2>
        <p className="mt-2 leading-relaxed text-soft">No app do seu banco, escolha Pix e use um dos dois. Esta página avisa sozinha quando o pagamento entrar.</p>
        <input id="pix" readOnly value={code} aria-label="Código Pix copia e cola" className="field mt-5 truncate !text-[15px]" onFocus={(event) => event.target.select()} />
        <button className="btn btn-ink mt-3 w-full sm:w-auto" onClick={() => void copy()}>
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          <span aria-live="polite">{copied ? 'Código copiado' : 'Copiar código Pix'}</span>
        </button>
        <p className="mt-5 text-[15px] text-soft">
          O banco não aceitou? <button className="font-medium text-ink underline underline-offset-4" onClick={onFresh}>Gerar outro código</button>
        </p>
      </div>
    </div>
  )
}

function Done({ avulso }: { avulso: boolean }) {
  const { usage, balance } = useStudio()
  return (
    <section role="status" className="mx-auto max-w-[560px] py-14 text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-ink text-sheet"><Check className="size-8" aria-hidden="true" /></span>
      <h1 className="title mt-7 text-[clamp(2.1rem,3.6vw,3rem)]">Pagamento confirmado</h1>
      <p className="mt-4 text-lg leading-relaxed text-soft">
        {avulso ? `Seu saldo agora é de ${credits(balance ?? 0)}.` : usage.planUntil ? `Plano ${usage.planName} ativo até ${longDate(usage.planUntil)}.` : 'Seu plano já está ativo.'}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/app/render" className="btn btn-ink">Criar um render</Link>
        <Link to="/app/configuracoes/plano" className="btn btn-line">Ver meu plano</Link>
      </div>
    </section>
  )
}
