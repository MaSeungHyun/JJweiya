import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithCustomToken,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { auth, db, kakaoEnabled } from './firebase'

export type AuthProviderKind = 'google' | 'kakao'

export type UserProfile = {
  uid: string
  displayName: string
  email: string | null
  photoURL: string | null
  provider: AuthProviderKind
  updatedAt: number
}

const KAKAO_STATE_KEY = 'jj.kakao.state'

function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

export function deriveProvider(user: User): AuthProviderKind {
  if (user.uid.startsWith('kakao:')) return 'kakao'
  return 'google'
}

export function toUserProfile(user: User, override?: Partial<UserProfile>): UserProfile {
  const provider = override?.provider ?? deriveProvider(user)
  return {
    uid: user.uid,
    displayName: override?.displayName || user.displayName || (provider === 'kakao' ? '카카오 사용자' : '여행자'),
    email: override?.email ?? user.email ?? null,
    photoURL: override?.photoURL ?? user.photoURL ?? null,
    provider,
    updatedAt: Date.now(),
  }
}

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  if (!db) return
  try {
    await setDoc(doc(db, 'users', profile.uid), clean(profile), { merge: true })
  } catch (e) {
    console.warn('사용자 프로필을 저장하지 못했어요', e)
  }
}

// Firebase 오류 코드별 안내. 원인을 알 수 있게 코드도 함께 보여 준다.
const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  'auth/operation-not-allowed': 'Firebase 콘솔에서 Google 로그인이 켜져 있지 않아요. (Authentication > 로그인 방법)',
  'auth/unauthorized-domain': '이 주소는 Firebase 승인된 도메인에 등록되어 있지 않아요.',
  'auth/network-request-failed': '네트워크 연결을 확인한 뒤 다시 시도해 주세요.',
  'auth/web-storage-unsupported': '브라우저가 저장소를 막고 있어요. 시크릿 모드나 쿠키 차단을 끄고 다시 시도해 주세요.',
  'auth/account-exists-with-different-credential': '같은 이메일로 다른 방법으로 가입한 계정이 있어요.',
  'auth/user-disabled': '사용이 중지된 계정이에요.',
  'auth/too-many-requests': '시도가 너무 많았어요. 잠시 뒤에 다시 시도해 주세요.',
  'auth/internal-error': 'Google 로그인 창을 열지 못했어요. 카카오톡 같은 앱 안 브라우저라면 Safari·Chrome 에서 열어 주세요.',
}

function googleErrorMessage(code: string | undefined): string {
  const hint = code ? GOOGLE_ERROR_MESSAGES[code] : undefined
  if (hint) return `Google 로그인에 실패했어요. ${hint} (${code})`
  return code ? `Google 로그인에 실패했어요. 다시 시도해 주세요. (${code})` : 'Google 로그인에 실패했어요. 다시 시도해 주세요.'
}

export async function signInWithGoogle(): Promise<UserProfile | null> {
  if (!auth) throw new Error('Firebase Auth 가 설정되지 않았어요.')
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    const cred = await signInWithPopup(auth, provider)
    const profile = toUserProfile(cred.user, { provider: 'google' })
    await upsertUserProfile(profile)
    return profile
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider)
      return null
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return null
    }
    console.error('Google 로그인 실패', e)
    throw new Error(googleErrorMessage(code))
  }
}

export async function completeGoogleRedirectIfPresent(): Promise<UserProfile | null> {
  if (!auth) return null
  try {
    const cred = await getRedirectResult(auth)
    if (!cred?.user) return null
    const profile = toUserProfile(cred.user)
    await upsertUserProfile(profile)
    return profile
  } catch (e) {
    console.warn('Google 리다이렉트 로그인 확인 실패', e)
    return null
  }
}

function kakaoRedirectUri(): string {
  return `${window.location.origin}/?kakao_auth=1`
}

function makeState(): string {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function startKakaoLogin(): void {
  const clientId = import.meta.env.VITE_KAKAO_REST_API_KEY
  if (!kakaoEnabled || !clientId) {
    throw new Error('카카오 로그인 키(VITE_KAKAO_REST_API_KEY)가 설정되지 않았어요.')
  }
  const state = makeState()
  sessionStorage.setItem(KAKAO_STATE_KEY, state)
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: kakaoRedirectUri(),
    state,
  })
  window.location.assign(`https://kauth.kakao.com/oauth/authorize?${params.toString()}`)
}

export function hasKakaoCallbackInUrl(): boolean {
  const url = new URL(window.location.href)
  const isCallbackPath = url.pathname === '/auth/kakao/callback'
  return (url.searchParams.get('kakao_auth') === '1' || isCallbackPath) && (url.searchParams.has('code') || url.searchParams.has('error'))
}

let pendingKakaoCallback: Promise<{ profile: UserProfile | null; error: string | null }> | null = null

export function completeKakaoCallbackIfPresent(): Promise<{ profile: UserProfile | null; error: string | null }> {
  if (pendingKakaoCallback) return pendingKakaoCallback
  if (!hasKakaoCallbackInUrl()) return Promise.resolve({ profile: null, error: null })
  pendingKakaoCallback = runKakaoCallback().finally(() => {
    pendingKakaoCallback = null
  })
  return pendingKakaoCallback
}

async function runKakaoCallback(): Promise<{ profile: UserProfile | null; error: string | null }> {
  if (!hasKakaoCallbackInUrl()) return { profile: null, error: null }
  if (!auth) return { profile: null, error: 'Firebase Auth 가 설정되지 않았어요.' }

  const url = new URL(window.location.href)
  const isCallbackPath = url.pathname === '/auth/kakao/callback'
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const oauthError = url.searchParams.get('error_description') || url.searchParams.get('error')
  const redirectUri = isCallbackPath ? `${window.location.origin}/auth/kakao/callback` : kakaoRedirectUri()

  // URL 에서 인가 코드·상태 파라미터만 제거(invite 파라미터는 유지)
  url.searchParams.delete('code')
  url.searchParams.delete('state')
  url.searchParams.delete('kakao_auth')
  url.searchParams.delete('error')
  url.searchParams.delete('error_description')
  if (isCallbackPath) url.pathname = '/'
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)

  const savedState = sessionStorage.getItem(KAKAO_STATE_KEY)
  sessionStorage.removeItem(KAKAO_STATE_KEY)

  if (oauthError) {
    return { profile: null, error: `카카오 로그인이 취소되었거나 실패했어요. (${oauthError})` }
  }
  if (!code) {
    return { profile: null, error: '카카오 인증 코드가 없어요.' }
  }
  if (savedState && state && savedState !== state) {
    return { profile: null, error: '보안 확인(state)에 실패했어요. 다시 로그인해 주세요.' }
  }

  try {
    const res = await fetch('/api/auth/kakao', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, redirectUri }),
    })
    const data = (await res.json().catch(() => ({}))) as {
      customToken?: string
      profile?: Partial<UserProfile>
      error?: string
    }
    if (!res.ok || !data.customToken) {
      if (res.status === 404 && window.location.hostname === 'localhost') {
        return {
          profile: null,
          error: '로컬 Vite 서버에서는 /api/auth/kakao API가 실행되지 않아요. 카카오 로그인은 Vercel 배포 주소나 vercel dev에서 테스트해 주세요.',
        }
      }
      return { profile: null, error: data.error || `카카오 로그인 서버 처리에 실패했어요. (HTTP ${res.status})` }
    }
    const cred = await signInWithCustomToken(auth, data.customToken)
    const profile = toUserProfile(cred.user, { ...data.profile, provider: 'kakao' })
    await upsertUserProfile(profile)
    return { profile, error: null }
  } catch (e) {
    return {
      profile: null,
      error: e instanceof Error ? e.message : '카카오 로그인 처리 중 네트워크 오류가 발생했어요.',
    }
  }
}

export async function signOutUser(): Promise<void> {
  if (!auth) return
  await signOut(auth)
}
