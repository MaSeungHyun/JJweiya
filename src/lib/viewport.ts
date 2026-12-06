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

    // iOS 설치형 앱은 레이아웃 높이(innerHeight)를 화면보다 상태바만큼 짧게 주고도 배경은 맨 위부터 그린다.
    // 그러면 아래가 그만큼 칠해지지 않고 검게 남는다. 이럴 때는 기기 화면 높이로 직접 맞춘다.
    // 켤 때마다 innerHeight 가 짧게(상태바만큼) 잡힐 때도, 정상으로 잡힐 때도 있다. 짧게 잡히면 viewport 메타를 잠깐 바꿨다 되돌려
    // 웹뷰가 뷰포트를 다시 계산하게 한다. 무한 반복을 막으려고 켠 뒤 몇 번만 시도한다.
    let nudges = 0
    const t0 = performance.now()
    const log = (window.__vh ??= [])
    const note = () => {
      const last = log.at(-1)
      if (last?.startsWith(`${window.innerHeight}@`)) return
      log.push(`${window.innerHeight}@${Math.round(performance.now() - t0)}`)
    }
    const nudge = () => {
      const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
      if (!meta || nudges >= 4) return
      nudges++
      const content = meta.content
      meta.content = content.replace('viewport-fit=cover', 'viewport-fit=auto')
      requestAnimationFrame(() => {
        meta.content = content
      })
    }

    const fit = () => {
      note()
      const root = document.documentElement
      const standalone =
        (navigator as Navigator & { standalone?: boolean }).standalone === true ||
        matchMedia('(display-mode: standalone)').matches
      const portrait = window.innerHeight > window.innerWidth
      const gap = screen.height - window.innerHeight
      if (standalone && portrait && gap > 0 && gap < 100) {
        nudge()
        root.style.setProperty('--app-h', `${screen.height}px`)
        root.dataset.tall = ''
      } else {
        root.style.removeProperty('--app-h')
        delete root.dataset.tall
      }
    }

    const pin = () => {
      fit()
      window.scrollTo(0, 0)
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
      if (shell.current) {
        shell.current.style.transform = ''
        shell.current.scrollTop = 0
      }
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
