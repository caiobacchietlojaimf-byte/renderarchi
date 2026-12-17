import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { ArrowRight, Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Compare from '../components/Compare'
import Dropzone from '../components/Dropzone'
import Logo from '../components/Logo'
import PlanCards from '../components/PlanCards'
import Scene from '../components/Scene'
import { LIGHTS, lightLabel, type LightId } from '../lib/lights'
import { money, usePlans } from '../lib/plans'
import { keepPrint } from '../lib/print'
import { useSession } from '../lib/useSession'

// Em tela em pé, a capa 16:9 cobre a altura e fica mais larga que a janela.
const HERO_SIZES = '(min-width: 1024px) max(100vw, 178vh), max(100vw, 100vh)'

const NAV = [
  ['#projetos', 'Projetos'],
  ['#planos', 'Planos'],
  ['#como-funciona', 'Como funciona'],
  ['#duvidas', 'Dúvidas'],
]

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Send />
        <Projects />
        <Pricing />
        <Manifesto />
        <Steps />
        <SketchUp />
        <Cinema />
        <Questions />
      </main>
      <Footer />
    </>
  )
}

function Header() {
  const [solid, setSolid] = useState(false)
  const [open, setOpen] = useState(false)
  const session = useSession()

  useEffect(() => {
    const check = () => setSolid(window.scrollY > window.innerHeight * 0.8)
    check()
    window.addEventListener('scroll', check, { passive: true })
    return () => window.removeEventListener('scroll', check)
  }, [])

  const light = solid || open
  return (
    <header className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${light ? 'border-b border-line bg-paper/95 text-ink backdrop-blur' : 'text-white'}`}>
      <div className="mx-auto flex h-[72px] max-w-[1600px] items-center justify-between px-5 sm:px-8">
        <Logo />
        <nav className="hidden gap-9 text-[15px] font-medium md:flex" aria-label="Principal">
          {NAV.map(([href, text]) => <a key={href} href={href} className="underline-offset-8 hover:underline">{text}</a>)}
        </nav>
        <div className="hidden items-center gap-6 md:flex">
          {!session && <Link to="/auth" className="text-[15px] font-medium underline-offset-8 hover:underline">Entrar</Link>}
          <Link to={session ? '/app' : '/upload'} className={`btn !px-6 !py-2.5 ${light ? 'btn-ink' : 'btn-light'}`}>{session ? 'Abrir estúdio' : 'Testar grátis'}</Link>
        </div>
        <button className="-mr-2 p-2 md:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Fechar menu' : 'Abrir menu'}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav className="grid gap-5 border-t border-line px-5 py-7 text-xl font-semibold md:hidden" aria-label="Menu">
          {NAV.map(([href, text]) => <a key={href} href={href} onClick={() => setOpen(false)}>{text}</a>)}
          <Link to={session ? '/app' : '/auth'}>{session ? 'Abrir estúdio' : 'Entrar'}</Link>
        </nav>
      )}
    </header>
  )
}

function Hero() {
  const [light, setLight] = useState<LightId>('anoitecer')
  const [seen, setSeen] = useState<LightId[]>(['anoitecer'])
  const cheapest = Math.min(...usePlans().map((plan) => plan.cents))
  const pick = (id: LightId) => {
    setSeen((list) => (list.includes(id) ? list : [...list, id]))
    setLight(id)
  }

  return (
    <section className="relative bg-ink text-white">
      <Compare
        className="h-[max(39svh,250px)] sm:h-[max(54svh,320px)] [--knob:50%] [--tag:calc(100%_-_2.5rem)] lg:h-[max(100svh,640px)] lg:[--knob:38%] lg:[&_.tag]:hidden" start={46}
        label="Comparar o print do modelo com o render"
        before={<Scene name="casa-print" alt="Print do modelo 3D de uma casa com piscina" eager sizes={HERO_SIZES} className="object-[46%_50%] lg:object-[42%_50%]" />}
        after={seen.map((id) => (
          <div key={id} className={`absolute inset-0 transition-opacity duration-700 ${id === light ? 'opacity-100' : 'opacity-0'}`} aria-hidden={id !== light}>
            <Scene name={`casa-${id}`} alt={`A mesma casa em render fotorrealista, luz: ${lightLabel(id)}`} eager sizes={HERO_SIZES} className="object-[46%_50%] lg:object-[42%_50%]" />
          </div>
        ))}
      />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgb(10_10_10/.6),transparent_7rem)] lg:bg-[linear-gradient(to_top,rgb(10_10_10/.92)_0%,rgb(10_10_10/.7)_32%,transparent_62%),linear-gradient(to_bottom,rgb(10_10_10/.6),transparent_22%)]" />

      <div className="pointer-events-none relative mx-auto flex max-w-[1600px] flex-col gap-5 px-5 pb-9 sm:gap-7 sm:pb-10 sm:px-8 lg:absolute lg:inset-x-0 lg:bottom-0 lg:gap-8 lg:pb-11 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="title text-[clamp(2.6rem,12.6vw,5.5rem)] lg:text-[clamp(2.8rem,8.6vw,8.25rem)] leading-[.86]">Seu modelo,<br />fotografado.</h1>
          <p className="mt-3 max-w-[34rem] text-base leading-normal sm:mt-4 sm:text-[17px] sm:leading-relaxed text-white/85 lg:mt-5 lg:text-lg">
            Envie o print do SketchUp e receba a imagem realista do projeto, com a mesma câmera e a mesma geometria.
          </p>
          <div className="pointer-events-auto mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 sm:mt-6 lg:mt-7">
            <Link to="/upload" className="btn btn-light !px-8 !py-4 max-sm:w-full">Enviar meu print <ArrowRight className="size-5" /></Link>
            <p className="text-[15px] leading-relaxed text-white/80 max-sm:w-full max-sm:text-center">
              3 renders grátis, sem cartão
              {Number.isFinite(cheapest) && <><br /><a href="#planos" className="font-medium text-white underline underline-offset-4">Planos a partir de {money(cheapest)} por mês</a></>}
            </p>
          </div>
        </div>
        {/* No celular, miniaturas da casa em cada luz; no computador, a barra sobre a foto. */}
        <div className="pointer-events-auto order-first mt-4 grid grid-cols-5 gap-2 sm:max-w-[34rem] sm:gap-3 lg:order-none lg:mt-0 lg:flex lg:max-w-none lg:gap-1 lg:self-end lg:rounded-full lg:bg-black/55 lg:p-1.5 lg:backdrop-blur" role="group" aria-label="Luz do render">
          {LIGHTS.map(({ id, label }) => (
            <button key={id} onClick={() => pick(id)} aria-pressed={id === light} aria-label={label}
              className={`min-w-0 text-xs font-medium whitespace-nowrap transition-colors sm:text-sm lg:rounded-full lg:px-4 lg:py-2 ${id === light ? 'text-white lg:bg-white lg:text-ink' : 'text-white/65 lg:text-white/85 lg:hover:text-white'}`}>
              <img src={`/cenas/casa-${id}-mini.webp`} alt="" width={240} height={180}
                className={`aspect-[4/3] w-full rounded-lg object-cover transition duration-300 lg:hidden ${id === light ? 'ring-2 ring-white ring-offset-2 ring-offset-ink' : 'opacity-60'}`} />
              <span className="mt-2 block lg:mt-0">{id === 'dourada' ? <><span className="lg:hidden">Tarde</span><span className="hidden lg:inline">{label}</span></> : label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

function Send() {
  const navigate = useNavigate()
  return (
    <section className="wrap grid items-center gap-10 py-24 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-32">
      <div>
        <h2 className="title text-[clamp(2.4rem,4.6vw,4rem)]">Comece pelo print que já está na sua tela.</h2>
        <p className="mt-6 max-w-[32rem] text-lg leading-relaxed text-soft">
          Serve captura do SketchUp, Revit, Archicad, Blender ou Promob. Não precisa exportar o arquivo nem configurar material.
        </p>
      </div>
      <Dropzone className="min-h-[340px]" onPrint={(print) => { keepPrint(print); navigate('/upload') }} />
    </section>
  )
}

const PROJECTS = [
  { id: 'sala', light: 'dia', name: 'Sala de jantar', note: 'Luz do dia. Cada cadeira, livro e quadro continua no lugar.', wide: true },
  { id: 'suite', light: 'dourada', name: 'Suíte', note: 'Fim de tarde entrando pela janela.' },
  { id: 'cozinha', light: 'dia', name: 'Cozinha', note: 'Azulejo, concreto e latão com textura real.' },
]

function Projects() {
  return (
    <section id="projetos" className="mx-auto max-w-[1600px] px-5 pb-24 sm:px-8 lg:pb-32">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <h2 className="title max-w-[13ch] text-[clamp(2.4rem,4.6vw,4rem)]">Arraste e confira linha por linha.</h2>
        <p className="max-w-[27rem] text-lg leading-relaxed text-soft">
          Modelamos estes ambientes em 3D, tiramos o print e geramos o render com a mesma IA do estúdio. Para esta página, ampliamos o resultado para 4K.
        </p>
      </div>
      <div className="grid gap-x-6 gap-y-12 md:grid-cols-2">
        {PROJECTS.map(({ id, light, name, note, wide }) => {
          const sizes = wide ? '100vw' : '(min-width: 768px) 50vw, 100vw'
          return (
            <article key={id} className={wide ? 'md:col-span-2' : ''}>
              <Compare
                className={`rounded-2xl ${wide ? 'aspect-[4/3] md:aspect-[21/10]' : 'aspect-[4/3]'}`} start={wide ? 38 : 50}
                label={`Comparar print e render: ${name}`}
                before={<Scene name={`${id}-print`} alt={`Print do modelo: ${name}`} sizes={sizes} />}
                after={<Scene name={`${id}-${light}`} alt={`Render: ${name}`} sizes={sizes} />}
              />
              <h3 className="title mt-5 text-2xl">{name}</h3>
              <p className="mt-1.5 text-soft">{note}</p>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function Pricing() {
  const plans = usePlans()
  const session = useSession()
  if (!plans.length) return null
  return (
    <section id="planos" className="border-t border-line bg-[radial-gradient(var(--color-line)_1.2px,transparent_1.2px)] bg-[size:26px_26px] py-24 lg:py-32">
      <div className="wrap">
        <div className="mx-auto mb-14 max-w-[46rem] text-center lg:mb-20">
          <h2 className="title text-[clamp(2.4rem,4.6vw,4rem)]">Escolha quantos créditos você precisa.</h2>
          <p className="mt-5 text-lg leading-relaxed text-soft">Cada imagem usa 10 créditos. Comece com 3 renders grátis e assine quando precisar de mais.</p>
        </div>
        <PlanCards plans={plans} action={(plan, className) => (
          <Link to={session ? `/app/pagamento/${plan.id}` : `/auth?modo=criar&plano=${plan.id}`} className={className}>Assinar {plan.name}</Link>
        )} />
      </div>
    </section>
  )
}

const MANIFESTO = 'O projeto você já resolveu. Falta o cliente enxergar a luz da tarde na parede de concreto, antes de a parede existir.'.split(' ')

function Manifesto() {
  const ref = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] })
  return (
    <section className="border-y border-line py-28 lg:py-44">
      <p ref={ref} className="title wrap relative text-[clamp(2.2rem,5.6vw,5rem)] leading-[1.02]">
        {MANIFESTO.map((word, i) => (
          <Word key={i} progress={scrollYProgress} from={i / MANIFESTO.length} to={(i + 1) / MANIFESTO.length}>{word}</Word>
        ))}
      </p>
    </section>
  )
}

function Word({ progress, from, to, children }: { progress: MotionValue<number>; from: number; to: number; children: string }) {
  const opacity = useTransform(progress, [from, to], [0.2, 1])
  return <><motion.span style={{ opacity }}>{children}</motion.span>{' '}</>
}

const STEPS = [
  ['Tire o print', 'Enquadre a cena no seu programa 3D e capture a tela. O ângulo do print é o ângulo do render.'],
  ['Escolha a luz', 'Dia, fim de tarde, anoitecer, noite ou nublado. Se quiser, descreva um material ou detalhe.'],
  ['Receba a imagem', 'Costuma levar cerca de um minuto. Compare com o print, baixe a imagem ou teste outra luz.'],
]

function Steps() {
  return (
    <section id="como-funciona" className="wrap py-24 lg:py-32">
      <h2 className="title max-w-[14ch] text-[clamp(2.4rem,4.6vw,4rem)]">Três passos, nenhum programa novo.</h2>
      <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
        {STEPS.map(([name, text], i) => (
          <li key={name} className="border-t border-ink pt-5">
            <span className="text-5xl font-light text-soft tabular-nums">{i + 1}</span>
            <h3 className="title mt-8 text-2xl">{name}</h3>
            <p className="mt-3 max-w-[22rem] leading-relaxed text-soft">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function SketchUp() {
  return (
    <section id="sketchup" className="wrap pb-24 lg:pb-32">
      <div className="grid items-end gap-10 overflow-hidden rounded-3xl bg-sheet px-6 pt-12 sm:px-12 lg:grid-cols-[7fr_5fr] lg:pt-16">
        <div className="lg:pb-16">
          <h2 className="title max-w-[12ch] text-[clamp(2.4rem,4.6vw,4rem)]">Ou renderize dentro do SketchUp.</h2>
          <p className="mt-6 max-w-[32rem] text-lg leading-relaxed text-soft">Com o plugin, você captura a vista ou as cenas salvas do modelo, escolhe a luz e recebe o render sem exportar nada. A conta e os créditos são os mesmos do site.</p>
          <Link to="/app/plugin" className="btn btn-ink mt-8">Baixar o plugin <ArrowRight className="size-5" /></Link>
        </div>
        <img src="/cenas/plugin-painel.webp" width={880} height={1760} loading="lazy" alt="Painel do RenderAI no SketchUp" className="mx-auto h-[420px] w-full max-w-[380px] rounded-t-2xl border border-b-0 border-line object-cover object-top shadow-[0_20px_60px_rgb(0_0_0/.14)] lg:h-[520px]" />
      </div>
    </section>
  )
}

function Cinema() {
  return (
    <section className="relative h-[min(100svh,56.25vw)] min-h-[520px] overflow-hidden bg-ink text-white">
      <video
        className="absolute inset-0 size-full object-cover" src="/cenas/casa.mp4" poster="/cenas/casa-anoitecer-1920.webp"
        autoPlay muted loop playsInline preload="none" aria-label="Vídeo da casa ao anoitecer, com a câmera em movimento lento"
      />
      <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-[1600px] items-end justify-between gap-8 px-5 pb-10 sm:px-8 sm:pb-12">
        <h2 className="title max-w-[12ch] text-[clamp(2.4rem,5.6vw,5rem)]">Tudo isto começou num print.</h2>
        <img src="/cenas/casa-print-960.webp" alt="Print de origem da casa" loading="lazy" className="hidden w-64 rounded-lg border-2 border-white sm:block lg:w-80" />
      </div>
    </section>
  )
}

const QUESTIONS = [
  ['O render muda o meu projeto?', 'A imagem é gerada para manter câmera, volumes, móveis e cores do print. Como é uma inteligência artificial, pequenos detalhes podem variar. Use o comparador para conferir antes de apresentar.'],
  ['Qual print funciona melhor?', 'Uma captura nítida, com as texturas aplicadas e sem menus por cima. Quanto mais claro o modelo estiver no print, mais fiel fica o render.'],
  ['O que está incluído no teste?', 'Três renders por conta, sem cartão. Se uma geração falhar, os créditos voltam sozinhos.'],
  ['Como funcionam os planos?', 'São mensais e pagos por Pix, sem renovação automática. Cada imagem usa 10 créditos. Eles entram na conta quando o pagamento é confirmado, e os que sobrarem no fim do mês continuam com você. No plano sem limite, você gera quantas quiser enquanto ele estiver ativo, duas por vez.'],
  ['Quem vê as minhas imagens?', 'Seus prints e renders ficam guardados na sua conta, em armazenamento privado. Para gerar a imagem, o print é enviado ao serviço de inteligência artificial que usamos.'],
]

function Questions() {
  return (
    <section id="duvidas" className="wrap grid gap-12 py-24 lg:grid-cols-[4fr_8fr] lg:py-32">
      <h2 className="title text-[clamp(2.4rem,4.6vw,4rem)]">Dúvidas</h2>
      <div className="border-t border-ink">
        {QUESTIONS.map(([question, answer]) => (
          <details key={question} className="group border-b border-line">
            <summary className="flex list-none items-center justify-between gap-6 py-6 text-xl font-semibold [&::-webkit-details-marker]:hidden">
              {question}
              <span className="text-3xl leading-none font-light transition-transform group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <p className="max-w-[42rem] pb-7 text-lg leading-relaxed text-soft">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="bg-ink text-sheet">
      <div className="wrap flex flex-col items-start justify-between gap-10 py-24 md:flex-row md:items-end lg:py-32">
        <h2 className="title max-w-[11ch] text-[clamp(2.8rem,7vw,6.25rem)]">Mostre o projeto pronto.</h2>
        <Link to="/upload" className="btn btn-light !px-8 !py-4 max-sm:w-full">Enviar meu print <ArrowRight className="size-5" /></Link>
      </div>
      <div className="border-t border-white/15">
        <div className="wrap flex flex-wrap items-center justify-between gap-5 py-7 text-[15px] text-white/70">
          <span className="text-sheet"><Logo /></span>
          <span>© {new Date().getFullYear()} RenderAI</span>
        </div>
      </div>
    </footer>
  )
}
