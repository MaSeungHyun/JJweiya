import { useEffect, useRef, useState } from 'react'

// 화면 크기·safe area 진단용(임시). 설정 창에서 켜고 끈다.
export function ScreenDebug() {
  const probe = useRef<HTMLDivElement>(null)
  const inset = useRef<HTMLDivElement>(null)
  const [lines, setLines] = useState<string[]>([])

  useEffect(() => {
    const read = () => {
      const vv = window.visualViewport
      const fixed = probe.current?.getBoundingClientRect()
      const cs = inset.current && getComputedStyle(inset.current)
      const root = document.getElementById('root')?.firstElementChild?.getBoundingClientRect()
      setLines([
        `standalone: ${matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone}`,
        `screen: ${screen.width}x${screen.height}`,
        `inner: ${innerWidth}x${innerHeight}`,
        `clientH: ${document.documentElement.clientHeight}`,
        `visualViewport: h${vv?.height.toFixed(0)} top${vv?.offsetTop.toFixed(0)} page${vv?.pageTop.toFixed(0)}`,
        `fixed inset-0: top${fixed?.top.toFixed(0)} bottom${fixed?.bottom.toFixed(0)} h${fixed?.height.toFixed(0)}`,
        `safe top/bottom: ${cs?.paddingTop} / ${cs?.paddingBottom}`,
        `app root: top${root?.top.toFixed(0)} bottom${root?.bottom.toFixed(0)}`,
        `scrollY: ${scrollY}`,
      ])
    }
    read()
    const t = setInterval(read, 700)
    return () => clearInterval(t)
  }, [])

  return (
    <>
      <div ref={probe} aria-hidden className="pointer-events-none fixed inset-0" />
      <div ref={inset} aria-hidden className="pointer-events-none invisible fixed" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }} />
      <pre className="pointer-events-none fixed top-1/3 left-2 z-[90] rounded-lg bg-black/80 p-2 text-[10px] leading-4 whitespace-pre-wrap text-lime-300">
        {lines.join('\n')}
      </pre>
    </>
  )
}
