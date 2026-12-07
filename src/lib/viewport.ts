import { useEffect, type RefObject } from 'react'

/**
 * 문서는 스크롤하지 않고, 목록·시트·사진처럼 넘치는 영역만 스크롤한다.
 * 설치한 앱을 켤 때 iOS 가 페이지를 상태바만큼 내려 두는 경우가 있어
 * 로드와 복귀 때 스크롤을 0 으로 되돌린다.
 * 지도와 손잡이(touch-action: none)는 브라우저 기본 스크롤 대신 자체 제스처를 쓰므로 막지 않는다.
 */
declare global {
  interface Window {
    __vh?: string[]
  }
}

export function usePinViewport(shell: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

    // 진단용: innerHeight 가 언제 어떻게 바뀌는지 남긴다.
    const t0 = performance.now()
    const log = (window.__vh ??= [])
    const note = () => {
      const last = log.at(-1)
      if (last?.startsWith(`${window.innerHeight}@`)) return
      log.push(`${window.innerHeight}@${Math.round(performance.now() - t0)}`)
    }

    // iOS 사파리 탭은 문서가 상태바 아래에서 시작하고 100lvh 도 화면 맨 아래까지 닿지 않는다(실측: 화면 874, lvh 754).
    // 툴바 밑에 비치는 부분까지 채우려고 #root 를 (화면 높이 - lvh) 만큼 더 늘린다. 조금 넘쳐도 화면 밖이라 보이지 않는다.
    const standalone =
      (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
    const iosTab = !standalone && navigator.maxTouchPoints > 0 && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)
    //
    // [실험] 상단도 채우기: 문서는 상태바 아래에서 시작하므로, #root 를 위쪽으로 pinTop 만큼 더 늘리고 문서를 pinTop 만큼
    // 내려 둔 채로 고정한다. 그러면 #root 의 맨 위 pinTop 만큼이 상태바 밑으로 들어가 지도가 비친다.
    // 타이틀·설정 버튼은 --safe-area-top 을 pinTop 으로 두어 상태바 아래에 그대로 둔다. 스크롤은 pin() 이 pinTop 에 묶는다.
    const probe = document.createElement('div')
    probe.style.cssText =
      'position:absolute;visibility:hidden;pointer-events:none;top:0;height:100lvh;width:0;padding-top:env(safe-area-inset-top,0px)'
    let pinTop = 0
    const extend = () => {
      if (!iosTab) return
      if (!probe.isConnected) document.body.appendChild(probe)
      const style = getComputedStyle(probe)
      const lvh = parseFloat(style.height)
      const envTop = parseFloat(style.paddingTop) || 0
      const screenH = window.innerHeight > window.innerWidth ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height)
      const extra = Math.max(0, Math.round(screenH - lvh))
      // 상태바 높이: env 값이 있으면 그것, 없으면 (화면 - lvh) 의 절반(실측 120 → 60, 상태바 약 58~62)
      pinTop = Math.round(envTop > 0 ? envTop : extra / 2)
      const root = document.documentElement.style
      root.setProperty('--root-extra', `${extra + pinTop}px`)
      root.setProperty('--safe-area-top', `${pinTop}px`)
    }

    // #root 아래쪽 중 툴바(사파리)·키보드에 가려 안 보이는 높이. 떠 있는 버튼과 다이얼로그를 그만큼 올린다.
    const measure = () => {
      note()
      extend()
      const root = document.getElementById('root')
      const vv = window.visualViewport
      if (!root) return
      const visibleBottom = vv ? vv.offsetTop + vv.height : window.innerHeight
      const hidden = Math.max(0, Math.round(root.getBoundingClientRect().bottom - visibleBottom))
      document.documentElement.style.setProperty('--obscured-bottom', `${hidden}px`)
    }

    const pin = () => {
      extend()
      if (window.scrollY !== pinTop || window.scrollX !== 0) window.scrollTo(0, pinTop)
      document.body.scrollTop = 0
      if (shell.current) {
        shell.current.style.transform = ''
        shell.current.scrollTop = 0
      }
      measure()
    }

    let x = 0
    let y = 0
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0]
      if (!t) return
      x = t.clientX
      y = t.clientY
    }
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      if (!t) return
      const dx = x - t.clientX
      const dy = y - t.clientY
      x = t.clientX
      y = t.clientY
      if (gestureStaysInside(e.target, dx, dy)) return
      if (e.cancelable) e.preventDefault()
    }
    const onWheel = (e: WheelEvent) => {
      if (gestureStaysInside(e.target, e.deltaX, e.deltaY)) return
      e.preventDefault()
    }

    pin()
    const timers = [0, 60, 300, 800].map((ms) => window.setTimeout(pin, ms))
    const viewport = window.visualViewport
    viewport?.addEventListener('scroll', pin)
    viewport?.addEventListener('resize', pin)
    window.addEventListener('scroll', pin)
    window.addEventListener('resize', pin)
    window.addEventListener('pageshow', pin)
    window.addEventListener('orientationchange', pin)
    document.addEventListener('visibilitychange', pin)
    document.addEventListener('touchstart', onTouchStart, { passive: true })
    document.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      for (const t of timers) window.clearTimeout(t)
      viewport?.removeEventListener('scroll', pin)
      viewport?.removeEventListener('resize', pin)
      window.removeEventListener('scroll', pin)
      window.removeEventListener('resize', pin)
      window.removeEventListener('pageshow', pin)
      window.removeEventListener('orientationchange', pin)
      document.removeEventListener('visibilitychange', pin)
      document.removeEventListener('touchstart', onTouchStart)
      document.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('wheel', onWheel)
      probe.remove()
      document.documentElement.style.removeProperty('--safe-area-top')
      if (shell.current) shell.current.style.transform = ''
    }
  }, [shell])
}

function scrollable(value: string) {
  return value === 'auto' || value === 'scroll' || value === 'overlay'
}

/** scrollDelta > 0 이면 끝쪽(아래·오른쪽)으로 더 본다. */
function canScroll(el: Element, axis: 'x' | 'y', scrollDelta: number) {
  if (Math.abs(scrollDelta) < 0.5) return false
  const style = getComputedStyle(el)
  const overflow = axis === 'y' ? style.overflowY : style.overflowX
  if (!scrollable(overflow)) return false
  if (axis === 'y') {
    const max = el.scrollHeight - el.clientHeight
    if (max <= 1) return false
    return scrollDelta > 0 ? el.scrollTop < max - 1 : el.scrollTop > 0
  }
  const max = el.scrollWidth - el.clientWidth
  if (max <= 1) return false
  return scrollDelta > 0 ? el.scrollLeft < max - 1 : el.scrollLeft > 0
}

function keepsGesture(el: Element) {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true
  if (el instanceof HTMLElement && (el.isContentEditable || el.dataset.gesture === 'map')) return true
  return getComputedStyle(el).touchAction === 'none'
}

/** 목록·시트·사진 줄처럼 그 방향으로 스크롤할 수 있거나, 지도·손잡이처럼 제스처를 직접 처리하면 true. */
function gestureStaysInside(target: EventTarget | null, dx: number, dy: number) {
  let el = target instanceof Element ? target : null
  while (el && el !== document.body && el !== document.documentElement) {
    if (keepsGesture(el) || canScroll(el, 'y', dy) || canScroll(el, 'x', dx)) return true
    el = el.parentElement
  }
  return false
}
