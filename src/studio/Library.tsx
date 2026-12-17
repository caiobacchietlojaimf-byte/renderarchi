import { Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import RenderBrowser from './Browser'
import { PageHead } from './parts'

export default function Library() {
  return (
    <>
      <PageHead title="Biblioteca" />
      <RenderBrowser
        zipName="RenderAI"
        empty={(
          <div className="max-w-[34rem]">
            <p className="text-lg leading-relaxed text-soft">Tudo o que você gerar fica guardado aqui, com busca, favoritos e download em lote.</p>
            <Link to="/app/render" className="btn btn-ink mt-6"><Sparkles className="size-5" /> Fazer o primeiro render</Link>
          </div>
        )}
      />
    </>
  )
}
