import { useCallback, useEffect, useRef, useState } from 'react'
import DeviceFrame from './DeviceFrame'
import { Splash } from './components/Splash'
import { TripEditor } from './components/TripEditor'
import { AuthScreen } from './components/auth/AuthScreen'
import { TripsHome } from './components/trips/TripsHome'
import { acceptTripInvite, clearPendingInvite, getPendingInvite, savePendingInvite } from './lib/invites'
import { useAuthStore } from './stores/useAuthStore'
import { useUiStore } from './stores/useUiStore'

function readTripIdFromUrl(): string | null {
  return new URL(window.location.href).searchParams.get('trip')
}

function captureInviteFromUrl(): string | null {
  const url = new URL(window.location.href)
  const token = url.searchParams.get('invite')
  if (token) {
    savePendingInvite(token)
    url.searchParams.delete('invite')
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
    return token
  }
  return getPendingInvite()
}

export default function App() {
  const [splash, setSplash] = useState(true)
  const [activeTripId, setActiveTripId] = useState<string | null>(() => readTripIdFromUrl())
  const [pendingInvite, setPendingInvite] = useState<string | null>(() => captureInviteFromUrl())
  const acceptingRef = useRef(false)

  const authStatus = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const initAuth = useAuthStore((s) => s.init)
  const logout = useAuthStore((s) => s.logout)
  const toast = useUiStore((s) => s.toast)
  const setToast = useUiStore((s) => s.setToast)

  // Auth 초기화 (Google/Kakao 리다이렉트 콜백 포함)
  useEffect(() => initAuth(), [initAuth])

  // 토스트 자동 닫기 (TripsHome 및 초대 수락 알림용)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast, setToast])

  // 브라우저 뒤로가기/앞으로가기 동기화
  useEffect(() => {
    const onPop = () => setActiveTripId(readTripIdFromUrl())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const openTrip = useCallback((tripId: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set('trip', tripId)
    window.history.pushState({ tripId }, '', `${url.pathname}${url.search}${url.hash}`)
    setActiveTripId(tripId)
  }, [])

  const goHome = useCallback(() => {
    const url = new URL(window.location.href)
    url.searchParams.delete('trip')
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`)
    setActiveTripId(null)
  }, [])

  // 로그인 완료 후 대기 중인 초대 링크 자동 수락
  useEffect(() => {
    if (authStatus !== 'signed_in' || !user || !pendingInvite || acceptingRef.current) return
    acceptingRef.current = true
    const token = pendingInvite
    clearPendingInvite()
    setPendingInvite(null)
    ;(async () => {
      try {
        const res = await acceptTripInvite(token, user)
        setToast(
          res.alreadyMember
            ? `'${res.tripTitle}' 여행을 열었어요.`
            : `'${res.tripTitle}' 여행에 합류했어요!`,
        )
        openTrip(res.tripId)
      } catch (e) {
        setToast(e instanceof Error ? e.message : '초대 링크를 처리하지 못했어요.')
      } finally {
        acceptingRef.current = false
      }
    })()
  }, [authStatus, user, pendingInvite, openTrip, setToast])

  const handleLogout = useCallback(async () => {
    await logout()
    const url = new URL(window.location.href)
    url.searchParams.delete('trip')
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
    setActiveTripId(null)
  }, [logout])

  const isLocal = authStatus === 'local'

  return (
    <DeviceFrame>
      {authStatus === 'signed_out' ? (
        <AuthScreen hasPendingInvite={Boolean(pendingInvite)} />
      ) : authStatus === 'loading' || !user ? (
        <main className="app-shell absolute inset-0 mx-auto flex max-w-md items-center justify-center bg-background">
          <div className="flex flex-col items-center gap-3 text-muted">
            <span className="size-8 animate-spin rounded-full border-2 border-line border-t-brand" />
            <p className="text-xs font-medium">로그인 상태 확인 중…</p>
          </div>
        </main>
      ) : activeTripId ? (
        <TripEditor
          tripId={activeTripId}
          user={user}
          isLocal={isLocal}
          onBack={goHome}
          onLogout={handleLogout}
        />
      ) : (
        <TripsHome
          user={user}
          isLocal={isLocal}
          onSelectTrip={openTrip}
          onLogout={handleLogout}
          toast={toast}
          onToast={setToast}
        />
      )}
      {splash && <Splash onDone={() => setSplash(false)} />}
    </DeviceFrame>
  )
}
