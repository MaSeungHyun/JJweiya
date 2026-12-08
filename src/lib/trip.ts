import {
  collection,
  deleteDoc,
  arrayRemove,
  arrayUnion,
  deleteField,
  doc,
  getDocFromServer,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import type { Place, UserPhoto } from '../data'
import { seedDays } from '../seed'
import { stations as seedStations } from '../stations'
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { db, firebaseEnabled, storage } from './firebase'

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

// ── 모든 기기가 하나의 일정을 함께 본다 ────────────────────────────────
// VITE_TRIP_ID 로 바꿀 수 있다. 같은 값을 쓰는 기기끼리 실시간으로 동기화된다.
const TRIP_ID = (import.meta.env.VITE_TRIP_ID as string | undefined) || 'jj-tokyo'

export function resolveTrip(): { tripId: string } {
  return { tripId: firebaseEnabled ? TRIP_ID : 'local' }
}

export function shareUrl() {
  const url = new URL(location.href)
  url.search = ''
  return url.toString()
}

// ── 읽기: 실시간 구독 ──────────────────────────────────────────────────
export type TripState =
  | { status: 'local'; days: LiveDay[] }
  | { status: 'loading'; days: LiveDay[] }
  | { status: 'missing'; days: LiveDay[] }
  | { status: 'ready'; days: LiveDay[] }

/** 별표(Plan B) 탭: 일차가 아닌 "시간이 빌 때 근처에서 할 만한 곳" 모음. day 가 0 인 장소다. */
export const PLAN_B_DAY = 0

function group(meta: DayMeta[], places: LivePlace[]): LiveDay[] {
  return [...meta.filter((m) => m.day !== PLAN_B_DAY).sort((a, b) => a.day - b.day), { day: PLAN_B_DAY, title: '내 주변 Plan B' }].map(
    (m) => ({ ...m, places: places.filter((p) => p.day === m.day).sort((a, b) => a.order - b.order) }),
  )
}

/** 탭·선택창에 보일 일차 이름 */
export const dayLabel = (day: number) => (day === PLAN_B_DAY ? '★ Plan B' : `${day}일차`)

export function useTrip(tripId: string): TripState {
  const [meta, setMeta] = useState<DayMeta[] | null | undefined>(undefined) // undefined: 불러오는 중, null: 없음
  const [places, setPlaces] = useState<LivePlace[] | null>(null)

  useEffect(() => {
    if (!db) return
    let unsubs: Array<() => void> = []
    let cancelled = false
    ;(async () => {
      // 일정이 아직 없을 때만 기본 일정으로 채운다. 이미 있으면 건드리지 않는다.
      const existing = await getDocFromServer(doc(db, 'trips', tripId)).catch(() => null)
      if (existing && !existing.exists()) await seedTrip(db, tripId)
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
  }, [tripId])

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
  const ref = doc(collection(db, 'trips', tripId, 'places'))
  fire(setDoc(ref, clean({ ...place, day, order })))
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

/**
 * 원본(수 MB)을 줄여 WebP 로 바꾼다. 늘리지는 않는다.
 * long 이면 긴 변을, short 이면 짧은 변을 그 길이로 맞춘다.
 */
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
  // WebP 를 못 만드는 브라우저(아이폰 사파리)에서 먼저 시도했다 버리면 큰 PNG 를 한 번 더 만들어 느려지므로, 미리 알아 둔다.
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

/** 올리기 전 준비: 큰 사진(긴 변 1600px)과 갤러리 칸용 작은 사진(짧은 변 320px)을 만든다. 작은 사진은 올리는 동안 미리보기로 쓴다. */
export async function preparePhoto(file: File) {
  try {
    // 원본은 한 번만 디코딩해 두 크기를 모두 만든다(수 MB 사진을 두 번 풀지 않는다).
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

/** 준비한 사진 두 장을 Storage 에 함께 올리고, 장소 문서의 userPhotos 에 붙인다. 연결이 있어야 한다. */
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

/** 앱에서 올린 사진을 목록에서 빼고 Storage 파일도 지운다. 파일 삭제가 막혀 있어도 목록에서는 사라진다. */
export function removeUserPhoto(tripId: string, placeId: string, photo: UserPhoto) {
  if (!db) return
  fire(updateDoc(doc(db, 'trips', tripId, 'places', placeId), { userPhotos: arrayRemove(photo) }))
  if (storage) {
    const st = storage
    for (const path of [photo.path, photo.thumbPath]) if (path) deleteObject(ref(st, path)).catch(() => {})
  }
}
