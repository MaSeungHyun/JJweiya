import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { cn } from '../../lib/utils'
import { usePinViewport } from '../../lib/viewport'
import { useAuthStore } from '../../stores/useAuthStore'
import { BrandMark } from '../BrandMark'
import { Icon } from '../Icon'
import { Button } from '../ui/button'
import { Card } from '../ui/card'

// 인트로(스플래시) 동안 로고를 유지하는 시간. 이 시간이 지나고 로그인 상태 확인도 끝나야 다음 단계로 넘어간다.
const INTRO_HOLD_MS = 1800
// 로고가 위로 올라가며 작아지고 로그인 버튼이 나타나는 시간 (버튼은 delay-150 만큼 늦게 시작).
const SETTLE_MS = 900
// 이미 로그인된 경우 인트로 화면이 사라지는 시간.
const LEAVE_MS = 400

const SUN_IN = 'sun-in 700ms cubic-bezier(0.2, 0.8, 0.2, 1) both'
const RISE_IN = 'rise-in 600ms ease-out 500ms both'

type IntroPhase = 'hold' | 'settle' | 'leave' | 'done'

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

interface AuthScreenProps {
  hasPendingInvite: boolean
  /** 앱을 켠 직후 스플래시 대신 이 화면이 인트로(가운데 큰 로고)로 시작한다. */
  intro?: boolean
  /** 아직 로그인 상태를 확인하는 중이면 인트로 로고를 그대로 유지한다. */
  pending?: boolean
  /** 인트로 도중 이미 로그인된 것으로 확인되면 로그인 버튼을 보이지 않고 화면째 사라진다. */
  signedIn?: boolean
  onIntroDone?: () => void
}

export function AuthScreen({
  hasPendingInvite,
  intro = false,
  pending = false,
  signedIn = false,
  onIntroDone,
}: AuthScreenProps) {
  const shellRef = useRef<HTMLElement>(null)
  const logoRef = useRef<HTMLDivElement>(null)
  usePinViewport(shellRef)
  const { busy, error, loginGoogle, loginKakao, clearError } = useAuthStore()

  const animateIn = useRef(intro).current
  const [phase, setPhase] = useState<IntroPhase>(intro ? 'hold' : 'done')
  const [held, setHeld] = useState(false)
  // 인트로 동안 로고 묶음을 스플래시와 같은 화면 한가운데로 옮기는 거리(px).
  const [shift, setShift] = useState(0)

  const holding = phase === 'hold' || phase === 'leave'
  const settled = phase === 'done' && !signedIn

  useEffect(() => {
    if (!animateIn) return
    const t = setTimeout(() => setHeld(true), INTRO_HOLD_MS)
    return () => clearTimeout(t)
  }, [animateIn])

  // 유지 시간이 끝나고 로그인 상태 확인이 끝나면: 로그아웃이면 로그인 화면으로 정리, 로그인이면 사라지기.
  useEffect(() => {
    if (phase !== 'hold' || !held || pending) return
    setPhase(signedIn ? 'leave' : 'settle')
  }, [phase, held, pending, signedIn])

  useEffect(() => {
    if (phase !== 'settle' && phase !== 'leave') return
    const t = setTimeout(() => {
      setPhase('done')
      onIntroDone?.()
    }, phase === 'settle' ? SETTLE_MS : LEAVE_MS)
    return () => clearTimeout(t)
  }, [phase, onIntroDone])

  useLayoutEffect(() => {
    if (!holding) return
    const shell = shellRef.current
    const logo = logoRef.current
    if (!shell || !logo) return
    const measure = () => {
      const shellRect = shell.getBoundingClientRect()
      const obscured = parseFloat(getComputedStyle(shell).getPropertyValue('--obscured-bottom')) || 0
      // 스플래시(Splash)와 같은 기준: 아래쪽 가려진 높이를 뺀 영역의 한가운데.
      const target = (shellRect.height - obscured) / 2
      // transform 과 무관한 배치 기준 위치를 offsetTop 으로 구한다.
      let top = 0
      let node: HTMLElement | null = logo
      while (node && node !== shell) {
        top += node.offsetTop
        const parent: Element | null = node.offsetParent
        node = parent instanceof HTMLElement ? parent : null
      }
      setShift(target - (top + logo.offsetHeight / 2))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(shell)
    observer.observe(logo)
    return () => observer.disconnect()
  }, [holding])

  const logoStyle: CSSProperties = {
    transform: holding ? `translateY(${shift}px)` : 'translateY(0px)',
  }
  const enterStyle = (animation: string): CSSProperties | undefined =>
    animateIn ? { animation } : undefined

  const revealClass = cn(
    'transition-all duration-700 ease-out',
    settled ? 'translate-y-0 opacity-100 delay-150' : 'pointer-events-none translate-y-6 opacity-0',
  )

  return (
    <main
      ref={shellRef}
      aria-hidden={signedIn || undefined}
      className={cn(
        'app-shell absolute inset-0 z-40 mx-auto flex max-w-md flex-col justify-between overflow-y-auto overscroll-none bg-background px-6 pt-[max(3rem,calc(var(--safe-area-top)+2rem))] pb-[calc(max(2rem,var(--safe-area-bottom))+var(--obscured-bottom))] min-[820px]:pt-16',
        phase === 'leave' && 'pointer-events-none',
      )}
      style={
        phase === 'leave'
          ? { animation: `fade-out ${LEAVE_MS}ms ease-in forwards` }
          : undefined
      }
    >
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div
          ref={logoRef}
          className={cn(
            'flex flex-col items-center',
            holding ? 'gap-8' : 'gap-6 transition-[transform,gap] duration-700 ease-out',
          )}
          style={logoStyle}
        >
          <div style={enterStyle(SUN_IN)}>
            <BrandMark
              className={cn(
                'transition-[width,height] duration-700 ease-out',
                holding ? 'size-28' : 'size-24',
              )}
            />
          </div>
          <div style={enterStyle(RISE_IN)}>
            <h1
              className={cn(
                'h-10 leading-10 font-extrabold tracking-tight text-brand transition-[font-size] duration-700 ease-out',
                holding ? 'text-4xl' : 'text-3xl',
              )}
            >
              JJweiya
            </h1>
          </div>
        </div>

        {hasPendingInvite && (
          <Card
            className={cn(
              'mt-6 flex w-full items-center gap-3 bg-brand-soft p-4 text-left ring-brand/30',
              revealClass,
            )}
          >
            <Icon name="link" className="text-brand" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-brand">초대받은 여행 일정이 있어요.</p>
              <p className="mt-0.5 text-xs text-foreground/80">로그인하면 바로 해당 여행에 합류합니다.</p>
            </div>
          </Card>
        )}

        {error && (
          <Card
            className={cn(
              'mt-4 flex w-full items-start gap-2.5 bg-brand-soft p-3.5 text-left ring-brand/30',
              revealClass,
            )}
          >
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

      <div className={cn('space-y-3 pt-8', revealClass)}>
        <Button
          variant="kakao"
          size="lg"
          disabled={busy !== null || !settled}
          onClick={loginKakao}
          className="w-full"
        >
          <KakaoMark />
          {busy === 'kakao' ? '카카오 로그인 이동 중…' : '카카오로 계속하기'}
        </Button>

        <Button
          variant="google"
          size="lg"
          disabled={busy !== null || !settled}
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
