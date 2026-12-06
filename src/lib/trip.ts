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
import type { Place } from '../data'
import { photos } from '../photos'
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

function group(meta: DayMeta[], places: LivePlace[]): LiveDay[] {
  return meta
    .slice()
    .sort((a, b) => a.day - b.day)
    .map((m) => ({ ...m, places: places.filter((p) => p.day === m.day).sort((a, b) => a.order - b.order) }))
}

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

// ── 사진 업로드 ────────────────────────────────────────────────────────
const MAX_SIDE = 1600

/** 큰 원본(수 MB)을 긴 변 1600px 로 줄이고 WebP 로 바꾼다. WebP 를 못 만드는 브라우저(구형 사파리)는 JPEG 로 대신한다. */
async function shrink(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const r = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * r)
  canvas.height = Math.round(bmp.height * r)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
  // 지원하지 않는 형식을 요청하면 브라우저가 PNG 를 돌려주므로, 결과 형식을 확인한다.
  const webp = await encode('image/webp', 0.8)
  if (webp?.type === 'image/webp') return webp
  const jpeg = await encode('image/jpeg', 0.82)
  if (!jpeg) throw new Error('사진을 변환하지 못했어요.')
  return jpeg
}

async function putPhoto(tripId: string, placeId: string, blob: Blob) {
  if (!storage) throw new Error('사진 저장소가 설정되지 않았어요.')
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `trips/${tripId}/places/${placeId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const fileRef = ref(storage, path)
  await uploadBytes(fileRef, blob, { contentType: blob.type })
  return { src: await getDownloadURL(fileRef), path, at: Date.now() }
}

/** 사진을 줄여 Storage 에 올리고, 장소 문서의 userPhotos 에 주소를 붙인다. 연결이 있어야 한다. */
export async function uploadPlacePhoto(tripId: string, placeId: string, file: File) {
  if (!db) throw new Error('사진 저장소가 설정되지 않았어요.')
  const blob = await shrink(file).catch(() => {
    throw new Error('이 사진 형식은 올릴 수 없어요. JPG 나 PNG 로 해 주세요.')
  })
  const photo = await putPhoto(tripId, placeId, blob)
  await updateDoc(doc(db, 'trips', tripId, 'places', placeId), { userPhotos: arrayUnion(photo) })
}

type Job = { placeId: string; src: string }
function defaultPhotoJobs(places: Place[]): Job[] {
  return places.flatMap((p) =>
    (photos[p.id] ?? []).filter((ph) => !p.hiddenPhotos?.includes(ph.src)).map((ph) => ({ placeId: p.id, src: ph.src })),
  )
}

/** 아직 Firebase 로 옮기지 않은 기본 사진 수 */
export const countDefaultPhotos = (places: Place[]) => defaultPhotoJobs(places).length

/**
 * 저장소(public/photos)의 기본 사진을 WebP 로 줄여 Storage 에 올리고, 원본은 "가림" 처리한다. 원본 파일은 그대로 둔다.
 * 사진 한 장마다 올리고 → 문서에 반영하므로, 중간에 끊겨도 다시 하면 남은 것만 이어서 옮긴다.
 */
export async function migrateDefaultPhotos(tripId: string, places: Place[], onProgress: (done: number, total: number) => void) {
  if (!db) throw new Error('사진 저장소가 설정되지 않았어요.')
  const jobs = defaultPhotoJobs(places)
  onProgress(0, jobs.length)
  let done = 0
  for (const j of jobs) {
    const res = await fetch(j.src)
    if (!res.ok) throw new Error(`${j.src} 를 불러오지 못했어요.`)
    const photo = await putPhoto(tripId, j.placeId, await shrink(await res.blob()))
    await updateDoc(doc(db, 'trips', tripId, 'places', j.placeId), {
      userPhotos: arrayUnion(photo),
      hiddenPhotos: arrayUnion(j.src),
    })
    onProgress(++done, jobs.length)
  }
}

/** 기본(파일) 사진은 지울 수 없으니 장소 문서에 "가림" 표시를 남긴다. */
export function hidePhoto(tripId: string, placeId: string, src: string) {
  if (!db) return
  fire(updateDoc(doc(db, 'trips', tripId, 'places', placeId), { hiddenPhotos: arrayUnion(src) }))
}

/** 앱에서 올린 사진을 목록에서 빼고 Storage 파일도 지운다. 파일 삭제가 막혀 있어도 목록에서는 사라진다. */
export function removeUserPhoto(tripId: string, placeId: string, photo: { src: string; path: string; at: number }) {
  if (!db) return
  fire(updateDoc(doc(db, 'trips', tripId, 'places', placeId), { userPhotos: arrayRemove(photo) }))
  if (storage) deleteObject(ref(storage, photo.path)).catch(() => {})
}
