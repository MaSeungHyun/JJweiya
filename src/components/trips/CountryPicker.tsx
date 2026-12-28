import { useMemo, useRef, useState } from 'react'
import {
  COUNTRIES,
  COUNTRY_REGIONS,
  findCountryByNameOrCode,
  searchCountries,
  type Country,
  type CountryRegion,
} from '../../lib/countries'
import { cn } from '../../lib/utils'
import { Icon } from '../Icon'
import { Input } from '../ui/input'

export type CountrySelection = {
  /** 저장할 나라 이름 (한국어) */
  country: string
  /** ISO 3166-1 alpha-2 코드. 목록에 없는 예전 나라 값이면 없다. */
  countryCode?: string
}

type Props = {
  value: CountrySelection | null
  onChange: (value: CountrySelection) => void
}

const chipClass = (active: boolean) =>
  cn(
    'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition',
    active ? 'bg-brand text-white ring-brand' : 'bg-card text-muted ring-line',
  )

// 나라 선택: 검색어가 있으면 모든 권역에서 찾고, 없으면 권역 칩과 그 권역의 나라 목록을 보여 준다.
export function CountryPicker({ value, onChange }: Props) {
  const selected = useMemo(() => {
    if (!value) return undefined
    const byCode = value.countryCode ? COUNTRIES.find((c) => c.code === value.countryCode) : undefined
    return byCode ?? findCountryByNameOrCode(value.country)
  }, [value])
  const [region, setRegion] = useState<CountryRegion>(selected?.region ?? COUNTRY_REGIONS[0])
  const [query, setQuery] = useState('')
  const tabListRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; scrollLeft: number }>({
    active: false,
    moved: false,
    startX: 0,
    scrollLeft: 0,
  })

  const searching = query.trim().length > 0
  const list = searching ? searchCountries(query) : COUNTRIES.filter((c) => c.region === region)
  const legacy = value && !selected ? value.country : null

  const isActive = (c: Country) => selected?.code === c.code

  return (
    <div className="space-y-3">
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="나라 검색 (예: 일본, Japan, 동남아)"
          aria-label="나라 검색"
          className="pl-9"
          autoComplete="off"
        />
      </div>

      {!searching && (
        <div
          ref={tabListRef}
          role="tablist"
          aria-label="지역"
          className="no-scrollbar flex cursor-grab select-none gap-1.5 overflow-x-auto overscroll-contain pb-0.5 active:cursor-grabbing"
          onWheel={(e) => {
            const el = tabListRef.current
            if (!el || el.scrollWidth <= el.clientWidth) return
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              el.scrollLeft += e.deltaY
              e.preventDefault()
            }
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse' || e.button !== 0) return
            const el = tabListRef.current
            if (!el) return
            dragRef.current = { active: true, moved: false, startX: e.clientX, scrollLeft: el.scrollLeft }
          }}
          onPointerMove={(e) => {
            const drag = dragRef.current
            const el = tabListRef.current
            if (!drag.active || !el) return
            const dx = e.clientX - drag.startX
            if (!drag.moved && Math.abs(dx) > 5) {
              drag.moved = true
              el.setPointerCapture(e.pointerId)
            }
            if (drag.moved) {
              el.scrollLeft = drag.scrollLeft - dx
            }
          }}
          onPointerUp={(e) => {
            const el = tabListRef.current
            if (dragRef.current.moved && el?.hasPointerCapture(e.pointerId)) {
              el.releasePointerCapture(e.pointerId)
            }
            dragRef.current.active = false
          }}
          onPointerCancel={() => {
            dragRef.current.active = false
            dragRef.current.moved = false
          }}
          onClickCapture={(e) => {
            if (dragRef.current.moved) {
              e.preventDefault()
              e.stopPropagation()
              dragRef.current.moved = false
            }
          }}
        >
          {COUNTRY_REGIONS.map((r) => (
            <button key={r} type="button" role="tab" aria-selected={region === r} onClick={() => setRegion(r)} className={chipClass(region === r)}>
              {r}
            </button>
          ))}
        </div>
      )}

      {value && (
        <p className="flex items-center gap-1.5 text-xs text-muted">
          선택한 나라
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand ring-1 ring-brand/30">
            <Icon name="check" className="size-3" />
            {selected?.name ?? value.country}
          </span>
        </p>
      )}
      {legacy && <p className="text-xs text-muted">목록에 없는 나라예요. 아래에서 새로 고르면 장소 검색이 그 나라 안으로 제한돼요.</p>}

      <div className="grid grid-cols-2 gap-2" role="listbox" aria-label="나라 목록">
        {list.map((c) => {
          const active = isActive(c)
          return (
            <button
              key={c.code}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => {
                onChange({ country: c.name, countryCode: c.code })
                setRegion(c.region)
              }}
              className={cn(
                'flex min-w-0 items-center justify-between gap-2 rounded-xl px-3.5 py-3 text-left text-sm font-semibold ring-1 transition active:scale-[0.98]',
                active ? 'bg-brand-soft text-brand ring-brand/40' : 'bg-card text-foreground ring-line',
              )}
            >
              <span className="min-w-0 truncate">
                {c.name}
                {searching && <span className={cn('ml-1.5 text-xs font-medium', active ? 'text-brand' : 'text-muted')}>{c.region}</span>}
              </span>
              {active && <Icon name="check" className="size-4 shrink-0" />}
            </button>
          )
        })}
      </div>
      {searching && list.length === 0 && (
        <p className="rounded-xl bg-card px-3 py-6 text-center text-sm text-muted ring-1 ring-line">
          ‘{query.trim()}’에 맞는 나라가 없어요.
        </p>
      )}
    </div>
  )
}
