import { useState, type FormEvent } from 'react'
import { QUICK_COUNTRIES } from '../../lib/countries'
import { calcDayCount, type TripDoc, type TripFormInput } from '../../lib/trips'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog'
import { Input, Label } from '../ui/input'

const QUICK_DAYS = [2, 3, 4, 5, 6, 7]

type Props = {
  initial?: TripDoc | null
  onSubmit: (input: TripFormInput) => Promise<void>
  onClose: () => void
}

export function TripFormDialog({ initial, onSubmit, onClose }: Props) {
  const isEdit = Boolean(initial)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [country, setCountry] = useState(initial?.country ?? '일본')
  const [startDate, setStartDate] = useState(initial?.startDate ?? '')
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  const [dayCount, setDayCount] = useState(initial?.dayCount ?? 3)
  const [usePlanB, setUsePlanB] = useState(initial?.usePlanB ?? true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleDateChange(nextStart: string, nextEnd: string) {
    setStartDate(nextStart)
    setEndDate(nextEnd)
    const computed = calcDayCount(nextStart, nextEnd)
    if (computed !== null) setDayCount(computed)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return setError('여행 이름을 입력해 주세요.')
    if (!country.trim()) return setError('여행할 나라를 입력해 주세요.')
    if (startDate && endDate && endDate < startDate) {
      return setError('종료일은 출발일보다 빠를 수 없어요.')
    }
    setError(null)
    setBusy(true)
    try {
      await onSubmit({
        title: title.trim(),
        country: country.trim(),
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        dayCount,
        usePlanB,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장하지 못했어요.')
      setBusy(false)
    }
  }

  const shrinking = isEdit && initial && dayCount < initial.dayCount

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="px-5 pt-5 pb-3">
            <DialogTitle className="text-lg font-bold">{isEdit ? '여행 정보 수정' : '새 여행 만들기'}</DialogTitle>
            <DialogDescription className="mt-1 text-xs text-muted">
              {isEdit
                ? '여행 이름, 나라, 날짜와 일정 일수·Plan B 사용 여부를 언제든 바꿀 수 있어요.'
                : '기본 정보를 입력하고 나만의 여행 지도를 시작해 보세요.'}
            </DialogDescription>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-4">
            <div>
              <Label htmlFor="trip-title">여행 이름</Label>
              <Input
                id="trip-title"
                autoFocus={!isEdit}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 도쿄 봄 여행"
                maxLength={100}
              />
            </div>

            <div>
              <Label htmlFor="trip-country">나라</Label>
              <Input
                id="trip-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="예: 일본, 한국, 프랑스"
                maxLength={80}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_COUNTRIES.map((c) => {
                  const active = country.trim() === c
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCountry(c)}
                      className={cn(
                        'rounded-full px-3 py-1 text-xs font-semibold ring-1 transition',
                        active ? 'bg-brand-soft text-brand ring-brand/40' : 'bg-card text-muted ring-line',
                      )}
                    >
                      {c}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <Label>여행 날짜 (선택)</Label>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="date"
                  aria-label="출발일"
                  value={startDate}
                  onChange={(e) => handleDateChange(e.target.value, endDate)}
                />
                <Input
                  type="date"
                  aria-label="종료일"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => handleDateChange(startDate, e.target.value)}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted">날짜를 고르면 아래 여행 일수가 자동으로 맞춰져요.</p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <Label className="mb-0">여행 일자</Label>
                <span className="text-xs font-bold text-brand">{dayCount}일 일정</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDayCount(d)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition',
                      dayCount === d ? 'bg-brand text-white ring-brand' : 'bg-card text-foreground ring-line',
                    )}
                  >
                    {d}일
                  </button>
                ))}
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={dayCount <= 1}
                  onClick={() => setDayCount((d) => Math.max(1, d - 1))}
                  className="px-3.5"
                >
                  -
                </Button>
                <div className="flex-1 rounded-xl bg-card py-2 text-center text-sm font-bold ring-1 ring-line">
                  {dayCount}일
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={dayCount >= 31}
                  onClick={() => setDayCount((d) => Math.min(31, d + 1))}
                  className="px-3.5"
                >
                  +
                </Button>
              </div>
              {shrinking && (
                <p className="mt-2 rounded-xl bg-card px-3 py-2 text-xs text-muted ring-1 ring-line">
                  일수를 줄여도 기존 {dayCount + 1}일차 이후 장소는 삭제되지 않고, 다시 늘리면 그대로 보여요.
                </p>
              )}
            </div>

            <Checkbox
              id="trip-plan-b"
              checked={usePlanB}
              onCheckedChange={setUsePlanB}
              label="Plan B 세우기"
              description="일정이 비거나 날씨가 바뀔 때 근처에서 갈 만한 곳을 따로 모아둬요."
            />

            {error && <p className="rounded-xl bg-brand-soft px-3.5 py-2.5 text-xs font-medium text-brand">{error}</p>}
          </div>

          <div className="flex gap-2 border-t border-line px-5 pt-3 pb-4">
            <Button variant="secondary" onClick={onClose} className="px-5">
              취소
            </Button>
            <Button type="submit" disabled={busy} className="flex-1">
              {busy ? '저장 중…' : isEdit ? '저장하기' : '여행 만들기'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
