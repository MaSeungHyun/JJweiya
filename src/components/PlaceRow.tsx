import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { directionsUrl, type Place } from '../data'
import { photos } from '../photos'
import { distanceKm, formatKm } from '../lib/geo'
import { cn } from '../lib/utils'
import { Icon } from './Icon'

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
}

// 바텀시트의 한 줄. 누르면 지도에서 강조하고, 오른쪽 화살표는 상세로 이동한다.
export function PlaceRow({ place, index, last, selected, prev, editing, onSelect, onOpen, onEdit }: Props) {
  const near = place.stations?.[0]
  const thumb = place.image ?? photos[place.id]?.[0]?.src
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
        <div
          className={cn(
            'mb-2 flex min-w-0 flex-1 items-center rounded-2xl ring-1 transition',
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
          {thumb && (
            <img src={thumb} alt="" loading="lazy" className={cn('size-12 shrink-0 rounded-xl object-cover', !editing && 'ml-3')} />
          )}
          <button onClick={onSelect} className={cn('min-w-0 flex-1 py-3 text-left', thumb || editing ? 'px-3' : 'px-4')}>
            <p className="truncate font-semibold">{place.name}</p>
            {place.area && <p className="truncate text-xs text-muted">{place.area}</p>}
            {near && (
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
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
    </li>
  )
}
