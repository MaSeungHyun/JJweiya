import { useEffect, useRef, useState } from 'react'

// 임시 진단용: 화면 높이 값을 구석에 찍는다. 원인을 찾으면 이 파일과 App.tsx 의 <DebugViewport /> 를 지운다.
export function DebugViewport() {
  const probe = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')

  useEffect(() => {
    const read = () => {
      const vv = window.visualViewport
      const px = (el: Element | null) => (el ? Math.round(el.getBoundingClientRect().height) : '-')
      const safe = probe.current ? Math.round(parseFloat(getComputedStyle(probe.current).paddingBottom)) : '-'
      const rect = document.querySelector('main')?.getBoundingClientRect()
      const mainTop = rect ? Math.round(rect.top) : '-'
      const mainBottom = rect ? Math.round(rect.bottom) : '-'
      const standalone =
        (navigator as Navigator & { standalone?: boolean }).standalone === true ||
        matchMedia('(display-mode: standalone)').matches
      setText(
        [
          `ver ${__APP_VERSION__}`,
          `innerH ${window.__vh?.join(' ') ?? '-'}`,
          `standalone ${standalone}`,
          `screen ${screen.width}x${screen.height}`,
          `inner ${window.innerWidth}x${window.innerHeight}`,
          `visual ${Math.round(vv?.width ?? 0)}x${Math.round(vv?.height ?? 0)} top ${Math.round(vv?.offsetTop ?? 0)}`,
          `html ${document.documentElement.clientHeight} root ${px(document.getElementById('root'))}`,
          `main ${px(document.querySelector('main'))} safeB ${safe}`,
          `mainRect ${mainTop}~${mainBottom} scrollY ${Math.round(window.scrollY)} pageTop ${Math.round(vv?.pageTop ?? 0)}`,
          `obscuredB ${document.documentElement.style.getPropertyValue('--obscured-bottom') || '-'} rootExtra ${document.documentElement.style.getPropertyValue('--root-extra') || '-'} pinTop ${document.documentElement.style.getPropertyValue('--safe-area-top') || '-'}`,
        ].join('\n'),
      )
    }
    read()
    const t = window.setInterval(read, 1000)
    window.addEventListener('resize', read)
    window.visualViewport?.addEventListener('resize', read)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', read)
      window.visualViewport?.removeEventListener('resize', read)
    }
  }, [])

  return (
    <>
      <div ref={probe} aria-hidden className="pointer-events-none invisible absolute pb-[env(safe-area-inset-bottom,0px)]" />
      {/* 자홍색: #root 맨 아래(화면 끝이어야 함). 청록색: 툴바·키보드에 가리지 않는 맨 아래(--obscured-bottom 위). */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[100] h-3 bg-fuchsia-500" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[var(--obscured-bottom)] z-[100] h-3 bg-cyan-400" />
      <pre className="pointer-events-none absolute top-[max(3.5rem,calc(var(--safe-area-top)+3rem))] left-2 z-[100] rounded bg-black/70 px-2 py-1 text-[10px] leading-tight whitespace-pre text-lime-300">
        {text}
      </pre>
    </>
  )
}
