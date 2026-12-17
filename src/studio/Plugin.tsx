import { Camera, Download, Layers, Puzzle, ScanEye, WandSparkles } from 'lucide-react'
import { PLUGIN_FILE, PLUGIN_VERSION } from '../lib/plugin'

const FEATURES = [
  { icon: Layers, name: 'Vista ou cenas salvas', text: 'Capture a tela ou gere várias cenas em fila.' },
  { icon: Camera, name: 'Câmera pronta', text: 'Nivele, veja a área da imagem e olhe a 1,60 m do piso.' },
  { icon: ScanEye, name: 'Aviso antes de gerar', text: 'Câmera torta, névoa ou textura desligada, com botão de corrigir.' },
  { icon: WandSparkles, name: 'Ajustes por texto', text: 'Compare com o modelo, peça mudanças e salve.' },
]

const STEPS = [
  ['Baixe o arquivo', 'Clique em Baixar plugin e guarde o .rbz. Não é preciso descompactar.'],
  ['Abra o Gerenciador de extensões', 'No SketchUp, vá em Extensões > Gerenciador de extensões e clique em Instalar extensão.'],
  ['Escolha o arquivo .rbz', 'O SketchUp avisa que a extensão não é assinada. Confirme para instalar.'],
  ['Clique no botão RenderAI', 'Ele fica na barra de ferramentas e no menu Extensões. Se não aparecer, feche e abra o SketchUp.'],
  ['Entre com a sua conta', 'Use o mesmo e-mail e a mesma senha do site. O saldo de créditos aparece no topo do painel.'],
]

const HELP = [
  ['O plugin não aparece depois de instalar?', 'No Gerenciador de extensões, abra as configurações, encontre Política de carregamento e escolha Irrestrito. Depois, feche e abra o SketchUp.'],
  ['Como atualizar', 'O painel recebe melhorias sozinho. Quando houver um arquivo novo, ele avisa: baixe aqui e instale por cima do antigo.'],
]

export default function Plugin() {
  return (
    <div className="mx-auto max-w-[1080px]">
      <header className="flex flex-col items-center text-center lg:pt-6">
        <p className="flex items-center gap-2 rounded-full border border-line bg-sheet px-4 py-1.5 text-[15px] font-medium"><Puzzle className="size-4" /> Plugin para SketchUp</p>
        <h1 className="title mt-5 text-[clamp(2.3rem,5vw,3.9rem)]">RenderAI dentro do SketchUp</h1>
        <p className="mt-5 max-w-[36rem] text-lg leading-relaxed text-soft">Capture a vista do seu modelo e receba o render fotorrealista sem exportar nada. A conta e os créditos são os mesmos do site.</p>
        <a href={PLUGIN_FILE} download className="btn btn-ink mt-8 !px-9 !py-4"><Download className="size-5" /> Baixar plugin (.rbz)</a>
        <p className="mt-4 text-[15px] text-soft">Versão {PLUGIN_VERSION}, testada no SketchUp 2026 para Windows. Não funciona no SketchUp para Web nem no iPad.</p>
      </header>

      <Preview />

      <ul className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(({ icon: Icon, name, text }) => (
          <li key={name} className="bg-paper p-5">
            <Icon className="size-6" strokeWidth={1.6} />
            <h2 className="mt-4 font-semibold">{name}</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-soft">{text}</p>
          </li>
        ))}
      </ul>

      <section className="mt-16 lg:mt-20">
        <h2 className="title text-[clamp(1.9rem,3.4vw,2.7rem)]">Como instalar</h2>
        <p className="mt-3 text-lg text-soft">São cinco passos, uma vez só.</p>
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-10">
          <ol className="grid gap-3">
            {STEPS.map(([name, text], index) => (
              <li key={name} className="flex items-start gap-5 rounded-2xl border border-line bg-sheet p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink text-lg font-semibold text-sheet tabular-nums">{index + 1}</span>
                <div><h3 className="text-lg font-semibold">{name}</h3><p className="mt-0.5 leading-relaxed text-soft">{text}</p></div>
              </li>
            ))}
          </ol>
          <img src="/cenas/plugin-entrar.webp" width={880} height={1120} loading="lazy" alt="Tela de entrada do painel, com e-mail e senha" className="mx-auto w-full max-w-[330px] self-center rounded-2xl border border-line shadow-[0_18px_50px_rgb(0_0_0/.14)]" />
        </div>
      </section>

      <dl className="mt-6 grid gap-3 pb-6 md:grid-cols-2">
        {HELP.map(([name, text]) => (
          <div key={name} className="rounded-2xl border border-line p-6"><dt className="text-lg font-semibold">{name}</dt><dd className="mt-1.5 leading-relaxed text-soft">{text}</dd></div>
        ))}
      </dl>
    </div>
  )
}

// Ilustração: o modelo de exemplo do site com uma captura do painel por cima.
function Preview() {
  return (
    <figure className="mt-10 overflow-hidden rounded-2xl border border-line bg-sheet shadow-[0_24px_70px_rgb(0_0_0/.16)]">
      <figcaption className="flex h-10 items-center justify-between border-b border-line px-4 text-[15px] text-soft">
        Casa da lagoa - SketchUp
        <span className="flex gap-1.5" aria-hidden="true">{[0, 1, 2].map((dot) => <i key={dot} className="size-2.5 rounded-full bg-line" />)}</span>
      </figcaption>
      <div className="relative md:h-[620px]">
        <img src="/cenas/casa-print-1920.webp" alt="Modelo da casa aberto no SketchUp" className="aspect-video w-full object-cover md:aspect-auto md:h-full md:object-left" />
        <img
          src="/cenas/plugin-painel.webp" width={880} height={1760} alt="Painel do RenderAI com a vista capturada, o enquadramento e as opções de luz"
          className="relative mx-auto -mt-8 mb-6 h-auto w-[78%] max-w-[300px] rounded-xl border border-line shadow-[0_14px_44px_rgb(0_0_0/.28)] md:absolute md:top-5 md:right-5 md:m-0 md:h-[580px] md:w-auto md:max-w-none"
        />
      </div>
    </figure>
  )
}
