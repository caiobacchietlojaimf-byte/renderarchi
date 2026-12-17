import { ASPECTS, BUCKET, HttpError, UUID, admin, handle, imageFormat, printPath, refusal, requireUser, text, videoApi, type Admin } from './_lib.js'
import { buildVideoPrompt } from './_video.js'

const PLAN = 'max'
const TYPES: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' }
const MAX_BYTES = 50 * 1024 * 1024
const MAX_POSTER = 2_000_000
const UPLOADED = /^refs\/[\w-]+\/[\w-]+\.(mp4|webm|mov)$/
// A chave da VideoAPI aceita dois pedidos por vez e um vídeo leva minutos:
// um de cada vez no site inteiro deixa sempre uma vaga para as imagens.
const SLOT_MS = 10 * 60 * 1000

async function requirePlan(db: Admin, user: string) {
  const { data, error } = await db.from('credits').select('plan, plan_until, blocked').eq('user_id', user).maybeSingle()
  if (error) throw error
  if (data?.blocked) throw new HttpError(403, 'Sua conta está bloqueada para novos renders.')
  if (data?.plan !== PLAN || !data.plan_until || Date.parse(data.plan_until) <= Date.now()) {
    throw new HttpError(403, 'O vídeo realista faz parte do plano Max.')
  }
}

const unavailable = () => new HttpError(502, 'O gerador de vídeo está indisponível. Tente de novo em alguns minutos.')

// O vídeo vai do navegador direto para o gerador: a função da Vercel aceita no máximo 4,5 MB.
async function reserveUpload(body: { type?: unknown; size?: unknown }) {
  const type = typeof body.type === 'string' && Object.hasOwn(TYPES, body.type) ? body.type : null
  if (!type) throw new HttpError(400, 'Envie um vídeo MP4, MOV ou WEBM.')
  if (typeof body.size !== 'number' || !Number.isInteger(body.size) || body.size < 1 || body.size > MAX_BYTES) {
    throw new HttpError(400, 'O vídeo pode ter até 50 MB.')
  }
  const response = await videoApi('/v1/uploads', {
    method: 'POST', body: JSON.stringify({ filename: `cena.${type}`, mime_type: TYPES[type], size: body.size }),
  })
  const reserved = await response.json().catch(() => ({}))
  if (!response.ok || !reserved.path || !reserved.upload?.url) {
    console.error('VideoAPI envio', refusal(response.status, reserved))
    throw unavailable()
  }
  return { path: reserved.path, url: reserved.upload.url, headers: reserved.upload.headers ?? {} }
}

export const POST = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    await requirePlan(db, user.id)
    const body = (await request.json().catch(() => null)) ?? {}
    if (body.action === 'envio') return reserveUpload(body)

    const { path, aspect, seconds, poster, projectId } = body
    const notes = text(body.notes, 600)
    if (typeof path !== 'string' || !UPLOADED.test(path) || !ASPECTS.includes(aspect) || ![5, 10].includes(seconds)) {
      throw new HttpError(400, 'Não conseguimos ler o vídeo. Envie de novo.')
    }
    const cover = typeof poster === 'string' && poster.length <= MAX_POSTER ? Buffer.from(poster, 'base64') : null
    if (!cover || imageFormat(cover) !== 'jpeg') throw new HttpError(400, 'Não conseguimos ler o vídeo. Envie de novo.')

    const busy = await db.from('renders').select('id', { count: 'exact', head: true })
      .eq('kind', 'video').eq('status', 'processing').gte('created_at', new Date(Date.now() - SLOT_MS).toISOString())
    if (busy.error) throw busy.error
    if (busy.count) throw new HttpError(429, 'Há outro vídeo sendo gerado. O seu começa em seguida.')

    const { data: id, error } = await db.rpc('start_render', {
      p_user: user.id, p_light: 'video', p_notes: notes || null, p_aspect: aspect, p_name: text(body.name, 120) || null,
      p_project: typeof projectId === 'string' && UUID.test(projectId) ? projectId : null, p_kind: 'video', p_extras: [],
    })
    if (error) throw error
    if (!id) throw new HttpError(402, 'Seus créditos acabaram.')

    let reason = 'Falha interna ao iniciar.'
    try {
      const response = await videoApi('/v1/videos', {
        method: 'POST',
        body: JSON.stringify({ prompt: buildVideoPrompt(notes), aspect_ratio: aspect, duration_seconds: seconds, video: { path } }),
      })
      const job = await response.json().catch(() => ({}))
      if (!response.ok || !job.id) {
        console.error('VideoAPI', response.status, job)
        reason = `Gerador recusou: ${refusal(response.status, job)}`
        throw response.status === 429 && job.code !== 'daily_limit'
          ? new HttpError(429, 'O gerador está ocupado. Vamos tentar de novo em instantes.')
          : unavailable()
      }
      const updated = await db.from('renders').update({ job_id: job.id }).eq('id', id)
      if (updated.error) throw updated.error
      const saved = await db.storage.from(BUCKET).upload(printPath(user.id, id), cover, { contentType: 'image/jpeg' })
      // Sem a capa o vídeo ainda vale.
      if (saved.error) console.error('Capa do vídeo', saved.error)
    } catch (failure) {
      await db.rpc('fail_render', { p_render: id, p_error: reason })
      if (failure instanceof HttpError && failure.status === 429) await db.from('renders').delete().eq('id', id)
      throw failure
    }
    return { id }
  })
