import { cn } from '../lib/utils'

// 앱 아이콘(플랫 세리프 JJ)을 인라인 SVG로 렌더링한다. 아이콘 전체가 로고가 되도록 붉은 면을 가장자리까지 채운다(scripts/make-icons.mjs 와 같은 모양).
// fill-brand 토큰을 써서 라이트/다크 모드 모두 아래 JJweiya 글자색과 100% 동일하게 맞춘다.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      role="img"
      aria-label="JJweiya"
      className={cn('overflow-hidden rounded-3xl shadow-lg select-none', className)}
    >
      <rect width="512" height="512" className="fill-brand" />
      <rect x="249" width="14" height="512" className="fill-mark-bg" />
      <path d="M0 96 H114 A18 18 0 0 1 132 114 V268 A18 18 0 0 1 114 286 H0 Z" className="fill-mark-bg" />
      <rect x="122" y="276" width="10" height="154" rx="5" className="fill-mark-bg" />
      <path d="M257 96 H361 A18 18 0 0 1 379 114 V268 A18 18 0 0 1 361 286 H257 Z" className="fill-mark-bg" />
      <rect x="369" y="276" width="10" height="154" rx="5" className="fill-mark-bg" />
    </svg>
  )
}
