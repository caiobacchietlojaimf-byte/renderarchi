import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import FlowVideo from '../components/FlowVideo'
import Logo from '../components/Logo'
import { usePlans } from '../lib/plans'
import { keptPrint } from '../lib/print'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/useSession'

type Mode = 'entrar' | 'criar' | 'recuperar' | 'nova-senha'

const COPY: Record<Mode, { title: string; action: string }> = {
  entrar: { title: 'Acesse sua conta', action: 'Entrar' },
  criar: { title: 'Crie sua conta', action: 'Criar conta' },
  recuperar: { title: 'Recupere sua senha', action: 'Enviar link' },
  'nova-senha': { title: 'Escolha a nova senha', action: 'Salvar senha' },
}

const ERRORS: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  user_already_exists: 'Já existe uma conta com este e-mail. Entre com a sua senha.',
  weak_password: 'Use uma senha mais forte, com pelo menos 8 caracteres.',
  same_password: 'A nova senha precisa ser diferente da atual.',
  over_email_send_rate_limit: 'Muitos e-mails enviados agora. Espere alguns minutos e tente de novo.',
}

export default function Auth() {
  const session = useSession()
  const [params, setParams] = useSearchParams()
  const param = params.get('modo') ?? ''
  const mode: Mode = param in COPY ? (param as Mode) : 'entrar'
  const wanted = usePlans().find((plan) => plan.id === params.get('plano'))
  const after = wanted ? `/app/planos?plano=${wanted.id}` : keptPrint() ? '/app/render' : '/app'
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const go = (next: Mode) => {
    setError('')
    setNotice('')
    setParams({ modo: next, ...(wanted && { plano: wanted.id }) }, { replace: true })
  }

  if (session && mode !== 'nova-senha') return <Navigate to={after} replace />

  const run = async (email: string, password: string) => {
    if (mode === 'entrar') return (await supabase.auth.signInWithPassword({ email, password })).error
    if (mode === 'criar') {
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { emailRedirectTo: `${location.origin}${wanted ? after : '/app'}` },
      })
      if (!error && !data.session) setNotice(`Enviamos um link de confirmação para ${email}. Abra o e-mail para ativar a conta.`)
      return error
    }
    if (mode === 'recuperar') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth?modo=nova-senha` })
      if (!error) setNotice(`Se houver uma conta com ${email}, o link de recuperação chega em instantes.`)
      return error
    }
    const { error } = await supabase.auth.updateUser({ password })
    if (!error) setParams({}, { replace: true })
    return error
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    setNotice('')
    const failure = await run(String(form.get('email') ?? '').trim(), String(form.get('password') ?? ''))
    if (failure) setError(ERRORS[failure.code ?? ''] ?? 'Não foi possível concluir agora. Tente de novo em instantes.')
    setBusy(false)
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(480px,5fr)_7fr]">
      <main className="flex flex-col px-5 py-7 sm:px-12">
        <div className="flex items-center justify-between">
          <Logo />
          <Link to="/" className="inline-flex items-center gap-2 text-[15px] text-soft hover:text-ink"><ArrowLeft className="size-4" /> Voltar ao site</Link>
        </div>
        <div className="m-auto w-full max-w-[400px] py-14">
          <h1 className="title text-5xl">{COPY[mode].title}</h1>
          {mode === 'criar' && (
            <p className="mt-4 text-lg text-soft">
              {wanted ? `Você começa com 3 renders grátis e confirma o plano ${wanted.name} na próxima tela.` : 'Você começa com 3 renders grátis. Não pedimos cartão.'}
            </p>
          )}
          <form onSubmit={submit} className="mt-9 grid gap-5">
            {mode !== 'nova-senha' && (
              <label className="grid gap-2 font-medium">E-mail
                <input className="field font-normal" name="email" type="email" autoComplete="email" required placeholder="voce@escritorio.com" />
              </label>
            )}
            {mode !== 'recuperar' && (
              <div className="grid gap-2">
                <div className="flex justify-between">
                  <label htmlFor="password" className="font-medium">Senha</label>
                  {mode === 'entrar' && <button type="button" onClick={() => go('recuperar')} className="text-[15px] text-soft underline underline-offset-4 hover:text-ink">Esqueci a senha</button>}
                </div>
                <div className="relative">
                  <input id="password" className="field pr-12" name="password" type={show ? 'text' : 'password'} required minLength={mode === 'entrar' ? undefined : 8} autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'} />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} className="absolute inset-y-0 right-0 px-4 text-soft hover:text-ink">
                    {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
                {mode !== 'entrar' && <span className="text-[15px] text-soft">Pelo menos 8 caracteres.</span>}
              </div>
            )}
            {error && <p role="alert" className="font-medium text-clay">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-sheet p-4 leading-relaxed">{notice}</p>}
            <button className="btn btn-ink w-full !py-4" disabled={busy}>{busy ? 'Um instante…' : COPY[mode].action}</button>
          </form>
          <p className="mt-8 text-soft">
            {mode === 'entrar' ? 'Ainda não tem conta? ' : 'Já tem conta? '}
            <button onClick={() => go(mode === 'entrar' ? 'criar' : 'entrar')} className="font-semibold text-ink underline underline-offset-4">
              {mode === 'entrar' ? 'Criar conta' : 'Entrar'}
            </button>
          </p>
        </div>
      </main>
      <FlowVideo />
    </div>
  )
}
