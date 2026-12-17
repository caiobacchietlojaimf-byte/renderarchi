import type { Render } from './api'
import { lightLabel } from './lights'

const IMAGE = /\.(png|jpe?g|webp)$/i
const MAX_SIZE = 20 * 1024 * 1024
export const MAX_BATCH = 100

/** Separa as imagens aproveitáveis de uma pasta ou seleção. */
export function pickImages(files: File[]) {
  const images = files
    .filter((file) => IMAGE.test(file.name) && !file.name.startsWith('.') && file.size <= MAX_SIZE)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))
  return { images: images.slice(0, MAX_BATCH), ignored: files.length - Math.min(images.length, MAX_BATCH) }
}

/** Nome da pasta escolhida, quando a seleção veio de uma. */
export const folderName = (files: File[]) => {
  const file = files[0] as (File & { path?: string }) | undefined
  const parts = (file?.webkitRelativePath || file?.path || '').split('/').filter((part) => part && part !== '.')
  return parts.length > 1 ? parts[0] : ''
}

export const baseName = (name: string) => name.replace(/\.[^.]+$/, '').slice(0, 120)

export const renderName = (render: Render) => render.name || (render.kind === 'edit' ? 'Ajuste' : 'Sem nome')

const safe = (value: string) => value.replace(/[\\/:*?"<>|]+/g, '-').trim()
export const fileName = (render: Render) =>
  `${safe(renderName(render))} - ${lightLabel(render.light)} - ${render.id.slice(0, 4)}.${render.format === 'jpeg' ? 'jpg' : render.format}`

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

async function load(url: string | null) {
  const response = url ? await fetch(url) : null
  if (!response?.ok) throw new Error('Não foi possível baixar. Atualize a página e tente de novo.')
  return response.blob()
}

export const download = async (render: Render) => save(await load(render.result), fileName(render))

export async function downloadZip(renders: Render[], name: string, onProgress: (done: number) => void) {
  const { zip } = await import('fflate')
  const entries: Record<string, Uint8Array> = {}
  for (const [index, render] of renders.entries()) {
    entries[fileName(render)] = new Uint8Array(await (await load(render.result)).arrayBuffer())
    onProgress(index + 1)
  }
  // Imagens já são comprimidas: o zip só agrupa.
  const bytes = await new Promise<Uint8Array>((resolve, reject) =>
    zip(entries, { level: 0 }, (error, data) => (error ? reject(error) : resolve(data))))
  save(new Blob([bytes as BlobPart], { type: 'application/zip' }), `${safe(name) || 'renders'}.zip`)
}

/** Prancha com print e render lado a lado (empilhados quando a imagem é larga). */
export async function downloadBeforeAfter(render: Render) {
  const [before, after] = await Promise.all(
    [render.print, render.result].map(async (url) => createImageBitmap(await load(url))))
  const gap = 24
  const wide = after.width > after.height
  const { width, height } = after
  const canvas = document.createElement('canvas')
  canvas.width = wide ? width : width * 2 + gap
  canvas.height = wide ? height * 2 + gap : height
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  const size = Math.round(Math.min(width, height) / 34)
  const draw = (image: ImageBitmap, x: number, y: number, label: string) => {
    // Cobre o quadro sem distorcer, caso o print tenha proporção um pouco diferente.
    const scale = Math.max(width / image.width, height / image.height)
    const [w, h] = [width / scale, height / scale]
    context.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, x, y, width, height)
    context.font = `600 ${size}px Archivo, sans-serif`
    const box = context.measureText(label).width + size * 1.6
    context.fillStyle = 'rgb(18 18 17 / .78)'
    context.beginPath()
    context.roundRect(x + size, y + size, box, size * 2.1, size / 2)
    context.fill()
    context.fillStyle = '#fff'
    context.textBaseline = 'middle'
    context.fillText(label, x + size * 1.8, y + size * 2.1)
  }
  draw(before, 0, 0, 'Antes')
  draw(after, wide ? 0 : width + gap, wide ? height + gap : 0, 'Depois')
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.93))
  if (blob) save(blob, `${safe(renderName(render))} - antes e depois.jpg`)
}
