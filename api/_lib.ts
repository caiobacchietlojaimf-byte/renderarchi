import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const VIDEOAPI = 'https://www.videoapi.com.br'
export const BUCKET = 'renders'
export const ASPECTS = ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9']

const LIGHTS: Record<string, string> = {
  dia: 'clear morning sun from one side, one face sunlit and the other in cool open shade, well-defined shadows, pale blue sky with a few thin clouds. Indoors, daylight enters through the existing openings and existing lamps have a small warm glow.',
  dourada:
    'late golden hour: very low sun, warm light raking sideways across the facade or through the openings, very long soft shadows, sky fading from pale blue to orange at the horizon. Indoors, existing lamps are on and warm.',
  anoitecer:
    'blue hour just after sunset: deep blue sky with a faint warm horizon, seen outdoors or through windows and gaps. Existing lamps are on at about 2900K, with glow and falloff on nearby surfaces against the cool light from outside.',
  noite:
    'night: dark blue sky outdoors, scene lit by the existing lamps, all on and warm, with visible falloff and rich contrast. Ground, lawn and walls stay readable in soft ambient light, never pure black.',
  nublado: 'overcast day, soft even daylight, almost no hard shadows, calm tones. Indoors, existing lamps have a small warm glow.',
}

// O projeto é do arquiteto: o render muda só o realismo, nunca o desenho, as cores ou os objetos.
// A VideoAPI recusa prompts com mais de 5.000 caracteres, contando luz, extras e observações.
const BASE_PROMPT = [
  'Edit this exact image: turn the 3D model screenshot into a real photograph of the same scene, shot by an architecture photographer. It must be impossible to tell apart from a photograph and still overlay the screenshot line by line. The architect approved every shape, color and object: this is not a redesign. Only how real the surfaces and light look may change.',
  'GEOMETRY: identical camera, crop, perspective and lens. Every edge stays at the same place in the frame: roofs, slabs, walls, openings, mullions, railings, stairs, decks, paving. Slats and louvers keep direction, spacing and count: horizontal stays horizontal. Screens, blinds and translucent panels stay. Pools keep exactly the same outline and size: never extend, duplicate or add water; grass or ground beside a pool stays grass or ground.',
  'OBJECTS: same inventory, count, position, size and shape for everything visible, including small, dark, transparent or cropped things at the edges: furniture, handles, pendant lamps with their clear glass globes, cushions, rugs, objects on shelves, artwork, vehicles, people, potted plants. Grooves, moldings and recessed panels on doors and drawers are real relief: keep them. Add nothing, remove nothing, replace nothing.',
  'COLORS, where mistakes usually happen: read the color of each object in the screenshot and use that same hue, saturation and relative lightness. Gray stays gray, white stays white; a colored wall strip, blind or car keeps its color. Do not warm up, harmonize or match objects to each other.',
  'FINISHES: a surface with no visible wood grain, stone veins or weave is smooth matte lacquer, paint or plaster in that exact color, with no grain at all. A flat gray, taupe or brown cabinet, drawer or nightstand is LACQUERED MDF, not wood, even beside real wood. Surfaces that do show wood, stone, concrete, fabric or metal get that same material, tone and pattern scale, with natural pores and joints.',
  'GLASS: same tint and darkness; what is behind it stays visible. Reflections are subtle, natural, and show only things that exist in this scene.',
  'VEGETATION: each tree, shrub and lawn keeps its place, height, width, silhouette and tone, hiding and revealing the same parts of the building. Render it as that plant in real life: thousands of small leaves, fine twigs, depth and shade inside the crown, never a flat or transparent cutout. Open sky or field behind stays open: no extra trees, forest, flowerbeds or hills.',
  'EMPTY AREAS: flat areas where the model ends are unmodeled ground. Continue the surface that touches them, plain and empty: lawn as plain lawn to the edge of the frame, floor as the same floor. Never place water, paths, plants, walls or objects there.',
  'REALISM: lighting worthy of an architecture magazine. One coherent light with direction and contrast; lamp light that falls off across walls; soft contact shadows; bounced light; detail in highlights and shadows; true scale texture; fabric with weight and folds. No flat, CGI, HDR or illustrated look.',
  'Turn the thin black outlines into real edges and joints. Remove axes, interface, labels and watermarks. Write no text.',
  'The light below changes only illumination, shadows and sky, never a material color or the design. Light: ',
].join('\n')

// Muitos modelos são salvos sem o teto, e a IA pintava céu dentro do quarto.
const FINAL = 'IF THE CAMERA IS INSIDE A ROOM: the flat gray, blue or white area above the walls is the missing ceiling, not sky. Close the room with a plain smooth white plaster ceiling, whatever the time of day.'

export const isLight = (value: unknown): value is string =>
  typeof value === 'string' && Object.hasOwn(LIGHTS, value)

// Toques de vida opcionais. São a única exceção à regra de não acrescentar nada.
const EXTRAS: Record<string, string> = {
  pessoa: 'one person walking by, softly motion-blurred, correct scale, not facing the camera',
  cafe: 'a cup of coffee and an open book on an existing table or counter',
  mesa: 'the existing table set for a meal',
  tecidos: 'a casually draped throw on the existing bed or sofa',
  cortinas: 'sunlight filtering through the curtains; if there are none, light sheer curtains at the windows',
  plantas: 'a few real potted plants in plausible empty corners',
  fogo: 'a gentle fire in the existing fireplace or, if there is none, a few lit candles on an existing surface',
  pet: 'a calm dog or cat resting on the floor or rug, at correct scale',
}

export const cleanExtras = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value)].filter((id) => typeof id === 'string' && Object.hasOwn(EXTRAS, id)) : []

export const buildPrompt = (light: string, notes: string, extras: string[] = []) => [
  BASE_PROMPT + LIGHTS[light],
  extras.length
    ? `The only additions allowed, in the same light and scale, without altering anything that already exists: ${extras.map((id) => EXTRAS[id]).join('; ')}.`
    : '',
  FINAL,
  notes ? `Notes from the architect. Apply only what they ask, all else stays locked: ${notes}` : '',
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

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

/** Resultado de uma consulta ou erro. Sem a última migração, o aviso diz o que falta. */
export function must<T>({ data, error }: { data: T | null; error: { code?: string } | null }): T {
  if (error?.code === 'PGRST202' || error?.code === 'PGRST205' || error?.code === '42703' || error?.code === 'PGRST204') {
    console.error(error)
    throw new HttpError(503, 'Esta área ainda está sendo preparada. Falta atualizar o banco de dados.')
  }
  if (error) throw error
  return data as T
}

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
