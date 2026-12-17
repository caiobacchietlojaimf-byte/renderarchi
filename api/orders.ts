import { isDocument } from './_document.js'
import { HttpError, UUID, admin, handle, must, requireUser, text } from './_lib.js'
import { pixCode, recheck } from './_syncpay.js'

const orderId = (value: unknown) => {
  if (typeof value !== 'string' || !UUID.test(value)) throw new HttpError(400, 'Escolha um pedido.')
  return value
}

// Situação do pedido e o código Pix em aberto. A tela de pagamento pergunta de tempos em tempos.
export const GET = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const id = orderId(new URL(request.url, 'http://localhost').searchParams.get('id'))
    const read = async () => must(await db.from('orders').select('status').eq('id', id).eq('user_id', user.id))[0]?.status
    let status = await read()
    if (!status) throw new HttpError(404, 'Pedido não encontrado.')
    if (status === 'pendente') {
      await recheck(db, id)
      status = await read()
    }
    const [open] = status === 'pendente'
      ? must(await db.from('payments').select('pix_code').eq('order_id', id).eq('status', 'pending').order('created_at', { ascending: false }).limit(1))
      : []
    return { status, code: open?.pix_code ?? null }
  })

// Registra o pedido de um plano e gera o Pix. Só a confirmação do pagamento ativa o plano.
export const POST = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const body = await request.json().catch(() => null)
    const name = text(body?.name, 80)
    const document = text(body?.document, 20).replace(/\D/g, '')
    if (!name) throw new HttpError(400, 'Informe seu nome.')
    if (!isDocument(document)) throw new HttpError(400, 'Confira o CPF ou CNPJ.')
    const id = must(await db.rpc('create_order', { p_user: user.id, p_plan: text(body?.plan, 40) }))
    if (!id) throw new HttpError(404, 'Este item não está à venda para a sua conta. Créditos avulsos pedem um plano ativo com limite.')
    // O documento vai só para a Sync Pay; não é guardado aqui.
    return { id, code: await pixCode(db, id, user.id, { name, email: user.email ?? '', document }, body.fresh === true) }
  })

export const DELETE = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const id = orderId((await request.json().catch(() => null))?.id)
    const mine = must(await db.from('orders').select('id').eq('id', id).eq('user_id', user.id))
    const done = mine.length > 0 && must(await db.rpc('settle_order', { p_order: id, p_status: 'cancelado', p_actor: user.id }))
    if (!done) throw new HttpError(409, 'Este pedido já não está em aberto.')
    return { done }
  })
