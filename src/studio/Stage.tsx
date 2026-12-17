import { useEffect, useState } from 'react'
import Compare from '../components/Compare'
import type { Render } from '../lib/api'

/** Print e render sobrepostos, com o controle de comparação. */
export function RenderStage({ render }: { render: Render }) {
  const [width, height] = render.aspect.split(':').map(Number)
  const style = { aspectRatio: `${width}/${height}`, maxWidth: `calc(74svh * ${width / height})` }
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

export function WaitingStage({ image, since, queued }: { image?: string | null; since?: number; queued?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-black">
      {image ? <img src={image} alt="Imagem enviada" className="mx-auto max-h-[74svh] w-full object-contain opacity-55" /> : <div className="aspect-video" />}
      <div className="absolute inset-0 grid place-items-center p-4 text-center text-white">
        {!queued && <div className="scan absolute inset-x-0 h-px bg-clay shadow-[0_0_24px_6px_rgb(194_73_42/.6)]" />}
        <div className="rounded-2xl bg-black/70 px-8 py-6" role="status">
          <p className="text-2xl font-semibold">{queued ? 'Na fila' : 'Gerando o render'}</p>
          {queued
            ? <p className="mt-2 max-w-72 text-[15px] text-white/85">Começa assim que abrir uma vaga. Mantenha a página aberta.</p>
            : <Clock since={since} />}
        </div>
      </div>
    </div>
  )
}

function Clock({ since }: { since?: number }) {
  const [start] = useState(() => since ?? Date.now())
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.round((now - start) / 1000))
  return (
    <>
      <p className="mt-2 tabular-nums" aria-hidden="true">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
      <p className="mt-2 max-w-72 text-[15px] text-white/85">
        {seconds < 90 ? 'Costuma levar cerca de um minuto.' : 'Está demorando mais que o normal. Pode continuar usando o site.'}
      </p>
    </>
  )
}
