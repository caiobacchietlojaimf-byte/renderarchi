import sharp from 'sharp'
import {
  ASPECTS, BUCKET, HttpError, UUID, admin, handle, imageFormat, printPath, refusal, requireUser, resultPath, text, videoApi, type Admin,
} from './_lib.js'
import { buildVideoPrompt, isMotion } from './_video.js'

const PLAN = 'max'
const MAX_BASE64 = 4_000_000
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

// O render guardado pode ser um PNG em 4K; o gerador de vídeo recebe até 4,5 MB.
const frame = (bytes: Buffer) =>
  sharp(bytes).resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer()

export const POST = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    await requirePlan(db, user.id)
    const body = (await request.json().catch(() => null)) ?? {}
    const notes = text(body.notes, 600)
    const { motion, seconds } = body
    if (!isMotion(motion) || ![5, 10].includes(seconds)) throw new HttpError(400, 'Opções inválidas.')
    let { aspect, projectId } = body
    let name = text(body.name, 120)
    let image: Buffer

    if (typeof body.source === 'string' && UUID.test(body.source)) {
      const { data, error } = await db.from('renders').select('aspect_ratio, project_id, name')
        .eq('id', body.source).eq('user_id', user.id).eq('status', 'done').neq('kind', 'video').maybeSingle()
      if (error) throw error
      if (!data) throw new HttpError(404, 'Render não encontrado.')
      const file = await db.storage.from(BUCKET).download(resultPath(user.id, body.source))
      if (file.error) throw file.error
      image = await frame(Buffer.from(await file.data.arrayBuffer()))
      aspect = data.aspect_ratio
      projectId = data.project_id
      name = data.name ?? ''
    } else {
      if (typeof body.image !== 'string' || !body.image || body.image.length > MAX_BASE64) {
        throw new HttpError(400, 'Não conseguimos ler a imagem. Envie outra.')
      }
      const sent = Buffer.from(body.image, 'base64')
      if (imageFormat(sent) !== 'jpeg' || !ASPECTS.includes(aspect)) throw new HttpError(400, 'Não conseguimos ler a imagem. Envie outra.')
      image = await frame(sent)
    }

    const busy = await db.from('renders').select('id', { count: 'exact', head: true })
      .eq('kind', 'video').eq('status', 'processing').gte('created_at', new Date(Date.now() - SLOT_MS).toISOString())
    if (busy.error) throw busy.error
    if (busy.count) throw new HttpError(429, 'Há outro vídeo sendo gerado. O seu começa em seguida.')

    const { data: id, error } = await db.rpc('start_render', {
      p_user: user.id, p_light: 'video', p_notes: notes || null, p_aspect: aspect, p_name: name || null,
      p_project: typeof projectId === 'string' && UUID.test(projectId) ? projectId : null, p_kind: 'video', p_extras: [],
    })
    if (error) throw error
    if (!id) throw new HttpError(402, 'Seus créditos acabaram.')

    let reason = 'Falha interna ao iniciar.'
    try {
      const response = await videoApi('/v1/videos', {
        method: 'POST',
        body: JSON.stringify({
          prompt: buildVideoPrompt(motion, notes, body.simple === true), aspect_ratio: aspect, duration_seconds: seconds,
          images: [{ mime_type: 'image/jpeg', data_base64: image.toString('base64'), filename: 'render.jpg' }],
        }),
      })
      const job = await response.json().catch(() => ({}))
      if (!response.ok || !job.id) {
        console.error('VideoAPI', response.status, job)
        reason = `Gerador recusou: ${refusal(response.status, job)}`
        throw response.status === 429 && job.code !== 'daily_limit'
          ? new HttpError(429, 'O gerador está ocupado. Vamos tentar de novo em instantes.')
          : new HttpError(502, 'O gerador de vídeo está indisponível. Tente de novo em alguns minutos.')
      }
      const updated = await db.from('renders').update({ job_id: job.id }).eq('id', id)
      if (updated.error) throw updated.error
      // A imagem de partida fica como capa do vídeo.
      const saved = await db.storage.from(BUCKET).upload(printPath(user.id, id), image, { contentType: 'image/jpeg' })
      if (saved.error) console.error('Capa do vídeo', saved.error)
    } catch (failure) {
      await db.rpc('fail_render', { p_render: id, p_error: reason })
      if (failure instanceof HttpError && failure.status === 429) await db.from('renders').delete().eq('id', id)
      throw failure
    }
    return { id }
  })
