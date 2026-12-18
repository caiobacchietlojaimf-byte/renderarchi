import Compare from '../components/Compare'
import type { Render } from '../lib/api'

/** Print e render sobrepostos, com o controle de comparação. Vídeo toca sozinho, sem som, sobre a imagem de que partiu. */
export function RenderStage({ render }: { render: Render }) {
  const [width, height] = render.aspect.split(':').map(Number)
  const style = { aspectRatio: `${width}/${height}`, maxWidth: `calc(74svh * ${width / height})` }
  if (render.kind === 'video') {
    return <video src={render.result ?? undefined} poster={render.print ?? undefined} controls autoPlay muted loop playsInline aria-label="Vídeo realista" className="mx-auto w-full rounded-2xl bg-black object-contain" style={style} />
  }
  if (!render.print) {
    return <img src={render.result ?? ''} alt="Render" className="mx-auto w-full rounded-2xl object-cover" style={style} />
  }
  return (
    <Compare
      key={render.id} label="Comparar antes e depois" start={35} tags={render.kind === 'edit' ? ['Antes', 'Depois'] : true} className="mx-auto w-full rounded-2xl bg-black" style={style}
      before={<img src={render.print} alt="Antes" className="size-full object-cover" draggable={false} />}
      after={<img src={render.result ?? ''} alt="Depois" className="size-full object-cover" draggable={false} />}
    />
  )
}
