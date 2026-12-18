/** Movimentos de câmera do vídeo. O texto de cada um fica em `api/_video.ts`. */
export const MOTIONS = [
  { id: 'avanco', label: 'Avanço lento' },
  { id: 'lateral', label: 'Deslize lateral' },
  { id: 'orbita', label: 'Giro suave' },
  { id: 'parada', label: 'Câmera parada' },
] as const

export type MotionId = (typeof MOTIONS)[number]['id']
export interface VideoChoice { motion: MotionId; seconds: 5 | 10 }
