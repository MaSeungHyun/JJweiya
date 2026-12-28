import { useState, type FormEvent } from 'react'
import { Icon } from '../Icon'
import { findCountryByCode, resolveTripCountry } from '../../lib/countries'
import { resolveTripThemeSet, tripThemeAttrs, TRIP_THEMES, isTripThemeColor, type TripThemeChoice } from '../../lib/theme'
import { calcDayCount, type TripDoc, type TripFormInput } from '../../lib/trips'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog'
import { Input, Label } from '../ui/input'
import { CountryPicker, type CountrySelection } from './CountryPicker'

const QUICK_DAYS = [2, 3, 4, 5, 6, 7]

const STEPS = [
  { step: 1, label: '기본 정보' },
  { step: 2, label: '나라 선택' },
] as const

type Step = (typeof STEPS)[number]['step']

type Props = {
  initial?: TripDoc | null
  onSubmit: (input: TripFormInput) => Promise<void>
  onClose: () => void
}

function initialCountry(initial?: TripDoc | null): CountrySelection | null {
  if (!initial) return null
  const found = resolveTripCountry(initial)
  if (found) return { country: initial.country?.trim() || found.name, countryCode: found.code }
  return initial.country?.trim() ? { country: initial.country.trim() } : null
}

// 여행 만들기·수정: 1단계 기본 정보(이름·일수·Plan B) → 2단계 나라 선택.
// 만들 때는 이름과 일수만 고르고, 실제 여행 날짜는 만든 뒤 '여행 정보 수정'에서 정한다.
export function TripFormDialog({ initial, onSubmit, onClose }: Props) {
  const isEdit = Boolean(initial)
  const [step, setStep] = useState<Step>(1)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [selection, setSelection] = useState<CountrySelection | null>(() => initialCountry(initial))
  const [startDate, setStartDate] = useState(initial?.startDate ?? '')
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  const [dayCount, setDayCount] = useState(initial?.dayCount ?? 3)
  const [usePlanB, setUsePlanB] = useState(initial?.usePlanB ?? true)
  // 기본은 '국기 자동'. 수정할 때 저장된 단색이 있으면 그 색.
  const [themeChoice, setThemeChoice] = useState<TripThemeChoice>(() =>
    isTripThemeColor(initial?.themeColor) ? initial.themeColor : 'auto',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleDateChange(nextStart: string, nextEnd: string) {
    setStartDate(nextStart)
    setEndDate(nextEnd)
    const computed = calcDayCount(nextStart, nextEnd)
    if (computed !== null) setDayCount(computed)
  }

  function validateStep1(): string | null {
    if (!title.trim()) return '여행 이름을 입력해 주세요.'
    if (startDate && endDate && endDate < startDate) return '종료일은 출발일보다 빠를 수 없어요.'
    return null
  }

  function goTo(next: Step) {
    if (next === 2) {
      const err = validateStep1()
      if (err) return setError(err)
    }
    setError(null)
    setStep(next)
  }

  async function save() {
    const err = validateStep1()
    if (err) {
      setStep(1)
      return setError(err)
    }
    if (!selection?.country.trim()) return setError('여행할 나라를 골라 주세요.')
    setError(null)
    setBusy(true)
    try {
      const code = selection.countryCode ?? findCountryByCode(selection.country)?.code
      await onSubmit({
        title: title.trim(),
        country: selection.country.trim(),
        countryCode: code,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        dayCount,
        usePlanB,
        themeColor: themeChoice === 'auto' ? undefined : themeChoice,
      })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했어요.')
      setBusy(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (step === 1) return goTo(2)
    void save()
  }

  // '국기 자동' 미리보기 점: 지금 고른 나라의 국기 색(단색 또는 두 색 그라데이션).
  const flagAttrs = tripThemeAttrs(
    resolveTripThemeSet(selection ? { country: selection.country, countryCode: selection.countryCode } : null),
  )

  const shrinking = isEdit && initial && dayCount < initial.dayCount
  // 수정할 때는 단계 표시를 눌러 바로 오갈 수 있다.
  const canJump = isEdit

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={step === 2 ? 'h-[88%]' : undefined}>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="px-5 pt-5 pb-3">
            <DialogTitle className="text-lg font-bold">{isEdit ? '여행 정보 수정' : '새 여행 만들기'}</DialogTitle>
            <DialogDescription className="mt-1 text-xs text-muted">
              {step === 1
                ? isEdit
                  ? '여행 이름과 일정 일수, 실제 여행 날짜를 정해 주세요.'
                  : '여행 이름과 일정 일수만 먼저 정해 주세요. 날짜는 만든 뒤에 정할 수 있어요.'
                : '여행할 나라를 고르면 장소를 검색할 때 그 나라 안에서만 찾아요.'}
            </DialogDescription>

            <ol className="mt-3 flex items-center gap-2" aria-label="단계">
              {STEPS.map(({ step: s, label }, i) => {
                const active = step === s
                const done = step > s
                const pill = (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 transition',
                      active ? 'bg-brand text-white ring-brand' : done ? 'bg-brand-soft text-brand ring-brand/30' : 'bg-card text-muted ring-line',
                    )}
                  >
                    <span
                      className={cn(
                        'flex size-4 items-center justify-center rounded-full text-xs',
                        active ? 'bg-white text-brand' : done ? 'bg-brand text-white' : 'bg-line text-muted',
                      )}
                    >
                      {s}
                    </span>
                    {label}
                  </span>
                )
                return (
                  <li key={s} className="flex items-center gap-2" aria-current={active ? 'step' : undefined}>
                    {i > 0 && <span className="h-px w-4 bg-line" aria-hidden />}
                    {canJump && !active ? (
                      <button type="button" onClick={() => goTo(s)} aria-label={`${s}단계 ${label}(으)로 이동`}>
                        {pill}
                      </button>
                    ) : (
                      pill
                    )}
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-4">
            {step === 1 ? (
              <>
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

                {isEdit && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <Label className="mb-0">실제 여행 날짜 (선택)</Label>
                      {(startDate || endDate) && (
                        <button
                          type="button"
                          onClick={() => handleDateChange('', '')}
                          className="text-xs font-semibold text-muted underline underline-offset-2"
                        >
                          날짜 지우기
                        </button>
                      )}
                    </div>
                    {/* 두 칸으로 나누면 아이폰·갤럭시에서 날짜 글자가 잘려서, 한 줄에 하나씩 둔다. */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <label htmlFor="trip-start-date" className="w-12 shrink-0 text-xs font-semibold text-muted">
                          출발일
                        </label>
                        <Input
                          id="trip-start-date"
                          type="date"
                          value={startDate}
                          onChange={(e) => handleDateChange(e.target.value, endDate)}
                          className="date-field min-w-0 flex-1"
                        />
                      </div>
                      <div className="flex items-center gap-3">
                        <label htmlFor="trip-end-date" className="w-12 shrink-0 text-xs font-semibold text-muted">
                          종료일
                        </label>
                        <Input
                          id="trip-end-date"
                          type="date"
                          value={endDate}
                          min={startDate || undefined}
                          onChange={(e) => handleDateChange(startDate, e.target.value)}
                          className="date-field min-w-0 flex-1"
                        />
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs text-muted">출발일과 종료일을 모두 고르면 여행 일수가 자동으로 맞춰져요.</p>
                  </div>
                )}

                <Checkbox
                  id="trip-plan-b"
                  checked={usePlanB}
                  onCheckedChange={setUsePlanB}
                  label="Plan B 세우기"
                  description="일정이 비거나 날씨가 바뀔 때 근처에서 갈 만한 곳을 따로 모아둬요."
                />
              </>

            ) : (
              <>
                <CountryPicker value={selection} onChange={setSelection} />

                <div className="space-y-2 border-t border-line pt-4">
                  <div className="flex items-center justify-between">
                    <Label className="mb-0">테마 색</Label>
                    <span className="text-xs text-muted">
                      {themeChoice === 'auto' ? '고른 나라의 국기 색을 따라요' : '직접 고른 단색'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="테마 색">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={themeChoice === 'auto'}
                      onClick={() => setThemeChoice('auto')}
                      {...flagAttrs}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1.5 text-xs font-semibold ring-1 transition active:scale-95',
                        themeChoice === 'auto' ? 'bg-brand-soft text-brand ring-brand/40' : 'bg-card text-muted ring-line',
                      )}
                    >
                      <span className="bg-trip-accent size-5 rounded-full ring-1 ring-line" aria-hidden />
                      국기 자동
                      {themeChoice === 'auto' && <Icon name="check" className="size-3.5" />}
                    </button>
                    {TRIP_THEMES.map((th) => {
                      const active = themeChoice === th.id
                      return (
                        <button
                          key={th.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setThemeChoice(th.id)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1.5 text-xs font-semibold ring-1 transition active:scale-95',
                            active ? 'bg-brand-soft text-brand ring-brand/40' : 'bg-card text-muted ring-line',
                          )}
                        >
                          <span className={cn('flex size-5 items-center justify-center rounded-full text-white ring-1 ring-line', th.swatchClass)} aria-hidden>
                            {active && <Icon name="check" className="size-3" />}
                          </span>
                          {th.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </>
            )}

            {error && <p className="rounded-xl bg-brand-soft px-3.5 py-2.5 text-xs font-medium text-brand">{error}</p>}
          </div>

          <div className="flex gap-2 border-t border-line px-5 pt-3 pb-4">
            {step === 1 ? (
              <>
                <Button variant="secondary" onClick={onClose} className="px-5">
                  취소
                </Button>
                <Button type="submit" className="flex-1">
                  다음
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={() => goTo(1)} disabled={busy} className="px-5">
                  이전
                </Button>
                <Button type="submit" disabled={busy || !selection} className="flex-1">
                  {busy ? '저장 중…' : isEdit ? '저장하기' : '여행 만들기'}
                </Button>
              </>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
