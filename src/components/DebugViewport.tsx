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
          `tall ${document.documentElement.dataset.tall !== undefined} appH ${document.documentElement.style.getPropertyValue('--app-h') || '-'}`,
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
      {/* 기기 화면 맨 아래(screen.height)에 붙는 자홍색 띠. 이게 보이면 화면 아래까지 그려지는 것이고, 안 보이면 812 선에서 잘리는 것이다. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 z-[100] h-3 bg-fuchsia-500" style={{ top: screen.height - 12 }} />
      <div aria-hidden className="pointer-events-none fixed inset-x-0 z-[100] h-3 bg-cyan-400" style={{ top: window.innerHeight - 12 }} />
      <pre className="pointer-events-none fixed top-[max(3.5rem,calc(var(--safe-area-top)+3rem))] left-2 z-[100] rounded bg-black/70 px-2 py-1 text-[10px] leading-tight whitespace-pre text-lime-300">
        {text}
      </pre>
    </>
  )
}
