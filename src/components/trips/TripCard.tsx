import { useState } from 'react'
import { resolveTripThemeSet, tripThemeAttrs } from '../../lib/theme'
import { formatTripDates, type TripDoc, type TripRole } from '../../lib/trips'
import { Icon } from '../Icon'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card } from '../ui/card'

type Props = {
  trip: TripDoc
  role: TripRole
  onOpen: () => void
  onShare?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onLeave?: () => void
}

const roleLabel: Record<TripRole, string> = {
  owner: '내 여행',
  editor: '편집 가능',
  viewer: '보기 전용',
}

export function TripCard({ trip, role, onOpen, onShare, onEdit, onDelete, onLeave }: Props) {
  const [confirming, setConfirming] = useState(false)
  const isOwner = role === 'owner'
  const memberCount = trip.memberIds?.length ?? 1

  return (
    <Card
      {...tripThemeAttrs(resolveTripThemeSet(trip))}
      className="overflow-hidden transition active:scale-[0.99]"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onOpen()
          }
        }}
        className="cursor-pointer p-4 text-left outline-none"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={isOwner ? 'solid' : role === 'editor' ? 'brand' : 'default'}>
                {roleLabel[role]}
              </Badge>
              <Badge variant="default">{trip.dayCount}일</Badge>
              {trip.usePlanB && <Badge variant="brand">Plan B</Badge>}
            </div>
            <h3 className="mt-2.5 truncate text-lg font-bold text-foreground">{trip.title}</h3>
          </div>
          <span className="bg-trip-accent flex size-9 shrink-0 items-center justify-center rounded-full text-white">
            <Icon name="chevron-right" className="size-4" />
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Icon name="globe" className="size-3.5 text-brand" />
            {trip.country}
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon name="calendar" className="size-3.5" />
            {formatTripDates(trip.startDate, trip.endDate)}
          </span>
          {memberCount > 1 && (
            <span className="inline-flex items-center gap-1">
              <Icon name="users" className="size-3.5" />
              {memberCount}명
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 border-t border-line bg-background/60 px-3 py-2">
        {isOwner ? (
          <>
            {onShare && (
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation()
                  onShare()
                }}
              >
                <Icon name="share" className="size-3.5" />
                공유
              </Button>
            )}
            {onEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation()
                  onEdit()
                }}
              >
                <Icon name="pencil" className="size-3.5" />
                수정
              </Button>
            )}
            {onDelete && (
              <Button
                variant={confirming ? 'primary' : 'danger'}
                size="sm"
                onClick={(e) => {
                  e.stopPropagation()
                  if (!confirming) {
                    setConfirming(true)
                    setTimeout(() => setConfirming(false), 3000)
                    return
                  }
                  onDelete()
                }}
              >
                <Icon name="trash" className="size-3.5" />
                {confirming ? '정말 삭제' : '삭제'}
              </Button>
            )}
          </>
        ) : (
          onLeave && (
            <Button
              variant={confirming ? 'primary' : 'secondary'}
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                if (!confirming) {
                  setConfirming(true)
                  setTimeout(() => setConfirming(false), 3000)
                  return
                }
                onLeave()
              }}
            >
              {confirming ? '정말 나가기' : '나가기'}
            </Button>
          )
        )}
      </div>
    </Card>
  )
}
