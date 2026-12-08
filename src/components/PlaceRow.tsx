import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { directionsUrl, type Place } from '../data'
import { listThumbOf } from '../photos'
import { distanceKm, formatKm } from '../lib/geo'
import { formatCount } from '../lib/rating'
import { cn } from '../lib/utils'
import { Icon } from './Icon'
import { SmartImage } from './ui/skeleton'

type Props = {
  place: Place
  index: number
  last: boolean
  selected: boolean
  /** 바로 앞 장소. 있으면 두 카드 사이에 이동 정보를 보여준다. */
  prev?: Place
  /** 편집 모드: 끌어서 순서를 바꾸고, 연필로 수정한다. */
  editing: boolean
  onSelect: () => void
  onOpen: () => void
  onEdit: () => void
  /** 편집 모드에서 카드를 왼쪽으로 밀면 나오는 삭제 버튼 */
  onDelete: () => void
  /** 이름 아래 한 줄 더(예: Plan B 의 "내 위치에서 1.2km") */
  info?: ReactNode
  /** 별점·지역 줄과 역 줄이 없어도 그 자리를 비워 두어, 장소마다 카드 높이가 같게 한다(접힌 시트의 카드 한 장). */
  fixedHeight?: boolean
}

const DELETE_W = 80 // 삭제 버튼 너비(px)
const GAP = 8 // 카드와 삭제 버튼 사이 간격(px)
const OPEN = DELETE_W + GAP // 열렸을 때 카드가 밀려나는 거리

// 바텀시트의 한 줄. 누르면 지도에서 강조하고, 오른쪽 화살표는 상세로 이동한다.
export function PlaceRow({ place, index, last, selected, prev, editing, onSelect, onOpen, onEdit, onDelete, info, fixedHeight }: Props) {
  // 왼쪽 스와이프: dx 는 손가락을 따라 움직이는 거리, open 이면 삭제 버튼이 열린 채로 멈춘다.
  const [open, setOpen] = useState(false)
  const [dx, setDx] = useState<number | null>(null)
  const drag = useRef<{ x: number; y: number; axis: 'x' | 'y' | null; id: number } | null>(null)
  const swiped = useRef(false)
  useEffect(() => {
    if (!editing) setOpen(false)
  }, [editing])
  const offset = dx ?? (open ? OPEN : 0)

  const near = place.stations?.[0]
  const thumb = listThumbOf(place)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: place.id,
    disabled: !editing,
  })

  return (
    <li
      ref={setNodeRef}
      data-place-id={place.id}
      style={{
        transform: CSS.Translate.toString(transform && { ...transform, x: 0 }),
        transition,
        zIndex: isDragging ? 20 : undefined,
        position: 'relative',
      }}
      className={cn(isDragging && 'opacity-90 drop-shadow-xl')}
    >
      {prev && !editing && (
        <div className="ml-[0.95rem] space-y-0.5 border-l border-dashed border-line py-2 pl-6 text-xs text-muted">
          {place.transit && (
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <Icon name="train-front" className="size-4 text-brand" />
              {place.transit.label}
              {place.transit.minutes != null && <span className="text-muted">· {place.transit.minutes}분</span>}
            </p>
          )}
          <p className="flex items-center gap-2">
            <span>직선 {formatKm(distanceKm(prev, place))}</span>
            <a
              href={directionsUrl(prev, place)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-brand"
            >
              전철 길찾기
              <Icon name="external-link" className="size-3.5" />
            </a>
          </p>
        </div>
      )}
      {prev && editing && <div className="h-2" />}
      <div className="flex gap-3">
        <div className="flex flex-col items-center">
          <span
            className={cn(
              'flex size-8 items-center justify-center rounded-full text-sm font-bold transition',
              place.kind === 'food'
                ? 'border-2 border-brand bg-white text-brand'
                : selected
                  ? 'bg-brand text-white'
                  : 'bg-brand-soft text-brand',
              selected && 'ring-4 ring-brand/25',
            )}
          >
            {index + 1}
          </span>
          {!last && !editing && <span className="mt-1 w-px flex-1 border-l border-dashed border-line" />}
        </div>
        <div className="relative mb-2 min-w-0 flex-1">
          <button
            onClick={onDelete}
            tabIndex={open ? 0 : -1}
            aria-label={`${place.name} 삭제`}
            style={{ width: DELETE_W, opacity: offset > 0 ? 1 : 0 }}
            className="absolute inset-y-0 right-0 flex items-center justify-center gap-1 rounded-2xl bg-brand text-sm font-semibold text-white"
          >
            <Icon name="trash" className="size-4" />
            삭제
          </button>
        <div
          style={{ transform: `translateX(${-offset}px)` }}
          onPointerDown={(e) => {
            if (!editing || (e.target as HTMLElement).closest('[aria-label$="순서 바꾸기"]')) return
            drag.current = { x: e.clientX, y: e.clientY, axis: null, id: e.pointerId }
            swiped.current = false
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d || d.id !== e.pointerId) return
            const mx = e.clientX - d.x
            if (!d.axis) {
              if (Math.abs(mx) < 8 && Math.abs(e.clientY - d.y) < 8) return
              d.axis = Math.abs(mx) > Math.abs(e.clientY - d.y) ? 'x' : 'y'
              if (d.axis === 'x') e.currentTarget.setPointerCapture(e.pointerId)
            }
            if (d.axis === 'x') setDx(Math.min(OPEN, Math.max(0, (open ? OPEN : 0) - mx)))
          }}
          onPointerUp={() => {
            const d = drag.current
            drag.current = null
            if (d?.axis !== 'x') return
            swiped.current = true
            setOpen((dx ?? 0) > OPEN / 2)
            setDx(null)
          }}
          onPointerCancel={() => {
            drag.current = null
            setDx(null)
          }}
          onClickCapture={(e) => {
            // 밀고 난 뒤의 click 이나, 열려 있을 때의 탭은 카드를 닫기만 한다
            if (swiped.current || open) {
              e.stopPropagation()
              e.preventDefault()
              if (!swiped.current) setOpen(false)
              swiped.current = false
            }
          }}
          className={cn(
            'relative flex items-center rounded-2xl ring-1',
            dx === null && 'transition-transform duration-200',
            editing && 'touch-pan-y',
            selected ? 'bg-brand-soft ring-brand/40' : 'bg-card ring-line',
          )}
        >
          {editing && (
            <button
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={`${place.name} 순서 바꾸기`}
              className="flex h-12 w-10 shrink-0 cursor-grab touch-none items-center justify-center text-muted"
            >
              <Icon name="grip" />
            </button>
          )}
          {/* 사진이 없어도 같은 크기의 빈 칸을 두어, 카드마다 글자 시작 위치가 같게 한다. */}
          <div
            className={cn(
              'relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl',
              !thumb && 'bg-black/35',
              !editing && 'ml-3',
            )}
          >
            {thumb && (
              <SmartImage src={thumb} alt="" decoding="async" loading={index < 6 ? "eager" : "lazy"} fetchPriority={index < 4 ? "high" : "low"} className="size-full object-cover" />
            )}
          </div>
          <button onClick={onSelect} className="flex min-w-0 flex-1 flex-col gap-1 px-3 py-3 text-left">
            <p className="truncate font-semibold">{place.name}</p>
            {info && <p className="truncate text-xs font-semibold text-brand">{info}</p>}
            {(place.rating != null || place.area) && (
              <p className="flex items-center gap-1 truncate text-xs text-muted">
                {place.rating != null && (
                  <>
                    <Icon name="star" className="size-3.5 fill-amber-400 text-amber-400" />
                    <span className="font-semibold text-foreground">{place.rating.toFixed(1)}</span>
                    {place.ratingCount != null && <span>({formatCount(place.ratingCount)})</span>}
                    {place.area && <span aria-hidden>·</span>}
                  </>
                )}
                {place.area && <span className="truncate">{place.area}</span>}
              </p>
            )}
            {fixedHeight && place.rating == null && !place.area && <p aria-hidden className="invisible text-xs">&nbsp;</p>}
            {fixedHeight && !near && <p aria-hidden className="invisible text-xs">&nbsp;</p>}
            {near && (
              <p className="flex items-center gap-1 truncate text-xs text-muted">
                <Icon name="train-front" className="size-3.5 text-brand" />
                {near.name} · 도보 {near.minutes}분
              </p>
            )}
          </button>
          <button
            onClick={editing ? onEdit : onOpen}
            aria-label={editing ? `${place.name} 수정` : `${place.name} 상세`}
            className="flex size-12 shrink-0 items-center justify-center text-muted active:text-brand"
          >
            <Icon name={editing ? 'pencil' : 'chevron-right'} className={editing ? 'size-4' : undefined} />
          </button>
        </div>
        </div>
      </div>
    </li>
  )
}
