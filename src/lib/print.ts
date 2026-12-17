export interface Print {
  url: string
  base64: string
  aspect: string
}

const ASPECTS: [string, number][] = [
  ['21:9', 21 / 9], ['16:9', 16 / 9], ['4:3', 4 / 3], ['1:1', 1], ['3:4', 3 / 4], ['9:16', 9 / 16],
]
export const nearestAspect = (ratio: number) => {
  const distance = (value: number) => Math.abs(Math.log(value / ratio))
  return ASPECTS.reduce((best, next) => (distance(next[1]) < distance(best[1]) ? next : best))[0]
}
const MAX_SIDE = 2048
const MAX_BASE64 = 3_800_000

// Reduz no navegador: a função da Vercel aceita no máximo 4,5 MB por pedido.
export async function readPrint(file: File): Promise<Print> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Não conseguimos abrir esse arquivo. Envie um PNG, JPG ou WEBP.')
  })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  let quality = 0.92
  let url = canvas.toDataURL('image/jpeg', quality)
  while (url.length > MAX_BASE64 && quality > 0.5) {
    quality -= 0.1
    url = canvas.toDataURL('image/jpeg', quality)
  }

  return { url, base64: url.split(',')[1], aspect: nearestAspect(canvas.width / canvas.height) }
}

// Guarda o print entre a página inicial, o login e o estúdio.
let pending: Print | null = null
export const keepPrint = (print: Print | null) => { pending = print }
export const keptPrint = () => pending
