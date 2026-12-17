export const LIGHTS = [
  { id: 'dia', label: 'Dia' },
  { id: 'dourada', label: 'Fim de tarde' },
  { id: 'anoitecer', label: 'Anoitecer' },
  { id: 'noite', label: 'Noite' },
  { id: 'nublado', label: 'Nublado' },
] as const

export type LightId = (typeof LIGHTS)[number]['id']

// Vídeo não escolhe luz: mantém a do original e fica marcado como 'video'.
export const lightLabel = (id: string) => (id === 'video' ? 'Vídeo realista' : LIGHTS.find((l) => l.id === id)?.label ?? id)
