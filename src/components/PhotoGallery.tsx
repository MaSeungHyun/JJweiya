import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, horizontalListSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FrameContext } from '../frameContext'
import { displaySrc, tileSrc, type Photo } from '../photos'
import { cn } from '../lib/utils'
import { Icon } from './Icon'
import { SmartImage } from './ui/skeleton'

// 추천 구도 사진 목록. 누르면 화면 가득 크게 보고, 옆으로 넘겨 다음 사진을 본다.
// onReorder 가 있으면 사진을 꾹 누른 채 끌어서 순서를 바꾼다(짧게 누르면 크게 보기, 그냥 밀면 가로 스크롤).
export function PhotoGallery({
  photos,
  name,
  leading,
  action,
  pending = [],
  onRemove,
  onReorder,
}: {
  photos: Photo[]
  name: string
  /** 목록 맨 앞에 붙는 칸(예: 사진 추가 버튼) */
  leading?: ReactNode
  /** 제목 줄 오른쪽(예: 편집 버튼) */
  action?: ReactNode
  /** 올리는 중인 사진의 미리보기 주소. 목록 끝에 흐리게 붙는다. */
  pending?: string[]
  /** 주어지면 사진마다 삭제 버튼이 붙는다 */
  onRemove?: (index: number) => void
  /** 주어지면 꾹 눌러 끌어서 순서를 바꿀 수 있다. 바뀐 순서의 src 목록을 받는다. */
  onReorder?: (srcs: string[]) => void
}) {
  const [open, setOpen] = useState<number | null>(null)
  // 끌기를 마친 직후 따라오는 click 으로 크게 보기가 열리지 않게 한다.
  const dragged = useRef(false)
  // 꾹 누르기(0.35초) 전에 손가락이 움직이면 끌기가 아니라 가로 스크롤이다.
  const sensors = useSensors(
    useSensor(TouchSensor, { activationConstraint: { delay: 350, tolerance: 8 } }),
    useSensor(MouseSensor, { activationConstraint: { delay: 350, tolerance: 5 } }),
  )
  const ids = photos.map((ph) => ph.src)

  function onDragEnd(e: DragEndEvent) {
    dragged.current = true
    window.setTimeout(() => (dragged.current = false), 0)
    const from = ids.indexOf(String(e.active.id))
    const to = e.over ? ids.indexOf(String(e.over.id)) : -1
    if (from < 0 || to < 0 || from === to) return
    onReorder?.(arrayMove(ids, from, to))
  }

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <span className="h-5 w-1 rounded-full bg-brand" />
          추천 구도
          <span className="text-sm font-medium text-muted">{photos.length}장</span>
        </h2>
        {action}
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={() => navigator.vibrate?.(10)} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={horizontalListSortingStrategy}>
          <ul className="-mx-5 flex snap-x scroll-px-5 gap-2.5 overflow-x-auto overscroll-contain px-5 pb-1 [scrollbar-width:none]">
            {leading && <li className="shrink-0 snap-start">{leading}</li>}
            {photos.map((ph, i) => (
              <Tile
                key={ph.src}
                photo={ph}
                label={`${name} 사진 ${i + 1}`}
                sortable={!!onReorder}
                onOpen={() => !dragged.current && setOpen(i)}
                onRemove={onRemove && (() => onRemove(i))}
              />
            ))}
            {pending.map((url) => (
              <li key={url} className="relative size-32 shrink-0 snap-start overflow-hidden rounded-xl bg-card ring-1 ring-line">
                <img src={url} alt="" className="size-full object-cover opacity-60" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="size-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                </span>
              </li>
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {open !== null && <Lightbox photos={photos} start={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

function Tile({
  photo,
  label,
  sortable,
  onOpen,
  onRemove,
}: {
  photo: Photo
  label: string
  sortable: boolean
  onOpen: () => void
  onRemove?: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: photo.src,
    disabled: !sortable,
  })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition, zIndex: isDragging ? 10 : undefined }}
      className={cn('relative shrink-0 snap-start', isDragging && 'scale-105 drop-shadow-xl')}
    >
      <button
        {...attributes}
        {...listeners}
        onClick={onOpen}
        onContextMenu={(e) => sortable && e.preventDefault()}
        aria-label={`${label} 크게 보기${sortable ? ', 꾹 눌러 순서 바꾸기' : ''}`}
        className="relative block size-32 overflow-hidden rounded-xl bg-card ring-1 ring-line select-none [-webkit-touch-callout:none] active:scale-[0.97]"
      >
        <SmartImage
          src={tileSrc(photo)}
          alt=""
          decoding="async"
          loading="lazy"
          draggable={false}
          className="pointer-events-none size-full object-cover"
        />
      </button>
      {onRemove && (
        <button
          onClick={onRemove}
          aria-label={`${label} 삭제`}
          className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-black/65 text-white active:scale-90"
        >
          <Icon name="x" className="size-4" />
        </button>
      )}
    </li>
  )
}

function Lightbox({ photos, start, onClose }: { photos: Photo[]; start: number; onClose: () => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(start)
  // 상세 화면의 스크롤 영역(relative) 안에서 그리면 absolute 가 그 영역만 덮는다.
  // 화면 전체를 덮도록 다이얼로그처럼 프레임(화면 크기 상자)으로 꺼내 그린다.
  const frame = useContext(FrameContext)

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

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="사진 크게 보기" className="absolute inset-0 z-[70] flex flex-col overflow-hidden overscroll-none bg-black">
      <div className="flex items-center justify-between px-4 pt-[max(0.75rem,var(--safe-area-top))] pb-2 text-white min-[820px]:pt-12">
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
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-contain [scrollbar-width:none]"
      >
        {photos.map((ph) => (
          <div key={ph.src} className="flex w-full shrink-0 snap-center items-center justify-center">
            <img src={displaySrc(ph.src)} alt="" decoding="async" className="max-h-full max-w-full object-contain" />
          </div>
        ))}
      </div>
      <div className="pb-[calc(max(1.5rem,var(--safe-area-bottom))+var(--obscured-bottom))]" />
    </div>,
    frame ?? document.body,
  )
}
