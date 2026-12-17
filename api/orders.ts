import { HttpError, UUID, admin, handle, must, requireUser, text } from './_lib.js'

// Registra o pedido de um plano. Só a confirmação do pagamento ativa o plano.
export const POST = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const body = await request.json().catch(() => null)
    const id = must(await db.rpc('create_order', { p_user: user.id, p_plan: text(body?.plan, 40) }))
    if (!id) throw new HttpError(404, 'Este plano não está à venda.')
    return { id }
  })

export const DELETE = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const id = (await request.json().catch(() => null))?.id
    if (typeof id !== 'string' || !UUID.test(id)) throw new HttpError(400, 'Escolha um pedido.')
    const mine = must(await db.from('orders').select('id').eq('id', id).eq('user_id', user.id))
    const done = mine.length > 0 && must(await db.rpc('settle_order', { p_order: id, p_status: 'cancelado', p_actor: user.id }))
    if (!done) throw new HttpError(409, 'Este pedido já não está em aberto.')
    return { done }
  })
