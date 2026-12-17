import { createClient } from '@supabase/supabase-js'

const VIDEOAPI = 'https://www.videoapi.com.br'
export const BUCKET = 'renders'
export const ASPECTS = ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9']

const LIGHTS: Record<string, string> = {
  dia: 'clear late-morning daylight, soft blue sky, crisp natural shadows, balanced exposure.',
  dourada: 
    'late golden hour, minutes before sunset: the sun is very low and strongly orange, warm light rakes sideways across the facade or through the windows, very long soft shadows, sky fading from pale blue to glowing orange near the horizon, overall warm amber tone.',
  anoitecer:
    'blue hour just after sunset, deep blue sky with a faint warm glow at the horizon, warm interior lights switched on, gentle reflections.',
  noite:
    'night, dark sky, the scene lit only by its own warm artificial lighting, rich contrast with visible detail in the shadows.',
  nublado: 'overcast day, soft diffuse even light, almost no hard shadows, calm muted tones.',
}

const BASE_PROMPT =
  'Turn this 3D modeling viewport screenshot into a real architectural photograph of the same project. ' +
  'Keep the exact same camera position, framing, perspective and geometry: every wall, slab, opening, mullion, piece of furniture and tree stays in the same place with the same proportions. ' +
  'Do not add, remove or move any object of the project; only the empty distant background beyond the site may be completed with natural landscape. ' +
  'Keep the colors and materials of the screenshot, rendered as their real physical counterparts with natural texture and imperfections. ' +
  'The sky and lighting of the screenshot are only placeholders: relight the whole scene. ' +
  'Remove all black outlines and any software interface. No people, no text, no watermark. ' +
  'Shot on a full-frame camera with an architectural lens, physically accurate light, soft global illumination, realistic reflections, editorial architecture magazine quality. Light: '

export const isLight = (value: unknown): value is string =>
  typeof value === 'string' && Object.hasOwn(LIGHTS, value)

export const buildPrompt = (light: string, notes: string) =>
  BASE_PROMPT + LIGHTS[light] + (notes ? ` Additional notes from the architect: ${notes}` : '')

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function env(name: string) {
  const value = process.env[name]
  if (!value) {
    console.error(`Variável de ambiente ausente: ${name}`)
    throw new HttpError(503, 'O gerador ainda não está configurado.')
  }
  return value
}

export const admin = () =>
  createClient(env('VITE_SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })

export type Admin = ReturnType<typeof admin>

export async function requireUser(request: Request, db: Admin) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) throw new HttpError(401, 'Entre na sua conta para continuar.')
  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user) throw new HttpError(401, 'Sua sessão expirou. Entre novamente.')
  return data.user
}

export const videoApi = (path: string, init: RequestInit = {}) =>
  fetch(VIDEOAPI + path, {
    ...init,
    headers: { Authorization: `Bearer ${env('VIDEOAPI_KEY')}`, 'Content-Type': 'application/json' },
  })

export const printPath = (userId: string, id: string) => `${userId}/${id}-print.jpg`
export const resultPath = (userId: string, id: string) => `${userId}/${id}-render`

// A VideoAPI documenta PNG, mas às vezes entrega WEBP ou JPEG.
export function imageFormat(bytes: Buffer) {
  if (bytes.subarray(1, 4).toString('latin1') === 'PNG') return 'png'
  if (bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp'
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg'
  return null
}

export async function handle(work: () => Promise<unknown>) {
  try {
    return Response.json(await work(), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status })
    }
    console.error(error)
    return Response.json({ error: 'Algo falhou do nosso lado. Tente de novo.' }, { status: 500 })
  }
}
