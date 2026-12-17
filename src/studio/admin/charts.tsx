import { useState } from 'react'

export interface Point { label: string; value: number }

// Arredonda o topo do eixo para um número fácil de ler.
function ceiling(max: number) {
  if (max <= 4) return 4
  const step = 10 ** Math.floor(Math.log10(max))
  return [1, 2, 4, 5, 10].map((n) => n * step).find((n) => n >= max)!
}

/** Colunas ao longo do tempo, com o valor no toque ou no mouse e a mesma informação em tabela. */
export function Columns({ title, points, format, unit = 1 }: {
  title: string
  points: Point[]
  format: (value: number) => string
  unit?: number
}) {
  const [active, setActive] = useState<number | null>(null)
  const top = ceiling(Math.max(0, ...points.map((point) => point.value)) / unit) * unit
  const shown = active === null ? undefined : points[active]
  const total = points.reduce((sum, point) => sum + point.value, 0)
  return (
    <section className="rounded-2xl border border-line bg-sheet p-5 sm:p-6">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-soft tabular-nums">{shown ? `${shown.label}: ${format(shown.value)}` : `Total do período: ${format(total)}`}</p>
      <div className="mt-6 grid h-44 grid-cols-[auto_minmax(0,1fr)] gap-x-3" onPointerLeave={() => setActive(null)}>
        <div className="relative text-right text-[13px] text-soft tabular-nums" aria-hidden="true">
          {/* A cópia invisível reserva a largura do maior valor. */}
          <span className="invisible">{format(top)}</span>
          {[top, top / 2, 0].map((value) => (
            <span key={value} className="absolute right-0 translate-y-1/2 leading-none whitespace-nowrap" style={{ bottom: `${(value / top) * 100}%` }}>{format(value)}</span>
          ))}
        </div>
        <div className="relative">
          {[1, 0.5].map((part) => <div key={part} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${part * 100}%` }} />)}
          <ul className="absolute inset-0 flex items-stretch gap-0.5 border-b border-soft">
            {points.map((point, index) => (
              <li key={point.label} className="flex min-w-0 flex-1">
                <button
                  type="button" aria-label={`${point.label}: ${format(point.value)}`} className="flex w-full items-end justify-center"
                  onPointerEnter={() => setActive(index)} onClick={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)}
                >
                  <span
                    className={`w-full max-w-6 rounded-t bg-navy transition-opacity ${active !== null && active !== index ? 'opacity-40' : ''}`}
                    style={{ height: `${(point.value / top) * 100}%` }}
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-3 flex justify-between text-[13px] text-soft"><span>{points[0]?.label}</span><span>{points.at(-1)?.label}</span></div>
      <details className="mt-4 text-[15px]">
        <summary className="w-fit font-medium">Ver em tabela</summary>
        <div className="mt-3 max-h-56 overflow-y-auto">
          <table className="w-full tabular-nums">
            <tbody>
              {points.map((point) => (
                <tr key={point.label} className="border-b border-line">
                  <th scope="row" className="py-1.5 text-left font-normal text-soft">{point.label}</th>
                  <td className="text-right">{format(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}

/** Comparação entre poucos itens: o valor fica sempre escrito. */
export function Rows({ title, points, empty }: { title: string; points: Point[]; empty?: string }) {
  const max = Math.max(1, ...points.map((point) => point.value))
  return (
    <section className="rounded-2xl border border-line bg-sheet p-5 sm:p-6">
      <h2 className="font-semibold">{title}</h2>
      {!points.length && <p className="mt-4 text-soft">{empty}</p>}
      <ul className="mt-5 grid gap-4">
        {points.map((point) => (
          <li key={point.label}>
            <p className="flex justify-between gap-4 text-[15px]">
              <span className="min-w-0 truncate">{point.label}</span>
              <span className="font-medium tabular-nums">{point.value.toLocaleString('pt-BR')}</span>
            </p>
            <div className="mt-1.5 h-2"><div className="h-full rounded-r bg-navy" style={{ width: `${(point.value / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </section>
  )
}
