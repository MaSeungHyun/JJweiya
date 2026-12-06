import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Photo } from '../photos'
import { Icon } from './Icon'

// 추천 구도 사진 목록. 누르면 화면 가득 크게 보고, 옆으로 넘겨 다음 사진을 본다.
export function PhotoGallery({
  photos,
  name,
  title = '추천 구도',
  leading,
}: {
  photos: Photo[]
  name: string
  title?: string
  /** 목록 맨 앞에 붙는 칸(예: 사진 추가 버튼) */
  leading?: ReactNode
}) {
  const [open, setOpen] = useState<number | null>(null)

  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
        <span className="h-5 w-1 rounded-full bg-brand" />
        {title}
        <span className="text-sm font-medium text-muted">{photos.length}장</span>
      </h2>
      <ul className="-mx-5 flex snap-x scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {leading && <li className="shrink-0 snap-start">{leading}</li>}
        {photos.map((ph, i) => (
          <li key={ph.src} className="shrink-0 snap-start">
            <button
              onClick={() => setOpen(i)}
              aria-label={`${name} 사진 ${i + 1} 크게 보기: ${ph.caption}`}
              className="block size-32 overflow-hidden rounded-xl bg-card ring-1 ring-line active:scale-[0.97]"
            >
              <img src={ph.src} alt={ph.caption} loading="lazy" className="size-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <Lightbox photos={photos} start={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

function Lightbox({ photos, start, onClose }: { photos: Photo[]; start: number; onClose: () => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(start)

  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = start * el.clientWidth
  }, [start])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = scroller.current
      if (e.key === 'Escape') onClose()
      if (el && e.key === 'ArrowRight') el.scrollBy({ left: el.clientWidth, behavior: 'smooth' })
      if (el && e.key === 'ArrowLeft') el.scrollBy({ left: -el.clientWidth, behavior: 'smooth' })
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div role="dialog" aria-modal="true" aria-label="사진 크게 보기" className="fixed inset-0 z-[70] flex flex-col bg-black">
      <div className="flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-2 text-white min-[820px]:pt-12">
        <span className="text-sm font-semibold">
          {index + 1} / {photos.length}
        </span>
        <button
          onClick={onClose}
          aria-label="닫기"
          className="flex size-10 items-center justify-center rounded-full bg-white/15 active:scale-95"
        >
          <Icon name="x" />
        </button>
      </div>
      <div
        ref={scroller}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
      >
        {photos.map((ph) => (
          <div key={ph.src} className="flex w-full shrink-0 snap-center items-center justify-center">
            <img src={ph.src} alt={ph.caption} className="max-h-full max-w-full object-contain" />
          </div>
        ))}
      </div>
      <p className="px-6 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-center text-sm font-medium text-white">
        {photos[index]?.caption}
      </p>
    </div>
  )
}
