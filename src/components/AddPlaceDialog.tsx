import { useEffect, useRef, useState } from 'react'
import type { Station } from '../data'
import { distanceKm } from '../lib/geo'
import { loadMaps } from '../lib/maps'
import { findCountryByCode, resolveCountryPreset } from '../lib/countries'
import { addPlace, dayLabel, type LivePlace } from '../lib/trip'
import { Icon } from './Icon'
import { Skeleton } from './ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'

type Props = {
  tripId: string
  day: number
  existing: LivePlace[]
  country?: string
  /** 여행에 저장된 ISO 나라 코드. 없으면 country 문자열로 찾는다. */
  countryCode?: string
  onClose: () => void
}
type Result = {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  types: string[]
  rating?: number | null
  ratingCount?: number | null
}

const FOOD_TYPES = ['restaurant', 'cafe', 'bakery', 'bar', 'food', 'meal_takeaway', 'meal_delivery', 'ramen_restaurant', 'sushi_restaurant']
const WALK_M_PER_MIN = 75
const isFood = (types: string[]) => types.some((t) => FOOD_TYPES.includes(t))
const hasHangul = (s: string) => /[가-힣]/.test(s)
const DEFAULT_CENTER = { lat: 35.68, lng: 139.74 }

// 검색 버튼으로 찾는 텍스트 검색. searchByText 에는 나라로 거르는 옵션이 없어서(region 은 결과 표기용),
// 나라 코드가 있으면 주소 구성요소의 나라를 받아 그 나라가 아닌 결과는 걸러 낸다.
async function searchPlaces(
  text: string,
  region: string,
  center: { lat: number; lng: number },
  countryCode?: string,
): Promise<Result[]> {
  await loadMaps()
  const { Place } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary
  const { places } = await Place.searchByText({
    textQuery: text,
    fields: countryCode ? [...FIELDS, 'addressComponents'] : FIELDS,
    language: 'ko',
    region,
    maxResultCount: countryCode ? 12 : 6,
    locationBias: center,
  })
  const inCountry = (p: google.maps.places.Place) => {
    if (!countryCode) return true
    const c = p.addressComponents?.find((a) => a.types.includes('country'))
    // 나라 정보가 없는 결과는 걸러 내지 않는다.
    return !c?.shortText || c.shortText.toUpperCase() === countryCode.toUpperCase()
  }
  return places
    .filter(inCountry)
    .slice(0, 6)
    .flatMap((p) =>
    p.location && p.displayName
      ? [
          {
            id: p.id,
            name: p.displayName,
            address: p.formattedAddress ?? '',
            lat: p.location.lat(),
            lng: p.location.lng(),
            types: p.types ?? [],
            rating: p.rating,
            ratingCount: p.userRatingCount,
          },
        ]
      : [],
  )
}

const FIELDS = ['id', 'displayName', 'formattedAddress', 'location', 'types', 'rating', 'userRatingCount']

// 입력하는 동안 뜨는 자동완성 후보. 후보를 고르면 같은 세션 토큰으로 상세를 받아 한 세션으로 묶는다.
type Suggestion = { key: string; main: string; sub: string; types: string[]; prediction: google.maps.places.PlacePrediction }

async function suggest(
  text: string,
  token: google.maps.places.AutocompleteSessionToken,
  region: string,
  center: { lat: number; lng: number },
  countryCode?: string,
): Promise<Suggestion[]> {
  await loadMaps()
  const { AutocompleteSuggestion } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary
  const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
    input: text,
    sessionToken: token,
    locationBias: center,
    language: 'ko',
    region,
    // 자동완성은 includedRegionCodes 로 그 나라 안의 후보만 받는다.
    ...(countryCode && { includedRegionCodes: [countryCode.toLowerCase()] }),
  })
  return suggestions.flatMap((s) =>
    s.placePrediction
      ? [
          {
            key: s.placePrediction.placeId,
            main: s.placePrediction.mainText?.text ?? s.placePrediction.text.text,
            sub: s.placePrediction.secondaryText?.text ?? '',
            types: s.placePrediction.types ?? [],
            prediction: s.placePrediction,
          },
        ]
      : [],
  )
}

async function resolveSuggestion(s: Suggestion): Promise<Result> {
  const place = s.prediction.toPlace()
  await place.fetchFields({ fields: FIELDS })
  if (!place.location) throw new Error('이 장소의 위치를 알 수 없어요.')
  return {
    id: place.id,
    name: place.displayName ?? s.main,
    address: place.formattedAddress ?? s.sub,
    lat: place.location.lat(),
    lng: place.location.lng(),
    types: place.types ?? [],
    rating: place.rating,
    ratingCount: place.userRatingCount,
  }
}

// 가까운 역 2곳. 도보 시간은 직선 거리로 어림한 값이다.
async function nearestStations(lat: number, lng: number, region: string): Promise<Station[]> {
  const { Place, SearchNearbyRankPreference } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary
  const { places } = await Place.searchNearby({
    fields: ['displayName', 'location'],
    locationRestriction: { center: { lat, lng }, radius: 2000 },
    includedTypes: ['subway_station', 'train_station', 'light_rail_station'],
    rankPreference: SearchNearbyRankPreference.DISTANCE,
    maxResultCount: 8,
    language: 'ko',
    region,
  })
  const out: Station[] = []
  for (const p of places) {
    if (!p.displayName || !p.location || !hasHangul(p.displayName)) continue
    const raw = p.displayName.replace(/\s/g, '')
    const name = raw.endsWith('역') ? raw : `${raw}역`
    if (out.some((s) => s.name === name)) continue
    const km = distanceKm({ lat, lng }, { lat: p.location.lat(), lng: p.location.lng() })
    out.push({ name, minutes: Math.max(1, Math.round((km * 1000 * 1.3) / WALK_M_PER_MIN)) })
  }
  return out.sort((a, b) => a.minutes - b.minutes).slice(0, 2)
}

// 장소 추가: 검색 → 고르면 좌표와 가까운 역을 받아 이 일차 맨 끝에 넣는다.
// 하나 넣어도 창을 닫지 않고 입력칸을 비워, 이어서 계속 넣을 수 있다(순서는 다 넣은 뒤 편집 모드에서 바꾼다).
export function AddPlaceDialog({ tripId, day, existing, country, countryCode, onClose }: Props) {
  const preset = resolveCountryPreset(country, countryCode)
  // 목록에 있는 나라일 때만 검색을 그 나라로 제한한다.
  const restrictCode = preset.code ? findCountryByCode(preset.code)?.code : undefined
  const countryLabel = preset.code ? preset.label : country?.trim() || ''
  const center = preset.center ?? DEFAULT_CENTER
  const [text, setText] = useState('')
  const [results, setResults] = useState<Result[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const token = useRef<google.maps.places.AutocompleteSessionToken | null>(null)
  const seq = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  // 이번에 넣은 장소 이름(최근 것이 앞). 방금 넣은 걸 알 수 있게 위에 보여 준다.
  const [added, setAdded] = useState<string[]>([])
  // 연달아 넣을 때 order 가 겹치지 않게, 이 창에서 넣은 개수만큼 뒤로 민다.
  const addedCount = useRef(0)

  // 입력이 멈춘 뒤에만, 두 글자 이상일 때만 후보를 요청한다. (요청 수를 줄여 과금을 아낀다)
  useEffect(() => {
    const q = text.trim()
    const mine = ++seq.current
    if (q.length < 2) {
      setSuggestions([])
      return
    }
    const t = setTimeout(async () => {
      try {
        await loadMaps()
        const { AutocompleteSessionToken } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary
        token.current ??= new AutocompleteSessionToken()
        const found = await suggest(q, token.current, preset.region, center, restrictCode)
        if (mine === seq.current) setSuggestions(found)
      } catch {
        if (mine === seq.current) setSuggestions([]) // 후보가 안 떠도 검색 버튼은 쓸 수 있다
      }
    }, 350)
    return () => clearTimeout(t)
  }, [text])

  async function pickSuggestion(s: Suggestion) {
    setBusy(s.key)
    setError(null)
    try {
      await pick(await resolveSuggestion(s))
    } catch (e) {
      setError(e instanceof Error ? e.message : '추가하지 못했어요.')
      setBusy(null)
    }
  }

  async function search() {
    if (!text.trim()) return
    seq.current++ // 늦게 도착한 자동완성이 검색 결과를 덮지 않게 한다
    setSuggestions([])
    setBusy('search')
    setError(null)
    try {
      setResults(await searchPlaces(text.trim(), preset.region, center, restrictCode))
    } catch (e) {
      setError(e instanceof Error ? e.message : '검색하지 못했어요.')
    } finally {
      setBusy(null)
    }
  }

  async function pick(r: Result) {
    setBusy(r.id)
    try {
      const stations = await nearestStations(r.lat, r.lng, preset.region).catch(() => [] as Station[])
      addPlace(
        tripId,
        day,
        {
          name: r.name,
          address: r.address,
          placeId: r.id,
          lat: r.lat,
          lng: r.lng,
          ...(isFood(r.types) && { kind: 'food' as const }),
          ...(stations.length > 0 && { stations }),
          ...(r.rating != null && { rating: r.rating }),
          ...(r.ratingCount != null && { ratingCount: r.ratingCount }),
          ratingAt: Date.now(),
        },
        existing,
        addedCount.current++,
      )
      setAdded((list) => [r.name, ...list])
      // 다음 장소를 바로 찾을 수 있게 비운다. 자동완성 세션은 장소 하나를 고르면 끝나므로 새로 만든다.
      seq.current++
      token.current = null
      setText('')
      setResults(null)
      setSuggestions([])
      setBusy(null)
      input.current?.focus()
    } catch (e) {
      setError(e instanceof Error ? e.message : '추가하지 못했어요.')
      setBusy(null)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="h-[80%]">
        <div className="px-5 pt-5 pb-3">
          <DialogTitle className="text-lg font-bold">{dayLabel(day)}에 장소 추가</DialogTitle>
          <DialogDescription className="sr-only">장소를 검색해서 일정 맨 끝에 추가합니다. 여러 곳을 이어서 넣을 수 있습니다.</DialogDescription>
          {added.length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 truncate text-xs font-semibold text-brand">
              <Icon name="check" className="size-3.5 shrink-0" />
              <span className="truncate">
                {added[0]} 추가했어요{added.length > 1 && ` · 모두 ${added.length}곳`}
              </span>
            </p>
          )}
        </div>
        <form
          className="flex gap-2 px-5 pb-3"
          onSubmit={(e) => {
            e.preventDefault()
            search()
          }}
        >
          <input
            ref={input}
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setResults(null)
            }}
            placeholder={restrictCode ? `${countryLabel} 내 장소 검색` : '장소나 가게 이름 검색'}
            className="min-w-0 flex-1 rounded-xl bg-card px-3.5 py-2.5 text-sm ring-1 ring-line outline-none focus:ring-2 focus:ring-brand"
          />
          <button type="submit" aria-label="검색" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white active:scale-95">
            <Icon name="search" />
          </button>
        </form>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-5 pb-[1rem]">
          {busy === 'search' && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[4.25rem] rounded-2xl" />)}
          {error && <p className="rounded-xl bg-brand-soft p-3 text-sm text-brand">{error}</p>}
          {!results &&
            suggestions.map((s) => (
              <button
                key={s.key}
                onClick={() => pickSuggestion(s)}
                disabled={busy !== null}
                className="flex w-full items-center gap-3 rounded-2xl bg-card p-3.5 text-left ring-1 ring-line active:scale-[0.99] disabled:opacity-60"
              >
                <Icon name={isFood(s.types) ? 'utensils' : 'map-pin'} className="text-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{s.main}</span>
                  <span className="block truncate text-xs text-muted">{s.sub}</span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-brand">{busy === s.key ? '추가 중…' : '추가'}</span>
              </button>
            ))}
          {results?.length === 0 && <p className="py-6 text-center text-sm text-muted">검색 결과가 없어요.</p>}
          {results?.map((r) => (
            <button
              key={r.id}
              onClick={() => pick(r)}
              disabled={busy !== null}
              className="flex w-full items-center gap-3 rounded-2xl bg-card p-3.5 text-left ring-1 ring-line active:scale-[0.99] disabled:opacity-60"
            >
              <Icon name={isFood(r.types) ? 'utensils' : 'map-pin'} className="text-brand" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{r.name}</span>
                <span className="block truncate text-xs text-muted">{r.address}</span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-brand">{busy === r.id ? '추가 중…' : '추가'}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
