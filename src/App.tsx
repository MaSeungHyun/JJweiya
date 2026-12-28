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
  const finishSplash = useCallback(() => setSplash(false), [])
  const signedIn = (authStatus === 'signed_in' || isLocal) && Boolean(user)
  // 첫 화면이 '로그인 확인 중' 또는 '로그아웃'으로 시작했는지 기록한다.
  // 이 경우 스플래시를 따로 덮지 않고 AuthScreen 이 인트로 로고를 직접 그려서,
  // 확인 중 → 로그아웃으로 바뀌어도 로고 등장 애니메이션이 다시 시작되지 않는다.
  const introInAuth = useRef(authStatus === 'loading' || authStatus === 'signed_out')
  if (authStatus === 'loading' || authStatus === 'signed_out') introInAuth.current = true
  // 로그아웃 상태이거나, 인트로 도중 아직 확인 중이거나, 인트로 도중 로그인으로 확인돼 사라지는 중인 AuthScreen.
  const showAuth =
    authStatus === 'signed_out' ||
    (splash && introInAuth.current && (authStatus === 'loading' || signedIn))

  return (
    <DeviceFrame>
      {signedIn && user &&
        (activeTripId ? (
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
        ))}
      {showAuth ? (
        <AuthScreen
          hasPendingInvite={Boolean(pendingInvite)}
          intro={splash}
          pending={authStatus === 'loading'}
          signedIn={signedIn}
          onIntroDone={finishSplash}
        />
      ) : authStatus === 'loading' || !user ? (
        <main className="app-shell absolute inset-0 mx-auto flex max-w-md items-center justify-center bg-background">
          <div className="flex flex-col items-center gap-3 text-muted">
            <span className="size-8 animate-spin rounded-full border-2 border-line border-t-brand" />
            <p className="text-xs font-medium">로그인 상태 확인 중…</p>
          </div>
        </main>
      ) : null}
      {splash && !showAuth && <Splash onDone={finishSplash} />}
    </DeviceFrame>
  )
}
