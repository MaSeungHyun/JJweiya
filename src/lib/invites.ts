import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { useEffect, useState } from 'react'
import type { UserProfile } from './auth'
import { db } from './firebase'
import type { TripDoc, TripRole } from './trips'

export type InviteRole = 'viewer' | 'editor'

export type TripInvite = {
  token: string
  tripId: string
  tripTitle: string
  tripCountry: string
  ownerId: string
  role: InviteRole
  createdAt: number
  active: boolean
}

const PENDING_INVITE_KEY = 'jj.pendingInvite'

export function savePendingInvite(token: string) {
  sessionStorage.setItem(PENDING_INVITE_KEY, token)
}

export function getPendingInvite(): string | null {
  return sessionStorage.getItem(PENDING_INVITE_KEY)
}

export function clearPendingInvite() {
  sessionStorage.removeItem(PENDING_INVITE_KEY)
}

function makeToken(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function buildInviteUrl(token: string): string {
  const url = new URL(window.location.origin)
  url.searchParams.set('invite', token)
  return url.toString()
}

export async function createTripInvite(
  trip: Pick<TripDoc, 'id' | 'title' | 'country' | 'ownerId'>,
  role: InviteRole,
): Promise<{ invite: TripInvite; url: string }> {
  if (!db) throw new Error('Firebase 설정이 필요해요.')
  const token = makeToken()
  const invite: TripInvite = {
    token,
    tripId: trip.id,
    tripTitle: trip.title,
    tripCountry: trip.country,
    ownerId: trip.ownerId,
    role,
    createdAt: Date.now(),
    active: true,
  }
  await setDoc(doc(db, 'tripInvites', token), invite)
  return { invite, url: buildInviteUrl(token) }
}

export function useTripInvites(tripId: string, ownerId: string, enabled = true): { invites: TripInvite[]; loading: boolean } {
  const [invites, setInvites] = useState<TripInvite[]>([])
  const [loading, setLoading] = useState(Boolean(db && enabled))

  useEffect(() => {
    if (!db || !enabled) {
      setInvites([])
      setLoading(false)
      return
    }
    setLoading(true)
    const q = query(
      collection(db, 'tripInvites'),
      where('ownerId', '==', ownerId),
      where('tripId', '==', tripId),
    )
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as TripInvite)
          .filter((inv) => inv.active)
          .sort((a, b) => b.createdAt - a.createdAt)
        setInvites(list)
        setLoading(false)
      },
      (err) => {
        console.warn('초대 링크 목록을 불러오지 못했어요', err)
        setLoading(false)
      },
    )
    return () => unsub()
  }, [tripId, ownerId, enabled])

  return { invites, loading }
}

export async function revokeTripInvite(token: string): Promise<void> {
  if (!db) return
  await deleteDoc(doc(db, 'tripInvites', token))
}

export type AcceptInviteResult = {
  tripId: string
  tripTitle: string
  role: TripRole
  alreadyMember: boolean
}

export async function acceptTripInvite(token: string, user: UserProfile): Promise<AcceptInviteResult> {
  if (!db) throw new Error('Firebase 설정이 필요해요.')
  const inviteSnap = await getDoc(doc(db, 'tripInvites', token))
  if (!inviteSnap.exists()) {
    throw new Error('유효하지 않거나 만료된 초대 링크예요.')
  }
  const invite = inviteSnap.data() as TripInvite
  if (!invite.active) {
    throw new Error('더 이상 사용할 수 없는 초대 링크예요.')
  }

  if (invite.ownerId === user.uid) {
    return { tripId: invite.tripId, tripTitle: invite.tripTitle, role: 'owner', alreadyMember: true }
  }

  const now = Date.now()
  const member = Object.fromEntries(
    Object.entries({
      role: invite.role,
      displayName: user.displayName,
      email: user.email,
      photoURL: user.photoURL,
      joinedAt: now,
    }).filter(([, v]) => v !== undefined),
  )

  try {
    await updateDoc(doc(db, 'trips', invite.tripId), {
      memberIds: arrayUnion(user.uid),
      [`members.${user.uid}`]: member,
      joinToken: token,
      updatedAt: now,
    })
    return { tripId: invite.tripId, tripTitle: invite.tripTitle, role: invite.role, alreadyMember: false }
  } catch (err) {
    // 이미 멤버인 상태에서 다른 권한의 초대 링크를 연 경우: 기존 여행 문서 읽기 허용 여부로 확인
    const tripSnap = await getDoc(doc(db, 'trips', invite.tripId)).catch(() => null)
    if (tripSnap?.exists()) {
      const data = tripSnap.data() as Omit<TripDoc, 'id'>
      const existingRole = data.members?.[user.uid]?.role ?? invite.role
      return { tripId: invite.tripId, tripTitle: data.title || invite.tripTitle, role: existingRole, alreadyMember: true }
    }
    throw err instanceof Error ? err : new Error('여행에 합류하지 못했어요.')
  }
}
