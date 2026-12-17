import { Download, FolderKanban, Sparkles, Wand2, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { Render } from '../lib/api'
import { download } from '../lib/files'
import { lightLabel } from '../lib/lights'
import RenderBrowser from './Browser'
import { Failure, PageHead } from './parts'
import { RenderStage } from './Stage'
import { useStudio } from './store'

export default function Library() {
  const navigate = useNavigate()
  const { renders } = useStudio()
  const state = useLocation().state as { fresh?: string[]; failed?: number } | null
  const fresh = renders.filter((render) => render.status === 'done' && state?.fresh?.includes(render.id))

  return (
    <>
      {fresh.length > 0 && <Fresh renders={fresh} failed={state?.failed ?? 0} onClose={() => navigate('.', { replace: true, state: null })} />}
      <PageHead title="Biblioteca">
        <Link to="/app/projetos" className="btn btn-line !px-5 !py-3"><FolderKanban className="size-4" /> Projetos</Link>
      </PageHead>
      <RenderBrowser
        zipName="RenderAI"
        empty={(
          <div className="max-w-[34rem]">
            <p className="text-lg leading-relaxed text-soft">Tudo o que você gerar fica guardado aqui, com busca, fixados e download em lote.</p>
            <Link to="/app/render" className="btn btn-ink mt-6"><Sparkles className="size-5" /> Fazer o primeiro render</Link>
          </div>
        )}
      />
    </>
  )
}

/** O render que acabou de sair, em destaque no topo. */
function Fresh({ renders, failed, onClose }: { renders: Render[]; failed: number; onClose: () => void }) {
  const [openId, setOpenId] = useState(renders[0].id)
  const [error, setError] = useState('')
  const render = renders.find((item) => item.id === openId) ?? renders[0]
  const video = render.kind === 'video'
  return (
    <section className="mb-14" aria-label={video ? 'Vídeo que acabou de ficar pronto' : 'Render que acabou de ficar pronto'}>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 className="title text-[clamp(2.1rem,3.6vw,3rem)]" role="status">{renders.length > 1 ? 'Renders prontos' : video ? 'Vídeo pronto' : 'Render pronto'}</h2>
        <button onClick={onClose} aria-label="Fechar destaque" title="Fechar destaque" className="rounded-full p-3 hover:bg-sheet"><X className="size-5" /></button>
      </div>
      <RenderStage render={render} />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button onClick={() => void download(render).catch((failure: Error) => setError(failure.message))} className="btn btn-ink"><Download className="size-5" /> {video ? 'Baixar vídeo' : 'Baixar imagem'}</button>
        <Link to={`/app/imagem/${render.id}`} className="btn btn-line">{video ? 'Nome e projeto' : <><Wand2 className="size-5" /> Abrir e ajustar</>}</Link>
        {renders.length > 1 && (
          <div className="flex flex-wrap gap-2 sm:ml-auto" role="group" aria-label="Versões">
            {renders.map((item) => <button key={item.id} className="chip" aria-pressed={item.id === render.id} onClick={() => setOpenId(item.id)}>{lightLabel(item.light)}</button>)}
          </div>
        )}
      </div>
      {failed > 0 && <p className="mt-4 text-soft">{failed === 1 ? 'Uma versão falhou' : `${failed} versões falharam`} e os créditos voltaram.</p>}
      <div className="mt-3 empty:hidden"><Failure>{error}</Failure></div>
    </section>
  )
}
