import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import type { Place } from '../data'
import { seedDays } from '../seed'
import { stations as seedStations } from '../stations'
import { db, firebaseEnabled } from './firebase'

/** 일정 한 건의 Firestore 문서. 순서는 order(소수 가능) 로 정한다. */
export type PlaceDoc = Omit<Place, 'id'> & { day: number; order: number }
export type LivePlace = Place & { day: number; order: number }
type DayMeta = { day: number; title: string }
export type LiveDay = DayMeta & { places: LivePlace[] }

const STEP = 1000

const seedMeta = (): DayMeta[] => seedDays.map(({ day, title }) => ({ day, title }))
const seedPlaces = (): LivePlace[] =>
  seedDays.flatMap((d) =>
    d.places.map((p, i) => ({ ...p, stations: seedStations[p.id], day: d.day, order: (i + 1) * STEP })),
  )

// Firestore 는 undefined 를 저장하지 못한다.
function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

// ── 링크(?trip=ID) 로 일정을 공유한다 ───────────────────────────────────
const KEY = 'jj.trip'

function randomId() {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(20))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

/** 주소의 ?trip= → 저장된 값 → 새로 만들기 순서로 일정 ID 를 정한다. isNew 면 처음 만드는 일정이다. */
export function resolveTrip(): { tripId: string; isNew: boolean } {
  if (!firebaseEnabled) return { tripId: 'local', isNew: false } // 보기 전용: 주소와 저장소를 건드리지 않는다
  const url = new URL(location.href)
  const fromUrl = url.searchParams.get('trip')
  const id = fromUrl || localStorage.getItem(KEY)
  const tripId = id || randomId()
  localStorage.setItem(KEY, tripId)
  if (!fromUrl) {
    url.searchParams.set('trip', tripId)
    history.replaceState(null, '', url)
  }
  return { tripId, isNew: !id }
}

export function shareUrl(tripId: string) {
  const url = new URL(location.href)
  url.search = ''
  url.searchParams.set('trip', tripId)
  return url.toString()
}

// ── 읽기: 실시간 구독 ──────────────────────────────────────────────────
export type TripState =
  | { status: 'local'; days: LiveDay[] }
  | { status: 'loading'; days: LiveDay[] }
  | { status: 'missing'; days: LiveDay[] }
  | { status: 'ready'; days: LiveDay[] }

function group(meta: DayMeta[], places: LivePlace[]): LiveDay[] {
  return meta
    .slice()
    .sort((a, b) => a.day - b.day)
    .map((m) => ({ ...m, places: places.filter((p) => p.day === m.day).sort((a, b) => a.order - b.order) }))
}

export function useTrip(tripId: string, isNew: boolean): TripState {
  const [meta, setMeta] = useState<DayMeta[] | null | undefined>(undefined) // undefined: 불러오는 중, null: 없음
  const [places, setPlaces] = useState<LivePlace[] | null>(null)

  useEffect(() => {
    if (!db) return
    let unsubs: Array<() => void> = []
    let cancelled = false
    ;(async () => {
      if (isNew) await seedTrip(db, tripId)
      if (cancelled) return
      unsubs = [
        onSnapshot(doc(db, 'trips', tripId), (snap) => {
          // 캐시에만 없는 경우(오프라인)는 "없음"으로 단정하지 않는다.
          if (snap.exists()) setMeta((snap.data().days as DayMeta[]) ?? [])
          else if (!snap.metadata.fromCache) setMeta(null)
        }),
        onSnapshot(collection(db, 'trips', tripId, 'places'), (snap) =>
          setPlaces(snap.docs.map((d) => ({ id: d.id, ...(d.data() as PlaceDoc) }))),
        ),
      ]
    })().catch((e) => console.error('일정을 불러오지 못했어요', e))
    return () => {
      cancelled = true
      unsubs.forEach((u) => u())
    }
  }, [tripId, isNew])

  return useMemo<TripState>(() => {
    if (!db) return { status: 'local', days: group(seedMeta(), seedPlaces()) }
    if (meta === null) return { status: 'missing', days: [] }
    if (meta === undefined || places === null) return { status: 'loading', days: [] }
    return { status: 'ready', days: group(meta, places) }
  }, [meta, places])
}

// ── 쓰기 ───────────────────────────────────────────────────────────────
// 오프라인에서도 막히지 않게 await 하지 않는다. 서버 반영은 연결이 되면 알아서 된다.
const fire = (p: Promise<unknown>) => p.catch((e) => console.error('저장하지 못했어요', e))

async function seedTrip(d: Firestore, tripId: string) {
  const batch = writeBatch(d)
  batch.set(doc(d, 'trips', tripId), { days: seedMeta(), createdAt: Date.now() })
  for (const { id, ...rest } of seedPlaces()) batch.set(doc(d, 'trips', tripId, 'places', id), clean(rest))
  await batch.commit()
}

export function addPlace(tripId: string, day: number, place: Omit<PlaceDoc, 'day' | 'order'>, after: LivePlace[]) {
  if (!db) return
  const order = (after.at(-1)?.order ?? 0) + STEP
  const ref = doc(collection(db, 'trips', tripId, 'places'))
  fire(setDoc(ref, clean({ ...place, day, order })))
}

export type PlacePatch = Partial<Omit<PlaceDoc, 'transit' | 'note'>> & {
  note?: string | null
  transit?: PlaceDoc['transit'] | null
}

export function updatePlace(tripId: string, id: string, patch: PlacePatch) {
  if (!db) return
  const data = Object.fromEntries(
    Object.entries(patch)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, v === null ? deleteField() : v]),
  )
  fire(updateDoc(doc(db, 'trips', tripId, 'places', id), data))
}

export function removePlace(tripId: string, id: string) {
  if (!db) return
  fire(deleteDoc(doc(db, 'trips', tripId, 'places', id)))
}

/** list(현재 일차의 정렬된 목록) 에서 from 번째를 to 번째로 옮긴다. 앞뒤 값의 가운데로 order 를 정해 한 건만 쓴다. */
export function reorder(tripId: string, list: LivePlace[], from: number, to: number) {
  if (!db || from === to) return
  const moved = list[from]
  const rest = list.filter((_, i) => i !== from)
  const prev = rest[to - 1]
  const next = rest[to]
  const order = prev && next ? (prev.order + next.order) / 2 : prev ? prev.order + STEP : next ? next.order - STEP : STEP
  updatePlace(tripId, moved.id, { order })
}

export function moveToDay(tripId: string, id: string, day: number, target: LivePlace[]) {
  updatePlace(tripId, id, { day, order: (target.at(-1)?.order ?? 0) + STEP })
}
