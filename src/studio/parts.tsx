import { Check, ChevronDown, EllipsisVertical, Pencil, Pin, PinOff, Play, Trash2, Wand2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { createProject, deleteRenders, organize, type Render } from '../lib/api'
import { EXTRAS } from '../lib/extras'
import { renderName } from '../lib/files'
import { LIGHTS, lightLabel, type LightId } from '../lib/lights'
import { creditCount } from '../lib/plans'
import { useStudio } from './store'

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <h1 className="title text-[clamp(2.1rem,3.6vw,3rem)]">{title}</h1>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  )
}

export function Failure({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="font-medium text-clay">{children}</p> : null
}

export const longDate = (date: string) => new Date(date).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })

/** Quanto do total recebido ainda está disponível. */
export function CreditBar({ onDark }: { onDark?: boolean }) {
  const { balance, usage } = useStudio()
  if (usage.unlimited) {
    return <p className={`text-[15px] tabular-nums ${onDark ? 'text-white/80' : 'text-soft'}`}>{usage.month} {usage.month === 1 ? 'imagem gerada' : 'imagens geradas'} neste mês</p>
  }
  const total = (balance ?? 0) + usage.used
  return (
    <div>
      <div className={`h-2 overflow-hidden rounded-full ${onDark ? 'bg-white/20' : 'bg-line'}`}>
        <div className={`h-full rounded-full ${onDark ? 'bg-white' : 'bg-ink'} transition-[width] duration-500`} style={{ width: `${total ? ((balance ?? 0) / total) * 100 : 0}%` }} />
      </div>
      <p className={`mt-2 text-[15px] tabular-nums ${onDark ? 'text-white/80' : 'text-soft'}`}>{creditCount(usage.used)} usados de {creditCount(total)}</p>
    </div>
  )
}

/** Uma luz por vez ou, com `multiple`, uma versão para cada luz marcada. */
export function LightPicker({ value, onChange, multiple, row }: {
  value: LightId[]
  onChange: (value: LightId[]) => void
  multiple?: boolean
  row?: boolean
}) {
  const choose = (id: LightId) => {
    if (!multiple) return onChange([id])
    const next = value.includes(id) ? value.filter((other) => other !== id) : [...value, id]
    if (next.length) onChange(next)
  }
  return (
    <fieldset>
      <legend className="mb-3 font-medium">Luz{multiple && <span className="font-normal text-soft">, marque uma ou mais</span>}</legend>
      <div className={row ? 'grid grid-cols-3 gap-2.5 sm:grid-cols-5' : 'grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2.5'}>
        {LIGHTS.map(({ id, label }) => (
          <label key={id} className="relative cursor-pointer">
            <input type={multiple ? 'checkbox' : 'radio'} name="light" className="peer sr-only" checked={value.includes(id)} onChange={() => choose(id)} />
            <span className="block overflow-hidden rounded-xl border-2 border-transparent bg-sheet peer-checked:border-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-clay">
              <img src={`/cenas/casa-${id}-960.webp`} alt="" loading="lazy" className="aspect-[2/1] w-full object-cover" />
              {value.includes(id) && (
                <span className="absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full bg-ink text-sheet" aria-hidden="true"><Check className="size-3.5" strokeWidth={2.6} /></span>
              )}
              <span className={`block truncate px-2.5 py-2 font-medium sm:px-3 sm:text-[15px] ${row ? 'text-[13px]' : 'text-[15px]'}`}>{label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Opções que a maioria não precisa ver. `filled` avisa que há algo preenchido ali dentro. */
export function MoreDetails({ filled, children }: { filled: number; children: ReactNode }) {
  return (
    <details className="group rounded-2xl border border-line">
      <summary className="flex list-none items-center justify-between gap-4 px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
        <span>Mais detalhes {filled > 0 && <span className="font-normal text-soft">({filled} {filled === 1 ? 'preenchido' : 'preenchidos'})</span>}</span>
        <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="grid gap-7 border-t border-line p-5">{children}</div>
    </details>
  )
}

export function ExtrasPicker({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  return (
    <fieldset>
      <legend className="font-medium">Dar vida à cena (opcional)</legend>
      <p className="mt-1 mb-3 text-[15px] text-soft">A IA acrescenta só o que você marcar.</p>
      <div className="flex flex-wrap gap-2">
        {EXTRAS.map(({ id, label, icon: Icon }) => (
          <label key={id} className="chip cursor-pointer">
            <input
              type="checkbox" className="sr-only" checked={value.includes(id)}
              onChange={() => onChange(value.includes(id) ? value.filter((other) => other !== id) : [...value, id])}
            />
            <Icon className="size-4" aria-hidden="true" /> {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Notes({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="grid gap-2 font-medium">Observações (opcional)
      <textarea
        className="field min-h-24 resize-y font-normal" maxLength={600} value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Ex.: piso em carvalho claro, parede de tijolo aparente"
      />
    </label>
  )
}

const NEW = 'novo'

/** Escolhe um projeto ou descreve um novo, que só é criado na hora de usar. */
export function useProjectChoice(initial = '') {
  const { refreshProjects } = useStudio()
  const [value, setValue] = useState(initial)
  const [name, setName] = useState('')
  const suggest = (folder: string) => {
    setValue(NEW)
    setName(folder.slice(0, 80))
  }
  const resolve = async () => {
    if (value !== NEW) return value || null
    if (!name.trim()) return null
    const project = await createProject(name)
    await refreshProjects()
    setValue(project.id)
    return project.id
  }
  return { value, setValue, name, setName, suggest, resolve }
}

export function ProjectField({ choice }: { choice: ReturnType<typeof useProjectChoice> }) {
  const { projects } = useStudio()
  return (
    <div className="grid gap-2">
      <label className="grid gap-2 font-medium">Projeto
        <select className="field font-normal" value={choice.value} onChange={(event) => choice.setValue(event.target.value)}>
          <option value="">Sem projeto</option>
          {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          <option value={NEW}>Criar novo projeto…</option>
        </select>
      </label>
      {choice.value === NEW && (
        <input
          className="field" maxLength={80} value={choice.name} aria-label="Nome do novo projeto" placeholder="Nome do novo projeto"
          onChange={(event) => choice.setName(event.target.value)}
        />
      )}
    </div>
  )
}

export function Thumb({ render, className = '' }: { render: Render; className?: string }) {
  // O servidor não extrai quadros: a capa do vídeo é o começo do próprio arquivo.
  if (render.kind === 'video' && render.result) {
    return <video src={`${render.result}#t=0.1`} poster={render.print ?? undefined} muted playsInline preload="metadata" aria-hidden="true" className={`bg-sheet object-cover ${className}`} />
  }
  const src = render.thumb ?? render.result ?? render.print
  return src
    ? <img src={src} alt="" loading="lazy" className={`bg-sheet object-cover ${className} ${render.status === 'processing' ? 'opacity-50' : ''}`} />
    : <span className={`block bg-sheet ${className}`} />
}

const day = (date: string) => new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

/** Fecha um menu aberto ao clicar fora dele ou apertar Esc. */
export function useDismiss(open: boolean, close: () => void) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) close() }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape)
    }
  })
  return box
}

function RenderMenu({ render }: { render: Render }) {
  const { patchRenders } = useStudio()
  const [open, setOpen] = useState(false)
  const [dialog, setDialog] = useState<'nome' | 'excluir' | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const box = useDismiss(open, () => setOpen(false))
  const save = async (change: { name?: string; favorite?: boolean }) => {
    await organize([render.id], change)
    patchRenders([render.id], change)
  }
  const pin = () => {
    setOpen(false)
    setError('')
    save({ favorite: !render.favorite }).catch((failure: Error) => setError(failure.message))
  }
  const show = (which: 'nome' | 'excluir') => {
    setOpen(false)
    setName(render.name ?? '')
    setDialog(which)
  }
  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left font-medium hover:bg-paper'
  const icon = { className: 'size-[18px]', strokeWidth: 1.8, 'aria-hidden': true } as const
  return (
    <>
      <div ref={box} className="absolute right-0 bottom-4">
        <button
          onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Opções de ${renderName(render)}`} title="Opções"
          className={`grid size-9 place-items-center rounded-full hover:bg-sheet ${open ? 'bg-sheet' : ''}`}
        >
          <EllipsisVertical className="size-5" aria-hidden="true" />
        </button>
        {open && (
          <div className="absolute right-0 bottom-full z-10 mb-1 w-44 rounded-2xl border border-line bg-lift p-1.5 shadow-[0_16px_48px_rgb(0_0_0/.25)]">
            <Link to={`/app/imagem/${render.id}`} className={item}>{render.kind === 'video' ? <Play {...icon} /> : <Wand2 {...icon} />} {render.kind === 'video' ? 'Abrir' : 'Editar'}</Link>
            <button className={item} onClick={() => show('nome')}><Pencil {...icon} /> Renomear</button>
            <button className={item} onClick={pin}>{render.favorite ? <PinOff {...icon} /> : <Pin {...icon} />} {render.favorite ? 'Desafixar' : 'Fixar'}</button>
            <button className={`${item} text-clay`} onClick={() => show('excluir')}><Trash2 {...icon} /> Excluir</button>
          </div>
        )}
      </div>
      <Failure>{error}</Failure>
      {dialog === 'nome' && (
        <Confirm title="Renomear" action="Salvar" onClose={() => setDialog(null)} onConfirm={() => save({ name: name.trim() })}>
          <input className="field" aria-label="Nome da imagem" placeholder="Ex.: Sala, vista da varanda" maxLength={120} value={name} onChange={(event) => setName(event.target.value)} onFocus={(event) => event.target.select()} />
        </Confirm>
      )}
      {dialog === 'excluir' && (
        <Confirm
          title={render.kind === 'video' ? 'Excluir este vídeo?' : 'Excluir este render?'} text={render.kind === 'video' ? 'O arquivo é apagado de vez.' : 'A imagem e o print são apagados de vez. Os créditos usados não voltam.'} action="Excluir" onClose={() => setDialog(null)}
          onConfirm={async () => patchRenders((await deleteRenders([render.id])).deleted, null)}
        />
      )}
    </>
  )
}

export function RenderGrid({ renders, selected, onSelect }: {
  renders: Render[]
  selected?: string[]
  onSelect?: (id: string) => void
}) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-x-4 gap-y-7">
      {renders.map((render) => {
        const picked = selected?.includes(render.id)
        const menu = !onSelect && render.status === 'done'
        const body = (
          <>
            <span className="relative block">
              <Thumb render={render} className={`aspect-[4/3] w-full rounded-xl ${picked ? 'outline-2 outline-offset-3 outline-ink' : ''}`} />
              {render.status === 'processing' && (
                <span className="absolute inset-0 grid place-items-center font-medium">Gerando…</span>
              )}
              {render.kind === 'video' && render.status === 'done' && (
                <span className="absolute bottom-3 left-3 grid size-9 place-items-center rounded-full bg-[#121211]/80 text-white"><Play className="size-4 fill-current" aria-label="Vídeo" /></span>
              )}
              {render.favorite && (
                <span className="absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-[#121211]/80 text-white" title="Fixado">
                  <Pin className="size-4 fill-current" aria-label="Fixado" />
                </span>
              )}
              {onSelect && (
                <span className={`absolute top-3 left-3 grid size-6 place-items-center rounded-md border-2 border-white shadow ${picked ? 'bg-[#121211] text-white' : 'bg-black/30'}`}>
                  {picked && <Check className="size-4" />}
                </span>
              )}
            </span>
            <span className={`mt-2.5 block truncate font-medium ${menu ? 'pr-10' : ''}`}>{renderName(render)}</span>
            <span className="flex justify-between gap-2 text-[15px] text-soft">
              <span>{render.kind === 'edit' ? 'Ajuste' : lightLabel(render.light)}</span>
              <span>{day(render.createdAt)}</span>
            </span>
          </>
        )
        return (
          <li key={render.id} className="relative min-w-0">
            {onSelect
              ? <button className="block w-full text-left" aria-pressed={picked} onClick={() => onSelect(render.id)}>{body}</button>
              : <Link to={`/app/imagem/${render.id}`} className="block">{body}</Link>}
            {menu && <RenderMenu render={render} />}
          </li>
        )
      })}
    </ul>
  )
}

/** Janela de confirmação. `children` recebe os campos, quando há algo a preencher. */
export function Confirm({ title, text, action, word, children, onConfirm, onClose }: {
  title: string
  text?: string
  children?: ReactNode
  action: string
  word?: string
  onConfirm: () => Promise<void>
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { dialog.current?.showModal() }, [])
  const confirm = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (failure) {
      setError((failure as Error).message)
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={dialog} onClose={onClose} aria-labelledby="confirm-title"
      className="m-auto w-[min(92vw,440px)] rounded-2xl bg-paper p-7 text-ink backdrop:bg-black/60"
    >
      <form onSubmit={(event) => void confirm(event)}>
        <h2 id="confirm-title" className="text-xl font-semibold">{title}</h2>
        {text && <p className="mt-3 leading-relaxed text-soft">{text}</p>}
        {children && <div className="mt-5">{children}</div>}
        {word && (
          <label className="mt-5 grid gap-2 font-medium">Digite {word} para confirmar
            <input className="field font-normal" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" />
          </label>
        )}
        <div className="mt-4"><Failure>{error}</Failure></div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" className="btn btn-line !px-5 !py-3" onClick={onClose} disabled={busy}>Cancelar</button>
          <button className="btn btn-ink !px-5 !py-3" disabled={busy || (!!word && typed !== word)}>
            {busy ? 'Um instante…' : action}
          </button>
        </div>
      </form>
    </dialog>
  )
}
