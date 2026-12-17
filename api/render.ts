import {
  ASPECTS, BUCKET, HttpError, admin, buildPrompt, handle, imageFormat, isLight, printPath, requireUser, resultPath, videoApi,
} from './_lib.js'

const STALE_MS = 20 * 60 * 1000
const MAX_BASE64 = 4_000_000

export const POST = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const body = await request.json().catch(() => null)
    const image = body?.image
    const light = body?.light
    const aspect = body?.aspect
    const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 600) : ''

    if (typeof image !== 'string' || !image || image.length > MAX_BASE64) {
      throw new HttpError(400, 'Não conseguimos ler a imagem. Envie outra.')
    }
    const bytes = Buffer.from(image, 'base64')
    if (imageFormat(bytes) !== 'jpeg') throw new HttpError(400, 'Formato de imagem inválido.')
    if (!isLight(light) || !ASPECTS.includes(aspect)) throw new HttpError(400, 'Opções inválidas.')

    const { data: id, error } = await db.rpc('reserve_render', {
      p_user: user.id, p_light: light, p_notes: notes || null, p_aspect: aspect,
    })
    if (error) throw error
    if (!id) throw new HttpError(402, 'Seus créditos acabaram.')

    try {
      const saved = await db.storage.from(BUCKET)
        .upload(printPath(user.id, id), bytes, { contentType: 'image/jpeg' })
      if (saved.error) throw saved.error

      const response = await videoApi('/v1/images', {
        method: 'POST',
        body: JSON.stringify({
          prompt: buildPrompt(light, notes),
          aspect_ratio: aspect,
          images: [{ mime_type: 'image/jpeg', data_base64: image, filename: 'print.jpg' }],
        }),
      })
      const job = await response.json().catch(() => ({}))
      if (!response.ok || !job.id) {
        console.error('VideoAPI', response.status, job)
        throw new HttpError(
          response.status === 429 ? 429 : 502,
          response.status === 429
            ? 'Muitos renders na fila agora. Tente em um minuto.'
            : 'O gerador está indisponível. Seu crédito foi devolvido.',
        )
      }
      const updated = await db.from('renders').update({ job_id: job.id }).eq('id', id)
      if (updated.error) throw updated.error
    } catch (failure) {
      await db.rpc('fail_render', { p_render: id, p_error: 'Não foi possível iniciar o render.' })
      throw failure
    }
    return { id }
  })

export const GET = (request: Request) =>
  handle(async () => {
    const db = admin()
    const user = await requireUser(request, db)
    const id = new URL(request.url, 'http://localhost').searchParams.get('id') ?? ''
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'Render não encontrado.')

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
        ? fail('O render demorou demais. Seu crédito foi devolvido.')
        : { status: 'processing' }
    if (!render.job_id) return wait()

    const response = await videoApi(`/v1/images/${render.job_id}`)
    if (!response.ok) return wait()
    const job = await response.json()
    if (job.status === 'failed') return fail('Não conseguimos gerar esta cena. Seu crédito foi devolvido.')
    if (job.status !== 'done') return wait()

    const file = await videoApi(`/v1/images/${render.job_id}/download`)
    if (!file.ok) return wait()
    const bytes = Buffer.from(await file.arrayBuffer())
    const format = imageFormat(bytes)
    if (!format) return wait()
    const saved = await db.storage.from(BUCKET)
      .upload(resultPath(user.id, id), bytes, { contentType: `image/${format}`, upsert: true })
    if (saved.error) throw saved.error
    const updated = await db.from('renders').update({ status: 'done', format }).eq('id', id)
    if (updated.error) throw updated.error
    return { status: 'done' }
  })
