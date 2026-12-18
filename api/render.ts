import {
  ASPECTS, BUCKET, HttpError, admin, buildEditPrompt, buildPrompt, cleanExtras, handle, imageFormat, isLight,
  makeJpeg, makeThumb, printPath, refusal, requireUser, resultPath, text, thumbPath, UUID, videoApi, type Admin,
} from './_lib.js'
import { fillVoid, matchColors } from './_color.js'

const STALE_MS = 20 * 60 * 1000
const MAX_BASE64 = 4_000_000

// A imagem de partida vem no pedido ou de um render que a pessoa já tem.
async function readSource(db: Admin, userId: string, source: string, edit: boolean) {
  const { data, error } = await db.from('renders').select('aspect_ratio, light, project_id, name')
    .eq('id', source).eq('user_id', userId).eq('status', 'done').neq('kind', 'video').maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Render não encontrado.')
  const file = await db.storage.from(BUCKET).download((edit ? resultPath : printPath)(userId, source))
  if (file.error) throw file.error
  const bytes = Buffer.from(await file.data.arrayBuffer())
  return { ...data, bytes: edit ? await makeJpeg(bytes) : bytes }
}

// Devolve ao render as cores do print. Com um pedido escrito não age, porque ele pode trocar uma cor.
async function keepColors(db: Admin, userId: string, render: { id: string; kind: string; light: string; notes: string | null; extras: string[] | null }, bytes: Buffer) {
  if (render.kind === 'edit' || render.notes) return null
  try {
    const print = await db.storage.from(BUCKET).download(printPath(userId, render.id))
    if (print.error) throw print.error
    const daylight = render.light === 'dia' || render.light === 'nublado'
    const strength = daylight ? 0.85 : 0.5
    return await matchColors(
      Buffer.from(await print.data.arrayBuffer()), bytes, render.extras?.length ? Math.min(strength, 0.5) : strength, !daylight,
    )
  } catch (failure) {
    console.error('Cores', failure)
    return null
  }
}

export const POST = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const body = await request.json().catch(() => null)
    const notes = text(body?.notes, 600)
    const edit = body?.mode === 'edit'
    const extras = edit ? [] : cleanExtras(body?.extras)
    let { image, light, aspect, projectId } = body ?? {}
    let name = text(body?.name, 120)
    let bytes: Buffer

    if (typeof body?.source === 'string' && UUID.test(body.source)) {
      if (edit && !notes) throw new HttpError(400, 'Descreva o ajuste que você quer.')
      const source = await readSource(db, user.id, body.source, edit)
      bytes = source.bytes
      image = bytes.toString('base64')
      aspect = source.aspect_ratio
      projectId = source.project_id
      name = source.name ?? ''
      if (edit) light = source.light
    } else {
      if (edit) throw new HttpError(400, 'Escolha o render que você quer ajustar.')
      if (typeof image !== 'string' || !image || image.length > MAX_BASE64) {
        throw new HttpError(400, 'Não conseguimos ler a imagem. Envie outra.')
      }
      bytes = Buffer.from(image, 'base64')
      if (imageFormat(bytes) !== 'jpeg') throw new HttpError(400, 'Formato de imagem inválido.')
    }
    if (!isLight(light) || !ASPECTS.includes(aspect)) throw new HttpError(400, 'Opções inválidas.')

    const { data: id, error } = await db.rpc('start_render', {
      p_user: user.id, p_light: light, p_notes: notes || null, p_aspect: aspect, p_name: name || null,
      p_project: typeof projectId === 'string' && UUID.test(projectId) ? projectId : null,
      p_kind: edit ? 'edit' : 'render', p_extras: extras,
    })
    if (error) throw error
    if (!id) {
      const account = await db.from('credits').select('*').eq('user_id', user.id).maybeSingle()
      if (account.data?.blocked) throw new HttpError(403, 'Sua conta está bloqueada para novos renders.')
      throw new HttpError(402, 'Seus créditos acabaram.')
    }

    let reason = 'Falha interna ao iniciar.'
    try {
      const sent = edit ? image : (await fillVoid(bytes)).toString('base64')
      const response = await videoApi('/v1/images', {
        method: 'POST',
        body: JSON.stringify({
          prompt: edit ? buildEditPrompt(notes) : buildPrompt(light, notes, extras),
          aspect_ratio: aspect,
          images: [{ mime_type: 'image/jpeg', data_base64: sent, filename: 'print.jpg' }],
        }),
      })
      const job = await response.json().catch(() => ({}))
      if (!response.ok || !job.id) {
        console.error('VideoAPI', response.status, job)
        reason = `Gerador recusou: ${refusal(response.status, job)}`
        // O limite diário também chega como 429, mas esperar alguns segundos não resolve.
        throw response.status === 429 && job.code !== 'daily_limit'
          ? new HttpError(429, 'O gerador está ocupado. Vamos tentar de novo em instantes.')
          : new HttpError(502, 'O gerador está indisponível. Seus créditos foram devolvidos.')
      }
      const updated = await db.from('renders').update({ job_id: job.id }).eq('id', id)
      if (updated.error) throw updated.error
      const saved = await db.storage.from(BUCKET)
        .upload(printPath(user.id, id), bytes, { contentType: 'image/jpeg' })
      if (saved.error) throw saved.error
    } catch (failure) {
      await db.rpc('fail_render', { p_render: id, p_error: reason })
      // Fila cheia não é falha: a página tenta de novo, então a tentativa não fica no histórico.
      if (failure instanceof HttpError && failure.status === 429) await db.from('renders').delete().eq('id', id)
      throw failure
    }
    return { id }
  })

export const GET = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const id = new URL(request.url, 'http://localhost').searchParams.get('id') ?? ''
    if (!UUID.test(id)) throw new HttpError(404, 'Render não encontrado.')

    const { data: render, error } = await db.from('renders')
      .select('*').eq('id', id).eq('user_id', user.id).maybeSingle()
    if (error) throw error
    if (!render) throw new HttpError(404, 'Render não encontrado.')
    if (render.status !== 'processing') return { status: render.status, error: render.error }

    const fail = async (message: string) => {
      const { error: failure } = await db.rpc('fail_render', { p_render: id, p_error: message })
      if (failure) throw failure
      return { status: 'failed', error: message }
    }

    const wait = () =>
      Date.now() - Date.parse(render.created_at) > STALE_MS
        ? fail('O render demorou demais. Seus créditos foram devolvidos.')
        : { status: 'processing' }
    if (!render.job_id) return wait()

    const video = render.kind === 'video'
    const jobPath = `/v1/${video ? 'videos' : 'images'}/${render.job_id}`
    const response = await videoApi(jobPath)
    if (!response.ok) return wait()
    const job = await response.json()
    if (job.status === 'failed') {
      if (!video) return fail('Não conseguimos gerar esta cena. Seus créditos foram devolvidos.')
      // O gerador de vídeo cai de vez em quando; o site refaz o pedido sozinho.
      console.error('VideoAPI vídeo', job.error)
      const failed = await fail('O gerador não conseguiu fazer este vídeo agora. Tente de novo em alguns minutos.')
      const why = String(job.error ?? '')
      return { ...failed, again: /as described/i.test(why) ? 'simple' : /unavailable|few minutes/i.test(why) ? 'same' : undefined }
    }
    if (job.status !== 'done') return wait()

    const file = await videoApi(`${jobPath}/download`)
    if (!file.ok) return wait()
    const original = Buffer.from(await file.arrayBuffer())
    const bucket = db.storage.from(BUCKET)
    const finish = async (format: string | null) => {
      const updated = await db.from('renders').update({ status: 'done', format }).eq('id', id)
      if (updated.error) throw updated.error
      return { status: 'done' }
    }
    if (video) {
      if (original.subarray(4, 8).toString('latin1') !== 'ftyp') return wait()
      const saved = await bucket.upload(resultPath(user.id, id), original, { contentType: 'video/mp4', upsert: true })
      if (saved.error) throw saved.error
      return finish('mp4')
    }
    if (!imageFormat(original)) return wait()
    const bytes = await keepColors(db, user.id, render, original) ?? original
    const format = imageFormat(bytes)
    const [saved, thumb] = await Promise.all([
      bucket.upload(resultPath(user.id, id), bytes, { contentType: `image/${format}`, upsert: true }),
      makeThumb(bytes).then((small) => bucket.upload(thumbPath(user.id, id), small, { contentType: 'image/webp', upsert: true })),
    ])
    if (saved.error) throw saved.error
    if (thumb.error) console.error('Miniatura', thumb.error)
    return finish(format)
  })
