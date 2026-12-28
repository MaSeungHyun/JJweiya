import type { TripThemeColor } from './theme'

export type CountryRegion =
  | '동아시아'
  | '동남아시아'
  | '유럽'
  | '북미·중남미'
  | '오세아니아'
  | '중동·서남아시아'
  | '아프리카'

export type Country = {
  /** 한국어 이름 */
  name: string
  /** 영어 이름 (검색용) */
  englishName: string
  /** ISO 3166-1 alpha-2 코드 (대문자) */
  code: string
  /** 국기에서 가져온 기본 테마 색 (글자·테두리·아이콘 포인트) */
  defaultTheme: TripThemeColor
  /** 국기에 두 가지 대표색이 있을 때 그라데이션 끝 색. 없으면 단색 */
  accentSecondary?: TripThemeColor
  region: CountryRegion
  center: { lat: number; lng: number }
  /** 장소가 아직 없을 때 지도를 보여 줄 기본 줌 */
  zoom: number
  /** 예전 여행에 저장된 도시 이름 등, 이 나라로 알아들을 다른 표기 */
  aliases?: string[]
}

export const COUNTRY_REGIONS: CountryRegion[] = [
  '동아시아',
  '동남아시아',
  '유럽',
  '북미·중남미',
  '오세아니아',
  '중동·서남아시아',
  '아프리카',
]

export const COUNTRIES: Country[] = [
  // 동아시아
  { name: '한국', englishName: 'South Korea', code: 'KR', defaultTheme: 'blue', accentSecondary: 'red', region: '동아시아', center: { lat: 37.5665, lng: 126.978 }, zoom: 11, aliases: ['대한민국', 'Korea', '서울', '부산', '제주'] },
  { name: '일본', englishName: 'Japan', code: 'JP', defaultTheme: 'red', region: '동아시아', center: { lat: 35.68, lng: 139.74 }, zoom: 11, aliases: ['도쿄', '오사카', '교토', '후쿠오카', '삿포로', '오키나와', 'Tokyo', 'Osaka'] },
  { name: '대만', englishName: 'Taiwan', code: 'TW', defaultTheme: 'green', region: '동아시아', center: { lat: 25.033, lng: 121.5654 }, zoom: 11, aliases: ['타이베이', 'Taipei'] },
  { name: '홍콩', englishName: 'Hong Kong', code: 'HK', defaultTheme: 'red', region: '동아시아', center: { lat: 22.3193, lng: 114.1694 }, zoom: 12 },
  { name: '마카오', englishName: 'Macau', code: 'MO', defaultTheme: 'green', region: '동아시아', center: { lat: 22.1987, lng: 113.5439 }, zoom: 12, aliases: ['Macao'] },
  { name: '중국', englishName: 'China', code: 'CN', defaultTheme: 'red', region: '동아시아', center: { lat: 31.2304, lng: 121.4737 }, zoom: 10, aliases: ['상하이', '베이징', 'Shanghai', 'Beijing'] },
  { name: '몽골', englishName: 'Mongolia', code: 'MN', defaultTheme: 'red', accentSecondary: 'blue', region: '동아시아', center: { lat: 47.8864, lng: 106.9057 }, zoom: 11 },

  // 동남아시아
  { name: '태국', englishName: 'Thailand', code: 'TH', defaultTheme: 'indigo', accentSecondary: 'red', region: '동남아시아', center: { lat: 13.7563, lng: 100.5018 }, zoom: 11, aliases: ['방콕', 'Bangkok'] },
  { name: '베트남', englishName: 'Vietnam', code: 'VN', defaultTheme: 'red', region: '동남아시아', center: { lat: 21.0285, lng: 105.8542 }, zoom: 11, aliases: ['다낭', '하노이', '호치민', 'Da Nang'] },
  { name: '싱가포르', englishName: 'Singapore', code: 'SG', defaultTheme: 'red', region: '동남아시아', center: { lat: 1.3521, lng: 103.8198 }, zoom: 12 },
  { name: '인도네시아', englishName: 'Indonesia', code: 'ID', defaultTheme: 'red', region: '동남아시아', center: { lat: -8.4095, lng: 115.1889 }, zoom: 9, aliases: ['발리', 'Bali'] },
  { name: '필리핀', englishName: 'Philippines', code: 'PH', defaultTheme: 'blue', accentSecondary: 'red', region: '동남아시아', center: { lat: 14.5995, lng: 120.9842 }, zoom: 10, aliases: ['세부', '보라카이', 'Cebu'] },
  { name: '말레이시아', englishName: 'Malaysia', code: 'MY', defaultTheme: 'blue', accentSecondary: 'red', region: '동남아시아', center: { lat: 3.139, lng: 101.6869 }, zoom: 10, aliases: ['쿠알라룸푸르'] },
  { name: '라오스', englishName: 'Laos', code: 'LA', defaultTheme: 'red', accentSecondary: 'blue', region: '동남아시아', center: { lat: 17.9757, lng: 102.6331 }, zoom: 11 },
  { name: '캄보디아', englishName: 'Cambodia', code: 'KH', defaultTheme: 'blue', accentSecondary: 'red', region: '동남아시아', center: { lat: 11.5564, lng: 104.9282 }, zoom: 11 },

  // 유럽
  { name: '프랑스', englishName: 'France', code: 'FR', defaultTheme: 'blue', accentSecondary: 'red', region: '유럽', center: { lat: 48.8566, lng: 2.3522 }, zoom: 11, aliases: ['파리', 'Paris'] },
  { name: '이탈리아', englishName: 'Italy', code: 'IT', defaultTheme: 'green', accentSecondary: 'red', region: '유럽', center: { lat: 41.9028, lng: 12.4964 }, zoom: 11, aliases: ['로마', 'Rome'] },
  { name: '스페인', englishName: 'Spain', code: 'ES', defaultTheme: 'red', accentSecondary: 'orange', region: '유럽', center: { lat: 40.4168, lng: -3.7038 }, zoom: 11, aliases: ['바르셀로나', '마드리드', 'Barcelona'] },
  { name: '영국', englishName: 'United Kingdom', code: 'GB', defaultTheme: 'indigo', accentSecondary: 'red', region: '유럽', center: { lat: 51.5074, lng: -0.1278 }, zoom: 11, aliases: ['UK', 'England', '런던', 'London'] },
  { name: '스위스', englishName: 'Switzerland', code: 'CH', defaultTheme: 'red', region: '유럽', center: { lat: 46.948, lng: 7.4474 }, zoom: 10 },
  { name: '독일', englishName: 'Germany', code: 'DE', defaultTheme: 'orange', accentSecondary: 'red', region: '유럽', center: { lat: 52.52, lng: 13.405 }, zoom: 11, aliases: ['베를린', 'Berlin'] },
  { name: '체코', englishName: 'Czechia', code: 'CZ', defaultTheme: 'blue', accentSecondary: 'red', region: '유럽', center: { lat: 50.0755, lng: 14.4378 }, zoom: 11, aliases: ['Czech Republic', '프라하', 'Prague'] },
  { name: '오스트리아', englishName: 'Austria', code: 'AT', defaultTheme: 'red', region: '유럽', center: { lat: 48.2082, lng: 16.3738 }, zoom: 11, aliases: ['빈', 'Vienna'] },
  { name: '헝가리', englishName: 'Hungary', code: 'HU', defaultTheme: 'red', accentSecondary: 'green', region: '유럽', center: { lat: 47.4979, lng: 19.0402 }, zoom: 11, aliases: ['부다페스트', 'Budapest'] },
  { name: '포르투갈', englishName: 'Portugal', code: 'PT', defaultTheme: 'green', accentSecondary: 'red', region: '유럽', center: { lat: 38.7223, lng: -9.1393 }, zoom: 11, aliases: ['리스본', 'Lisbon'] },
  { name: '네덜란드', englishName: 'Netherlands', code: 'NL', defaultTheme: 'red', accentSecondary: 'blue', region: '유럽', center: { lat: 52.3676, lng: 4.9041 }, zoom: 11, aliases: ['암스테르담', 'Amsterdam'] },
  { name: '벨기에', englishName: 'Belgium', code: 'BE', defaultTheme: 'orange', accentSecondary: 'red', region: '유럽', center: { lat: 50.8503, lng: 4.3517 }, zoom: 11, aliases: ['브뤼셀', 'Brussels'] },
  { name: '그리스', englishName: 'Greece', code: 'GR', defaultTheme: 'blue', region: '유럽', center: { lat: 37.9838, lng: 23.7275 }, zoom: 11, aliases: ['아테네', 'Athens'] },
  { name: '크로아티아', englishName: 'Croatia', code: 'HR', defaultTheme: 'red', accentSecondary: 'blue', region: '유럽', center: { lat: 45.815, lng: 15.9819 }, zoom: 11 },
  { name: '튀르키예', englishName: 'Türkiye', code: 'TR', defaultTheme: 'red', region: '유럽', center: { lat: 41.0082, lng: 28.9784 }, zoom: 11, aliases: ['터키', 'Turkey', '이스탄불', 'Istanbul'] },
  { name: '아이슬란드', englishName: 'Iceland', code: 'IS', defaultTheme: 'blue', accentSecondary: 'red', region: '유럽', center: { lat: 64.1466, lng: -21.9426 }, zoom: 10 },
  { name: '노르웨이', englishName: 'Norway', code: 'NO', defaultTheme: 'red', accentSecondary: 'blue', region: '유럽', center: { lat: 59.9139, lng: 10.7522 }, zoom: 10, aliases: ['오슬로', 'Oslo'] },
  { name: '핀란드', englishName: 'Finland', code: 'FI', defaultTheme: 'blue', region: '유럽', center: { lat: 60.1699, lng: 24.9384 }, zoom: 10, aliases: ['헬싱키', 'Helsinki'] },
  { name: '덴마크', englishName: 'Denmark', code: 'DK', defaultTheme: 'red', region: '유럽', center: { lat: 55.6761, lng: 12.5683 }, zoom: 11, aliases: ['코펜하겐', 'Copenhagen'] },
  { name: '스웨덴', englishName: 'Sweden', code: 'SE', defaultTheme: 'blue', region: '유럽', center: { lat: 59.3293, lng: 18.0686 }, zoom: 11, aliases: ['스톡홀름', 'Stockholm'] },

  // 북미·중남미
  { name: '미국', englishName: 'United States', code: 'US', defaultTheme: 'blue', accentSecondary: 'red', region: '북미·중남미', center: { lat: 40.7128, lng: -74.006 }, zoom: 10, aliases: ['USA', 'America', '뉴욕', 'New York'] },
  { name: '캐나다', englishName: 'Canada', code: 'CA', defaultTheme: 'red', region: '북미·중남미', center: { lat: 43.6532, lng: -79.3832 }, zoom: 10, aliases: ['밴쿠버', '토론토', 'Vancouver'] },
  { name: '멕시코', englishName: 'Mexico', code: 'MX', defaultTheme: 'green', accentSecondary: 'red', region: '북미·중남미', center: { lat: 19.4326, lng: -99.1332 }, zoom: 10 },
  { name: '브라질', englishName: 'Brazil', code: 'BR', defaultTheme: 'green', accentSecondary: 'orange', region: '북미·중남미', center: { lat: -22.9068, lng: -43.1729 }, zoom: 10 },
  { name: '페루', englishName: 'Peru', code: 'PE', defaultTheme: 'red', region: '북미·중남미', center: { lat: -12.0464, lng: -77.0428 }, zoom: 10 },
  { name: '아르헨티나', englishName: 'Argentina', code: 'AR', defaultTheme: 'blue', region: '북미·중남미', center: { lat: -34.6037, lng: -58.3816 }, zoom: 10 },
  { name: '칠레', englishName: 'Chile', code: 'CL', defaultTheme: 'blue', accentSecondary: 'red', region: '북미·중남미', center: { lat: -33.4489, lng: -70.6693 }, zoom: 10 },

  // 오세아니아
  { name: '호주', englishName: 'Australia', code: 'AU', defaultTheme: 'blue', accentSecondary: 'red', region: '오세아니아', center: { lat: -33.8688, lng: 151.2093 }, zoom: 10, aliases: ['시드니', 'Sydney'] },
  { name: '뉴질랜드', englishName: 'New Zealand', code: 'NZ', defaultTheme: 'blue', accentSecondary: 'red', region: '오세아니아', center: { lat: -36.8485, lng: 174.7633 }, zoom: 10, aliases: ['오클랜드', 'Auckland'] },
  { name: '괌', englishName: 'Guam', code: 'GU', defaultTheme: 'blue', accentSecondary: 'red', region: '오세아니아', center: { lat: 13.4443, lng: 144.7937 }, zoom: 11 },
  { name: '사이판', englishName: 'Saipan', code: 'MP', defaultTheme: 'blue', region: '오세아니아', center: { lat: 15.1778, lng: 145.7508 }, zoom: 11, aliases: ['북마리아나제도', 'Northern Mariana Islands'] },

  // 중동·서남아시아
  { name: '아랍에미리트', englishName: 'United Arab Emirates', code: 'AE', defaultTheme: 'green', accentSecondary: 'red', region: '중동·서남아시아', center: { lat: 25.2048, lng: 55.2708 }, zoom: 11, aliases: ['UAE', '두바이', 'Dubai'] },
  { name: '카타르', englishName: 'Qatar', code: 'QA', defaultTheme: 'red', region: '중동·서남아시아', center: { lat: 25.2854, lng: 51.531 }, zoom: 11, aliases: ['도하', 'Doha'] },
  { name: '요르단', englishName: 'Jordan', code: 'JO', defaultTheme: 'green', accentSecondary: 'red', region: '중동·서남아시아', center: { lat: 31.9539, lng: 35.9106 }, zoom: 10 },
  { name: '인도', englishName: 'India', code: 'IN', defaultTheme: 'orange', accentSecondary: 'green', region: '중동·서남아시아', center: { lat: 28.6139, lng: 77.209 }, zoom: 10, aliases: ['뉴델리', 'Delhi'] },
  { name: '네팔', englishName: 'Nepal', code: 'NP', defaultTheme: 'red', accentSecondary: 'blue', region: '중동·서남아시아', center: { lat: 27.7172, lng: 85.324 }, zoom: 10, aliases: ['카트만두', 'Kathmandu'] },
  { name: '몰디브', englishName: 'Maldives', code: 'MV', defaultTheme: 'teal', accentSecondary: 'red', region: '중동·서남아시아', center: { lat: 4.1755, lng: 73.5093 }, zoom: 9 },
  { name: '스리랑카', englishName: 'Sri Lanka', code: 'LK', defaultTheme: 'orange', region: '중동·서남아시아', center: { lat: 6.9271, lng: 79.8612 }, zoom: 10 },

  // 아프리카
  { name: '이집트', englishName: 'Egypt', code: 'EG', defaultTheme: 'red', region: '아프리카', center: { lat: 30.0444, lng: 31.2357 }, zoom: 10, aliases: ['카이로', 'Cairo'] },
  { name: '모로코', englishName: 'Morocco', code: 'MA', defaultTheme: 'red', accentSecondary: 'green', region: '아프리카', center: { lat: 31.6295, lng: -7.9811 }, zoom: 10, aliases: ['마라케시', 'Marrakech'] },
  { name: '남아프리카공화국', englishName: 'South Africa', code: 'ZA', defaultTheme: 'green', accentSecondary: 'blue', region: '아프리카', center: { lat: -33.9249, lng: 18.4241 }, zoom: 10, aliases: ['남아공'] },
  { name: '케냐', englishName: 'Kenya', code: 'KE', defaultTheme: 'red', accentSecondary: 'green', region: '아프리카', center: { lat: -1.2921, lng: 36.8219 }, zoom: 10, aliases: ['나이로비', 'Nairobi'] },
  { name: '탄자니아', englishName: 'Tanzania', code: 'TZ', defaultTheme: 'green', accentSecondary: 'blue', region: '아프리카', center: { lat: -6.1659, lng: 39.2026 }, zoom: 9, aliases: ['잔지바르', 'Zanzibar'] },
]

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '')

export function findCountryByCode(code?: string | null): Country | undefined {
  if (!code) return undefined
  const c = code.trim().toUpperCase()
  return COUNTRIES.find((x) => x.code === c)
}

/**
 * 저장된 나라 문자열(나라 이름, 영어 이름, 코드, 예전 도시 이름)로 나라를 찾는다.
 * 정확히 맞는 것을 먼저 보고, 없으면 '일본 도쿄'처럼 나라 이름이 들어간 경우를 찾는다.
 */
export function findCountryByNameOrCode(value?: string | null): Country | undefined {
  if (!value?.trim()) return undefined
  const v = norm(value)
  const exact = COUNTRIES.find(
    (c) => norm(c.name) === v || norm(c.englishName) === v || c.code.toLowerCase() === v || c.aliases?.some((a) => norm(a) === v),
  )
  if (exact) return exact
  return COUNTRIES.find((c) => v.includes(norm(c.name)) || c.aliases?.some((a) => norm(a).length >= 2 && v.includes(norm(a))))
}

/** 여행에 저장된 countryCode 를 우선 쓰고, 없으면 country 문자열로 나라를 찾는다. */
export function resolveTripCountry(trip: { country?: string | null; countryCode?: string | null }): Country | undefined {
  return findCountryByCode(trip.countryCode) ?? findCountryByNameOrCode(trip.country)
}

/** 나라 검색창: 한국어 이름, 영어 이름, 코드, 권역 이름, 별칭으로 찾는다. */
export function searchCountries(query: string): Country[] {
  const q = norm(query)
  if (!q) return []
  return COUNTRIES.filter(
    (c) =>
      norm(c.name).includes(q) ||
      norm(c.englishName).includes(q) ||
      c.code.toLowerCase() === q ||
      norm(c.region).includes(q) ||
      c.aliases?.some((a) => norm(a).includes(q)),
  )
}

// ── 예전 코드와의 호환 ─────────────────────────────────────────────
export type CountryPreset = {
  label: string
  /** Google Places 의 region 파라미터 (소문자 ISO 코드) */
  region: string
  center: { lat: number; lng: number }
  zoom: number
  code?: string
}

export const COUNTRY_PRESETS: CountryPreset[] = COUNTRIES.map((c) => ({
  label: c.name,
  region: c.code.toLowerCase(),
  center: c.center,
  zoom: c.zoom,
  code: c.code,
}))

export function resolveCountryPreset(country?: string, countryCode?: string | null): CountryPreset {
  const name = country?.trim()
  const found = resolveTripCountry({ country, countryCode })
  if (found) return { label: found.name, region: found.code.toLowerCase(), center: found.center, zoom: found.zoom, code: found.code }
  if (!name) return COUNTRY_PRESETS.find((c) => c.code === 'JP') ?? COUNTRY_PRESETS[0]
  // 목록에 없는 나라는 예전처럼 이름만 살리고, 검색 나라 제한은 걸지 않는다.
  return { label: name, region: 'kr', center: { lat: 37.5665, lng: 126.978 }, zoom: 11 }
}
