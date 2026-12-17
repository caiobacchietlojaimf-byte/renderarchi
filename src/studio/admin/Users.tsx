import { useEffect, useState, type FormEvent } from 'react'
import { adjustCredits, blockUser, giftPlan, readPlans, type AdminPlan, type AdminUser } from '../../lib/admin'
import { creditCount } from '../../lib/plans'
import { Confirm, Failure } from '../parts'
import { useStudio } from '../store'
import { Cell, Listing, shortDate, useList } from './list'

export default function Users() {
  const { session, refresh } = useStudio()
  const list = useList<AdminUser>('usuarios')
  const [plans, setPlans] = useState<AdminPlan[]>([])
  const [openId, setOpenId] = useState('')
  useEffect(() => {
    readPlans().then((data) => setPlans(data.items.filter((plan) => plan.kind === 'plano')), () => {})
  }, [])

  return (
    <Listing
      list={list} placeholder="Buscar por e-mail ou nome" empty="Nenhuma conta encontrada."
      filters={[['', 'Todas'], ['assinantes', 'Assinantes'], ['bloqueadas', 'Bloqueadas']]}
    >
      {list.items?.map((user) => (
        <li key={user.id} className="p-5">
          <div className="grid items-center gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_90px_80px_130px_auto]">
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.email}</p>
              <p className="text-[15px] text-soft">
                {[
                  user.name, `Plano ${user.plan}${user.planUntil ? ` até ${shortDate(user.planUntil)}` : ''}`,
                  user.admin && 'Administrador', user.blocked && 'Bloqueada', !user.confirmed && 'E-mail não confirmado',
                ].filter(Boolean).join(', ')}
              </p>
            </div>
            <Cell label="Créditos">{user.unlimited ? 'Sem limite' : creditCount(user.balance)}</Cell>
            <Cell label="Imagens">{user.used}</Cell>
            <Cell label="Último acesso">{shortDate(user.lastSeen)}</Cell>
            <button className="btn btn-line !px-4 !py-2.5" aria-expanded={openId === user.id} onClick={() => setOpenId(openId === user.id ? '' : user.id)}>Gerenciar</button>
          </div>
          {openId === user.id && (
            <Manage
              user={user} plans={plans} self={user.id === session.user.id}
              onDone={async () => {
                await list.reload()
                if (user.id === session.user.id) refresh().catch(() => {})
              }}
            />
          )}
        </li>
      ))}
    </Listing>
  )
}

function Manage({ user, plans, self, onDone }: { user: AdminUser; plans: AdminPlan[]; self: boolean; onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [blocking, setBlocking] = useState(false)

  const run = async (work: () => Promise<string>) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      setNotice(await work())
      await onDone()
    } catch (failure) {
      setError((failure as Error).message)
    }
    setBusy(false)
  }
  const credit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const remove = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'tirar'
    const amount = Number(new FormData(form).get('amount'))
    void run(async () => {
      const { balance } = await adjustCredits(user.id, remove ? -amount : amount)
      form.reset()
      return `Saldo atualizado para ${balance.toLocaleString('pt-BR')} créditos.`
    })
  }
  const gift = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const chosen = new FormData(event.currentTarget).get('plan')
    const plan = plans.find(({ id }) => id === chosen)
    if (plan) {
      void run(async () => {
        await giftPlan(user.id, plan.id)
        return `Um mês do plano ${plan.name} ativado.`
      })
    }
  }
  const unblock = () => void run(async () => {
    await blockUser(user.id, false)
    return 'Conta desbloqueada.'
  })

  return (
    <div className="mt-5 grid gap-6 rounded-xl bg-sheet p-5">
      <div className="grid gap-6 xl:grid-cols-2">
        <form onSubmit={credit} className="grid content-start gap-2">
          <label htmlFor={`creditos-${user.id}`} className="font-medium">Créditos</label>
          <div className="flex flex-wrap gap-2.5">
            <input id={`creditos-${user.id}`} name="amount" type="number" min={10} max={100000} step={10} required className="field !w-32 !bg-lift !py-2.5" placeholder="Quantos" />
            <button name="action" value="somar" disabled={busy} className="btn btn-ink !px-5 !py-2.5">Adicionar</button>
            <button name="action" value="tirar" disabled={busy} className="btn btn-line !px-5 !py-2.5">Tirar</button>
          </div>
        </form>
        {plans.length > 0 && (
          <form onSubmit={gift} className="grid content-start gap-2">
            <label htmlFor={`plano-${user.id}`} className="font-medium">Dar um mês de plano, sem cobrar</label>
            <div className="flex flex-wrap gap-2.5">
              <select id={`plano-${user.id}`} name="plan" className="field !w-40 !bg-lift !py-2.5">
                {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
              </select>
              <button disabled={busy} className="btn btn-line !px-5 !py-2.5">Ativar</button>
            </div>
          </form>
        )}
      </div>
      <p role="status" className="font-medium empty:hidden">{notice}</p>
      <Failure>{error}</Failure>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <p className="text-[15px] text-soft">Conta criada em {shortDate(user.createdAt)}</p>
        {!self && (user.blocked
          ? <button disabled={busy} className="btn btn-line !px-5 !py-2.5" onClick={unblock}>Desbloquear</button>
          : <button disabled={busy} className="btn btn-line !px-5 !py-2.5 text-clay" onClick={() => setBlocking(true)}>Bloquear conta</button>)}
      </div>
      {blocking && (
        <Confirm
          title="Bloquear esta conta?" action="Bloquear conta" onClose={() => setBlocking(false)}
          text={`${user.email} continua entrando e vendo a biblioteca, mas não gera novas imagens. Você pode desbloquear quando quiser.`}
          onConfirm={async () => {
            await blockUser(user.id, true)
            await onDone()
          }}
        />
      )}
    </div>
  )
}
