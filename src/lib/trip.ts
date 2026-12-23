import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import type { Place, UserPhoto } from '../data'
import { seedDays } from '../seed'
import { stations as seedStations } from '../stations'
import { db, storage } from './firebase'
import { buildDays, getTripRole, loadLocalTrips, LOCAL_TOKYO_ID, subscribeLocalTrips, type DayMeta, type TripDoc, type TripRole } from './trips'

/** 일정 한 건의 Firestore 문서. 순서는 order(소수 가능) 로 정한다. */
export type PlaceDoc = Omit<Place, 'id'> & { day: number; order: number }
export type LivePlace = Place & { day: number; order: number }
export type LiveDay = DayMeta & { places: LivePlace[] }

const STEP = 1000

const seedPlaces = (): LivePlace[] =>
  seedDays.flatMap((d) =>
    d.places.map((p, i) => ({ ...p, stations: seedStations[p.id], day: d.day, order: (i + 1) * STEP })),
  )

// Firestore 는 undefined 를 저장하지 못한다.
function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

export function tripUrl(tripId: string) {
  const url = new URL(window.location.origin)
  url.searchParams.set('trip', tripId)
  return url.toString()
}

// ── 읽기: 실시간 구독 ──────────────────────────────────────────────────
export type TripState =
  | { status: 'local'; trip: TripDoc | null; role: TripRole; days: LiveDay[] }
  | { status: 'loading'; trip: TripDoc | null; role: TripRole; days: LiveDay[] }
  | { status: 'missing'; trip: TripDoc | null; role: TripRole; days: LiveDay[] }
  | { status: 'ready'; trip: TripDoc; role: TripRole; days: LiveDay[] }

/** 별표(Plan B) 탭: 일차가 아닌 "시간이 빌 때 근처에서 할 만한 곳" 모음. day 가 0 인 장소다. */
export const PLAN_B_DAY = 0

function group(trip: Pick<TripDoc, 'dayCount' | 'days' | 'usePlanB'>, places: LivePlace[]): LiveDay[] {
  const count = trip.dayCount || trip.days.filter((d) => d.day >= 1).length || 1
  const baseDays = buildDays(count, trip.days)
  const list: DayMeta[] = trip.usePlanB ? [...baseDays, { day: PLAN_B_DAY, title: '내 주변 Plan B' }] : baseDays
  return list.map((m) => ({
    ...m,
    places: places.filter((p) => p.day === m.day).sort((a, b) => a.order - b.order),
  }))
}

/** 탭·선택창에 보일 일차 이름 */
export const dayLabel = (day: number) => (day === PLAN_B_DAY ? '★ Plan B' : `${day}일차`)

export function useTrip(tripId: string, uid: string | null): TripState {
  const [tripDoc, setTripDoc] = useState<TripDoc | null | undefined>(undefined)
  const [places, setPlaces] = useState<LivePlace[] | null>(null)
  const [localVersion, setLocalVersion] = useState(0)

  useEffect(() => {
    if (!db) {
      const sync = () => {
        const found = loadLocalTrips().find((t) => t.id === tripId) ?? null
        setTripDoc(found)
        setPlaces(found?.id === LOCAL_TOKYO_ID ? seedPlaces() : [])
        setLocalVersion((v) => v + 1)
      }
      sync()
      return subscribeLocalTrips(sync)
    }

    setTripDoc(undefined)
    setPlaces(null)
    const unsubs = [
      onSnapshot(
        doc(db, 'trips', tripId),
        (snap) => {
          if (snap.exists()) setTripDoc({ id: snap.id, ...(snap.data() as Omit<TripDoc, 'id'>) })
          else if (!snap.metadata.fromCache) setTripDoc(null)
        },
        (err) => {
          console.error('일정을 불러오지 못했어요', err)
          setTripDoc(null)
        },
      ),
      onSnapshot(
        collection(db, 'trips', tripId, 'places'),
        (snap) => setPlaces(snap.docs.map((d) => ({ id: d.id, ...(d.data() as PlaceDoc) }))),
        (err) => {
          console.error('장소를 불러오지 못했어요', err)
          setPlaces([])
        },
      ),
    ]
    return () => {
      unsubs.forEach((u) => u())
    }
  }, [tripId])


  return useMemo<TripState>(() => {
    if (!db) {
      const localTrip = loadLocalTrips().find((t) => t.id === tripId) ?? null
      if (!localTrip) return { status: 'missing', trip: null, role: 'viewer', days: [] }
      const localPlaces = localTrip.id === LOCAL_TOKYO_ID ? seedPlaces() : []
      return { status: 'local', trip: localTrip, role: 'owner', days: group(localTrip, localPlaces) }
    }
    if (tripDoc === null) return { status: 'missing', trip: null, role: 'viewer', days: [] }
    if (tripDoc === undefined || places === null) return { status: 'loading', trip: null, role: 'viewer', days: [] }
    return {
      status: 'ready',
      trip: tripDoc,
      role: getTripRole(tripDoc, uid),
      days: group(tripDoc, places),
    }
  }, [tripId, tripDoc, places, uid, localVersion])
}

// ── 쓰기 ───────────────────────────────────────────────────────────────
// 오프라인에서도 막히지 않게 await 하지 않는다. 서버 반영은 연결이 되면 알아서 된다.
const fire = (p: Promise<unknown>) => p.catch((e) => console.error('저장하지 못했어요', e))

export function addPlace(
  tripId: string,
  day: number,
  place: Omit<PlaceDoc, 'day' | 'order'>,
  after: LivePlace[],
  /** 같은 목록 기준으로 연달아 넣을 때 몇 번째인지(0부터). 그만큼 뒤로 밀어 순서가 겹치지 않게 한다. */
  nth = 0,
) {
  if (!db) return
  const order = (Math.max(0, ...after.map((p) => p.order)) || 0) + STEP * (nth + 1)
  const placeRef = doc(collection(db, 'trips', tripId, 'places'))
  fire(setDoc(placeRef, clean({ ...place, day, order })))
}

export type PlacePatch = Partial<Omit<PlaceDoc, 'transit' | 'note' | 'memo' | 'rating' | 'ratingCount'>> & {
  note?: string | null
  memo?: string | null
  rating?: number | null
  ratingCount?: number | null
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

// ── 사진 업로드 ────────────────────────────────────────────────────────
const MAX_SIDE = 1600 // 큰 사진: 긴 변
const THUMB_SIDE = 320 // 갤러리 칸용 작은 사진: 짧은 변(기본 사진의 NN-thumb.webp 와 같은 기준)
// [WebP 품질, JPEG 품질]. WebP 를 못 만드는 브라우저(사파리)는 JPEG 로 대신하므로 둘 다 둔다.
const BIG_QUALITY = [0.78, 0.8] as const
const THUMB_QUALITY = [0.65, 0.7] as const

async function shrink(
  bmp: ImageBitmap,
  size: { long: number } | { short: number },
  [webpQ, jpegQ]: readonly [number, number],
): Promise<Blob> {
  const r = Math.min(1, 'long' in size ? size.long / Math.max(bmp.width, bmp.height) : size.short / Math.min(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bmp.width * r))
  canvas.height = Math.max(1, Math.round(bmp.height * r))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  const [type, quality] = supportsWebp() ? (['image/webp', webpQ] as const) : (['image/jpeg', jpegQ] as const)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
  if (!blob) throw new Error('사진을 변환하지 못했어요.')
  return blob
}

let webpSupport: boolean | undefined
function supportsWebp() {
  if (webpSupport === undefined) {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    webpSupport = c.toDataURL('image/webp').startsWith('data:image/webp')
  }
  return webpSupport
}

async function putPhoto(tripId: string, placeId: string, blob: Blob, suffix = '') {
  if (!storage) throw new Error('사진 저장소가 설정되지 않았어요.')
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `trips/${tripId}/places/${placeId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${suffix}.${ext}`
  const fileRef = ref(storage, path)
  await uploadBytes(fileRef, blob, { contentType: blob.type, cacheControl: 'public, max-age=31536000, immutable' })
  return { src: await getDownloadURL(fileRef), path }
}

/** 올리기 전 준비: 큰 사진(긴 변 1600px)과 갤러리 칸용 작은 사진(짧은 변 320px)을 만든다. */
export async function preparePhoto(file: File) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    try {
      const [big, small] = await Promise.all([
        shrink(bmp, { long: MAX_SIDE }, BIG_QUALITY),
        shrink(bmp, { short: THUMB_SIDE }, THUMB_QUALITY),
      ])
      return { big, small }
    } finally {
      bmp.close()
    }
  } catch {
    throw new Error('이 사진 형식은 올릴 수 없어요. JPG 나 PNG 로 해 주세요.')
  }
}

/** 준비한 사진 두 장을 Storage 에 함께 올리고, 장소 문서의 userPhotos 에 붙인다. */
export async function uploadPreparedPhoto(tripId: string, placeId: string, prepared: { big: Blob; small: Blob }) {
  if (!db) throw new Error('사진 저장소가 설정되지 않았어요.')
  const [big, small] = await Promise.all([
    putPhoto(tripId, placeId, prepared.big),
    putPhoto(tripId, placeId, prepared.small, '-thumb'),
  ])
  const photo: UserPhoto = { src: big.src, path: big.path, at: Date.now(), thumb: small.src, thumbPath: small.path }
  await updateDoc(doc(db, 'trips', tripId, 'places', placeId), { userPhotos: arrayUnion(photo) })
  return photo
}

/** 기본(파일) 사진은 지울 수 없으니 장소 문서에 "가림" 표시를 남긴다. */
export function hidePhoto(tripId: string, placeId: string, src: string) {
  if (!db) return
  fire(updateDoc(doc(db, 'trips', tripId, 'places', placeId), { hiddenPhotos: arrayUnion(src) }))
}

/** 앱에서 올린 사진을 목록에서 빼고 Storage 파일도 지운다. */
export function removeUserPhoto(tripId: string, placeId: string, photo: UserPhoto) {
  if (!db) return
  fire(updateDoc(doc(db, 'trips', tripId, 'places', placeId), { userPhotos: arrayRemove(photo) }))
  if (storage) {
    const st = storage
    for (const path of [photo.path, photo.thumbPath]) if (path) deleteObject(ref(st, path)).catch(() => {})
  }
}
