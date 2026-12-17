// Conversa com sketchup/renderai/main.rb. Cada pedido leva um número e a resposta volta com ele.
declare global {
  interface Window {
    sketchup?: { renderai: (id: number, name: string, payload: string) => void }
    renderaiReply: (answer: [number, { error?: string }]) => void
  }
}

export type Warning = 'perspectiva' | 'inclinada' | 'aberta' | 'raiox' | 'texturas' | 'nevoa'

interface Answers {
  model: { title: string; scenes: string[]; warnings: Warning[] }
  capture: { image: string; width: number; height: number; warnings: Warning[] }
  frame: object
  level: { warnings: Warning[] }
  eye: { warnings: Warning[] }
  fix: { warnings: Warning[] }
  save: { saved: string | null }
  open: object
}

const waiting = new Map<number, { resolve: (value: never) => void; reject: (error: Error) => void }>()
let last = 0

window.renderaiReply = ([id, result]) => {
  const call = waiting.get(id)
  waiting.delete(id)
  if (result.error) call?.reject(new Error(result.error))
  else call?.resolve(result as never)
}

export const inSketchUp = () => typeof window.sketchup?.renderai === 'function'

export const ask = <K extends keyof Answers>(name: K, payload: object = {}) =>
  new Promise<Answers[K]>((resolve, reject) => {
    last += 1
    waiting.set(last, { resolve, reject })
    window.sketchup!.renderai(last, name, JSON.stringify(payload))
  })

/** Abre uma página do site no navegador da pessoa. */
export const openSite = (path: string) => void ask('open', { path }).catch(() => {})
