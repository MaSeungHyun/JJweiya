import { create } from 'zustand'

// 화면 상태: 어떤 일차를 보는지, 무엇이 선택/열려 있는지. 저장하지 않는다(새로고침하면 처음으로).
type UiState = {
  day: number | null
  /** 지도에서 강조할 장소 */
  selectedId: string | null
  /** 목록을 스크롤하다 맨 위에 걸린 장소(지도만 따라간다) */
  followId: string | null
  detailId: string | null
  editId: string | null
  adding: boolean
  editing: boolean
  askPassword: boolean
  settingsOpen: boolean
  toast: string | null
}

// setDay, setSelectedId … 처럼 값이나 (이전 값) => 새 값 을 받는 setter 를 필드마다 만든다.
type Setters = {
  [K in keyof UiState as `set${Capitalize<K>}`]: (v: UiState[K] | ((prev: UiState[K]) => UiState[K])) => void
}

const initial: UiState = {
  day: null,
  selectedId: null,
  followId: null,
  detailId: null,
  editId: null,
  adding: false,
  editing: false,
  askPassword: false,
  settingsOpen: false,
  toast: null,
}

export const useUiStore = create<UiState & Setters>()((set) => {
  const setters = Object.fromEntries(
    Object.keys(initial).map((key) => [
      `set${key[0].toUpperCase()}${key.slice(1)}`,
      (v: unknown) =>
        set((s) => ({ [key]: typeof v === 'function' ? (v as (p: unknown) => unknown)((s as Record<string, unknown>)[key]) : v })),
    ]),
  ) as Setters
  return { ...initial, ...setters }
})
