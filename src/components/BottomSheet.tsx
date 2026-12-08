import { useEffect, useRef, useState, type ReactNode } from 'react'
import { SHEET_FULL as FULL, SHEET_PEEK as PEEK } from '../lib/sheet'
import { cn } from '../lib/utils'

type Snap = 'min' | 'peek' | 'full'

// 지도 위에 올라오는 바텀시트. 손잡이를 위아래로 끌어 접힘·기본(절반)·전체 중 가까운 단계로 붙이고, 누르면 기본과 전체를 오간다.
// 손잡이와 일자 탭(header)은 같은 불투명 블록으로 두고, 목록만 그 아래에서 스크롤한다.
export function BottomSheet({
  children,
  header,
  onScrollList,
  resetKey,
  mini,
  onCollapsedChange,
}: {
  children: ReactNode
  header?: ReactNode
  onScrollList?: (el: HTMLElement) => void
  /** 이 값이 바뀌면 목록을 맨 위로 되돌린다(예: 일차를 바꿀 때). */
  resetKey?: unknown
  /** 시트를 아래로 접었을 때 탭 아래에 남겨 보여 줄 한 줄(예: 지도에서 고른 장소 카드). 접힌 높이가 이만큼 늘어난다. */
  mini?: ReactNode
  /** 접힘 상태가 바뀔 때 알린다. */
  onCollapsedChange?: (collapsed: boolean) => void
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [resetKey])
  const [h, setH] = useState(0)
  // 'min': 손잡이·탭만 남기고 접힘, 'peek': 기본(화면 절반), 'full': 거의 전체
  const [snap, setSnap] = useState<Snap>('peek')
  const full = snap === 'full'
  const [dy, setDy] = useState<number | null>(null)
  const start = useRef(0)
  const dragged = useRef(false)
  // 접었을 때 남길 높이 = 손잡이·탭 블록 + 툴바·홈 인디케이터에 가린 높이(probe 로 잰다)
  const top = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLDivElement>(null)
  const miniRef = useRef<HTMLDivElement>(null)
  const [topH, setTopH] = useState(0)
  const [bottomH, setBottomH] = useState(0)
  const [miniH, setMiniH] = useState(0)
  const collapsed = snap === 'min'
  useEffect(() => {
    onCollapsedChange?.(collapsed)
  }, [collapsed, onCollapsedChange])

  useEffect(() => {
    const el = wrap.current
    const t = top.current
    const b = probe.current
    const m = miniRef.current
    if (!el || !t || !b || !m) return
    const read = () => {
      setH(el.clientHeight)
      setTopH(t.offsetHeight)
      setBottomH(b.offsetHeight)
      setMiniH(m.offsetHeight)
    }
    const ro = new ResizeObserver(read)
    ro.observe(el)
    ro.observe(t)
    ro.observe(b)
    ro.observe(m)
    read()
    return () => ro.disconnect()
  }, [])

  // 시트는 항상 컨테이너 아래 끝에 붙어 있고 높이만 바뀐다. (예전에는 transform 으로 화면 밖까지 밀어 내렸고,
  // 그 잘려 나간 부분 때문에 설치한 앱에서 바닥 영역이 밀려 올라가는 문제가 있었다.)
  const minH = topH + miniH + bottomH
  const peekH = h * PEEK
  const fullH = h * FULL
  const heights: Record<Snap, number> = { min: minH, peek: peekH, full: fullH }
  const base = heights[snap]
  const height = dy === null ? base : Math.min(fullH, Math.max(minH, base - dy))
  // 접힘(0) ↔ 기본(1) 사이 어디쯤인지. 끄는 동안 손을 따라, 놓으면 높이와 같은 시간으로 카드와 목록이 서로 바뀐다:
  // 접힘 카드는 위로 살짝 올라가며 사라지고, 목록 카드는 아래에서 올라오며 나타난다.
  const t = mini && peekH > minH ? Math.min(1, Math.max(0, (height - minH) / (peekH - minH))) : 1
  const fade = dy === null ? 'transition-[opacity,transform] duration-300 ease-out' : undefined
  const RISE = 24 // px

  // PC 에서는 마우스로 끌어도 브라우저가 스크롤해 주지 않는다(터치만 된다). 마우스로 위아래로 끌면 목록을 직접 넘기고,
  // 끈 뒤에 따라오는 click 은 막아 카드가 눌리지 않게 한다. 편집 모드의 순서 바꾸기 손잡이는 건드리지 않는다.
  const mouse = useRef<{ y: number; top: number; moved: boolean } | null>(null)
  const swallowClick = useRef(false)
  const mouseDragScroll = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      if ((e.target as HTMLElement).closest('[aria-label$="순서 바꾸기"]')) return
      mouse.current = { y: e.clientY, top: e.currentTarget.scrollTop, moved: false }
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const m = mouse.current
      if (!m) return
      const d = e.clientY - m.y
      if (!m.moved) {
        if (Math.abs(d) < 5) return
        m.moved = true
        e.currentTarget.setPointerCapture(e.pointerId)
      }
      e.currentTarget.scrollTop = m.top - d
    },
    onPointerUp: () => {
      if (mouse.current?.moved) {
        swallowClick.current = true
        // click 이 안 따라오는 경우(목록 밖에서 놓음)에도 다음 클릭은 막지 않게 곧 푼다
        setTimeout(() => (swallowClick.current = false), 0)
      }
      mouse.current = null
    },
    onPointerCancel: () => {
      mouse.current = null
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (!swallowClick.current) return
      swallowClick.current = false
      e.stopPropagation()
      e.preventDefault()
    },
  }

  // 손잡이를 누르면: 접힘 → 기본, 기본 → 전체, 전체 → 기본
  const toggle = () => setSnap((s) => (s === 'peek' ? 'full' : 'peek'))

  function end(e: React.PointerEvent) {
    if (dy === null) return
    e.currentTarget.releasePointerCapture(e.pointerId)
    // 거의 안 움직였으면 탭이다. 접고 펴는 건 onClick 이 맡는다.
    dragged.current = Math.abs(dy) >= 6
    // 놓은 높이에서 가장 가까운 단계로 붙는다
    if (dragged.current)
      setSnap((['min', 'peek', 'full'] as const).reduce((a, b) => (Math.abs(heights[b] - height) < Math.abs(heights[a] - height) ? b : a)))
    setDy(null)
  }

  return (
    <div ref={wrap} className="scroll-lock pointer-events-none absolute inset-0 z-20">
      <div ref={probe} aria-hidden className="invisible absolute h-[max(var(--safe-area-bottom),var(--obscured-bottom))] w-px" />
      <section
        className={cn(
          'pointer-events-auto absolute inset-x-0 bottom-0 isolate flex flex-col select-none [-webkit-touch-callout:none] rounded-t-2xl shadow-[0_-8px_30px_-6px_rgba(0,0,0,0.25)] ring-1 ring-line',
          dy === null && 'transition-[height] duration-300 ease-out',
        )}
        style={{ height }}
      >
        {/* 반투명 배경과 흐림은 목록의 조상이 아닌 뒤쪽 별도 층에 둔다.
            (iOS 사파리는 backdrop-filter 가 걸린 요소 안의 스크롤을 손가락으로 못 넘기는 경우가 있다) */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 rounded-t-2xl bg-background/75 backdrop-blur-md" />
        <div ref={top} className="relative z-10 shrink-0">
          <div
            role="button"
            tabIndex={0}
            aria-expanded={full}
            aria-label={full ? '목록 줄이기' : '목록 펼치기'}
            onClick={() => {
              // 끌었다 놓은 뒤에 따라오는 click 은 무시한다
              if (dragged.current) dragged.current = false
              else toggle()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                toggle()
              }
            }}
            className="flex shrink-0 cursor-grab touch-none justify-center py-3"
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
        <div className="relative min-h-0 flex-1">
          <div
            ref={list}
            data-sheet-list
            onScroll={(e) => onScrollList?.(e.currentTarget)}
            {...mouseDragScroll}
            className={cn('h-full overflow-y-auto overscroll-contain [scrollbar-width:none]', fade, t < 0.5 && 'pointer-events-none')}
            style={{ opacity: t, transform: `translateY(${(1 - t) * RISE}px)` }}
          >
            {children}
          </div>
          {/* 접혔을 때만 보이는 한 줄. 높이를 늘 재 두려고 안 보일 때도 그려 둔다. */}
          <div
            ref={miniRef}
            className={cn('absolute inset-x-0 top-0 z-20', fade, t >= 0.5 && 'pointer-events-none')}
            style={{ opacity: 1 - t, transform: `translateY(${-t * RISE}px)` }}
          >
            {mini}
          </div>
          {/* 목록 위쪽(탭 바로 아래)과 아래쪽이 스르르 사라지게 덮는 그라데이션.
              아래쪽은 툴바·홈 인디케이터에 가린 부분(--obscured-bottom)을 배경색으로 채운다. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5"
            style={{ background: 'linear-gradient(to top, transparent, color-mix(in oklab, var(--background) 75%, transparent))' }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10"
            style={{
              height: 'calc(3rem + var(--obscured-bottom))',
              background: 'linear-gradient(to bottom, transparent, color-mix(in oklab, var(--background) 75%, transparent) 3rem)',
            }}
          />
        </div>
      </section>
    </div>
  )
}
