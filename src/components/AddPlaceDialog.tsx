import { useState } from 'react'
import type { Station } from '../data'
import { distanceKm } from '../lib/geo'
import { loadMaps } from '../lib/maps'
import { addPlace, type LivePlace } from '../lib/trip'
import { Icon } from './Icon'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'

type Props = { tripId: string; day: number; existing: LivePlace[]; onClose: () => void }
type Result = { id: string; name: string; address: string; lat: number; lng: number; types: string[] }

const FOOD_TYPES = ['restaurant', 'cafe', 'bakery', 'bar', 'food', 'meal_takeaway', 'meal_delivery', 'ramen_restaurant', 'sushi_restaurant']
const WALK_M_PER_MIN = 75
const hasHangul = (s: string) => /[가-힣]/.test(s)
const TOKYO = { lat: 35.68, lng: 139.74 }

async function searchPlaces(text: string): Promise<Result[]> {
  await loadMaps()
  const { Place } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary
  const { places } = await Place.searchByText({
    textQuery: text,
    fields: ['id', 'displayName', 'formattedAddress', 'location', 'types'],
    language: 'ko',
    region: 'jp',
    maxResultCount: 6,
    locationBias: TOKYO,
  })
  return places.flatMap((p) =>
    p.location && p.displayName
      ? [{ id: p.id, name: p.displayName, address: p.formattedAddress ?? '', lat: p.location.lat(), lng: p.location.lng(), types: p.types ?? [] }]
      : [],
  )
}

// 가까운 역 2곳. 도보 시간은 직선 거리로 어림한 값이다.
async function nearestStations(lat: number, lng: number): Promise<Station[]> {
  const { Place, SearchNearbyRankPreference } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary
  const { places } = await Place.searchNearby({
    fields: ['displayName', 'location'],
    locationRestriction: { center: { lat, lng }, radius: 2000 },
    includedTypes: ['subway_station', 'train_station', 'light_rail_station'],
    rankPreference: SearchNearbyRankPreference.DISTANCE,
    maxResultCount: 8,
    language: 'ko',
    region: 'jp',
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
export function AddPlaceDialog({ tripId, day, existing, onClose }: Props) {
  const [text, setText] = useState('')
  const [results, setResults] = useState<Result[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function search() {
    if (!text.trim()) return
    setBusy('search')
    setError(null)
    try {
      setResults(await searchPlaces(text.trim()))
    } catch (e) {
      setError(e instanceof Error ? e.message : '검색하지 못했어요.')
    } finally {
      setBusy(null)
    }
  }

  async function pick(r: Result) {
    setBusy(r.id)
    try {
      const stations = await nearestStations(r.lat, r.lng).catch(() => [] as Station[])
      addPlace(
        tripId,
        day,
        {
          name: r.name,
          address: r.address,
          placeId: r.id,
          lat: r.lat,
          lng: r.lng,
          ...(r.types.some((t) => FOOD_TYPES.includes(t)) && { kind: 'food' as const }),
          ...(stations.length > 0 && { stations }),
        },
        existing,
      )
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '추가하지 못했어요.')
      setBusy(null)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="h-[80%]">
        <div className="px-5 pt-5 pb-3">
          <DialogTitle className="text-lg font-bold">{day}일차에 장소 추가</DialogTitle>
          <DialogDescription className="sr-only">장소를 검색해서 일정 맨 끝에 추가합니다.</DialogDescription>
        </div>
        <form
          className="flex gap-2 px-5 pb-3"
          onSubmit={(e) => {
            e.preventDefault()
            search()
          }}
        >
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="장소나 가게 이름 (예: 이치란 시부야)"
            className="min-w-0 flex-1 rounded-xl bg-card px-3.5 py-2.5 text-sm ring-1 ring-line outline-none focus:ring-2 focus:ring-brand"
          />
          <button type="submit" aria-label="검색" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white active:scale-95">
            <Icon name="search" />
          </button>
        </form>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          {busy === 'search' && <p className="py-6 text-center text-sm text-muted">검색 중…</p>}
          {error && <p className="rounded-xl bg-brand-soft p-3 text-sm text-brand">{error}</p>}
          {results?.length === 0 && <p className="py-6 text-center text-sm text-muted">검색 결과가 없어요.</p>}
          {results?.map((r) => (
            <button
              key={r.id}
              onClick={() => pick(r)}
              disabled={busy !== null}
              className="flex w-full items-center gap-3 rounded-2xl bg-card p-3.5 text-left ring-1 ring-line active:scale-[0.99] disabled:opacity-60"
            >
              <Icon name="map-pin" className="text-brand" />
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
