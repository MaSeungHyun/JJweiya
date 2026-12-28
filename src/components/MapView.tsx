import { useEffect, useRef, useState } from 'react'
import type { Place } from '../data'
import { cameraForBounds, type Camera, cameraForPoint, flyTo, settledZoom, stopFly, type Pad, type Size } from '../lib/camera'
import { SHEET_PEEK } from '../lib/sheet'
import { loadMaps } from '../lib/maps'
import { Skeleton } from './ui/skeleton'
import { resolveDark, useSettingsStore } from '../stores/useSettingsStore'

type Props = {
  places: Place[]
  selectedId: string | null
  /** 목록을 스크롤하다 맨 위에 걸린 장소. 지도만 따라가고 선택은 하지 않는다. */
  followId?: string | null
  onSelect: (id: string) => void
  /** 내 위치. 있으면 파란 점을 찍고, 화면을 내 위치와 가까운 장소 몇 곳에 맞춘다(Plan B). */
  me?: { lat: number; lng: number } | null
  /** 장소 사이 점선 동선. 순서가 없는 Plan B 에서는 끈다. */
  route?: boolean
  /** 이 값이 바뀌면 장소 전체(또는 Plan B 는 내 위치와 가까운 곳)가 보이게 다시 맞춘다. */
  overview?: number
  /** 장소가 비어 있을 때 보여 줄 기본 지도 중심 */
  defaultCenter?: { lat: number; lng: number }
  /** 장소가 비어 있을 때 보여 줄 기본 줌 */
  defaultZoom?: number
}

const TOKYO = { lat: 35.68, lng: 139.74 }
const PIN = 'flex size-8 items-center justify-center rounded-full border-2 text-sm font-bold shadow-lg'
// 관광지: 빨강 바탕 + 흰 글자 / 식당: 빨간 테두리 + 흰 바탕 + 빨간 글자
const PIN_SPOT = 'border-white bg-brand text-white'
const PIN_FOOD = 'border-brand bg-white text-brand'

// 바깥은 선택 시 커지는 용도, 안쪽은 처음 나타날 때 톡 튀어나오는 용도.
function makePin(n: number, i: number, kind: Place['kind']) {
  const outer = document.createElement('div')
  outer.className = 'transition-transform duration-300'
  const inner = document.createElement('div')
  inner.className = `${PIN} ${kind === 'food' ? PIN_FOOD : PIN_SPOT}`
  inner.textContent = String(n)
  inner.style.animation = `pin-in 380ms cubic-bezier(0.2, 0.9, 0.3, 1.3) ${i * 55}ms both`
  outer.append(inner)
  return outer
}

// --safe-area-top 은 calc(env(...)) 일 수 있어 문자열로는 못 읽는다. 보이지 않는 요소에 높이로 줘서 px 로 잰다.
let probe: HTMLDivElement | null = null
function safeAreaTop() {
  if (!probe) {
    probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;top:0;width:0;height:var(--safe-area-top)'
    document.body.appendChild(probe)
  }
  return probe.getBoundingClientRect().height
}

function viewport(el: HTMLElement): { size: Size; pad: Pad } {
  const size = { w: el.clientWidth, h: el.clientHeight }
  // 위는 상단바(상태바·safe area 포함), 아래는 접힌 시트만큼 비워 둔다. 시트 높이는 지도 상자와 같은 #root 기준이다.
  const safeTop = safeAreaTop()
  return { size, pad: { top: safeTop + 72, left: 36, right: 36, bottom: Math.round(size.h * SHEET_PEEK) + 24 } }
}

// 장소 하나로 갈 때의 줌. 날아가는 도중의 중간 줌이 아니라 목적지 줌을 기준으로 14~16 사이에 둬서,
// 목록을 빠르게 넘겨도 매번 같은 줌·같은 자리(보이는 영역 가운데)에 핀이 온다.
function followZoom(m: google.maps.Map) {
  return Math.min(16, Math.max(14, Math.round(settledZoom(m) ?? 15)))
}

// 지도 + 번호 핀 + 점선 동선. 핀을 누르면 onSelect, selectedId 는 크게 강조한다.
export function MapView({ places, selectedId, followId = null, onSelect, me = null, route = true, overview = 0, defaultCenter = TOKYO, defaultZoom = 11 }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<google.maps.Map | null>(null)
  const markers = useRef<{ id: string; marker: google.maps.marker.AdvancedMarkerElement; el: HTMLElement }[]>([])
  const line = useRef<google.maps.Polyline | null>(null)
  const meMarker = useRef<google.maps.marker.AdvancedMarkerElement | null>(null)
  const first = useRef(true)
  const lastKey = useRef('')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const animate = useSettingsStore((s) => s.animate)
  const animateRef = useRef(animate)
  useEffect(() => {
    animateRef.current = animate
  }, [animate])
  // 애니메이션을 끄면 날아가지 않고 바로 옮긴다.
  const go = (m: google.maps.Map, to: Camera, size: Size) => {
    if (animateRef.current) flyTo(m, to, size)
    else {
      stopFly()
      m.moveCamera(to)
    }
  }
  const onSelectRef = useRef(onSelect)
  useEffect(() => {
    onSelectRef.current = onSelect
  })

  // 지도 만들기(한 번)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await loadMaps()
        const [{ Map }] = await Promise.all([
          google.maps.importLibrary('maps') as Promise<google.maps.MapsLibrary>,
          google.maps.importLibrary('marker'),
        ])
        if (cancelled || !box.current) return
        const dark = resolveDark(useSettingsStore.getState().theme)
        map.current = new Map(box.current, {
          center: defaultCenter,
          zoom: defaultZoom,
          mapId: (import.meta.env.VITE_GOOGLE_MAP_ID as string | undefined) ?? 'DEMO_MAP_ID',
          colorScheme: dark ? google.maps.ColorScheme.DARK : google.maps.ColorScheme.LIGHT,
          disableDefaultUI: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
        })
        map.current.addListener('dragstart', stopFly)
        setReady(true)
      } catch (e) {
        setError(e instanceof Error ? e.message : '지도를 불러오지 못했어요.')
      }
    })()
    return () => {
      cancelled = true
      stopFly()
    }
  }, [])

  // 장소가 바뀌면 핀과 선을 다시 그린다
  useEffect(() => {
    const m = map.current
    if (!ready || !m || !box.current) return
    markers.current.forEach(({ marker }) => (marker.map = null))
    line.current?.setMap(null)

    markers.current = places.map((p, i) => {
      const el = makePin(i + 1, i, p.kind)
      const marker = new google.maps.marker.AdvancedMarkerElement({
        map: m,
        position: p,
        content: el,
        title: p.name,
        gmpClickable: true,
      })
      marker.addEventListener('gmp-click', () => onSelectRef.current(p.id))
      return { id: p.id, marker, el }
    })

    const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#e60033'
    line.current = !route ? null : new google.maps.Polyline({
      map: m,
      path: places,
      strokeOpacity: 0,
      icons: [
        {
          icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.9, strokeColor: brand, strokeWeight: 3, scale: 2 },
          offset: '0',
          repeat: '12px',
        },
      ],
    })
  }, [ready, places, route])

  // 화면 맞추기: 장소가 바뀌거나, 내 위치가 바뀌거나, 목록을 맨 위로 올렸을 때(overview).
  // 내 위치가 있으면(Plan B) 내 위치와 가까운 장소 세 곳이 보이게, 없으면 모든 장소가 보이게 맞춘다.
  useEffect(() => {
    const m = map.current
    if (!ready || !m || !box.current) return
    const focus = me ? [me, ...places.slice(0, 3)] : places
    const key = places.map((p) => p.id).sort().join() + (me ? `@${me.lat.toFixed(4)},${me.lng.toFixed(4)}` : '') + `#${overview}`
    const moved = key !== lastKey.current
    lastKey.current = key
    if (focus.length > 0 && moved) {
      const { size, pad } = viewport(box.current)
      const to = focus.length === 1 ? cameraForPoint(focus[0], 15, size, pad) : cameraForBounds(focus, size, pad)
      // 처음 한 번은 바로 맞추고, 일차를 바꿀 때부터 날아간다.
      if (first.current) m.moveCamera(to)
      else go(m, to, size)
      first.current = false
    }
  }, [ready, places, me, overview])

  // 내 위치 파란 점
  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    if (!me) {
      if (meMarker.current) meMarker.current.map = null
      meMarker.current = null
      return
    }
    if (!meMarker.current) {
      const dot = document.createElement('div')
      dot.className = 'size-4 rounded-full border-[3px] border-white bg-[#1a73e8] shadow-[0_0_0_6px_rgba(26,115,232,0.25)]'
      meMarker.current = new google.maps.marker.AdvancedMarkerElement({ content: dot, title: '내 위치', zIndex: 5 })
    }
    meMarker.current.position = me
    meMarker.current.map = m
  }, [ready, me])

  // 활성 핀 강조: 누른 장소가 있으면 그것, 없으면 목록을 스크롤해 지도가 따라간 장소.
  const activeId = selectedId ?? followId
  useEffect(() => {
    markers.current.forEach(({ id, marker, el }) => {
      const on = id === activeId
      el.style.transform = on ? 'scale(1.35)' : ''
      el.firstElementChild?.classList.toggle('ring-4', on)
      el.firstElementChild?.classList.toggle('ring-brand/25', on)
      marker.zIndex = on ? 10 : 1
    })
  }, [activeId, places, ready])

  // 누른 장소를 가운데로
  useEffect(() => {
    const m = map.current
    const p = places.find((x) => x.id === selectedId)
    if (m && p && box.current) {
      const { size, pad } = viewport(box.current)
      go(m, cameraForPoint(p, followZoom(m), size, pad), size)
    }
  }, [selectedId, places, ready])

  // 목록을 스크롤하면 맨 위에 보이는 장소로 지도를 따라 옮긴다
  useEffect(() => {
    const m = map.current
    const p = places.find((x) => x.id === followId)
    if (m && p && box.current) {
      const { size, pad } = viewport(box.current)
      go(m, cameraForPoint(p, followZoom(m), size, pad), size)
    }
  }, [followId, ready])

  return (
    <div className="absolute inset-0 bg-card">
      <div ref={box} data-gesture="map" className="size-full" />
      {!ready && !error && <Skeleton className="absolute inset-0 rounded-none" />}
      {/* 상태바(시간·배터리)가 지도 위에 투명하게 겹쳐도 글자가 보이도록 위쪽을 살짝 어둡게 한다 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[calc(var(--safe-area-top)+3.5rem)] bg-linear-to-b from-black/40 to-transparent" />
      {error && (
        <p className="absolute inset-x-6 top-1/3 rounded-2xl bg-background p-4 text-center text-sm text-muted ring-1 ring-line">
          {error}
        </p>
      )}
    </div>
  )
}
