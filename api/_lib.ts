import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const VIDEOAPI = 'https://www.videoapi.com.br'
export const BUCKET = 'renders'
export const ASPECTS = ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9']

const LIGHTS: Record<string, string> = {
  dia: 'clear morning sun from one side at about 35 degrees, so one face of the building is sunlit and the other is in cool open shade; overhangs and trees cast well-defined shadows; pale blue sky with a few thin high clouds; interiors naturally darker than outside.',
  dourada:
    'late golden hour, minutes before sunset: the sun is very low and strongly orange, warm light rakes sideways across the facade or through the windows, very long soft shadows, sky fading from pale blue to glowing orange near the horizon, overall warm amber tone.',
  anoitecer:
    'blue hour just after sunset, deep blue sky with a faint warm glow at the horizon, warm interior lights switched on, gentle reflections.',
  noite:
    'night, dark sky, the scene lit only by its own warm artificial lighting, rich contrast with visible detail in the shadows.',
  nublado: 'overcast day, soft diffuse even light, almost no hard shadows, calm muted tones.',
}

// O print mistura duas coisas: o projeto, que é intocável, e blocos provisórios (árvores, grama,
// céu, texturas repetidas) que a IA precisa recriar. Sem essa separação ela copia as folhas do modelo 3D.
const BASE_PROMPT = [
  'Use this 3D modeling screenshot as the layout for a real photograph of the finished, built project, taken on location by a professional architecture photographer. It must be impossible to tell apart from a photograph; nothing may look like CGI, a game engine or an illustration.',
  'LOCKED, reproduce exactly: camera position, framing, perspective, and every architectural element and piece of furniture: walls, slabs, openings, mullions, stairs, pools, paving, floor and wall joints, cabinets, chairs, lamps, cushions, rugs, objects on shelves, artwork. Same position, exact same count, proportions, colors and kind of material. Do not add, remove, move or redesign any of them.',
  'PLACEHOLDERS, do not copy their look: trees, shrubs, lawn, water, sky and distant background in the screenshot are crude low-polygon stand-ins.',
  'Vegetation, the most important correction: imagine every drawn tree deleted, leaving only a mark on the ground. At each mark plant a different real tree, a large mature broadleaf specimen such as an oak, tipuana or ficus, of similar height. Its crown is full, rounded and dense, made of overlapping masses of small leaves that hide most of the branches and almost all of the sky behind them, dark and shaded inside, lit at the edges. If the result shows the same trunk forks as the screenshot, bare spreading branches, or thin crowns with separate leaves against the sky, it is wrong. This applies to every tree, in any light, including those behind the building and at the edges of the frame. Shrubs and ornamental grasses look lush and professionally landscaped. The lawn is real mown grass with individual blades, subtle color variation and no repeating pattern. Behind the site, a believable wooded landscape softened by distance and haze.',
  'Materials: the screenshot textures are flat repeating swatches. Render each as the real material at true scale: concrete with subtle formwork marks, pores and tonal variation; wood with unique continuous grain on every board; stone, metal, woven fabric and leather with fine surface detail, soft rounded edges, real joints and slight wear. Glass shows faint, correct reflections and stays transparent. Upholstery, bedding and curtains have weight, seams, folds and gentle creases.',
  'Light behaves physically: one coherent light direction, soft contact shadows where objects meet the floor, bounced color between surfaces, natural falloff, highlights that keep detail. The screenshot lighting is meaningless; relight everything.',
  'Camera: full-frame body, 24mm tilt-shift lens, f/8, straight verticals, crisp fine detail from foreground to background, natural dynamic range, restrained, slightly desaturated color grading like an architecture magazine, true blacks in the shadows, no oversharpening, no HDR look, no glowing or oversaturated wood, grass or water.',
  'Remove black outlines, axes and software interface. No text or watermark.',
  'Light: ',
].join('\n')

export const isLight = (value: unknown): value is string =>
  typeof value === 'string' && Object.hasOwn(LIGHTS, value)

// Toques de vida opcionais. São a única exceção à regra de não acrescentar nada.
const EXTRAS: Record<string, string> = {
  pessoa: 'one person walking through the scene, softly motion-blurred by a slow shutter, correct human scale, not facing the camera, not the focal point',
  cafe: 'a freshly served cup of coffee with faint steam and an open book on an existing table or counter',
  mesa: 'the existing table set for a meal: plates, glasses, linen napkins',
  tecidos: 'a lived-in feel on existing bedding and sofas: a casually draped throw and natural creases',
  cortinas: 'sunlight filtering through the curtains, which move slightly in a breeze; if there are none, add light sheer curtains at the windows',
  plantas: 'a few real potted plants in plausible empty corners, proportionate to the room',
  fogo: 'a gentle fire in the existing fireplace or, if there is none, a few lit candles on an existing surface',
  pet: 'a calm dog or cat resting on the floor or rug, at correct scale',
}

export const cleanExtras = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value)].filter((id) => typeof id === 'string' && Object.hasOwn(EXTRAS, id)) : []

export const buildPrompt = (light: string, notes: string, extras: string[] = []) => [
  BASE_PROMPT + LIGHTS[light],
  extras.length
    ? `The only additions allowed, integrated with the same light, scale and contact shadows, without hiding the architecture: ${extras.map((id) => EXTRAS[id]).join('; ')}.`
    : '',
  extras.includes('pessoa') ? '' : 'No people.',
  notes ? `Notes from the architect, which take priority over the placeholders above: ${notes}` : '',
].filter(Boolean).join('\n')

export const buildEditPrompt = (request: string) => [
  'This is a finished architectural photograph. Make one edit requested by the architect and change nothing else.',
  `Requested edit (may be in Portuguese): ${request}`,
  'Everything the request does not mention stays identical: camera, framing, perspective, geometry, furniture, materials, colors, light and vegetation.',
  'The edited area must look photographed in the same shot: real material at true scale, same light direction, correct reflections and contact shadows. No text, no watermark.',
].join('\n')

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

// Motivo curto de uma recusa da VideoAPI, para o painel adm. Nunca inclui a chave.
export const refusal = (status: number, body: { code?: unknown; error?: unknown } | null) =>
  `${status} ${String(body?.code ?? body?.error ?? 'sem detalhe').slice(0, 160)}`

export const printPath = (userId: string, id: string) => `${userId}/${id}-print.jpg`
export const resultPath = (userId: string, id: string) => `${userId}/${id}-render`
export const thumbPath = (userId: string, id: string) => `${userId}/${id}-thumb.webp`

export const makeThumb = (bytes: Buffer) => sharp(bytes).resize({ width: 720 }).webp({ quality: 76 }).toBuffer()
export const makeJpeg = (bytes: Buffer) => sharp(bytes).jpeg({ quality: 93 }).toBuffer()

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
