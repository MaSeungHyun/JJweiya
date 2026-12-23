export type CountryPreset = {
  label: string
  region: string
  center: { lat: number; lng: number }
}

export const COUNTRY_PRESETS: CountryPreset[] = [
  { label: '일본', region: 'jp', center: { lat: 35.68, lng: 139.74 } },
  { label: '한국', region: 'kr', center: { lat: 37.5665, lng: 126.978 } },
  { label: '대만', region: 'tw', center: { lat: 25.033, lng: 121.5654 } },
  { label: '태국', region: 'th', center: { lat: 13.7563, lng: 100.5018 } },
  { label: '베트남', region: 'vn', center: { lat: 21.0285, lng: 105.8542 } },
  { label: '싱가포르', region: 'sg', center: { lat: 1.3521, lng: 103.8198 } },
  { label: '홍콩', region: 'hk', center: { lat: 22.3193, lng: 114.1694 } },
  { label: '중국', region: 'cn', center: { lat: 31.2304, lng: 121.4737 } },
  { label: '프랑스', region: 'fr', center: { lat: 48.8566, lng: 2.3522 } },
  { label: '이탈리아', region: 'it', center: { lat: 41.9028, lng: 12.4964 } },
  { label: '스페인', region: 'es', center: { lat: 40.4168, lng: -3.7038 } },
  { label: '영국', region: 'gb', center: { lat: 51.5074, lng: -0.1278 } },
  { label: '미국', region: 'us', center: { lat: 40.7128, lng: -74.006 } },
  { label: '호주', region: 'au', center: { lat: -33.8688, lng: 151.2093 } },
]

export const QUICK_COUNTRIES = ['일본', '한국', '대만', '태국', '베트남', '프랑스', '미국']

export function resolveCountryPreset(country?: string): CountryPreset {
  const name = country?.trim()
  if (!name) return COUNTRY_PRESETS[0]
  const found = COUNTRY_PRESETS.find((c) => name.includes(c.label) || c.label.includes(name))
  return found ?? { label: name, region: 'kr', center: { lat: 37.5665, lng: 126.978 } }
}
