export const LIGHTS = [
  { id: 'dia', label: 'Dia' },
  { id: 'dourada', label: 'Fim de tarde' },
  { id: 'anoitecer', label: 'Anoitecer' },
  { id: 'noite', label: 'Noite' },
  { id: 'nublado', label: 'Nublado' },
] as const

export type LightId = (typeof LIGHTS)[number]['id']

export const lightLabel = (id: string) => LIGHTS.find((l) => l.id === id)?.label ?? id
