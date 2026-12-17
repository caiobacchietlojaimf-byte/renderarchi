import { Check, ChevronDown, Star } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { createProject, type Render } from '../lib/api'
import { EXTRAS } from '../lib/extras'
import { renderName } from '../lib/files'
import { LIGHTS, lightLabel, type LightId } from '../lib/lights'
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
export const credits = (amount: number) => `${amount} ${amount === 1 ? 'crédito' : 'créditos'}`

/** Quanto do total recebido ainda está disponível. */
export function CreditBar({ onNavy }: { onNavy?: boolean }) {
  const { balance, usage } = useStudio()
  if (usage.unlimited) {
    return <p className={`text-[15px] tabular-nums ${onNavy ? 'text-white/80' : 'text-soft'}`}>{usage.month} {usage.month === 1 ? 'imagem gerada' : 'imagens geradas'} neste mês</p>
  }
  const total = (balance ?? 0) + usage.used
  return (
    <div>
      <div className={`h-2 overflow-hidden rounded-full ${onNavy ? 'bg-white/20' : 'bg-line'}`}>
        <div className={`h-full rounded-full ${onNavy ? 'bg-white' : 'bg-navy'} transition-[width] duration-500`} style={{ width: `${total ? ((balance ?? 0) / total) * 100 : 0}%` }} />
      </div>
      <p className={`mt-2 text-[15px] tabular-nums ${onNavy ? 'text-white/80' : 'text-soft'}`}>{usage.used} {usage.used === 1 ? 'usado' : 'usados'} de {total}</p>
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
                <span className="absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full bg-navy text-sheet" aria-hidden="true"><Check className="size-3.5" strokeWidth={2.6} /></span>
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
  const src = render.thumb ?? render.result ?? render.print
  return src
    ? <img src={src} alt="" loading="lazy" className={`bg-sheet object-cover ${className} ${render.status === 'processing' ? 'opacity-50' : ''}`} />
    : <span className={`block bg-sheet ${className}`} />
}

const day = (date: string) => new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

export function RenderGrid({ renders, selected, onSelect }: {
  renders: Render[]
  selected?: string[]
  onSelect?: (id: string) => void
}) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-x-4 gap-y-7">
      {renders.map((render) => {
        const picked = selected?.includes(render.id)
        const body = (
          <>
            <span className="relative block">
              <Thumb render={render} className={`aspect-[4/3] w-full rounded-xl ${picked ? 'outline-2 outline-offset-3 outline-ink' : ''}`} />
              {render.status === 'processing' && (
                <span className="absolute inset-0 grid place-items-center font-medium">Gerando…</span>
              )}
              {render.favorite && (
                <Star className="absolute top-3 right-3 size-5 fill-white text-white drop-shadow-[0_1px_3px_rgb(0_0_0/.6)]" aria-label="Favorito" />
              )}
              {onSelect && (
                <span className={`absolute top-3 left-3 grid size-6 place-items-center rounded-md border-2 border-white shadow ${picked ? 'bg-[#121211] text-white' : 'bg-black/30'}`}>
                  {picked && <Check className="size-4" />}
                </span>
              )}
            </span>
            <span className="mt-2.5 block truncate font-medium">{renderName(render)}</span>
            <span className="flex justify-between gap-2 text-[15px] text-soft">
              <span>{render.kind === 'edit' ? 'Ajuste' : lightLabel(render.light)}</span>
              <span>{day(render.createdAt)}</span>
            </span>
          </>
        )
        return (
          <li key={render.id} className="min-w-0">
            {onSelect
              ? <button className="block w-full text-left" aria-pressed={picked} onClick={() => onSelect(render.id)}>{body}</button>
              : <Link to={`/app/imagem/${render.id}`} className="block">{body}</Link>}
          </li>
        )
      })}
    </ul>
  )
}

/** Confirmação para o que não tem volta. */
export function Confirm({ title, text, action, word, onConfirm, onClose }: {
  title: string
  text: string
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
  const confirm = async () => {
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
      <h2 id="confirm-title" className="text-xl font-semibold">{title}</h2>
      <p className="mt-3 leading-relaxed text-soft">{text}</p>
      {word && (
        <label className="mt-5 grid gap-2 font-medium">Digite {word} para confirmar
          <input className="field font-normal" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" />
        </label>
      )}
      <div className="mt-4"><Failure>{error}</Failure></div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button className="btn btn-line !px-5 !py-3" onClick={onClose} disabled={busy}>Cancelar</button>
        <button className="btn btn-ink !px-5 !py-3" onClick={() => void confirm()} disabled={busy || (!!word && typed !== word)}>
          {busy ? 'Um instante…' : action}
        </button>
      </div>
    </dialog>
  )
}
