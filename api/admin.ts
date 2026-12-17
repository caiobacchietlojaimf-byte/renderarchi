import { HttpError, admin, handle, requireUser, type Admin } from './_lib.js'

const PAGE = 200
const MAX_ADJUST = 10_000

async function requireAdmin(request: Request, db: Admin) {
  const user = await requireUser(request, db)
  const { data, error } = await db.from('credits').select('*').eq('user_id', user.id).maybeSingle()
  if (error) throw error
  if (data?.admin !== true) throw new HttpError(403, 'Esta área é só para administradores.')
}

export const GET = (request: Request) =>
  handle(async () => {
    const db = admin()
    await requireAdmin(request, db)
    const page = Math.max(1, Math.trunc(Number(new URL(request.url, 'http://localhost').searchParams.get('page'))) || 1)
    const month = new Date()
    month.setUTCDate(1)
    month.setUTCHours(0, 0, 0, 0)
    const count = () => db.from('renders').select('id', { count: 'exact', head: true })

    const [users, done, recent, failed, running] = await Promise.all([
      db.auth.admin.listUsers({ page, perPage: PAGE }),
      count().eq('status', 'done'),
      count().eq('status', 'done').gte('created_at', month.toISOString()),
      count().eq('status', 'failed'),
      count().eq('status', 'processing'),
    ])
    for (const { error } of [users, done, recent, failed, running]) if (error) throw error

    const list = users.data.users
    const credits = list.length
      ? await db.from('credits').select('*').in('user_id', list.map((user) => user.id))
      : { data: [], error: null }
    if (credits.error) throw credits.error
    const byUser = new Map(credits.data.map((row) => [row.user_id, row]))

    return {
      totals: {
        users: Math.max('total' in users.data ? users.data.total : 0, list.length),
        done: done.count ?? 0,
        month: recent.count ?? 0,
        failed: failed.count ?? 0,
        running: running.count ?? 0,
      },
      more: list.length === PAGE,
      users: list.map((user) => {
        const row = byUser.get(user.id)
        return {
          id: user.id,
          email: user.email ?? '',
          name: String(user.user_metadata?.name ?? ''),
          confirmed: !!user.email_confirmed_at,
          createdAt: user.created_at,
          lastSeen: user.last_sign_in_at ?? null,
          balance: row?.balance ?? 0,
          used: row?.used ?? 0,
          plan: row?.plan ?? 'gratis',
          admin: row?.admin === true,
        }
      }),
    }
  })

export const POST = (request: Request) =>
  handle(async () => {
    const db = admin()
    await requireAdmin(request, db)
    const body = await request.json().catch(() => null)
    const { userId, amount } = body ?? {}
    if (typeof userId !== 'string' || !/^[0-9a-f-]{36}$/i.test(userId)) throw new HttpError(400, 'Escolha uma conta.')
    if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > MAX_ADJUST) {
      throw new HttpError(400, 'Informe um número inteiro de créditos, até 10.000.')
    }
    const { data, error } = await db.rpc('adjust_credits', { p_user: userId, p_amount: amount })
    if (error) throw error
    if (data === null) throw new HttpError(404, 'Conta não encontrada.')
    return { balance: data }
  })
