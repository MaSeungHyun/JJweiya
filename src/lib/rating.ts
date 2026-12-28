import { useEffect, useRef } from 'react'
import { resolveCountryPreset } from './countries'
import { loadMaps } from './maps'
import { updatePlace, type LivePlace, type TripState } from './trip'

/** 별점은 이 기간이 지나면 다시 확인한다. */
const STALE_MS = 30 * 24 * 60 * 60 * 1000

type Found = { rating?: number; ratingCount?: number }

async function lookup(p: LivePlace, region: string): Promise<Found> {
  await loadMaps()
  const { Place } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary
  let found: google.maps.places.Place | undefined
  if (p.placeId) {
    found = new Place({ id: p.placeId })
    await found.fetchFields({ fields: ['rating', 'userRatingCount'] })
  } else {
    const { places } = await Place.searchByText({
      textQuery: p.name,
      fields: ['rating', 'userRatingCount'],
      language: 'ko',
      region,
      maxResultCount: 1,
      locationBias: { center: { lat: p.lat, lng: p.lng }, radius: 300 },
    })
    found = places[0]
  }
  return { rating: found?.rating ?? undefined, ratingCount: found?.userRatingCount ?? undefined }
}

// 별점이 없거나 오래된 장소를 하나씩 확인해 일정에 적어 둔다(편집 권한이 있을 때만 쓴다).
export function useRatings(tripId: string, state: TripState, canWrite: boolean) {
  const tried = useRef(new Set<string>())

  useEffect(() => {
    if (state.status !== 'ready' || !canWrite) return
    const region = resolveCountryPreset(state.trip.country, state.trip.countryCode).region
    const now = Date.now()
    const todo = state.days
      .flatMap((d) => d.places)
      .filter((p) => !tried.current.has(p.id) && (!p.ratingAt || now - p.ratingAt > STALE_MS))
    if (todo.length === 0) return
    todo.forEach((p) => tried.current.add(p.id))
    ;(async () => {
      for (const p of todo) {
        try {
          const { rating, ratingCount } = await lookup(p, region)
          updatePlace(tripId, p.id, { rating: rating ?? null, ratingCount: ratingCount ?? null, ratingAt: Date.now() })
        } catch (e) {
          console.warn('별점을 가져오지 못했어요', p.name, e)
        }
      }
    })()
  }, [tripId, state, canWrite])
}

/** 평가 수를 짧게: 1234 → 1,234, 12345 → 1.2만 */
export function formatCount(n: number) {
  return n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}만` : n.toLocaleString('ko-KR')
}
