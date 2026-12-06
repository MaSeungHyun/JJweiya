import { useState } from 'react'
import { directionsFromUrl, type Place } from '../data'
import { distanceKm } from '../lib/geo'
import { loadMaps } from '../lib/maps'
import { Icon } from './Icon'

type Nearest = { name: string; minutes: number; from: { lat: number; lng: number } }
type State = { kind: 'idle' } | { kind: 'busy' } | { kind: 'done'; nearest: Nearest } | { kind: 'error'; message: string }

const WALK_M_PER_MIN = 75
const hasHangul = (s: string) => /[가-힣]/.test(s)

// 현재 위치 기준 가장 가까운 역을 구글 Places 로 찾는다. 도보 시간은 직선 거리로 어림한 값이다.
async function findNearestStation(): Promise<Nearest> {
  const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 }),
  )
  const from = { lat: pos.coords.latitude, lng: pos.coords.longitude }
  await loadMaps()
  const { Place, SearchNearbyRankPreference } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary
  const { places } = await Place.searchNearby({
    fields: ['displayName', 'location'],
    locationRestriction: { center: from, radius: 3000 },
    includedTypes: ['subway_station', 'train_station', 'light_rail_station'],
    rankPreference: SearchNearbyRankPreference.DISTANCE,
    maxResultCount: 6,
    language: 'ko',
    region: 'jp',
  })
  const found = places.find((p) => p.displayName && hasHangul(p.displayName) && p.location)
  if (!found?.location || !found.displayName) throw new Error('3km 안에 역을 찾지 못했어요.')
  const name = found.displayName.replace(/\s/g, '')
  const km = distanceKm(from, { lat: found.location.lat(), lng: found.location.lng() })
  return {
    name: name.endsWith('역') ? name : `${name}역`,
    minutes: Math.max(1, Math.round((km * 1000 * 1.3) / WALK_M_PER_MIN)),
    from,
  }
}

function geoMessage(e: unknown) {
  if (e instanceof GeolocationPositionError)
    return e.code === e.PERMISSION_DENIED ? '위치 권한을 허용해 주세요.' : '현재 위치를 가져오지 못했어요.'
  return e instanceof Error ? e.message : '가까운 역을 찾지 못했어요.'
}

// "현재 위치 가까운 역 [승강장] → ○○역 하차" 안내
export function RouteGuide({ place }: { place: Place }) {
  const [state, setState] = useState<State>({ kind: 'idle' })
  const near = place.stations ?? []
  const getOff = near[0]
  const t = place.transit

  async function locate() {
    setState({ kind: 'busy' })
    try {
      setState({ kind: 'done', nearest: await findNearestStation() })
    } catch (e) {
      setState({ kind: 'error', message: geoMessage(e) })
    }
  }

  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
        <span className="h-5 w-1 rounded-full bg-brand" />
        가는 길
      </h2>
      <ol className="space-y-2 text-sm">
        <li className="flex gap-3 rounded-2xl bg-card p-4 ring-1 ring-line">
          <Icon name="locate-fixed" className="mt-0.5 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-muted">현재 위치에서 가까운 역</p>
            {state.kind === 'done' ? (
              <p className="mt-0.5 font-semibold">
                {state.nearest.name} <span className="font-normal text-muted">· 도보 약 {state.nearest.minutes}분</span>
              </p>
            ) : (
              <button
                onClick={locate}
                disabled={state.kind === 'busy'}
                className="mt-1 rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-white active:scale-95 disabled:opacity-60"
              >
                {state.kind === 'busy' ? '찾는 중…' : '현재 위치로 찾기'}
              </button>
            )}
            {state.kind === 'error' && <p className="mt-1.5 text-xs text-brand">{state.message}</p>}
          </div>
        </li>

        <li className="flex gap-3 rounded-2xl bg-card p-4 ring-1 ring-line">
          <Icon name="train-front" className="mt-0.5 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-muted">{t?.platform ? `[${t.platform}]` : '노선 · 승강장'}</p>
            <p className="mt-0.5 font-semibold">
              {t ? t.label : <span className="font-normal text-muted">구글 지도에서 확인해 주세요</span>}
              {t?.minutes != null && <span className="font-normal text-muted"> · {t.minutes}분</span>}
            </p>
            <a
              href={
                state.kind === 'done'
                  ? directionsFromUrl(state.nearest.from, place)
                  : `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}&travelmode=transit`
              }
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-brand"
            >
              전철 길찾기
              <Icon name="external-link" className="size-3.5" />
            </a>
          </div>
        </li>

        {getOff && (
          <li className="flex gap-3 rounded-2xl bg-brand-soft p-4 ring-1 ring-brand/30">
            <Icon name="map-pin" className="mt-0.5 text-brand" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-muted">하차</p>
              <p className="mt-0.5 font-semibold">
                {getOff.name} <span className="font-normal text-muted">· 도보 {getOff.minutes}분</span>
              </p>
              {near[1] && (
                <p className="mt-0.5 text-xs text-muted">
                  다른 역: {near[1].name} · 도보 {near[1].minutes}분
                </p>
              )}
            </div>
          </li>
        )}
      </ol>
    </section>
  )
}
