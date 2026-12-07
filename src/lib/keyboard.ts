import { useEffect, type RefObject } from 'react'

const GAP = 12 // 키보드 위로 남길 여백(px)

/**
 * 입력칸에 포커스가 있는 동안, 화면 키보드에 가리지 않게 스크롤 영역(scroller)을 올려 둔다.
 * 키보드 높이는 visualViewport 로 잰다. iOS 는 키보드가 올라와도 레이아웃은 그대로고 visualViewport 만 줄어들고,
 * 안드로이드(크롬·삼성 인터넷)는 viewport 메타의 interactive-widget=resizes-visual 로 같은 방식이 된다.
 * scroller 아래쪽 여백은 --obscured-bottom(키보드 높이 포함)만큼 늘어나 있으므로, 맨 아래 입력칸도 위로 올릴 수 있다.
 */
export function useKeepAboveKeyboard(
  target: RefObject<HTMLElement | null>,
  scroller: RefObject<HTMLElement | null>,
  active: boolean,
) {
  useEffect(() => {
    if (!active) return
    const vv = window.visualViewport
    let frame = 0

    const keep = () => {
      const el = target.current
      const box = scroller.current
      if (!el || !box || document.activeElement !== el) return
      const visibleTop = Math.max(box.getBoundingClientRect().top, vv?.offsetTop ?? 0)
      const visibleBottom = vv ? vv.offsetTop + vv.height : window.innerHeight
      const rect = el.getBoundingClientRect()
      let delta = 0
      if (rect.bottom > visibleBottom - GAP) delta = rect.bottom - (visibleBottom - GAP)
      // 입력칸이 보이는 높이보다 크면 위쪽(커서가 시작하는 곳)이 보이게 한다.
      if (rect.top - delta < visibleTop + GAP) delta = rect.top - (visibleTop + GAP)
      if (Math.abs(delta) >= 1) box.scrollTop += delta
    }
    // 키보드가 올라오는 동안 여러 번 크기가 바뀌므로, 프레임마다 한 번만 맞춘다.
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(keep)
    }
    // 키보드 애니메이션이 끝난 뒤에도 한 번 더 맞춘다(일부 기기는 resize 를 늦게 보낸다).
    const onFocus = () => {
      schedule()
      for (const ms of [150, 350, 600]) window.setTimeout(schedule, ms)
    }

    const el = target.current
    el?.addEventListener('focus', onFocus)
    el?.addEventListener('input', schedule)
    vv?.addEventListener('resize', schedule)
    vv?.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    if (el && document.activeElement === el) onFocus()
    return () => {
      cancelAnimationFrame(frame)
      el?.removeEventListener('focus', onFocus)
      el?.removeEventListener('input', schedule)
      vv?.removeEventListener('resize', schedule)
      vv?.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [active, target, scroller])
}
