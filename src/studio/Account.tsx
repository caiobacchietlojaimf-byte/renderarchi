import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { deleteAccount } from '../lib/api'
import { readPrefs, savePrefs } from '../lib/prefs'
import { supabase } from '../lib/supabase'
import { Confirm, credits, Failure, PageHead } from './parts'
import { useStudio } from './store'

export function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-5 border-t border-line py-9 lg:grid-cols-[280px_minmax(0,560px)]">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {text && <p className="mt-1.5 leading-relaxed text-soft">{text}</p>}
      </div>
      <div>{children}</div>
    </section>
  )
}

/** Formulário com estado de envio; `work` devolve a mensagem de sucesso. */
export function SaveForm({ action, work, reset, children }: {
  action: string
  work: (form: FormData) => Promise<string>
  reset?: boolean
  children: ReactNode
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
        <button className="btn btn-ink !px-5 !py-3" disabled={busy}>{busy ? 'Salvando…' : action}</button>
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

export default function Account() {
  const navigate = useNavigate()
  const { session, balance, usage, renders, more } = useStudio()
  const [removing, setRemoving] = useState(false)
  const prefs = readPrefs(session)
  const email = session.user.email ?? ''
  const done = renders.filter((render) => render.status === 'done').length

  return (
    <>
      <PageHead title="Conta" />
      <Section title="Perfil">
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

      <Section title="Créditos" text={usage.unlimited ? 'Seu plano não gasta créditos.' : 'Cada render ou ajuste usa 1 crédito. Se a geração falhar, ele volta.'}>
        <p className="text-3xl font-semibold text-navy tabular-nums">{usage.unlimited ? 'Sem limite' : balance === null ? 'Indisponível' : credits(balance)}</p>
        <p className="mt-1 text-soft">{done}{more ? '+' : ''} {done === 1 ? 'imagem guardada' : 'imagens guardadas'}</p>
      </Section>

      <Section title="E-mail" text="A troca só vale depois de confirmada pelo link enviado por e-mail.">
        <SaveForm action="Trocar e-mail" work={async (form) => {
          const next = String(form.get('email')).trim()
          if (next === email) throw new Error('Este já é o seu e-mail.')
          fail((await supabase.auth.updateUser({ email: next }, { emailRedirectTo: `${location.origin}/app/conta` })).error)
          return 'Enviamos o link de confirmação.'
        }}>
          <label className="grid gap-2 font-medium">E-mail
            <input name="email" type="email" required className="field font-normal" defaultValue={email} autoComplete="email" />
          </label>
        </SaveForm>
      </Section>

      <Section title="Senha">
        <SaveForm action="Trocar senha" reset work={async (form) => {
          const check = await supabase.auth.signInWithPassword({ email, password: String(form.get('current')) })
          if (check.error) throw new Error(check.error.code === 'invalid_credentials' ? 'A senha atual não confere.' : 'Não foi possível conferir a senha agora.')
          fail((await supabase.auth.updateUser({ password: String(form.get('next')) })).error)
          return 'Senha trocada.'
        }}>
          <label className="grid gap-2 font-medium">Senha atual
            <input name="current" type="password" required className="field font-normal" autoComplete="current-password" />
          </label>
          <label className="grid gap-2 font-medium">Nova senha
            <input name="next" type="password" required minLength={8} className="field font-normal" autoComplete="new-password" />
            <span className="text-[15px] font-normal text-soft">Pelo menos 8 caracteres.</span>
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
