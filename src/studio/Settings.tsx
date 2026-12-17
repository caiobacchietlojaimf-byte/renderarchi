import { Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { deleteAccount } from '../lib/api'
import { LIGHTS, type LightId } from '../lib/lights'
import { readPrefs, savePrefs } from '../lib/prefs'
import { keepPrint } from '../lib/print'
import { supabase } from '../lib/supabase'
import { OrderList, PendingOrder, PlanSummary, useOrders } from './MyPlan'
import { Confirm, Failure, longDate, PageHead } from './parts'
import { ThemePicker } from './Shell'
import { useStudio } from './store'
import Tabs from './Tabs'

function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-5 border-t border-line py-9 first:border-t-0 first:pt-1 lg:grid-cols-[280px_minmax(0,560px)]">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {text && <p className="mt-1.5 leading-relaxed text-soft">{text}</p>}
      </div>
      <div>{children}</div>
    </section>
  )
}

/** Formulário com estado de envio; `work` devolve a mensagem de sucesso. */
function SaveForm({ action, busyText = 'Salvando…', line, work, reset, children }: {
  action: string
  busyText?: string
  /** Botão de contorno, para ações secundárias. */
  line?: boolean
  work: (form: FormData) => Promise<string>
  reset?: boolean
  children?: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setNotice('')
    setError('')
    try {
      setNotice(await work(new FormData(form)))
      if (reset) form.reset()
    } catch (failure) {
      setError((failure as Error).message)
    }
    setBusy(false)
  }
  return (
    <form onSubmit={submit} onChange={() => setNotice('')} className="grid gap-5">
      {children}
      <Failure>{error}</Failure>
      <div className="flex flex-wrap items-center gap-4">
        <button className={`btn ${line ? 'btn-line' : 'btn-ink'} !px-5 !py-3`} disabled={busy}>{busy ? busyText : action}</button>
        <p role="status" className="text-soft">{notice}</p>
      </div>
    </form>
  )
}

const ERRORS: Record<string, string> = {
  email_exists: 'Este e-mail já está em uso.',
  email_address_invalid: 'Confira o e-mail digitado.',
  over_email_send_rate_limit: 'Muitos e-mails enviados agora. Espere alguns minutos e tente de novo.',
  weak_password: 'Use uma senha mais forte, com pelo menos 8 caracteres.',
  same_password: 'A nova senha precisa ser diferente da atual.',
}
const fail = (error: { code?: string } | null) => {
  if (error) throw new Error(ERRORS[error.code ?? ''] ?? 'Não foi possível salvar agora. Tente de novo em instantes.')
}

function Password({ label, name, hint, fresh }: { label: string; name: string; hint?: string; fresh?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <div className="grid gap-2">
      <label htmlFor={name} className="font-medium">{label}</label>
      <div className="relative">
        <input id={name} name={name} type={show ? 'text' : 'password'} required minLength={fresh ? 8 : undefined} className="field pr-12" autoComplete={fresh ? 'new-password' : 'current-password'} aria-describedby={hint && `${name}-dica`} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Ocultar a senha' : 'Mostrar a senha'} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-soft hover:text-ink">
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      {hint && <p id={`${name}-dica`} className="text-[15px] text-soft">{hint}</p>}
    </div>
  )
}

function Profile() {
  const navigate = useNavigate()
  const { session } = useStudio()
  const [removing, setRemoving] = useState(false)
  const prefs = readPrefs(session)
  const email = session.user.email ?? ''
  return (
    <>
      <Section title="Perfil" text={`Conta criada em ${longDate(session.user.created_at)}.`}>
        <SaveForm action="Salvar" work={async (form) => {
          await savePrefs({ name: String(form.get('name')).trim(), office: String(form.get('office')).trim() })
          return 'Salvo.'
        }}>
          <label className="grid gap-2 font-medium">Nome
            <input name="name" className="field font-normal" maxLength={80} defaultValue={prefs.name} autoComplete="name" />
          </label>
          <label className="grid gap-2 font-medium">Escritório (opcional)
            <input name="office" className="field font-normal" maxLength={80} defaultValue={prefs.office} autoComplete="organization" />
          </label>
        </SaveForm>
      </Section>

      <Section title="E-mail" text="A troca só vale depois de confirmada pelo link enviado por e-mail.">
        <SaveForm action="Trocar e-mail" work={async (form) => {
          const next = String(form.get('email')).trim()
          if (next === email) throw new Error('Este já é o seu e-mail.')
          fail((await supabase.auth.updateUser({ email: next }, { emailRedirectTo: `${location.origin}/app/configuracoes` })).error)
          return 'Enviamos o link de confirmação.'
        }}>
          <label className="grid gap-2 font-medium">E-mail
            <input name="email" type="email" required className="field font-normal" defaultValue={email} autoComplete="email" />
          </label>
        </SaveForm>
      </Section>

      <Section title="Excluir conta" text="Apaga seus renders, prints, projetos e créditos. Não tem volta.">
        <button className="btn btn-line !px-5 !py-3 text-clay" onClick={() => setRemoving(true)}>Excluir minha conta</button>
      </Section>
      {removing && (
        <Confirm
          title="Excluir sua conta?" text="Todos os renders, prints, projetos e créditos são apagados de vez. Baixe antes o que quiser guardar."
          word="EXCLUIR" action="Excluir conta" onClose={() => setRemoving(false)}
          onConfirm={async () => {
            await deleteAccount()
            await supabase.auth.signOut({ scope: 'local' })
            navigate('/')
          }}
        />
      )}
    </>
  )
}

function MyPlan() {
  const { usage } = useStudio()
  const { orders, loaded, load, pending } = useOrders()
  const paid = Boolean(usage.planUntil)
  return (
    <>
      {pending && <PendingOrder order={pending} reload={load} />}
      <PlanSummary />
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
        {paid && !pending && <Link to={`/app/pagamento/${usage.plan}`} className="btn btn-ink !px-5 !py-3">Renovar por mais um mês</Link>}
        <Link to="/app/planos" className={`btn !px-5 !py-3 ${paid || pending ? 'btn-line' : 'btn-ink'}`}>{paid ? (usage.unlimited ? 'Trocar de plano' : 'Comprar créditos ou trocar de plano') : 'Ver planos'}</Link>
      </div>
      <p className="mt-5 max-w-[46rem] leading-relaxed text-soft">
        {paid
          ? 'Não há cobrança automática. Se você não renovar, a conta volta para o plano Grátis no fim do período, com seus renders guardados.'
          : 'Cada render ou ajuste usa 10 créditos. Se a geração falhar, eles voltam.'}
      </p>
      <section className="mt-12">
        <h2 className="mb-4 text-2xl font-semibold">Pedidos</h2>
        {orders.length ? <OrderList orders={orders} /> : loaded && <p className="text-soft">Suas compras aparecem aqui.</p>}
      </section>
    </>
  )
}

function Access() {
  const navigate = useNavigate()
  const { session } = useStudio()
  const email = session.user.email ?? ''
  return (
    <>
      <Section title="Alterar senha" text="Use pelo menos 8 caracteres.">
        <SaveForm action="Alterar senha" reset work={async (form) => {
          const next = String(form.get('next'))
          if (next !== form.get('again')) throw new Error('As duas senhas novas não são iguais.')
          const check = await supabase.auth.signInWithPassword({ email, password: String(form.get('current')) })
          if (check.error) throw new Error(check.error.code === 'invalid_credentials' ? 'A senha atual não confere.' : 'Não foi possível conferir a senha agora.')
          fail((await supabase.auth.updateUser({ password: next })).error)
          return 'Senha alterada.'
        }}>
          <Password label="Senha atual" name="current" />
          <Password label="Nova senha" name="next" fresh />
          <Password label="Repita a nova senha" name="again" fresh />
        </SaveForm>
      </Section>

      <Section title="Esqueceu a senha atual?" text={`Enviamos um link para ${email}.`}>
        <SaveForm action="Receber link" busyText="Enviando…" line work={async () => {
          fail((await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth?modo=nova-senha` })).error)
          return 'Link enviado. Confira também o spam.'
        }} />
      </Section>

      <Section title="Outros aparelhos" text="Encerra a conta aberta em outros computadores e celulares. Este continua conectado.">
        <SaveForm action="Sair dos outros aparelhos" busyText="Saindo…" line work={async () => {
          const { error } = await supabase.auth.signOut({ scope: 'others' })
          if (error) throw new Error('Não foi possível encerrar agora. Tente de novo em instantes.')
          return 'Pronto. Pode levar até uma hora para valer em todos.'
        }} />
      </Section>

      <Section title="Sair da conta">
        <button className="btn btn-line !px-5 !py-3" onClick={async () => {
          keepPrint(null)
          await supabase.auth.signOut({ scope: 'local' })
          navigate('/')
        }}>Sair deste aparelho</button>
      </Section>
    </>
  )
}

function Preferences() {
  const { session } = useStudio()
  const [prefs] = useState(() => readPrefs(session))
  return (
    <>
      <Section title="Tema" text="Sistema acompanha o claro ou escuro do seu computador.">
        <div className="max-w-[420px]"><ThemePicker /></div>
      </Section>
      <Section title="Padrão dos renders" text="Já vem preenchido em todo render novo. Dá para mudar na hora.">
        <SaveForm action="Salvar" work={async (form) => {
          await savePrefs({ light: form.get('light') as LightId, notes: String(form.get('notes')).trim() })
          return 'Salvo.'
        }}>
          <label className="grid gap-2 font-medium">Luz
            <select name="light" className="field font-normal" defaultValue={prefs.light}>
              {LIGHTS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-2 font-medium">Observações
            <textarea name="notes" className="field min-h-28 resize-y font-normal" maxLength={600} defaultValue={prefs.notes} placeholder="Ex.: marcenaria sempre em freijó, metais em preto fosco" />
          </label>
        </SaveForm>
      </Section>
    </>
  )
}

const AREAS = [
  { id: 'conta', label: 'Conta', view: Profile },
  { id: 'plano', label: 'Meu plano', view: MyPlan },
  { id: 'senha', label: 'Senha e acesso', view: Access },
  { id: 'preferencias', label: 'Tema e renders', view: Preferences },
]

export default function Settings() {
  const { area = 'conta' } = useParams()
  const current = AREAS.find(({ id }) => id === area)
  if (!current) return <Navigate to="/app/configuracoes" replace />
  const View = current.view
  return (
    <>
      <PageHead title="Configurações" />
      <Tabs base="/app/configuracoes" label="Áreas das configurações" tabs={AREAS} />
      <div><View /></div>
    </>
  )
}
