import { useSyncExternalStore } from 'react'

// 기기마다 localStorage 에 저장하는 화면 설정.
type Settings = {
  /** null 이면 기기(시스템) 설정을 따른다. */
  theme: 'light' | 'dark' | null
  /** 지도 이동을 부드러운 애니메이션으로 할지(끄면 바로 이동) */
  animate: boolean
  /** 화면 크기·safe area 진단 표시(임시) */
  debug: boolean
}

const KEY = 'jj.settings'
const systemDark = () => matchMedia('(prefers-color-scheme: dark)').matches

function load(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return { theme: s?.theme === 'light' || s?.theme === 'dark' ? s.theme : null, animate: s?.animate !== false, debug: s?.debug === true }
  } catch {
    return { theme: null, animate: true, debug: false }
  }
}

let state = load()
const listeners = new Set<() => void>()

export const isDark = (s: Settings = state) => (s.theme ? s.theme === 'dark' : systemDark())

function apply() {
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light'
}
apply()

export function updateSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch }
  localStorage.setItem(KEY, JSON.stringify(state))
  apply()
  listeners.forEach((l) => l())
}

export function useSettings() {
  const s = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => void listeners.delete(cb)),
    () => state,
  )
  return { ...s, dark: isDark(s) }
}
