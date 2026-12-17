import { Archive, CheckSquare, FolderInput, Pin, Search, Trash2, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { deleteRenders, organize } from '../lib/api'
import { downloadZip, renderName } from '../lib/files'
import { LIGHTS } from '../lib/lights'
import { Confirm, Failure, RenderGrid } from './parts'
import { useStudio } from './store'

/** Grade com busca, filtros e ações em lote. Serve à biblioteca e a cada projeto. */
export default function RenderBrowser({ projectId, zipName, empty }: { projectId?: string; zipName: string; empty: ReactNode }) {
  const { renders, projects, more, loadMore, patchRenders } = useStudio()
  const [search, setSearch] = useState('')
  const [light, setLight] = useState('')
  const [project, setProject] = useState('')
  const [pinned, setPinned] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [removing, setRemoving] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const all = projectId ? renders.filter((render) => render.projectId === projectId) : renders
  const term = search.trim().toLocaleLowerCase('pt-BR')
  const list = all.filter((render) =>
    (!term || `${renderName(render)} ${render.notes ?? ''}`.toLocaleLowerCase('pt-BR').includes(term))
    && (!light || render.light === light)
    && (!project || (project === 'nenhum' ? !render.projectId : render.projectId === project))
    && (!pinned || render.favorite))
    .sort((a, b) => Number(b.favorite) - Number(a.favorite))
  // Só age sobre o que está à vista e já terminou.
  const ready = list.filter((render) => render.status === 'done')
  const chosen = ready.filter((render) => selected.includes(render.id))
  const ids = chosen.map((render) => render.id)
  const allPinned = chosen.length > 0 && chosen.every((render) => render.favorite)

  const act = async (label: string, work: () => Promise<void>) => {
    setBusy(label)
    setError('')
    try {
      await work()
    } catch (failure) {
      setError((failure as Error).message)
    }
    setBusy('')
  }
  const change = (patch: { favorite?: boolean; projectId?: string | null }) => act('Salvando…', async () => {
    await organize(ids, patch)
    patchRenders(ids, patch)
  })
  const stop = () => { setSelecting(false); setSelected([]) }

  if (!all.length) {
    return (
      <>
        {empty}
        {more && <More onClick={() => void act('Carregando…', loadMore)} busy={!!busy} />}
      </>
    )
  }

  return (
    <>
      <div className="mb-7 flex flex-wrap items-center gap-3">
        <label className="relative min-w-[200px] flex-1 sm:max-w-[320px]">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-soft" />
          <input type="search" className="field !py-2.5 !pl-11" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nome" aria-label="Buscar por nome ou observação" />
        </label>
        <select className="field !w-auto !py-2.5" value={light} onChange={(event) => setLight(event.target.value)} aria-label="Filtrar por luz">
          <option value="">Todas as luzes</option>
          {LIGHTS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          {all.some((render) => render.kind === 'video') && <option value="video">Só vídeos</option>}
        </select>
        {!projectId && projects.length > 0 && (
          <select className="field !w-auto max-w-[220px] !py-2.5" value={project} onChange={(event) => setProject(event.target.value)} aria-label="Filtrar por projeto">
            <option value="">Todos os projetos</option>
            <option value="nenhum">Sem projeto</option>
            {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        )}
        <button className="chip !py-2.5" aria-pressed={pinned} onClick={() => setPinned(!pinned)}><Pin className="size-4" /> Fixados</button>
        <button className="chip !py-2.5 sm:ml-auto" aria-pressed={selecting} onClick={() => (selecting ? stop() : setSelecting(true))}>
          <CheckSquare className="size-4" /> Selecionar
        </button>
      </div>

      <div className="mb-4 empty:hidden"><Failure>{error}</Failure></div>
      {list.length
        ? <RenderGrid
            renders={selecting ? ready : list} selected={selected}
            onSelect={selecting ? (id) => setSelected((old) => (old.includes(id) ? old.filter((other) => other !== id) : [...old, id])) : undefined}
          />
        : <p className="py-14 text-center text-soft">Nenhum render com esses filtros.</p>}
      {more && <More onClick={() => void act('Carregando…', loadMore)} busy={!!busy} />}

      {selecting && (
        <div className="sticky bottom-4 z-20 mt-8 flex flex-wrap items-center gap-x-2 gap-y-3 rounded-2xl border border-line bg-lift p-3 shadow-[0_12px_40px_rgb(0_0_0/.22)]" role="toolbar" aria-label="Ações da seleção">
          <span className="px-2 font-medium tabular-nums" aria-live="polite">{busy || `${chosen.length} de ${ready.length}`}</span>
          <button className="rounded-lg px-3 py-2 font-medium hover:bg-sheet" onClick={() => setSelected(chosen.length === ready.length ? [] : ready.map(({ id }) => id))}>
            {ready.length > 0 && chosen.length === ready.length ? 'Limpar' : 'Marcar todos'}
          </button>
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <button disabled={!ids.length || !!busy} className="btn btn-ink !px-4 !py-2.5" onClick={() => void act('Juntando…', () => downloadZip(chosen, zipName, (count) => setBusy(`Juntando ${count} de ${chosen.length}`)))}>
              <Archive className="size-4" /> Baixar .zip
            </button>
            <button disabled={!ids.length || !!busy} className="btn btn-line !px-4 !py-2.5" onClick={() => void change({ favorite: !allPinned })}>
              <Pin className="size-4" /> {allPinned ? 'Desafixar' : 'Fixar'}
            </button>
            <label className="relative flex items-center">
              <FolderInput className="pointer-events-none absolute left-4 size-4" />
              <select
                disabled={!ids.length || !!busy} value="" aria-label="Mover para um projeto"
                className="field max-w-[190px] !rounded-full !py-2.5 !pl-11 disabled:opacity-45"
                onChange={(event) => void change({ projectId: event.target.value === 'nenhum' ? null : event.target.value })}
              >
                <option value="" disabled>Mover para…</option>
                {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                <option value="nenhum">Sem projeto</option>
              </select>
            </label>
            <button disabled={!ids.length || !!busy} className="btn btn-line !px-4 !py-2.5" onClick={() => setRemoving(true)}><Trash2 className="size-4" /> Excluir</button>
            <button className="rounded-lg p-2.5 hover:bg-sheet" onClick={stop} aria-label="Fechar seleção"><X className="size-5" /></button>
          </div>
        </div>
      )}
      {removing && (
        <Confirm
          title={`Excluir ${ids.length} ${ids.length === 1 ? 'render' : 'renders'}?`}
          text="Os arquivos são apagados de vez. Os créditos usados não voltam."
          action="Excluir" onClose={() => setRemoving(false)}
          onConfirm={async () => {
            const { deleted } = await deleteRenders(ids)
            patchRenders(deleted, null)
            setSelected([])
          }}
        />
      )}
    </>
  )
}

function More({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return <div className="mt-10 text-center"><button className="btn btn-line" onClick={onClick} disabled={busy}>Carregar mais antigos</button></div>
}
