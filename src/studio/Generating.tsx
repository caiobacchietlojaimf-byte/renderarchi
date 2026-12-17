import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const WIDTH = 1200
const PAPER = [246, 246, 244]
const INK = [18, 18, 17]

/** Redesenha a imagem só com as linhas, como uma prancha técnica a nanquim. */
async function drawSketch(canvas: HTMLCanvasElement, url: string) {
  const bitmap = await createImageBitmap(await (await fetch(url)).blob())
  const width = Math.min(WIDTH, bitmap.width)
  const height = Math.round((bitmap.height / bitmap.width) * width)
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.filter = 'blur(0.8px)'
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const image = context.getImageData(0, 0, width, height)
  const { data } = image
  const gray = new Float32Array(width * height)
  for (let i = 0; i < gray.length; i++) gray[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      let edge = 0
      if (x && y && x < width - 1 && y < height - 1) {
        const [a, b, c] = [gray[i - width - 1], gray[i - width], gray[i - width + 1]]
        const [d, e] = [gray[i - 1], gray[i + 1]]
        const [f, g, h] = [gray[i + width - 1], gray[i + width], gray[i + width + 1]]
        edge = Math.hypot(c + 2 * e + h - a - 2 * d - f, f + 2 * g + h - a - 2 * b - c)
      }
      const line = Math.min(0.9, Math.max(0, (edge - 34) / 150))
      for (let k = 0; k < 3; k++) data[i * 4 + k] = PAPER[k] + (INK[k] - PAPER[k]) * line
      data[i * 4 + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
}

export type GeneratingStatus = 'waiting' | 'sending' | 'running'

/** Tela de espera: o desenho do projeto ganha cor enquanto o render é gerado. */
export default function Generating({ image, status, since, detail, video, sent }: {
  image?: string | null
  status: GeneratingStatus
  since?: number
  detail?: string
  video?: boolean
  /** Porcentagem do envio, quando o arquivo é grande. */
  sent?: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [drawn, setDrawn] = useState(false)
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!canvas.current || !image) return
    let alive = true
    // Sem o desenho, a tela segue mostrando o print.
    drawSketch(canvas.current, image).then(() => alive && setDrawn(true), () => {})
    return () => { alive = false }
  }, [image])

  const running = status === 'running'
  const seconds = Math.max(0, Math.round((now - (since ?? start)) / 1000))
  // O gerador não informa porcentagem: a cor avança pelo tempo médio e nunca chega ao fim antes dele.
  const progress = running ? 4 + 92 * (1 - Math.exp(-seconds / (video ? 130 : 32))) : 0
  const steps = [video ? `Enviar o vídeo${sent ? `, ${sent}%` : ''}` : 'Enviar o print', video ? 'Gerar o vídeo' : 'Gerar a imagem', 'Guardar na biblioteca']
  const current = running ? 1 : 0

  return (
    <section aria-label={video ? 'Geração do vídeo' : 'Geração do render'}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <h1 className="title text-[clamp(2.1rem,3.6vw,3rem)]" role="status">{status === 'waiting' ? 'Na fila' : video ? status === 'sending' ? 'Enviando o vídeo' : 'Gerando o vídeo' : 'Gerando o render'}</h1>
          {detail && <p className="mt-2 text-lg text-soft">{detail}</p>}
        </div>
        <p className="text-5xl font-light tabular-nums" aria-hidden="true">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
      </div>

      <div className="rounded-2xl bg-[#f6f6f4] p-3 text-[#121211] shadow-[0_24px_70px_rgb(0_0_0/.16)] sm:p-5">
        <div className="relative mx-auto w-fit overflow-hidden rounded-lg">
          {image
            ? <img src={image} alt={video ? 'Primeiro quadro do seu vídeo' : 'Seu print'} className="block max-h-[56svh] max-w-full" />
            : <div className="aspect-video w-[min(80vw,900px)]" />}
          <canvas
            ref={canvas} aria-hidden="true"
            className={`absolute inset-0 size-full transition-[opacity,clip-path] duration-1000 ease-linear ${drawn ? 'opacity-100' : 'opacity-0'}`}
            style={{ clipPath: `inset(0 0 0 ${progress}%)` }}
          />
          {running && (
            <div className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#c2492a] transition-[left] duration-1000 ease-linear" style={{ left: `${progress}%` }}>
              <span className="absolute -inset-x-10 inset-y-0 bg-linear-to-r from-transparent via-[#c2492a]/20 to-transparent motion-safe:animate-pulse" />
            </div>
          )}
        </div>
      </div>

      <ol className="mt-7 grid gap-x-6 gap-y-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step} aria-current={index === current ? 'step' : undefined} className={`border-t-2 pt-3 ${index <= current ? 'border-ink' : 'border-line text-soft'}`}>
            <span className="flex items-center gap-2 font-semibold">
              {index < current && <Check className="size-4 text-ink" aria-label="Concluído" />}
              {index === current && <span className="size-2 rounded-full bg-ink motion-safe:animate-pulse" aria-hidden="true" />}
              {step}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-6 leading-relaxed text-soft">
        {status === 'waiting'
          ? 'Começa assim que abrir uma vaga. Mantenha esta aba aberta.'
          : video && !running
            ? 'Mantenha esta aba aberta até o envio terminar.'
          : seconds < (video ? 420 : 90)
            ? video
              ? 'Costuma levar de 2 a 5 minutos. Se quiser, continue usando o site: o vídeo vai para a biblioteca.'
              : 'Costuma levar cerca de um minuto. Se quiser, continue usando o site: o render vai para a biblioteca.'
            : 'Está demorando mais que o normal. Se a geração falhar, os créditos voltam sozinhos.'}
      </p>
    </section>
  )
}
