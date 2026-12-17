import { BUCKET, admin, handle, printPath, requireUser, resultPath } from './_lib.js'

const HOUR = 3600

export const GET = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const [credits, renders] = await Promise.all([
      db.from('credits').select('balance').eq('user_id', user.id).maybeSingle(),
      db.from('renders').select('id, light, aspect_ratio, status, format, created_at')
        .eq('user_id', user.id).neq('status', 'failed')
        .order('created_at', { ascending: false }).limit(24),
    ])
    if (credits.error) throw credits.error
    if (renders.error) throw renders.error

    const bucket = db.storage.from(BUCKET)
    const sign = async (path: string, download?: string) =>
      (await bucket.createSignedUrl(path, HOUR, download ? { download } : undefined)).data?.signedUrl ?? null

    return {
      balance: credits.data?.balance ?? 0,
      renders: await Promise.all(renders.data.map(async (r) => ({
        id: r.id,
        light: r.light,
        aspect: r.aspect_ratio,
        status: r.status,
        createdAt: r.created_at,
        print: await sign(printPath(user.id, r.id)),
        result: r.status === 'done' ? await sign(resultPath(user.id, r.id)) : null,
        download: r.status === 'done'
          ? await sign(resultPath(user.id, r.id), `renderai-${r.light}-${r.id.slice(0, 6)}.${r.format}`)
          : null,
      }))),
    }
  })
