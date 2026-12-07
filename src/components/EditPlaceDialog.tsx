import { useState } from 'react'
import { dayLabel, moveToDay, removePlace, updatePlace, type LiveDay, type LivePlace } from '../lib/trip'
import { cn } from '../lib/utils'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'

type Props = { tripId: string; place: LivePlace; days: LiveDay[]; onClose: () => void }

const field = 'w-full rounded-xl bg-card px-3.5 py-2.5 text-sm ring-1 ring-line outline-none focus:ring-2 focus:ring-brand'

function Label({ children }: { children: string }) {
  return <p className="mb-1.5 text-xs font-semibold text-muted">{children}</p>
}

// 장소 수정: 이름, 관광지/식당, 일차, 메모, 노선·승강장. 삭제는 한 번 더 눌러야 한다.
export function EditPlaceDialog({ tripId, place, days, onClose }: Props) {
  const [name, setName] = useState(place.name)
  const [kind, setKind] = useState<'spot' | 'food'>(place.kind ?? 'spot')
  const [day, setDay] = useState(place.day)
  const [note, setNote] = useState(place.note ?? '')
  const [line, setLine] = useState(place.transit?.label ?? '')
  const [platform, setPlatform] = useState(place.transit?.platform ?? '')
  const [minutes, setMinutes] = useState(place.transit?.minutes?.toString() ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)

  function save() {
    const label = line.trim()
    updatePlace(tripId, place.id, {
      name: name.trim() || place.name,
      kind,
      note: note.trim() || null,
      transit: label
        ? {
            label,
            ...(platform.trim() && { platform: platform.trim() }),
            ...(minutes && Number(minutes) > 0 && { minutes: Number(minutes) }),
          }
        : null,
    })
    if (day !== place.day) {
      const target = days.find((d) => d.day === day)?.places ?? []
      moveToDay(tripId, place.id, day, target)
    }
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <div className="px-5 pt-5 pb-3">
          <DialogTitle className="text-lg font-bold">장소 수정</DialogTitle>
          <DialogDescription className="sr-only">이름, 종류, 일차, 메모, 노선을 고칩니다.</DialogDescription>
        </div>

        <div className="space-y-4 overflow-y-auto overscroll-contain px-5 pb-4">
          <div>
            <Label>이름</Label>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div>
            <Label>종류</Label>
            <div className="grid grid-cols-2 gap-2">
              {(['spot', 'food'] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={cn(
                    'rounded-xl py-2.5 text-sm font-semibold ring-1 transition',
                    kind === k ? 'bg-brand-soft text-brand ring-brand' : 'bg-card text-muted ring-line',
                  )}
                >
                  {k === 'spot' ? '관광지' : '식당'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>일차</Label>
            <select className={field} value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {days.map((d) => (
                <option key={d.day} value={d.day}>
                  {dayLabel(d.day)} · {d.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label>메모</Label>
            <textarea className={cn(field, 'min-h-20 resize-none')} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          <div>
            <Label>앞 장소에서 오는 방법 (직접 입력)</Label>
            <div className="space-y-2">
              <input className={field} placeholder="노선 (예: JR 야마노테선)" value={line} onChange={(e) => setLine(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <input className={field} placeholder="승강장 (예: 4번)" value={platform} onChange={(e) => setPlatform(e.target.value)} />
                <input className={field} inputMode="numeric" placeholder="소요 분" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} />
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-2 border-t border-line px-5 pt-3 pb-[1rem]">
          <button
            onClick={() => {
              if (!confirmDelete) return setConfirmDelete(true)
              removePlace(tripId, place.id)
              onClose()
            }}
            className={cn(
              'rounded-full px-4 py-3 text-sm font-semibold ring-1 transition',
              confirmDelete ? 'bg-brand text-white ring-brand' : 'bg-card text-brand ring-line',
            )}
          >
            {confirmDelete ? '정말 삭제' : '삭제'}
          </button>
          <button onClick={save} className="flex-1 rounded-full bg-brand py-3 text-sm font-bold text-white active:scale-[0.98]">
            저장
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
