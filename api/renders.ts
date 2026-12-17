import { BUCKET, HttpError, admin, handle, printPath, requireUser, resultPath, thumbPath } from './_lib.js'

const HOUR = 3600
const PAGE = 200

export const GET = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const before = new URL(request.url, 'http://localhost').searchParams.get('before')
    let query = db.from('renders')
      .select('id, name, light, notes, extras, kind, aspect_ratio, status, format, favorite, project_id, created_at')
      .eq('user_id', user.id).neq('status', 'failed')
    if (before) {
      if (Number.isNaN(Date.parse(before))) throw new HttpError(400, 'Página inválida.')
      query = query.lt('created_at', before)
    }
    const month = new Date()
    month.setUTCDate(1)
    month.setUTCHours(0, 0, 0, 0)
    const count = () => db.from('renders').select('id', { count: 'exact', head: true }).eq('user_id', user.id)
    const [credits, renders, kept, recent, refunded] = await Promise.all([
      db.from('credits').select('*').eq('user_id', user.id).maybeSingle(),
      query.order('created_at', { ascending: false }).limit(PAGE),
      count().neq('status', 'failed'),
      count().neq('status', 'failed').neq('kind', 'video').gte('created_at', month.toISOString()),
      count().eq('status', 'failed'),
    ])
    if (credits.error) throw credits.error
    // Plano vencido volta a ser o Grátis; os créditos que sobraram continuam na conta.
    const account = credits.data
    const until: string | null = account?.plan_until ?? null
    const paid = !!until && Date.parse(until) > Date.now()
    const plan = paid ? await db.from('plans').select('name').eq('id', account.plan).maybeSingle() : null
    if (renders.error) throw renders.error
    for (const { error } of [kept, recent, refunded]) if (error) throw error

    const urls = new Map<string, string>()
    const paths = renders.data.flatMap((r) => [
      printPath(user.id, r.id),
      ...(r.status === 'done' ? [resultPath(user.id, r.id), thumbPath(user.id, r.id)] : []),
    ])
    if (paths.length) {
      const signed = await db.storage.from(BUCKET).createSignedUrls(paths, HOUR)
      if (signed.error) throw signed.error
      // Arquivo inexistente (miniatura de render antigo) volta sem endereço.
      for (const item of signed.data) if (item.path && item.signedUrl && !item.error) urls.set(item.path, item.signedUrl)
    }

    return {
      balance: account?.balance ?? 0,
      usage: {
        plan: paid ? account.plan : 'gratis',
        planName: plan?.data?.name ?? 'Grátis',
        planUntil: paid ? until : null,
        unlimited: paid && account.unlimited === true,
        admin: account?.admin === true,
        used: account?.used ?? kept.count ?? 0,
        month: recent.count ?? 0,
        refunded: refunded.count ?? 0,
      },
      more: renders.data.length === PAGE,
      renders: renders.data.map((r) => ({
        id: r.id,
        name: r.name,
        light: r.light,
        notes: r.notes,
        extras: r.extras,
        kind: r.kind,
        aspect: r.aspect_ratio,
        status: r.status,
        format: r.format,
        favorite: r.favorite,
        projectId: r.project_id,
        createdAt: r.created_at,
        print: urls.get(printPath(user.id, r.id)) ?? null,
        result: urls.get(resultPath(user.id, r.id)) ?? null,
        thumb: urls.get(thumbPath(user.id, r.id)) ?? null,
      })),
    }
  })

export const DELETE = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const body = await request.json().catch(() => null)
    const ids: string[] = Array.isArray(body?.ids) ? body.ids.filter((id: unknown) => typeof id === 'string').slice(0, PAGE) : []
    if (!ids.length) throw new HttpError(400, 'Escolha o que excluir.')
    // Um render em andamento fica: apagar agora perderia o crédito.
    const { data, error } = await db.from('renders').delete()
      .in('id', ids).eq('user_id', user.id).neq('status', 'processing').select('id')
    if (error) throw error
    if (data.length) {
      const removed = await db.storage.from(BUCKET)
        .remove(data.flatMap(({ id }) => [printPath(user.id, id), resultPath(user.id, id), thumbPath(user.id, id)]))
      if (removed.error) console.error('Arquivos órfãos', removed.error)
    }
    return { deleted: data.map(({ id }) => id) }
  })
