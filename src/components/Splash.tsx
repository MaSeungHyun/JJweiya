import { useEffect } from 'react'

export const SPLASH_MS = 3000
const FADE_MS = 400

// 흰 배경 + 붉은 해(히노마루) + 검은 글자에 빨간 포인트.
export function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, SPLASH_MS)
    return () => clearTimeout(t)
  }, [onDone])

  return (
    <div
      role="status"
      aria-label="도쿄 여행 가이드 불러오는 중"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-8 pb-[var(--obscured-bottom)] overflow-hidden overscroll-none bg-background"
      style={{ animation: `fade-out ${FADE_MS}ms ease-in ${SPLASH_MS - FADE_MS}ms forwards` }}
    >
      <div
        className="flex size-28 items-center justify-center rounded-full bg-brand shadow-[0_12px_40px_-8px_var(--brand)]"
        style={{ animation: 'sun-in 700ms cubic-bezier(0.2, 0.8, 0.2, 1) both' }}
      >
        <span className="text-5xl font-extrabold tracking-tight text-white">JJ</span>
      </div>
      <div
        // 글자 블록 높이를 미리 고정한다. 폰트(東京·한글)가 늦게 로드돼 줄 높이가 바뀌어도 로고가 밀리지 않게 한다.
        className="h-18 text-center"
        style={{ animation: 'rise-in 600ms ease-out 500ms both' }}
      >
        <p className="h-10 text-4xl leading-10 font-bold tracking-[0.3em] pl-[0.3em]">
          東<span className="text-brand">京</span>
        </p>
        <p className="mt-3 h-5 text-sm leading-5 font-medium text-muted">
          도쿄 <span className="text-brand">여행</span> 가이드
        </p>
      </div>
    </div>
  )
}
