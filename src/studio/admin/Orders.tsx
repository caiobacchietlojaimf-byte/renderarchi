import { Check, Clock, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import { settleOrder, type AdminOrder } from '../../lib/admin'
import { credits, money } from '../../lib/plans'
import { Confirm } from '../parts'
import { useStudio } from '../store'
import { Listing, useList, when } from './list'

const STATUS = {
  pendente: { label: 'Pendente', icon: Clock },
  pago: { label: 'Pago', icon: Check },
  cancelado: { label: 'Cancelado', icon: X },
  reembolsado: { label: 'Reembolsado', icon: RotateCcw },
}
const ASK = {
  pago: { title: 'Confirmar o pagamento?', action: 'Confirmar pagamento', text: 'O Pix do site confirma sozinho. Use isto só se você recebeu por outro caminho. O plano ou os créditos entram na conta agora.' },
  cancelado: { title: 'Cancelar o pedido?', action: 'Cancelar pedido', text: 'O pedido sai dos pendentes. A pessoa pode pedir de novo quando quiser.' },
  reembolsado: { title: 'Marcar como reembolsado?', action: 'Marcar reembolso', text: 'O que este pedido liberou sai da conta: os créditos e, se for plano, o mês. A devolução do dinheiro é feita por você, no painel da Sync Pay.' },
}

export default function Orders() {
  const { refresh } = useStudio()
  const list = useList<AdminOrder>('pedidos')
  const [ask, setAsk] = useState<{ order: AdminOrder; status: keyof typeof ASK } | null>(null)

  return (
    <>
      <Listing
        list={list} placeholder="Buscar por e-mail ou número"
        filters={[['', 'Todos'], ['pendente', 'Pendentes'], ['pago', 'Pagos'], ['cancelado', 'Cancelados'], ['reembolsado', 'Reembolsados']]}
        empty={list.filter || list.search ? 'Nenhum pedido com este filtro.' : 'Os pedidos aparecem aqui quando alguém assinar um plano.'}
      >
        {list.items?.map((order) => {
          const { label, icon: Icon } = STATUS[order.status]
          return (
            <li key={order.id} className="grid items-center gap-x-6 gap-y-3 p-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_130px_310px]">
              <div className="min-w-0">
                <p className="truncate font-semibold">{order.email ?? 'Conta excluída'}</p>
                <p className="text-[15px] text-soft">Pedido {order.number}, {when(order.createdAt)}</p>
              </div>
              <div className="text-[15px]">
                <p className="font-medium">{order.plan}, {order.cents ? money(order.cents) : 'cortesia'}</p>
                <p className="text-soft">{order.images === null ? 'Sem limite' : credits(order.images)}</p>
              </div>
              <p className="flex items-center gap-2 font-medium"><Icon className={`size-4 ${order.status === 'pago' ? 'text-ink' : 'text-soft'}`} aria-hidden="true" /> {label}</p>
              <div className="flex flex-wrap gap-2 empty:hidden xl:justify-end">
                {order.status === 'pendente' && (
                  <>
                    <button className="btn btn-ink !px-4 !py-2.5" onClick={() => setAsk({ order, status: 'pago' })}>Confirmar pagamento</button>
                    <button className="btn btn-line !px-4 !py-2.5" onClick={() => setAsk({ order, status: 'cancelado' })}>Cancelar</button>
                  </>
                )}
                {order.status === 'pago' && order.email && (
                  <button className="btn btn-line !px-4 !py-2.5" onClick={() => setAsk({ order, status: 'reembolsado' })}>{order.cents ? 'Reembolsar' : 'Retirar cortesia'}</button>
                )}
              </div>
            </li>
          )
        })}
      </Listing>
      {ask && (
        <Confirm
          title={ASK[ask.status].title} action={ASK[ask.status].action} onClose={() => setAsk(null)}
          text={`Pedido ${ask.order.number}, ${ask.order.email ?? 'conta excluída'}, ${ask.order.plan}. ${ASK[ask.status].text}`}
          onConfirm={async () => {
            await settleOrder(ask.order.id, ask.status)
            await list.reload()
            // O pedido pode ser da própria conta do administrador.
            refresh().catch(() => {})
          }}
        />
      )}
    </>
  )
}
