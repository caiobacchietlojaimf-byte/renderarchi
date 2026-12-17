import { call } from './api'
import { nearestAspect } from './print'

const TYPES = ['mp4', 'webm', 'mov']
const MAX_BYTES = 50 * 1024 * 1024
const MAX_SECONDS = 10

export interface Clip {
  file: File
  url: string
  aspect: string
  /** O gerador trabalha com 5 ou 10 segundos. */
  seconds: 5 | 10
  length: number
  /** Primeiro quadro, usado como capa. */
  poster: string
}

const extension = (file: File) => file.name.split('.').pop()?.toLowerCase() ?? ''

/** Confere formato, tamanho e duração e separa o primeiro quadro. */
export async function readClip(file: File): Promise<Clip> {
  if (!TYPES.includes(extension(file))) throw new Error('Envie um vídeo MP4, MOV ou WEBM.')
  if (file.size > MAX_BYTES) throw new Error('O vídeo pode ter até 50 MB. Exporte com menos qualidade ou mais curto.')
  const url = URL.createObjectURL(file)
  try {
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    const reached = (event: string) => new Promise<void>((resolve, reject) => {
      const fail = () => reject(new Error('O navegador não conseguiu abrir este vídeo. Exporte em MP4 (H.264) e tente de novo.'))
      const timer = window.setTimeout(fail, 20_000)
      video.addEventListener(event, () => { window.clearTimeout(timer); resolve() }, { once: true })
      video.addEventListener('error', () => { window.clearTimeout(timer); fail() }, { once: true })
    })
    const loaded = reached('loadeddata')
    video.src = url
    await loaded
    const { videoWidth: width, videoHeight: height, duration: length } = video
    if (!width || !Number.isFinite(length)) throw new Error('Não conseguimos ler a duração deste vídeo. Exporte em MP4 (H.264) e tente de novo.')
    if (length > MAX_SECONDS + 0.5) throw new Error(`Este vídeo tem ${Math.round(length)} segundos. Envie um trecho de até ${MAX_SECONDS}.`)
    if (length < 1) throw new Error('Este vídeo é curto demais. Envie pelo menos 1 segundo.')
    const seeked = reached('seeked')
    video.currentTime = 0.05
    await seeked
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1280 / Math.max(width, height))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
    return { file, url, aspect: nearestAspect(width / height), seconds: length <= 5.5 ? 5 : 10, length, poster: canvas.toDataURL('image/jpeg', 0.86) }
  } catch (failure) {
    URL.revokeObjectURL(url)
    throw failure
  }
}

/** Envia o arquivo direto ao gerador, por um endereço assinado que o servidor reserva. */
export async function uploadClip({ file }: Clip, onProgress: (percent: number) => void) {
  const reserved = await call<{ path: string; url: string; headers: Record<string, string> }>(
    '/api/video', 'POST', { action: 'envio', type: extension(file), size: file.size })
  await new Promise<void>((resolve, reject) => {
    const fail = () => reject(new Error('O envio do vídeo foi interrompido. Confira a internet e tente de novo.'))
    const request = new XMLHttpRequest()
    request.open('PUT', reserved.url)
    for (const [name, value] of Object.entries(reserved.headers)) request.setRequestHeader(name, value)
    request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)) }
    request.onload = () => (request.status < 300 ? resolve() : fail())
    request.onerror = fail
    request.send(file)
  })
  return reserved.path
}

export const startVideo = (clip: Clip, path: string, details: { notes: string; name: string; projectId: string | null }) =>
  call<{ id: string }>('/api/video', 'POST', {
    path, aspect: clip.aspect, seconds: clip.seconds, poster: clip.poster.split(',')[1], ...details,
  })
