import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../lib/utils'

const FULL = 0.86 // 펼쳤을 때 높이(컨테이너 대비)
const PEEK = 0.4 // 접었을 때 보이는 높이

// 지도 위에 올라오는 바텀시트. 손잡이를 위아래로 끌거나 눌러서 접고 편다.
// 손잡이와 일자 탭(header)은 같은 불투명 블록으로 두고, 목록만 그 아래에서 스크롤한다.
export function BottomSheet({
  children,
  header,
  onScrollList,
}: {
  children: ReactNode
  header?: ReactNode
  onScrollList?: (el: HTMLElement) => void
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const [h, setH] = useState(0)
  const [full, setFull] = useState(false)
  const [dy, setDy] = useState<number | null>(null)
  const start = useRef(0)
  const dragged = useRef(false)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setH(el.clientHeight))
    ro.observe(el)
    setH(el.clientHeight)
    return () => ro.disconnect()
  }, [])

  // 시트는 항상 컨테이너 아래 끝에 붙어 있고 높이만 바뀐다. (예전에는 transform 으로 화면 밖까지 밀어 내렸고,
  // 그 잘려 나간 부분 때문에 설치한 앱에서 바닥 영역이 밀려 올라가는 문제가 있었다.)
  const peekH = h * PEEK
  const fullH = h * FULL
  const base = full ? fullH : peekH
  const height = dy === null ? base : Math.min(fullH, Math.max(peekH, base - dy))

  function end(e: React.PointerEvent) {
    if (dy === null) return
    e.currentTarget.releasePointerCapture(e.pointerId)
    // 거의 안 움직였으면 탭이다. 접고 펴는 건 onClick 이 맡는다.
    dragged.current = Math.abs(dy) >= 6
    if (dragged.current) setFull(height > (peekH + fullH) / 2)
    setDy(null)
  }

  return (
    <div ref={wrap} className="scroll-lock pointer-events-none absolute inset-0 z-20">
      <section
        className={cn(
          'pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col rounded-t-[1.75rem] bg-background shadow-[0_-8px_30px_-6px_rgba(0,0,0,0.25)] ring-1 ring-line',
          dy === null && 'transition-[height] duration-300 ease-out',
        )}
        style={{ height }}
      >
        <div className="relative z-10 shrink-0 bg-background">
          <div
            role="button"
            tabIndex={0}
            aria-expanded={full}
            aria-label={full ? '목록 접기' : '목록 펼치기'}
            onClick={() => {
              // 끌었다 놓은 뒤에 따라오는 click 은 무시한다
              if (dragged.current) dragged.current = false
              else setFull((v) => !v)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setFull((v) => !v)
              }
            }}
            className="flex shrink-0 cursor-grab touch-none justify-center bg-background py-3"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              start.current = e.clientY
              setDy(0)
            }}
            onPointerMove={(e) => dy !== null && setDy(e.clientY - start.current)}
            onPointerUp={end}
            onPointerCancel={end}
          >
            <span className="h-1.5 w-10 rounded-full bg-line" />
          </div>
          {header}
        </div>
        {/* 접힌 상태에서도 보이는 높이만큼만 잡아 두어, 펼치지 않고도 목록을 스크롤할 수 있다. */}
        <div
          onScroll={(e) => onScrollList?.(e.currentTarget)}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background [scrollbar-width:none]"
        >
          {children}
        </div>
      </section>
    </div>
  )
}
