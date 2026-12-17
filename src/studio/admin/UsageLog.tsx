import type { AdminLog } from '../../lib/admin'
import { lightLabel } from '../../lib/lights'
import { Listing, useList, when } from './list'

const TYPES: Record<string, string> = {
  render: 'Imagem', video: 'Vídeo', falha: 'Falha', conta: 'Conta', pedido: 'Pedido', credito: 'Créditos', plano: 'Plano', bloqueio: 'Bloqueio',
}
const detail = (text: string) => text.replace(/^Render, luz (\w+)$/, (_, light: string) => `Render, ${lightLabel(light).toLowerCase()}`)

export default function UsageLog() {
  const list = useList<AdminLog>('log')
  return (
    <Listing
      list={list} placeholder="Buscar por e-mail ou texto" empty="Nada registrado com este filtro."
      filters={[['', 'Tudo'], ['render', 'Imagens'], ['video', 'Vídeos'], ['falha', 'Falhas'], ['conta', 'Contas'], ['pedido', 'Pedidos'], ['credito', 'Créditos'], ['plano', 'Planos'], ['bloqueio', 'Bloqueios']]}
    >
      {list.items?.map((item) => (
        <li key={item.id} className="grid gap-x-6 gap-y-1 px-5 py-3.5 text-[15px] lg:grid-cols-[130px_80px_minmax(0,1fr)_minmax(0,1.3fr)]">
          <span className="text-soft tabular-nums max-lg:order-last">{when(item.createdAt)}</span>
          <span className={`font-medium ${item.type === 'falha' ? 'text-clay' : ''}`}>{TYPES[item.type] ?? item.type}</span>
          <span className="truncate">{item.email ?? (item.type === 'plano' ? 'Todo o site' : 'Conta excluída')}</span>
          <span className="min-w-0 break-words">
            {detail(item.detail)}
            {item.actor && item.actor !== item.email && <span className="text-soft">, por {item.actor}</span>}
          </span>
        </li>
      ))}
    </Listing>
  )
}
