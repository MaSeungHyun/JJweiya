import {
  arrayRemove,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { seedDays } from '../seed'
import { stations as seedStations } from '../stations'
import type { UserProfile } from './auth'
import { db } from './firebase'
import { isTripThemeColor, type TripThemeColor } from './theme'

export type TripRole = 'owner' | 'editor' | 'viewer'

export type TripMember = {
  role: TripRole
  displayName: string
  email?: string | null
  photoURL?: string | null
  joinedAt: number
}

export type DayMeta = { day: number; title: string }

export type TripDoc = {
  id: string
  title: string
  country: string
  /** ISO 3166-1 alpha-2 나라 코드 (예: JP). 예전 여행에는 없을 수 있다. */
  countryCode?: string
  /** 직접 고른 테마 단색. 없거나 'auto' 면 나라 국기 색을 따른다. */
  themeColor?: TripThemeColor
  startDate?: string
  endDate?: string
  dayCount: number
  usePlanB: boolean
  days: DayMeta[]
  ownerId: string
  memberIds: string[]
  members: Record<string, TripMember>
  createdAt: number
  updatedAt: number
}

export type TripFormInput = {
  title: string
  country: string
  countryCode?: string
  /** 직접 고른 테마 단색. 없거나 'auto' 면 나라 국기 색을 따른다. */
  themeColor?: TripThemeColor
  startDate?: string
  endDate?: string
  dayCount: number
  usePlanB: boolean
}

const STEP = 1000
const LOCAL_TRIPS_KEY = 'jj.localTrips.v1'
export const LOCAL_TOKYO_ID = 'local-tokyo'

function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

export function buildDays(dayCount: number, existing: DayMeta[] = []): DayMeta[] {
  const safeCount = Math.min(31, Math.max(1, Math.round(dayCount || 1)))
  const byDay = new Map(existing.filter((d) => d.day >= 1).map((d) => [d.day, d.title]))
  return Array.from({ length: safeCount }, (_, i) => {
    const day = i + 1
    return { day, title: byDay.get(day) ?? `${day}일차` }
  })
}

export function calcDayCount(startDate?: string, endDate?: string): number | null {
  if (!startDate || !endDate) return null
  const s = Date.parse(`${startDate}T00:00:00Z`)
  const e = Date.parse(`${endDate}T00:00:00Z`)
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return null
  const diff = Math.floor((e - s) / (24 * 60 * 60 * 1000)) + 1
  return Math.min(31, Math.max(1, diff))
}

export function formatTripDates(startDate?: string, endDate?: string): string {
  const fmt = (d: string) => d.replace(/-/g, '.')
  if (startDate && endDate) return `${fmt(startDate)} ~ ${fmt(endDate)}`
  if (startDate) return `${fmt(startDate)} ~`
  if (endDate) return `~ ${fmt(endDate)}`
  return '날짜 미정'
}

export function getTripRole(trip: Pick<TripDoc, 'ownerId' | 'members'>, uid: string | null): TripRole {
  if (!uid) return 'viewer'
  if (trip.ownerId === uid) return 'owner'
  const role = trip.members?.[uid]?.role
  if (role === 'owner' || role === 'editor') return role
  return 'viewer'
}

// ── 로컬 체험 모드 저장소 (Firebase 미설정 시) ──────────────────────────
const listeners = new Set<() => void>()
const notifyLocal = () => listeners.forEach((fn) => fn())
export function subscribeLocalTrips(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** 저장된 themeColor 가 알 수 없는 값이면 지워서 '국기 자동'으로 본다. */
function normalizeTrip(trip: TripDoc): TripDoc {
  if (trip.themeColor === undefined || isTripThemeColor(trip.themeColor)) return trip
  const { themeColor: _bad, ...rest } = trip
  return rest
}

function defaultLocalTokyo(): TripDoc {
  const now = Date.now()
  return {
    id: LOCAL_TOKYO_ID,
    title: '도쿄 여행 (예시)',
    country: '일본',
    dayCount: seedDays.length,
    usePlanB: true,
    days: seedDays.map(({ day, title }) => ({ day, title })),
    ownerId: 'local',
    memberIds: ['local'],
    members: { local: { role: 'owner', displayName: '로컬 체험 사용자', joinedAt: now } },
    createdAt: now,
    updatedAt: now,
  }
}

export function loadLocalTrips(): TripDoc[] {
  try {
    const raw = localStorage.getItem(LOCAL_TRIPS_KEY)
    if (!raw) {
      const init = [defaultLocalTokyo()]
      localStorage.setItem(LOCAL_TRIPS_KEY, JSON.stringify(init))
      return init
    }
    const parsed = JSON.parse(raw) as TripDoc[]
    return Array.isArray(parsed) ? parsed.map(normalizeTrip) : [defaultLocalTokyo()]
  } catch {
    return [defaultLocalTokyo()]
  }
}

function saveLocalTrips(trips: TripDoc[]) {
  localStorage.setItem(LOCAL_TRIPS_KEY, JSON.stringify(trips))
  notifyLocal()
}

export function useTrips(uid: string | null): { trips: TripDoc[]; loading: boolean; error: string | null } {
  const [trips, setTrips] = useState<TripDoc[]>(() => (db ? [] : loadLocalTrips()))
  const [loading, setLoading] = useState(Boolean(db))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!db) {
      const sync = () => setTrips(loadLocalTrips())
      sync()
      setLoading(false)
      setError(null)
      listeners.add(sync)
      return () => {
        listeners.delete(sync)
      }
    }
    if (!uid) {
      setTrips([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const q = query(collection(db, 'trips'), where('memberIds', 'array-contains', uid))
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => normalizeTrip({ id: d.id, ...(d.data() as Omit<TripDoc, 'id'>) }))
          .sort((a, b) => (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0))
        setTrips(list)
        setLoading(false)
      },
      (err) => {
        console.error('여행 목록을 불러오지 못했어요', err)
        setError('여행 목록을 불러오지 못했어요. Firestore 규칙과 네트워크를 확인해 주세요.')
        setLoading(false)
      },
    )
    return () => unsub()
  }, [uid])

  return { trips, loading, error }
}

export async function createTrip(user: UserProfile, input: TripFormInput): Promise<string> {
  const now = Date.now()
  const dayCount = Math.min(31, Math.max(1, Math.round(input.dayCount)))
  const base = clean({
    title: input.title.trim(),
    country: input.country.trim(),
    countryCode: input.countryCode || undefined,
    themeColor: isTripThemeColor(input.themeColor) ? input.themeColor : undefined,
    startDate: input.startDate || undefined,
    endDate: input.endDate || undefined,
    dayCount,
    usePlanB: input.usePlanB,
    days: buildDays(dayCount),
    ownerId: user.uid,
    memberIds: [user.uid],
    members: {
      [user.uid]: clean({
        role: 'owner' as const,
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
        joinedAt: now,
      }),
    },
    createdAt: now,
    updatedAt: now,
  })

  if (!db) {
    const id = `local-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    saveLocalTrips([{ id, ...base }, ...loadLocalTrips()])
    return id
  }

  const tripRef = doc(collection(db, 'trips'))
  await setDoc(tripRef, base)
  return tripRef.id
}

export async function createSampleTokyoTrip(user: UserProfile): Promise<string> {
  const now = Date.now()
  const days = seedDays.map(({ day, title }) => ({ day, title }))
  const base: Omit<TripDoc, 'id'> = {
    title: '도쿄 여행',
    country: '일본',
    dayCount: days.length,
    usePlanB: true,
    days,
    ownerId: user.uid,
    memberIds: [user.uid],
    members: {
      [user.uid]: clean({
        role: 'owner' as const,
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
        joinedAt: now,
      }),
    },
    createdAt: now,
    updatedAt: now,
  }

  if (!db) {
    const list = loadLocalTrips()
    const existing = list.find((t) => t.id === LOCAL_TOKYO_ID)
    if (existing) return existing.id
    saveLocalTrips([{ id: LOCAL_TOKYO_ID, ...base }, ...list])
    return LOCAL_TOKYO_ID
  }

  const tripRef = doc(collection(db, 'trips'))
  await setDoc(tripRef, base)
  const batch = writeBatch(db)
  for (const d of seedDays) {
    d.places.forEach((p, i) => {
      const { id, ...rest } = p
      const placeRef = doc(db!, 'trips', tripRef.id, 'places', id)
      batch.set(placeRef, clean({ ...rest, stations: seedStations[id], day: d.day, order: (i + 1) * STEP }))
    })
  }
  await batch.commit()
  return tripRef.id
}

export async function updateTripMeta(tripId: string, input: TripFormInput, existingDays: DayMeta[] = []): Promise<void> {
  const now = Date.now()
  const dayCount = Math.min(31, Math.max(1, Math.round(input.dayCount)))
  const days = buildDays(dayCount, existingDays)

  if (!db) {
    const next = loadLocalTrips().map((t) =>
      t.id === tripId
        ? {
            ...t,
            title: input.title.trim(),
            country: input.country.trim(),
            countryCode: input.countryCode || undefined,
            themeColor: isTripThemeColor(input.themeColor) ? input.themeColor : undefined,
            startDate: input.startDate || undefined,
            endDate: input.endDate || undefined,
            dayCount,
            usePlanB: input.usePlanB,
            days,
            updatedAt: now,
          }
        : t,
    )
    saveLocalTrips(next)
    return
  }

  const patch: Record<string, unknown> = {
    title: input.title.trim(),
    country: input.country.trim(),
    // 목록에 없는 예전 나라 값으로 두면 코드가 없을 수 있어, 그때는 지운다.
    countryCode: input.countryCode ? input.countryCode : deleteField(),
    // '국기 자동'이면 저장된 단색을 지워 나라 국기 색을 따르게 한다.
    themeColor: isTripThemeColor(input.themeColor) ? input.themeColor : deleteField(),
    startDate: input.startDate ? input.startDate : deleteField(),
    endDate: input.endDate ? input.endDate : deleteField(),
    dayCount,
    usePlanB: input.usePlanB,
    days,
    updatedAt: now,
  }
  await updateDoc(doc(db, 'trips', tripId), patch)
}

export async function deleteTrip(tripId: string): Promise<void> {
  if (!db) {
    saveLocalTrips(loadLocalTrips().filter((t) => t.id !== tripId))
    return
  }
  // 하위 places 문서도 함께 정리
  try {
    const snap = await getDocs(collection(db, 'trips', tripId, 'places'))
    if (!snap.empty) {
      const batch = writeBatch(db)
      snap.docs.forEach((d) => batch.delete(d.ref))
      await batch.commit()
    }
  } catch (e) {
    console.warn('하위 장소 정리 실패(계속 삭제 진행)', e)
  }
  await deleteDoc(doc(db, 'trips', tripId))
}

export async function leaveTrip(tripId: string, uid: string): Promise<void> {
  if (!db) return
  await updateDoc(doc(db, 'trips', tripId), {
    memberIds: arrayRemove(uid),
    [`members.${uid}`]: deleteField(),
    updatedAt: Date.now(),
  })
}

export async function updateMemberRole(tripId: string, targetUid: string, role: 'viewer' | 'editor'): Promise<void> {
  if (!db) return
  await updateDoc(doc(db, 'trips', tripId), {
    [`members.${targetUid}.role`]: role,
    updatedAt: Date.now(),
  })
}

export async function removeMember(tripId: string, targetUid: string): Promise<void> {
  if (!db) return
  await updateDoc(doc(db, 'trips', tripId), {
    memberIds: arrayRemove(targetUid),
    [`members.${targetUid}`]: deleteField(),
    updatedAt: Date.now(),
  })
}
