import { createHmac, timingSafeEqual } from 'node:crypto'
import { HttpError, must, type Admin } from './_lib.js'

const HOST = 'https://api.syncpayments.com.br/api/partner'
const UNAVAILABLE = 'O pagamento está indisponível agora. Nada foi cobrado. Tente de novo em alguns minutos.'

/** A Sync Pay recusou ou não respondeu. O detalhe vai para o painel adm e nunca inclui as credenciais. */
export class Refused extends Error {
  status: number
  fields: string[]
  constructor(status: number, detail: string, fields: string[] = []) {
    super(`${status} ${detail}`.slice(0, 200))
    this.status = status
    this.fields = fields
  }
}

async function send(path: string, init: RequestInit) {
  const response = await fetch(HOST + path, {
    ...init,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init.headers },
    signal: AbortSignal.timeout(25_000),
  }).catch(() => { throw new Refused(0, 'Sem resposta da Sync Pay') })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Refused(response.status, String(body?.action ?? body?.message ?? body?.error ?? 'sem detalhe'), Object.keys(body?.errors ?? {}))
  return body
}

// O token vale uma hora; pedir um a cada chamada faz a Sync Pay bloquear por excesso.
let token: { value: string; until: number } | null = null

async function authorize() {
  if (token && Date.now() < token.until) return token.value
  const { SYNCPAY_CLIENT_ID: id, SYNCPAY_CLIENT_SECRET: secret } = process.env
  if (!id || !secret) throw new Refused(0, 'Faltam SYNCPAY_CLIENT_ID e SYNCPAY_CLIENT_SECRET na Vercel')
  const body = await send('/v1/auth-token', { method: 'POST', body: JSON.stringify({ client_id: id.trim(), client_secret: secret.trim() }) })
  token = { value: body.access_token, until: Date.now() + (body.expires_in - 60) * 1000 }
  return token.value
}

export async function syncPay(path: string, method = 'GET', payload?: object) {
  const attempt = async () => send(path, {
    method,
    headers: { Authorization: `Bearer ${await authorize()}` },
    body: payload && JSON.stringify(payload),
  })
  try {
    return await attempt()
  } catch (error) {
    // Um 401 é recusado antes de qualquer cobrança, então repetir uma vez é seguro.
    if (!(error instanceof Refused) || error.status !== 401 || !token) throw error
    token = null
    return attempt()
  }
}

export interface Payer { name: string; email: string; document: string }

/** Código Pix do pedido: o que já existe ou um novo. */
export async function pixCode(db: Admin, order: string, user: string, payer: Payer, fresh: boolean): Promise<string> {
  const open = must(await db.rpc('open_payment', { p_order: order, p_user: user, p_new: fresh })) as
    { state: string; code: string; id: string; cents: number; number: number; plan: string }
  if (open.state === 'pronto') return open.code
  if (open.state === 'aguarde') throw new HttpError(409, 'Seu código está sendo gerado. Aguarde um minuto e tente de novo.')
  if (open.state === 'limite') throw new HttpError(429, 'Você já gerou vários códigos. Espere uma hora para gerar outro.')
  if (open.state !== 'novo') throw new HttpError(409, 'Este pedido já não está em aberto.')

  try {
    const charge = await syncPay('/v1/cash-in', 'POST', {
      amount: open.cents / 100,
      description: `RenderAI, plano ${open.plan}, pedido ${open.number}`,
      client: payer,
    })
    if (!charge?.pix_code || !charge.identifier) throw new Refused(200, 'Resposta sem o código Pix')
    must(await db.from('payments').update({ identifier: charge.identifier, pix_code: charge.pix_code, status: 'pending' }).eq('id', open.id).select('id'))
    return charge.pix_code
  } catch (error) {
    await db.from('payments').update({ status: 'failed' }).eq('id', open.id)
    if (!(error instanceof Refused)) throw error
    if (error.fields.includes('client.document')) throw new HttpError(400, 'Este CPF ou CNPJ não foi aceito. Confira os números.')
    await db.from('logs').insert({ type: 'pedido', user_id: user, detail: `Sync Pay recusou o pedido ${open.number}: ${error.message}` })
    throw new HttpError(502, UNAVAILABLE)
  }
}

interface Transaction { reference_id?: unknown; status?: unknown; amount?: unknown; currency?: unknown }

export async function settle(db: Admin, transaction: Transaction | undefined) {
  const { reference_id: id, status, amount, currency } = transaction ?? {}
  if (typeof id !== 'string' || typeof status !== 'string') return 'ignorado'
  const cents = currency === 'BRL' && Number.isFinite(Number(amount)) ? Math.round(Number(amount) * 100) : null
  return must(await db.rpc('settle_payment', { p_identifier: id, p_status: status, p_cents: cents })) as string
}

/** Contingência: pergunta à Sync Pay quando o aviso demora. O banco controla quando isso pode acontecer. */
export async function recheck(db: Admin, order: string) {
  const identifier = must(await db.rpc('claim_check', { p_order: order }))
  if (!identifier) return
  try {
    const { data } = await syncPay(`/v2/transactions/${encodeURIComponent(identifier)}`)
    if (data?.transaction?.status !== 'pending') await settle(db, data?.transaction)
  } catch (error) {
    if (!(error instanceof Refused)) throw error
    console.error('Consulta Sync Pay', error.message)
  }
}

/** Confere o cabeçalho `t=<unix>,v1=<hex>` sobre o corpo exatamente como chegou. */
export function signed(raw: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(',').map((part) => part.trim().split('=')))
  if (!parts.t || !(Math.abs(Date.now() / 1000 - Number(parts.t)) <= 300)) return false
  const expected = createHmac('sha256', secret).update(`${parts.t}.${raw}`).digest()
  const received = Buffer.from(String(parts.v1 ?? ''), 'hex')
  return received.length === expected.length && timingSafeEqual(received, expected)
}

/** Endereço público que recebe os avisos. Muda junto com o domínio do site. */
export const webhookUrl = () => {
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL
  return domain ? `https://${domain}/api/syncpay` : null
}

/** Cadastra na Sync Pay o endereço que recebe os avisos e troca o segredo guardado. */
export async function connectWebhook(db: Admin) {
  const url = webhookUrl()
  if (!url) throw new HttpError(400, 'Os avisos só podem ser ligados no site publicado.')
  const old = must(await db.from('payment_webhook').select('webhook_id'))
  const hook = await syncPay('/v1/webhooks', 'POST', {
    title: 'RenderAI', url, event: 'transaction', trigger_all_products: true,
  })
  if (!hook?.token) throw new Refused(200, 'Resposta sem o segredo do aviso')
  must(await db.from('payment_webhook').delete().eq('one', true).select('one'))
  must(await db.from('payment_webhook').insert({ webhook_id: hook.id, secret: hook.token }).select('one'))
  for (const { webhook_id: id } of old) {
    await syncPay(`/v1/webhooks/${id}`, 'DELETE').catch((error: Error) => console.error('Aviso antigo', error.message))
  }
}
