import { Search } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { readPage } from '../../lib/admin'
import { Failure } from '../parts'

export const when = (date: string) => new Date(date).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
export const shortDate = (date: string | null) =>
  date ? new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Nunca'

/** Lista paginada do painel, com filtro e busca feitos no servidor. */
export function useList<T extends { id: string | number }>(area: string) {
  const [filter, setFilter] = useState(() => new URLSearchParams(window.location.search).get('filtro') ?? '')
  const [search, setSearch] = useState('')
  const [items, setItems] = useState<T[] | null>(null)
  const [page, setPage] = useState(1)
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  const asked = useRef(0)

  const load = useCallback(async (next: number) => {
    const turn = ++asked.current
    try {
      const data = await readPage<T>(area, filter, search.trim(), next)
      // Uma resposta atrasada não pode trocar a lista de um filtro mais novo.
      if (turn !== asked.current) return
      setItems((old) => (next === 1 || !old ? data.items : [...old, ...data.items.filter((item) => !old.some((other) => other.id === item.id))]))
      setMore(data.more)
      setPage(next)
      setError('')
    } catch (failure) {
      if (turn === asked.current) setError((failure as Error).message)
    }
  }, [area, filter, search])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(1), search ? 300 : 0)
    return () => window.clearTimeout(timer)
  }, [load, search])

  return { filter, setFilter, search, setSearch, items, more, error, reload: () => load(1), next: () => load(page + 1) }
}

export function Listing({ list, filters, placeholder, empty, children }: {
  list: Omit<ReturnType<typeof useList>, 'items'> & { items: unknown[] | null }
  filters: [string, string][]
  placeholder: string
  empty: string
  children: ReactNode
}) {
  return (
    <>
      <div className="mb-6 grid gap-4 xl:flex xl:items-center xl:justify-between">
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrar">
          {filters.map(([id, label]) => (
            <button key={id} className="chip whitespace-nowrap" aria-pressed={list.filter === id} onClick={() => list.setFilter(id)}>{label}</button>
          ))}
        </div>
        <label className="relative w-full shrink-0 xl:w-[300px]">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-soft" aria-hidden="true" />
          <input type="search" className="field !py-2.5 !pl-11" value={list.search} onChange={(event) => list.setSearch(event.target.value)} placeholder={placeholder} aria-label={placeholder} />
        </label>
      </div>
      <div className="mb-5 empty:hidden"><Failure>{list.error}</Failure></div>
      {!list.items && !list.error && <div role="status" aria-label="Carregando" className="h-64 animate-pulse rounded-2xl bg-sheet" />}
      {list.items?.length === 0 && <p className="py-14 text-center text-soft">{empty}</p>}
      {list.items && list.items.length > 0 && <ul className="divide-y divide-line rounded-2xl border border-line">{children}</ul>}
      {list.more && <div className="mt-8 text-center"><button className="btn btn-line" onClick={() => void list.next()}>Carregar mais</button></div>}
    </>
  )
}

export function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex justify-between gap-3 text-[15px] md:block">
      <span className="text-soft md:block">{label}</span>
      <span className="font-medium tabular-nums">{children}</span>
    </p>
  )
}
