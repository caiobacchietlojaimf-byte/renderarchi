import { Download } from 'lucide-react'
import { PLUGIN_FILE, PLUGIN_VERSION } from '../lib/plugin'
import { PageHead } from './parts'

const STEPS = [
  ['Baixe o arquivo', 'Guarde o .rbz onde quiser. Não é preciso descompactar.'],
  ['Abra o Gerenciador de extensões', 'No SketchUp, vá em Extensões > Gerenciador de extensões e clique em Instalar extensão.'],
  ['Escolha o arquivo baixado', 'O SketchUp avisa que a extensão não é assinada. Confirme para instalar.'],
  ['Clique no botão RenderAI', 'Ele fica na barra de ferramentas e no menu Extensões. Se não aparecer, feche e abra o SketchUp.'],
  ['Entre com a sua conta', 'Use o mesmo e-mail e a mesma senha do site. Os créditos e a biblioteca são os mesmos.'],
]

const FEATURES = [
  ['Vista atual ou cenas salvas', 'Capture o que está na tela ou marque várias cenas e gere todas em fila.'],
  ['Câmera pronta para foto', 'Veja a área que entra na imagem, nivele a câmera e coloque o olhar a 1,60 m do piso.'],
  ['Aviso antes de gastar créditos', 'O painel mostra se a câmera está torta, se as texturas estão desligadas ou se há névoa, e corrige com um clique.'],
  ['Render e ajustes no mesmo lugar', 'Compare com o modelo, peça mudanças por escrito e salve no computador.'],
]

const HELP = [
  ['O botão não apareceu', 'No Gerenciador de extensões, abra as configurações, encontre Política de carregamento e escolha Irrestrito. Depois, feche e abra o SketchUp.'],
  ['Como atualizar', 'O painel recebe melhorias sozinho. Quando houver uma versão nova do arquivo, ele avisa: baixe aqui e instale por cima.'],
]

export default function Plugin() {
  return (
    <>
      <PageHead title="Plugin para SketchUp" />
      <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <p className="max-w-[40rem] text-xl leading-relaxed">Gere o render sem sair do modelo. O plugin captura a vista, envia e mostra o resultado dentro do SketchUp.</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
            <a href={PLUGIN_FILE} download className="btn btn-ink"><Download className="size-5" /> Baixar plugin (.rbz)</a>
            <p className="text-[15px] text-soft">Versão {PLUGIN_VERSION}. Testado no SketchUp 2026 para Windows.<br />Não funciona no SketchUp para Web nem no iPad.</p>
          </div>

          <h2 className="mt-14 text-2xl font-semibold">Como instalar</h2>
          <ol className="mt-5 divide-y divide-line rounded-2xl border border-line bg-sheet">
            {STEPS.map(([name, text], index) => (
              <li key={name} className="flex gap-5 p-5 sm:px-7">
                <span className="w-6 shrink-0 text-2xl leading-7 font-light text-soft tabular-nums">{index + 1}</span>
                <div><h3 className="text-lg font-semibold">{name}</h3><p className="mt-1 leading-relaxed text-soft">{text}</p></div>
              </li>
            ))}
          </ol>

          <h2 className="mt-14 text-2xl font-semibold">O que dá para fazer</h2>
          <ul className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {FEATURES.map(([name, text]) => (
              <li key={name} className="border-t border-ink pt-4"><h3 className="text-lg font-semibold">{name}</h3><p className="mt-1.5 leading-relaxed text-soft">{text}</p></li>
            ))}
          </ul>

          <h2 className="mt-14 text-2xl font-semibold">Se algo não funcionar</h2>
          <dl className="mt-5 grid gap-6 sm:grid-cols-2 sm:gap-10">
            {HELP.map(([name, text]) => <div key={name}><dt className="text-lg font-semibold">{name}</dt><dd className="mt-1.5 leading-relaxed text-soft">{text}</dd></div>)}
          </dl>
        </div>
        <img src="/cenas/plugin-painel.webp" width={880} height={1760} alt="Painel do RenderAI no SketchUp, com a vista capturada, o enquadramento e as opções de luz" className="mx-auto w-full max-w-[380px] self-start rounded-2xl border border-line shadow-[0_20px_60px_rgb(0_0_0/.16)] xl:sticky xl:top-10" />
      </div>
    </>
  )
}
