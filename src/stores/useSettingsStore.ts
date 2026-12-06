import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// 기기마다 localStorage 에 저장하는 화면 설정.
type Theme = 'light' | 'dark' | null // null 이면 기기(시스템) 설정을 따른다

type SettingsState = {
  theme: Theme
  /** 지도 이동을 부드러운 애니메이션으로 할지(끄면 바로 이동) */
  animate: boolean
  /** 화면 크기·safe area 진단 표시(임시) */
  debug: boolean
  set: (patch: Partial<Pick<SettingsState, 'theme' | 'animate' | 'debug'>>) => void
}

export const resolveDark = (theme: Theme) => (theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches)

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: null,
      animate: true,
      debug: false,
      set: (patch) => set(patch),
    }),
    {
      name: 'jj.settings.v2',
      partialize: ({ theme, animate, debug }) => ({ theme, animate, debug }),
    },
  ),
)

/** 지금 다크 모드인지(구독). */
export const useIsDark = () => useSettingsStore((s) => resolveDark(s.theme))

// <html data-theme> 를 정해 CSS 변수(index.css)가 바뀌게 한다.
const apply = () => {
  document.documentElement.dataset.theme = resolveDark(useSettingsStore.getState().theme) ? 'dark' : 'light'
}
apply()
useSettingsStore.subscribe(apply)
