import { Armchair, BookOpen, Dog, Flame, Footprints, Leaf, UtensilsCrossed, Wind } from 'lucide-react'

// Os textos enviados à IA ficam no servidor, em api/_lib.ts, com os mesmos ids.
export const EXTRAS = [
  { id: 'pessoa', label: 'Pessoa passando', icon: Footprints },
  { id: 'cafe', label: 'Café e livro', icon: BookOpen },
  { id: 'mesa', label: 'Mesa posta', icon: UtensilsCrossed },
  { id: 'tecidos', label: 'Manta e tecidos', icon: Armchair },
  { id: 'cortinas', label: 'Luz na cortina', icon: Wind },
  { id: 'plantas', label: 'Plantas', icon: Leaf },
  { id: 'fogo', label: 'Lareira ou velas', icon: Flame },
  { id: 'pet', label: 'Cão ou gato', icon: Dog },
]

export const extraLabel = (id: string) => EXTRAS.find((extra) => extra.id === id)?.label ?? id
