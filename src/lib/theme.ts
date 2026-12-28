import { resolveTripCountry } from './countries'

/** 여행 테마로 고를 수 있는 6가지 단색 프리셋 */
export type TripThemeColor = 'blue' | 'red' | 'teal' | 'orange' | 'indigo' | 'green'

/** 폼에서 고르는 값. 'auto' 는 나라 국기 색(단색 또는 두 색 그라데이션)을 따른다. */
export type TripThemeChoice = 'auto' | TripThemeColor

export const TRIP_THEMES: { id: TripThemeColor; label: string; swatchClass: string }[] = [
  { id: 'blue', label: '블루', swatchClass: 'bg-theme-blue' },
  { id: 'red', label: '레드', swatchClass: 'bg-theme-red' },
  { id: 'teal', label: '틸', swatchClass: 'bg-theme-teal' },
  { id: 'orange', label: '오렌지', swatchClass: 'bg-theme-orange' },
  { id: 'indigo', label: '인디고', swatchClass: 'bg-theme-indigo' },
  { id: 'green', label: '그린', swatchClass: 'bg-theme-green' },
]

export function isTripThemeColor(value: unknown): value is TripThemeColor {
  return typeof value === 'string' && TRIP_THEMES.some((t) => t.id === value)
}

export type TripThemeSource = {
  themeColor?: string | null
  country?: string | null
  countryCode?: string | null
}

export type ResolvedTripTheme = {
  /** 글자·테두리·아이콘에 쓰는 기본 포인트 색 (data-trip-theme) */
  theme: TripThemeColor
  /** 국기 두 색 그라데이션의 끝 색 (data-trip-theme-to). 없으면 단색 */
  themeTo?: TripThemeColor
}

/**
 * 여행에 저장된 themeColor 가 6가지 프리셋 중 하나면 그 단색을 쓴다.
 * 없거나 'auto' 면 나라 국기 색(defaultTheme + 선택적 accentSecondary)을 쓰고, 나라를 모르면 블루.
 */
export function resolveTripThemeSet(trip: TripThemeSource | null | undefined): ResolvedTripTheme {
  if (trip && isTripThemeColor(trip.themeColor)) return { theme: trip.themeColor }
  const country = trip ? resolveTripCountry(trip) : undefined
  if (!country) return { theme: 'blue' }
  const themeTo = country.accentSecondary
  return themeTo && themeTo !== country.defaultTheme ? { theme: country.defaultTheme, themeTo } : { theme: country.defaultTheme }
}

/** 여행의 기본 포인트 색 하나. */
export function resolveTripTheme(trip: TripThemeSource | null | undefined): TripThemeColor {
  return resolveTripThemeSet(trip).theme
}

/** 요소에 그대로 펼쳐 넣을 data 속성. */
export function tripThemeAttrs(resolved: ResolvedTripTheme): { 'data-trip-theme': TripThemeColor; 'data-trip-theme-to'?: TripThemeColor } {
  return resolved.themeTo
    ? { 'data-trip-theme': resolved.theme, 'data-trip-theme-to': resolved.themeTo }
    : { 'data-trip-theme': resolved.theme }
}
