import { Pause, Play } from 'lucide-react'
import { useRef, useState } from 'react'

const reads = (query: string) => window.matchMedia(query).matches

/** Filme curto do caminho completo, do print ao render. Em tela pequena nem é baixado. */
export default function FlowVideo() {
  const video = useRef<HTMLVideoElement>(null)
  const [wide] = useState(() => reads('(min-width: 1024px)'))
  const [auto] = useState(() => !reads('(prefers-reduced-motion: reduce)'))
  const [playing, setPlaying] = useState(auto)
  if (!wide) return null
  const toggle = () => {
    if (playing) video.current?.pause()
    else void video.current?.play()
  }
  return (
    <div className="sticky top-0 h-svh overflow-hidden border-l border-line">
      <video
        ref={video} className="m-auto aspect-square h-full max-w-full object-contain [mask-image:linear-gradient(to_right,transparent,#000_2.5%,#000_97.5%,transparent)]" src="/cenas/fluxo.mp4" poster="/cenas/fluxo.webp"
        autoPlay={auto} muted loop playsInline onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        aria-label="Como funciona: envie o print, escolha a luz, gere o render, compare e baixe a imagem"
      />
      <button type="button" onClick={toggle} aria-label={playing ? 'Pausar o vídeo' : 'Ver o vídeo'} className="absolute right-5 bottom-5 grid size-11 place-items-center rounded-full border border-line bg-sheet transition-colors hover:border-ink">
        {playing ? <Pause className="size-4.5 fill-current" strokeWidth={0} /> : <Play className="size-4.5 fill-current" strokeWidth={0} />}
      </button>
    </div>
  )
}
