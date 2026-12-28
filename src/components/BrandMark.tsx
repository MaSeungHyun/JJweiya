import { cn } from '../lib/utils'

// 앱 아이콘(플랫 세리프 JJ)을 인라인 SVG로 렌더링한다.
// fill-brand 토큰을 써서 라이트/다크 모드 모두 아래 JJweiya 글자색과 100% 동일하게 맞춘다.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      role="img"
      aria-label="JJweiya"
      className={cn('overflow-hidden rounded-3xl shadow-lg select-none', className)}
    >
      <rect width="512" height="512" className="fill-mark-bg" />
      <rect x="16" y="16" width="233" height="480" rx="22" className="fill-brand" />
      <path d="M10 96 H114 A18 18 0 0 1 132 114 V268 A18 18 0 0 1 114 286 H10 Z" className="fill-mark-bg" />
      <rect x="122" y="276" width="10" height="154" rx="5" className="fill-mark-bg" />
      <rect x="263" y="16" width="233" height="480" rx="22" className="fill-brand" />
      <path d="M257 96 H361 A18 18 0 0 1 379 114 V268 A18 18 0 0 1 361 286 H257 Z" className="fill-mark-bg" />
      <rect x="369" y="276" width="10" height="154" rx="5" className="fill-mark-bg" />
    </svg>
  )
}
