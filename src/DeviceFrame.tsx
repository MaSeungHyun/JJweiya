import { useState, type ReactNode } from 'react'
import { FrameContext } from './frameContext'

// 넓은 화면(데스크톱)에서만 폰 프레임 안에 앱을 가둔다. 좁은 화면에서는 프레임 없이 그대로 보인다.
// transform 은 `fixed` 자식(탭바)이 화면 대신 프레임을 기준으로 붙게 한다.
export default function DeviceFrame({ children }: { children: ReactNode }) {
  const [frame, setFrame] = useState<HTMLElement | null>(null)
  return (
    <div className="min-[820px]:flex min-[820px]:min-h-dvh min-[820px]:items-center min-[820px]:justify-center min-[820px]:bg-neutral-200 min-[820px]:p-6">
      <div ref={setFrame} className="relative min-[820px]:h-[min(844px,calc(100dvh-3rem))] min-[820px]:w-[390px] min-[820px]:transform-gpu min-[820px]:overflow-hidden min-[820px]:rounded-[3rem] min-[820px]:border-10 min-[820px]:border-neutral-900 min-[820px]:bg-white min-[820px]:shadow-2xl">
        <div
          aria-hidden
          className="pointer-events-none absolute top-2.5 left-1/2 z-50 hidden h-7 w-24 -translate-x-1/2 rounded-full bg-neutral-900 min-[820px]:block"
        />
        <div className="min-[820px]:h-full min-[820px]:overflow-y-auto min-[820px]:[scrollbar-width:none]">
          <FrameContext value={frame}>{children}</FrameContext>
        </div>
      </div>
    </div>
  )
}
