import { useEffect, type RefObject } from 'react'

/**
 * 화면을 꽉 채운 셸(fixed inset-0)을 보이는 뷰포트에 붙여 둔다.
 * 키보드나 주소창 때문에 페이지가 밀리면 맨 위로 되돌리고, 비주얼 뷰포트가 내려간 만큼 셸을 같이 내린다.
 */
export function usePinViewport(shell: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = shell.current
    const viewport = window.visualViewport
    const pin = () => {
      window.scrollTo(0, 0)
      if (!el) return
      const offset = window.visualViewport?.offsetTop ?? 0
      el.style.transform = offset > 0 ? `translateY(${offset}px)` : ''
    }
    viewport?.addEventListener('resize', pin)
    viewport?.addEventListener('scroll', pin)
    window.addEventListener('scroll', pin)
    return () => {
      viewport?.removeEventListener('resize', pin)
      viewport?.removeEventListener('scroll', pin)
      window.removeEventListener('scroll', pin)
      if (el) el.style.transform = ''
    }
  }, [shell])
}
