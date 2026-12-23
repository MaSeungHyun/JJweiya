import { useRef } from 'react'
import { usePinViewport } from '../../lib/viewport'
import { useAuthStore } from '../../stores/useAuthStore'
import { Icon } from '../Icon'
import { Button } from '../ui/button'
import { Card } from '../ui/card'

function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0" fill="none">
      <path
        className="fill-google-blue"
        d="M21.8 12.23c0-.72-.06-1.41-.19-2.07H12v3.92h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.5Z"
      />
      <path
        className="fill-google-green"
        d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.92-1.8-5.73-4.21H2.86v2.64A10 10 0 0 0 12 22Z"
      />
      <path
        className="fill-google-yellow"
        d="M6.27 13.73a5.98 5.98 0 0 1 0-3.46V7.63H2.86a10 10 0 0 0 0 8.74l3.41-2.64Z"
      />
      <path
        className="fill-google-red"
        d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.76 2 12 2a10 10 0 0 0-9.14 5.63l3.41 2.64c.81-2.41 3.07-4.21 5.73-4.21Z"
      />
    </svg>
  )
}

function KakaoMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0" fill="currentColor">
      <path d="M12 4C7.03 4 3 7.13 3 11c0 2.48 1.66 4.66 4.16 5.9l-.85 3.16c-.08.3.26.54.52.37l3.78-2.5c.45.05.91.07 1.39.07 4.97 0 9-3.13 9-7s-4.03-7-9-7Z" />
    </svg>
  )
}

export function AuthScreen({ hasPendingInvite }: { hasPendingInvite: boolean }) {
  const shellRef = useRef<HTMLElement>(null)
  usePinViewport(shellRef)
  const { busy, error, loginGoogle, loginKakao, clearError } = useAuthStore()

  return (
    <main
      ref={shellRef}
      className="app-shell absolute inset-0 mx-auto flex max-w-md flex-col justify-between overflow-y-auto overscroll-none bg-background px-6 pt-[max(3rem,calc(var(--safe-area-top)+2rem))] pb-[calc(max(2rem,var(--safe-area-bottom))+var(--obscured-bottom))] min-[820px]:pt-16"
    >
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="flex size-24 items-center justify-center rounded-full bg-brand shadow-lg">
          <span className="text-4xl font-extrabold tracking-tight text-white">JJ</span>
        </div>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-brand">JJweiya</h1>

        {hasPendingInvite && (
          <Card className="mt-6 flex w-full items-center gap-3 bg-brand-soft p-4 text-left ring-brand/30">
            <Icon name="link" className="text-brand" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-brand">초대받은 여행 일정이 있어요.</p>
              <p className="mt-0.5 text-xs text-foreground/80">로그인하면 바로 해당 여행에 합류합니다.</p>
            </div>
          </Card>
        )}

        {error && (
          <Card className="mt-4 flex w-full items-start gap-2.5 bg-brand-soft p-3.5 text-left ring-brand/30">
            <p className="min-w-0 flex-1 text-xs leading-relaxed font-medium text-brand">{error}</p>
            <button
              type="button"
              onClick={clearError}
              aria-label="오류 메시지 닫기"
              className="shrink-0 text-brand active:opacity-70"
            >
              <Icon name="x" className="size-4" />
            </button>
          </Card>
        )}
      </div>

      <div className="space-y-3 pt-8">
        <Button
          variant="kakao"
          size="lg"
          disabled={busy !== null}
          onClick={loginKakao}
          className="w-full"
        >
          <KakaoMark />
          {busy === 'kakao' ? '카카오 로그인 이동 중…' : '카카오로 계속하기'}
        </Button>

        <Button
          variant="google"
          size="lg"
          disabled={busy !== null}
          onClick={loginGoogle}
          className="w-full"
        >
          <GoogleMark />
          {busy === 'google' ? 'Google 로그인 중…' : 'Google로 계속하기'}
        </Button>

        <p className="pt-2 text-center text-xs text-muted">ver {__APP_VERSION__}</p>
      </div>
    </main>
  )
}
