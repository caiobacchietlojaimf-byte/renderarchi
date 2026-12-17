import { useLayoutEffect, useSyncExternalStore } from 'react'

export const THEMES = [
  { id: 'sistema', label: 'Sistema' },
  { id: 'claro', label: 'Claro' },
  { id: 'escuro', label: 'Escuro' },
] as const
export type Theme = (typeof THEMES)[number]['id']

const KEY = 'renderai-tema'
const dark = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()
const read = (): Theme => THEMES.find(({ id }) => id === localStorage.getItem(KEY))?.id ?? 'sistema'

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme)
  listeners.forEach((notify) => notify())
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  dark.addEventListener('change', notify)
  window.addEventListener('storage', notify)
  return () => {
    listeners.delete(notify)
    dark.removeEventListener('change', notify)
    window.removeEventListener('storage', notify)
  }
}

export const useTheme = () => useSyncExternalStore(subscribe, read)

/** Aplica o tema enquanto a área logada está aberta. */
export function useApplyTheme() {
  const theme = useTheme()
  const system = useSyncExternalStore(subscribe, () => dark.matches)
  const mode = theme === 'escuro' || (theme === 'sistema' && system) ? 'dark' : 'light'
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = mode
    return () => { delete document.documentElement.dataset.theme }
  }, [mode])
}
