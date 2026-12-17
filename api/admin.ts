import { HttpError, UUID, admin, handle, must, refusal, requireUser, text, videoApi, type Admin } from './_lib.js'
import { Refused, connectWebhook, syncPay, webhookUrl } from './_syncpay.js'

const PAGE = 50
const MAX_ADJUST = 100_000
// O banco guarda o saldo em imagens; as pessoas veem créditos.
const CREDITS = 10

async function requireAdmin(request: Request, db: Admin) {
  const user = await requireUser(request, db)
  const { data, error } = await db.from('credits').select('admin').eq('user_id', user.id).maybeSingle()
  if (error) throw error
  if (data?.admin !== true) throw new HttpError(403, 'Esta área é só para administradores.')
  return user.id
}

async function log(db: Admin, type: string, actor: string, detail: string, user: string | null = null) {
  const { error } = await db.from('logs').insert({ type, user_id: user, actor_id: actor, detail })
  if (error) console.error('Log', error)
}

export const GET = (request: Request) =>
  handle(async () => {
    const db = admin()
    await requireAdmin(request, db)
    const params = new URL(request.url, 'http://localhost').searchParams
    const area = params.get('area')
    if (area === 'gerador') {
      // Sai do mesmo servidor que gera os renders, então mostra o que ele encontra.
      const response = await videoApi('/v1/key')
      const body = await response.json().catch(() => null)
      return { ok: response.ok, detail: response.ok ? String(body?.status ?? '') : refusal(response.status, body) }
    }
    if (area === 'pagamento') {
      try {
        const [hook] = must(await db.from('payment_webhook').select('webhook_id'))
        const list = await syncPay('/v1/webhooks?per_page=100')
        return { ok: true, detail: '', webhook: !!hook && list.data.some((item: { id: number; url: string }) => item.id === hook.webhook_id && item.url === webhookUrl()) }
      } catch (error) {
        if (error instanceof Refused) return { ok: false, detail: error.message }
        throw error
      }
    }
    if (area === 'dashboard') {
      const days = Number(params.get('dias'))
      return must(await db.rpc('admin_dashboard', { p_days: [7, 30, 90].includes(days) ? days : 30 }))
    }
    if (area === 'planos') return { items: must(await db.rpc('admin_plans')) }

    const page = Math.max(1, Math.trunc(Number(params.get('pagina'))) || 1)
    const filter = text(params.get('filtro'), 20)
    // Pede um a mais para saber se existe outra página.
    const range = { p_search: text(params.get('busca'), 100), p_offset: (page - 1) * PAGE, p_limit: PAGE + 1 }
    const result = area === 'pedidos' ? await db.rpc('admin_orders', { p_status: filter, ...range })
      : area === 'usuarios' ? await db.rpc('admin_users', { p_filter: filter, ...range })
        : area === 'log' ? await db.rpc('admin_logs', { p_type: filter, ...range })
          : null
    if (!result) throw new HttpError(404, 'Área não encontrada.')
    const items = must(result) as unknown[]
    return { items: items.slice(0, PAGE), more: items.length > PAGE }
  })

async function savePlan(db: Admin, actor: string, plan: Record<string, unknown> | undefined) {
  const id = text(plan?.id, 40)
  const name = text(plan?.name, 40)
  const { cents, images } = plan ?? {}
  const active = plan?.active === true
  const kind = plan?.kind === 'avulso' ? 'avulso' : 'plano'
  const highlight = kind === 'plano' && plan?.highlight === true
  if (!name) throw new HttpError(400, 'Dê um nome.')
  if (typeof cents !== 'number' || !Number.isInteger(cents) || cents < 100 || cents > 10_000_000) {
    throw new HttpError(400, 'Informe um preço a partir de R$ 1,00.')
  }
  if ((images !== null || kind === 'avulso') && (typeof images !== 'number' || !Number.isInteger(images) || images < 1 || images > 100_000)) {
    throw new HttpError(400, 'Informe os créditos em múltiplos de 10.')
  }
  const row = { name, price_cents: cents, images, active, highlight }
  let key = id
  if (id) {
    const saved = must(await db.from('plans').update(row).eq('id', id).eq('kind', kind).select('id'))
    if (!saved.length) throw new HttpError(404, 'Plano não encontrado.')
  } else {
    const all = must(await db.from('plans').select('id, sort'))
    const base = name.normalize('NFD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').slice(0, 30) || 'plano'
    key = base
    for (let n = 2; key === 'gratis' || all.some((item) => item.id === key); n++) key = `${base}-${n}`
    must(await db.from('plans').insert({ id: key, ...row, kind, sort: Math.max(0, ...all.map((item) => item.sort)) + 1 }).select('id'))
  }
  // Só um plano fica em destaque.
  if (highlight) must(await db.from('plans').update({ highlight: false }).neq('id', key).select('id'))
  const price = (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  await log(db, 'plano', actor, `${id ? 'Alterou' : 'Criou'} ${name}: ${price}, ${images === null ? 'sem limite' : `${(images as number) * CREDITS} créditos`}${active ? '' : ', fora da venda'}`)
  return { id: key }
}

export const POST = (request: Request) =>
  handle(async () => {
    const db = admin()
    const actor = await requireAdmin(request, db)
    const body = await request.json().catch(() => null)
    if (body?.action === 'plano') return savePlan(db, actor, body.plan)

    if (body?.action === 'avisos') {
      await connectWebhook(db).catch((error) => {
        throw error instanceof Refused ? new HttpError(502, `A Sync Pay recusou: ${error.message}`) : error
      })
      await log(db, 'pedido', actor, 'Ligou os avisos de pagamento da Sync Pay')
      return { done: true }
    }

    const id = body?.id
    if (typeof id !== 'string' || !UUID.test(id)) throw new HttpError(400, 'Escolha um item da lista.')

    if (body.action === 'pedido') {
      if (!['pago', 'cancelado', 'reembolsado'].includes(body.status)) throw new HttpError(400, 'Situação inválida.')
      const done = must(await db.rpc('settle_order', { p_order: id, p_status: body.status, p_actor: actor }))
      if (!done) throw new HttpError(409, 'Este pedido já mudou de situação. Atualize a lista.')
      return { done }
    }
    if (body.action === 'cortesia') {
      const done = must(await db.rpc('gift_plan', { p_user: id, p_plan: text(body.plan, 40), p_actor: actor }))
      if (!done) throw new HttpError(404, 'Conta ou plano não encontrado.')
      return { done }
    }
    if (body.action === 'bloqueio') {
      if (id === actor) throw new HttpError(400, 'Você não pode bloquear a própria conta.')
      const blocked = body.blocked === true
      const saved = must(await db.from('credits').update({ blocked }).eq('user_id', id).select('user_id'))
      if (!saved.length) throw new HttpError(404, 'Conta não encontrada.')
      await log(db, 'bloqueio', actor, blocked ? 'Conta bloqueada' : 'Conta desbloqueada', id)
      return { done: true }
    }
    if (body.action === 'creditos') {
      const { amount } = body
      if (!Number.isInteger(amount) || amount === 0 || amount % CREDITS || Math.abs(amount) > MAX_ADJUST) {
        throw new HttpError(400, 'Informe os créditos em múltiplos de 10, até 100.000.')
      }
      const balance = must(await db.rpc('adjust_credits', { p_user: id, p_amount: amount / CREDITS }))
      if (balance === null) throw new HttpError(404, 'Conta não encontrada.')
      await log(db, 'credito', actor, `${amount > 0 ? '+' : ''}${amount} créditos, saldo ${balance * CREDITS}`, id)
      return { balance: balance * CREDITS }
    }
    throw new HttpError(400, 'Ação inválida.')
  })
