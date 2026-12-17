import { HttpError, admin, handle, must } from './_lib.js'
import { settle, signed } from './_syncpay.js'

// Avisos de pagamento da Sync Pay. Um erro 5xx faz ela tentar de novo, até 3 vezes.
export const POST = (request: Request) =>
  handle(async () => {
    const raw = await request.text()
    const db = admin()
    const [hook] = must(await db.from('payment_webhook').select('secret'))
    if (!hook) throw new HttpError(503, 'Avisos ainda não ligados.')
    if (!signed(raw, request.headers.get('x-syncpay-signature') ?? '', hook.secret)) throw new HttpError(401, 'Assinatura inválida.')
    const body = JSON.parse(raw)
    if (body.test || !String(body.event).startsWith('transaction.')) return { ok: true }
    return { ok: true, result: await settle(db, body.transaction) }
  })
