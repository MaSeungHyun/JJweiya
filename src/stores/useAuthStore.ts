import { onAuthStateChanged } from 'firebase/auth'
import { create } from 'zustand'
import {
  completeGoogleRedirectIfPresent,
  completeKakaoCallbackIfPresent,
  signInWithGoogle,
  signOutUser,
  startKakaoLogin,
  toUserProfile,
  upsertUserProfile,
  type UserProfile,
} from '../lib/auth'
import { auth, firebaseEnabled } from '../lib/firebase'

export type AuthStatus = 'loading' | 'signed_out' | 'signed_in' | 'local'

type AuthState = {
  status: AuthStatus
  user: UserProfile | null
  busy: 'google' | 'kakao' | 'signout' | null
  error: string | null
  init: () => () => void
  loginGoogle: () => Promise<void>
  loginKakao: () => void
  logout: () => Promise<void>
  clearError: () => void
}

const LOCAL_USER: UserProfile = {
  uid: 'local',
  displayName: '로컬 체험 사용자',
  email: null,
  photoURL: null,
  provider: 'google',
  updatedAt: Date.now(),
}

let cachedProfile: UserProfile | null = null

export const useAuthStore = create<AuthState>()((set) => ({
  status: firebaseEnabled ? 'loading' : 'local',
  user: firebaseEnabled ? null : LOCAL_USER,
  busy: null,
  error: null,

  init: () => {
    if (!firebaseEnabled || !auth) {
      set({ status: 'local', user: LOCAL_USER, busy: null, error: null })
      return () => {}
    }

    let cancelled = false
    let unsub: (() => void) | undefined

    // 카카오로 이동했다가 실패·취소로 뒤로 돌아오면 브라우저가 이전 화면을 그대로 되살려(bfcache)
    // '카카오 로그인 이동 중…' 상태로 버튼이 막힌 채 남는다. 화면이 다시 보이면 풀어 준다.
    const releaseKakaoBusy = () => set((s) => (s.busy === 'kakao' ? { busy: null } : s))
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) releaseKakaoBusy()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') releaseKakaoBusy()
    }
    window.addEventListener('pageshow', onPageShow)
    document.addEventListener('visibilitychange', onVisible)

    ;(async () => {
      // OAuth 콜백(카카오/구글 리다이렉트)을 먼저 처리해 로그인 화면이 깜빡이지 않게 한다.
      const kakaoRes = await completeKakaoCallbackIfPresent()
      if (cancelled) return
      if (kakaoRes.profile) cachedProfile = kakaoRes.profile
      if (kakaoRes.error) set({ error: kakaoRes.error })

      const googleProfile = await completeGoogleRedirectIfPresent()
      if (cancelled) return
      if (googleProfile) cachedProfile = googleProfile

      unsub = onAuthStateChanged(auth, async (fbUser) => {
        if (cancelled) return
        if (!fbUser) {
          cachedProfile = null
          set({ status: 'signed_out', user: null, busy: null })
          return
        }
        const profile = toUserProfile(
          fbUser,
          cachedProfile && cachedProfile.uid === fbUser.uid ? cachedProfile : undefined,
        )
        cachedProfile = profile
        set({ status: 'signed_in', user: profile, busy: null })
        void upsertUserProfile(profile)
      })
    })().catch((e) => {
      if (cancelled) return
      console.error('인증 초기화 실패', e)
      set({ status: 'signed_out', error: '로그인 상태를 확인하지 못했어요.' })
    })

    return () => {
      cancelled = true
      unsub?.()
      window.removeEventListener('pageshow', onPageShow)
      document.removeEventListener('visibilitychange', onVisible)
    }
  },

  loginGoogle: async () => {
    set({ busy: 'google', error: null })
    try {
      const profile = await signInWithGoogle()
      if (profile) {
        cachedProfile = profile
        set({ status: 'signed_in', user: profile, busy: null })
      } else {
        set({ busy: null })
      }
    } catch (e) {
      set({ busy: null, error: e instanceof Error ? e.message : 'Google 로그인에 실패했어요.' })
    }
  },

  loginKakao: () => {
    set({ busy: 'kakao', error: null })
    try {
      startKakaoLogin()
    } catch (e) {
      set({ busy: null, error: e instanceof Error ? e.message : '카카오 로그인을 시작하지 못했어요.' })
    }
  },

  logout: async () => {
    set({ busy: 'signout', error: null })
    try {
      await signOutUser()
      cachedProfile = null
      set({ status: 'signed_out', user: null, busy: null })
    } catch (e) {
      set({ busy: null, error: e instanceof Error ? e.message : '로그아웃하지 못했어요.' })
    }
  },

  clearError: () => set({ error: null }),
}))
