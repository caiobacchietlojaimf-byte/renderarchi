import { ChevronsLeftRight } from 'lucide-react'
import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react'

interface Props {
  before: ReactNode
  after: ReactNode
  label: string
  start?: number
  className?: string
  tags?: boolean | [string, string]
  style?: CSSProperties
}

export default function Compare({ before, after, label, start = 50, className = '', tags = true, style }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const range = useRef<HTMLInputElement>(null)
  const set = (value: number) => box.current?.style.setProperty('--x', `${value}%`)

  // O Safari do iPhone só arrasta um range pelo pino nativo, que aqui é invisível. Por isso o toque e o
  // mouse são tratados na imagem inteira, e o range fica para o teclado e os leitores de tela.
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const value = Math.min(100, Math.max(0, ((event.clientX - left) / width) * 100))
    if (range.current) range.current.value = String(value)
    set(value)
  }

  useEffect(() => {
    box.current?.style.setProperty('--x', `${start}%`)
  }, [start])

  return (
    <div
      ref={box} className={`compare ${className}`} style={style}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        // No toque, espera o dedo andar: pode ser só a pessoa rolando a página.
        if (event.pointerType === 'mouse') follow(event)
      }}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && follow(event)}
      onPointerUp={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && follow(event)}
    >
      <div className="absolute inset-0">{after}</div>
      <div className="over absolute inset-0">{before}</div>
      <input
        ref={range} type="range" min={0} max={100} step={0.1} defaultValue={start} aria-label={label}
        onInput={(event) => set(event.currentTarget.valueAsNumber)}
      />
      <div className="bar"><span><ChevronsLeftRight className="size-5" /></span></div>
      {tags && (
        <>
          <Tag className="left-3">{tags === true ? 'Print' : tags[0]}</Tag>
          <Tag className="right-3">{tags === true ? 'Render' : tags[1]}</Tag>
        </>
      )}
    </div>
  )
}

function Tag({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={`tag pointer-events-none absolute top-(--tag,0.75rem) rounded-md bg-black/70 px-2.5 py-1 text-[13px] font-medium text-white ${className}`}>
      {children}
    </span>
  )
}
