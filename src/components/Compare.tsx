import { ChevronsLeftRight } from 'lucide-react'
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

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
  const set = (value: number) => box.current?.style.setProperty('--x', `${value}%`)

  useEffect(() => {
    box.current?.style.setProperty('--x', `${start}%`)
  }, [start])

  return (
    <div ref={box} className={`compare ${className}`} style={style}>
      <div className="absolute inset-0">{after}</div>
      <div className="over absolute inset-0">{before}</div>
      <input
        type="range" min={0} max={100} step={0.1} defaultValue={start} aria-label={label}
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
    <span className={`pointer-events-none absolute top-3 rounded-md bg-black/70 px-2.5 py-1 text-[13px] font-medium text-white ${className}`}>
      {children}
    </span>
  )
}
