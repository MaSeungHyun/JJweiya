import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { UserProfile } from '../lib/auth'
import { resolveCountryPreset } from '../lib/countries'
import { storageEnabled } from '../lib/firebase'
import { distanceKm, formatKm } from '../lib/geo'
import { prefetchImages } from '../lib/prefetch'
import { useRatings } from '../lib/rating'
import {
  dayLabel,
  PLAN_B_DAY,
  removePlace,
  reorder,
  useTrip,
  type LiveDay,
  type LivePlace,
} from '../lib/trip'
import { resolveTripThemeSet, tripThemeAttrs } from '../lib/theme'
import { updateTripMeta, type TripFormInput } from '../lib/trips'
import { useMyLocation, type Point } from '../lib/useMyLocation'
import { usePinViewport } from '../lib/viewport'
import { heroOf, listThumbOf } from '../photos'
import { useIsDark } from '../stores/useSettingsStore'
import { useUiStore } from '../stores/useUiStore'
import { AddPlaceDialog } from './AddPlaceDialog'
import { BottomSheet } from './BottomSheet'
import { EditPlaceDialog } from './EditPlaceDialog'
import { Icon } from './Icon'
import { InstallDialog } from './InstallDialog'
import { MapView } from './MapView'
import { PlaceDetail } from './PlaceDetail'
import { PlaceRow } from './PlaceRow'
import { SettingsDialog } from './SettingsDialog'
import { ShareTripDialog } from './trips/ShareTripDialog'
import { TripFormDialog } from './trips/TripFormDialog'
import { Badge } from './ui/badge'
import { Skeleton } from './ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'

/** 목록이 이만큼(px) 안쪽이면 "맨 위"로 본다 */
const TOP_SLACK = 8
/** 스크롤로 장소를 따라갈 때, 목록 위 끝에서 이만큼(px) 아래에 걸린 카드를 고른다 */
const FOLLOW_OFFSET = 10

type Props = {
  tripId: string
  user: UserProfile
  isLocal: boolean
  onBack: () => void
  onLogout: () => void
}

export function TripEditor({ tripId, user, isLocal, onBack, onLogout }: Props) {
  const state = useTrip(tripId, user.uid)
  const canEdit = state.status === 'ready' && (state.role === 'owner' || state.role === 'editor')
  const isOwner = (state.status === 'ready' || state.status === 'local') && state.role === 'owner'
  const canShare = state.status === 'ready' && state.role === 'owner'
  const isViewer = state.status === 'ready' && state.role === 'viewer'

  useRatings(tripId, state, canEdit)

  const [installOpen, setInstallOpen] = useState(false)
  const [tripFormOpen, setTripFormOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)

  const {
    day, selectedId, followId, detailId, editId, adding, editing, settingsOpen, toast,
    setDay, setSelectedId, setFollowId, setDetailId, setEditId, setAdding, setEditing, setSettingsOpen, setToast,
  } = useUiStore()

  // 다른 여행으로 들어오면 이전 화면 상태 초기화
  useEffect(() => {
    setDay(null)
    setSelectedId(null)
    setFollowId(null)
    setDetailId(null)
    setEditId(null)
    setAdding(false)
    setEditing(false)
  }, [tripId, setDay, setSelectedId, setFollowId, setDetailId, setEditId, setAdding, setEditing])

  const scrollFrame = useRef(0)
  const [overview, setOverview] = useState(0)
  const shellRef = useRef<HTMLElement>(null)
  usePinViewport(shellRef)
  const dark = useIsDark()

  const { days } = state
  const current = days.find((d) => d.day === day) ?? days[0]
  const allPlaces = days.flatMap((d) => d.places)
  const detail = allPlaces.find((p) => p.id === detailId) ?? null
  const editPlace = allPlaces.find((p) => p.id === editId) ?? null
  const country = state.trip?.country
  const countryCode = state.trip?.countryCode
  const countryPreset = resolveCountryPreset(country, countryCode)

  // 여행 테마 색: 직접 고른 단색, 없으면 나라 국기 색(두 색 국기는 그라데이션).
  const tripTheme = resolveTripThemeSet(state.trip)
  const themeAttrs = tripThemeAttrs(tripTheme)
  // 다이얼로그는 프레임으로 포털되고 지도 경로선도 <html> 의 --brand 를 읽으므로,
  // 이 여행이 열려 있는 동안 <html> 에도 같은 테마 속성을 붙였다가 나갈 때 지운다.
  // 지도(자식)의 useEffect 보다 먼저 반영되도록 useLayoutEffect 를 쓴다.
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.tripTheme = tripTheme.theme
    if (tripTheme.themeTo) root.dataset.tripThemeTo = tripTheme.themeTo
    else delete root.dataset.tripThemeTo
    return () => {
      delete root.dataset.tripTheme
      delete root.dataset.tripThemeTo
    }
  }, [tripTheme.theme, tripTheme.themeTo])

  // 별표(Plan B) 탭: 내 위치에서 가까운 순으로 보여 준다.
  const planB = current?.day === PLAN_B_DAY
  const loc = useMyLocation(planB)
  const planBPlaces = useMemo(() => {
    const list = days.find((d) => d.day === PLAN_B_DAY)?.places ?? []
    const pos = loc.pos
    return pos ? [...list].sort((a, b) => distanceKm(pos, a) - distanceKm(pos, b)) : list
  }, [days, loc.pos])
  const mapPlaces = planB && !editing ? planBPlaces : (current?.places ?? [])

  const activeId = selectedId ?? followId
  const select = (id: string) => {
    setSelectedId(id)
    setFollowId(null)
  }

  const autoScrollUntil = useRef(0)
  const selectFromMap = (id: string) => {
    select(id)
    const list = document.querySelector<HTMLElement>('[data-sheet-list]')
    const li = list?.querySelector<HTMLElement>(`[data-place-id="${CSS.escape(id)}"]`)
    if (!list || !li) return
    const y = li.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
    autoScrollUntil.current = performance.now() + 800
    list.scrollTo({ top: Math.max(0, y), behavior: 'smooth' })
  }

  const [collapsed, setCollapsed] = useState(false)
  const miniIndex = Math.max(0, mapPlaces.findIndex((p) => p.id === activeId))
  const miniPlace = mapPlaces[miniIndex]
  const [miniDir, setMiniDir] = useState<1 | -1 | 0>(0)
  const stepMini = (d: 1 | -1) => {
    const next = mapPlaces[miniIndex + d]
    if (!next) return
    setMiniDir(d)
    selectFromMap(next.id)
  }

  const prefetchKey = [...(current?.places ?? []), ...allPlaces]
    .map((p) => `${p.id}:${p.image ?? ''}:${p.userPhotos?.[0]?.src ?? ''}:${p.hiddenPhotos?.length ?? 0}`)
    .join('|')
  useEffect(() => {
    const ordered = [...(current?.places ?? []), ...allPlaces]
    const isUrl = (u: string | undefined): u is string => Boolean(u)
    const thumbs = ordered.map((p) => listThumbOf(p)).filter(isUrl)
    const heroes = ordered.map((p) => heroOf(p.id, p.image)).filter(isUrl)
    return prefetchImages([...new Set([...thumbs, ...heroes])])
  }, [prefetchKey])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast, setToast])

  function followScroll(list: HTMLElement) {
    if (scrollFrame.current) return
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = 0
      const now = performance.now()
      if (now < autoScrollUntil.current) {
        autoScrollUntil.current = Math.max(autoScrollUntil.current, now + 150)
        return
      }
      if (list.scrollTop <= TOP_SLACK) {
        if (useUiStore.getState().followId) {
          setFollowId(null)
          setOverview((n) => n + 1)
        }
        return
      }
      const top = list.getBoundingClientRect().top + FOLLOW_OFFSET
      for (const li of list.querySelectorAll<HTMLElement>('[data-place-id]')) {
        if (li.getBoundingClientRect().bottom > top) {
          const id = li.dataset.placeId ?? null
          const ui = useUiStore.getState()
          if (id !== ui.followId) {
            setFollowId(id)
            if (ui.selectedId) setSelectedId(null)
          }
          return
        }
      }
    })
  }

  async function handleSaveTripMeta(input: TripFormInput) {
    if (!state.trip) return
    await updateTripMeta(state.trip.id, input, state.trip.days)
    setToast('여행 정보를 저장했어요.')
  }

  return (
    <>
      <main ref={shellRef} {...themeAttrs} className="app-shell absolute inset-0 mx-auto max-w-md overscroll-none bg-card">
        <div className="scroll-lock absolute inset-0 bg-card">
          <MapView
            key={`${tripId}-${dark ? 'dark' : 'light'}`}
            places={mapPlaces}
            selectedId={selectedId}
            followId={followId}
            defaultCenter={countryPreset.center}
            defaultZoom={countryPreset.zoom}
            onSelect={(id) => {
              setMiniDir(0)
              selectFromMap(id)
            }}
            me={planB ? loc.pos : null}
            overview={overview}
            route={!planB}
          />
        </div>

        <div className="scroll-lock pointer-events-none absolute inset-0">
          <TopBar
            title={state.trip?.title ?? '여행 일정'}
            canShare={canShare}
            isOwner={isOwner}
            onBack={onBack}
            onShare={() => setShareOpen(true)}
            onEditTrip={isOwner && state.trip ? () => setTripFormOpen(true) : undefined}
            onSettings={() => setSettingsOpen(true)}
          />

          {toast && (
            <p className="pointer-events-none absolute top-[calc(var(--safe-area-top)+4.25rem)] left-1/2 z-30 -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-xs font-semibold whitespace-nowrap text-background shadow-lg min-[820px]:top-24">
              {toast}
            </p>
          )}

          {current ? (
            <Tabs
              value={String(current.day)}
              onValueChange={(v) => {
                setDay(Number(v))
                setFollowId(null)
                setSelectedId(null)
              }}
            >
              <BottomSheet
                onScrollList={followScroll}
                resetKey={current.day}
                onCollapsedChange={setCollapsed}
                mini={
                  miniPlace && (
                    <MiniCard
                      place={miniPlace}
                      index={miniIndex}
                      selected={miniPlace.id === activeId}
                      onSelect={() => select(miniPlace.id)}
                      onOpen={() => setDetailId(miniPlace.id)}
                      onStep={stepMini}
                      dir={miniDir}
                    />
                  )
                }
                header={
                  <div className="flex items-center">
                    <TabsList className="min-w-0 flex-1 border-b-0 px-2">
                      {days.map((d) => (
                        <TabsTrigger key={d.day} value={String(d.day)}>
                          {dayLabel(d.day)}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </div>
                }
              >
                {days.map((d) => (
                  <TabsContent
                    key={d.day}
                    value={String(d.day)}
                    className="px-5 pt-4 pb-[calc(6rem+var(--obscured-bottom))]"
                  >
                    <div className="mb-3 flex items-center justify-between gap-3 text-sm font-semibold text-muted">
                      <div className="flex min-w-0 items-center gap-2">
                        <p className="truncate">{d.title}</p>
                        {isViewer && <Badge variant="default">보기 전용</Badge>}
                      </div>
                      {d.day === PLAN_B_DAY ? (
                        <button
                          onClick={loc.refresh}
                          disabled={loc.status === 'loading'}
                          className="flex shrink-0 items-center gap-1 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-brand ring-1 ring-line active:scale-95 disabled:opacity-60"
                        >
                          <Icon name="locate-fixed" className={loc.status === 'loading' ? 'size-3.5 animate-spin' : 'size-3.5'} />
                          {loc.status === 'loading' ? '찾는 중' : '내 위치로 새로고침'}
                        </button>
                      ) : (
                        <Legend />
                      )}
                    </div>

                    {state.status === 'local' && (
                      <p className="mb-3 rounded-xl bg-card px-3 py-2 text-xs text-muted ring-1 ring-line">
                        Firebase 설정 전이라 장소 편집은 보기 전용이에요. (.env.local 에 설정을 넣어 주세요)
                      </p>
                    )}

                    {d.day === PLAN_B_DAY && !editing ? (
                      <PlanBList
                        places={planBPlaces}
                        me={loc.pos}
                        error={loc.status === 'error' ? loc.message : null}
                        selectedId={activeId}
                        onSelect={select}
                        onOpen={setDetailId}
                      />
                    ) : (
                      <DayList
                        day={d}
                        tripId={tripId}
                        editing={editing && canEdit}
                        selectedId={activeId}
                        onSelect={select}
                        onOpen={setDetailId}
                        onEdit={setEditId}
                      />
                    )}
                  </TabsContent>
                ))}
              </BottomSheet>
            </Tabs>
          ) : (
            <BottomSheet
              onScrollList={followScroll}
              header={
                state.status === 'loading' ? (
                  <div className="flex items-center gap-3 px-5 py-3">
                    {[0, 1, 2].map((i) => (
                      <Skeleton key={i} className="h-5 w-12 rounded-full" />
                    ))}
                  </div>
                ) : undefined
              }
            >
              {state.status === 'loading' && <ListSkeleton />}
              {state.status === 'missing' && <Missing onBack={onBack} />}
            </BottomSheet>
          )}

          {canEdit && (editing || !collapsed) && (
            <div className="pointer-events-auto absolute right-4 bottom-[calc(max(1rem,var(--safe-area-bottom))+var(--obscured-bottom))] z-30 flex items-center gap-2">
              {editing && (
                <button
                  onClick={() => setAdding(true)}
                  className="flex items-center gap-1.5 rounded-full bg-background px-4 py-3 text-sm font-semibold text-brand shadow-lg ring-1 ring-brand/40 transition active:scale-95"
                >
                  <Icon name="plus" className="size-4" />
                  추가
                </button>
              )}
              <button
                onClick={() => setEditing((v) => !v)}
                className="bg-trip-accent flex items-center gap-1.5 rounded-full px-4 py-3 text-sm font-semibold text-white shadow-lg transition active:scale-95"
              >
                <Icon name={editing ? 'check' : 'pencil'} className="size-4" />
                {editing ? '완료' : '편집'}
              </button>
            </div>
          )}
        </div>
      </main>

      {settingsOpen && (
        <SettingsDialog
          user={user}
          isLocal={isLocal}
          onLogout={() => {
            setSettingsOpen(false)
            onLogout()
          }}
          onEditTrip={
            isOwner && state.trip
              ? () => {
                  setSettingsOpen(false)
                  setTripFormOpen(true)
                }
              : undefined
          }
          onClose={() => setSettingsOpen(false)}
          onInstall={() => {
            setSettingsOpen(false)
            setInstallOpen(true)
          }}
        />
      )}
      {installOpen && <InstallDialog onClose={() => setInstallOpen(false)} />}
      {tripFormOpen && state.trip && (
        <TripFormDialog
          initial={state.trip}
          onSubmit={handleSaveTripMeta}
          onClose={() => setTripFormOpen(false)}
        />
      )}
      {shareOpen && state.trip && (
        <ShareTripDialog
          trip={state.trip}
          onClose={() => setShareOpen(false)}
          onToast={setToast}
        />
      )}
      {detail && (
        <PlaceDetail
          place={detail}
          tripId={tripId}
          country={country}
          canUpload={canEdit && storageEnabled}
          canEdit={canEdit}
          onBack={() => setDetailId(null)}
        />
      )}
      {editPlace && canEdit && (
        <EditPlaceDialog tripId={tripId} place={editPlace} days={days} onClose={() => setEditId(null)} />
      )}
      {adding && current && canEdit && (
        <AddPlaceDialog
          tripId={tripId}
          day={current.day}
          existing={current.places}
          country={country}
          countryCode={countryCode}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  )
}

function DayList({
  day,
  tripId,
  editing,
  selectedId,
  onSelect,
  onOpen,
  onEdit,
}: {
  day: LiveDay
  tripId: string
  editing: boolean
  selectedId: string | null
  onSelect: (id: string) => void
  onOpen: (id: string) => void
  onEdit: (id: string) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const ids = day.places.map((p) => p.id)

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    reorder(tripId, day.places, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
  }

  if (day.places.length === 0)
    return (
      <p className="mb-3 rounded-2xl bg-card p-6 text-center text-sm text-muted ring-1 ring-line">
        아직 정해진 일정이 없어요.
      </p>
    )

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol>
          {day.places.map((p, i) => (
            <PlaceRow
              key={p.id}
              place={p}
              index={i}
              last={i === day.places.length - 1}
              selected={p.id === selectedId}
              prev={i > 0 ? day.places[i - 1] : undefined}
              editing={editing}
              onSelect={() => onSelect(p.id)}
              onOpen={() => onOpen(p.id)}
              onEdit={() => onEdit(p.id)}
              onDelete={() => removePlace(tripId, p.id)}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  )
}

function MiniCard({
  place,
  index,
  selected,
  onSelect,
  onOpen,
  onStep,
  dir,
}: {
  place: LivePlace
  index: number
  selected: boolean
  onSelect: () => void
  onOpen: () => void
  onStep: (d: 1 | -1) => void
  dir: 1 | -1 | 0
}) {
  const drag = useRef<{ y: number; id: number } | null>(null)
  const swiped = useRef(false)
  const wheelAt = useRef(0)
  return (
    <div
      className="touch-none overflow-hidden px-5 pt-3"
      onPointerDown={(e) => {
        drag.current = { y: e.clientY, id: e.pointerId }
        swiped.current = false
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        const dy = e.clientY - d.y
        if (Math.abs(dy) < 30) return
        drag.current = null
        swiped.current = true
        onStep(dy < 0 ? 1 : -1)
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onClickCapture={(e) => {
        if (!swiped.current) return
        swiped.current = false
        e.stopPropagation()
        e.preventDefault()
      }}
      onWheel={(e) => {
        if (Math.abs(e.deltaY) < 10 || e.timeStamp - wheelAt.current < 400) return
        wheelAt.current = e.timeStamp
        onStep(e.deltaY > 0 ? 1 : -1)
      }}
    >
      <div key={place.id} style={dir ? { animation: `${dir > 0 ? 'mini-next' : 'mini-prev'} 220ms ease-out` } : undefined}>
        <DndContext>
          <SortableContext items={[place.id]} strategy={verticalListSortingStrategy}>
            <ol>
              <PlaceRow
                place={place}
                index={index}
                last
                fixedHeight
                selected={selected}
                editing={false}
                onSelect={onSelect}
                onOpen={onOpen}
                onEdit={() => {}}
                onDelete={() => {}}
              />
            </ol>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  )
}

function PlanBList({
  places,
  me,
  error,
  selectedId,
  onSelect,
  onOpen,
}: {
  places: LivePlace[]
  me: Point | null
  error: string | null
  selectedId: string | null
  onSelect: (id: string) => void
  onOpen: (id: string) => void
}) {
  const ids = places.map((p) => p.id)
  return (
    <>
      {error && <p className="mb-3 rounded-xl bg-brand-soft px-3 py-2 text-xs text-brand">{error}</p>}
      {places.length === 0 ? (
        <p className="mb-3 rounded-2xl bg-card p-6 text-center text-sm leading-relaxed text-muted ring-1 ring-line">
          아직 Plan B 장소가 없어요.
          <br />
          시간이 빌 때 갈 만한 곳을 넣어 두세요.
        </p>
      ) : (
        <DndContext>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol>
              {places.map((p, i) => {
                const km = me ? distanceKm(me, p) : null
                return (
                  <PlaceRow
                    key={p.id}
                    place={p}
                    index={i}
                    last={i === places.length - 1}
                    selected={p.id === selectedId}
                    editing={false}
                    info={km != null ? `내 위치에서 ${formatKm(km)} · 걸어서 약 ${Math.max(1, Math.round((km * 1300) / 75))}분` : undefined}
                    onSelect={() => onSelect(p.id)}
                    onOpen={() => onOpen(p.id)}
                    onEdit={() => {}}
                    onDelete={() => {}}
                  />
                )
              })}
            </ol>
          </SortableContext>
        </DndContext>
      )}
    </>
  )
}

function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="일정을 불러오는 중">
      <div className="space-y-2 px-5 pt-4 pb-8">
        <Skeleton className="mb-3 h-5 w-40" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <Skeleton className="mb-2 h-[4.25rem] flex-1 rounded-2xl" />
          </div>
        ))}
      </div>
    </div>
  )
}

function Missing({ onBack }: { onBack: () => void }) {
  return (
    <div className="space-y-3 p-8 text-center">
      <p className="font-semibold">일정을 찾을 수 없어요.</p>
      <p className="text-sm text-muted">삭제되었거나 접근 권한이 없는 여행일 수 있어요.</p>
      <button
        onClick={onBack}
        className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white"
      >
        내 여행으로 돌아가기
      </button>
    </div>
  )
}

function TopBar({
  title,
  canShare,
  isOwner,
  onBack,
  onShare,
  onEditTrip,
  onSettings,
}: {
  title: string
  canShare: boolean
  isOwner: boolean
  onBack: () => void
  onShare: () => void
  onEditTrip?: () => void
  onSettings: () => void
}) {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 px-4 pt-[max(0.75rem,var(--safe-area-top))] min-[820px]:pt-12">
      <button
        onClick={onBack}
        aria-label="내 여행 목록으로"
        className="pointer-events-auto flex size-11 shrink-0 items-center justify-center rounded-full bg-background/90 text-foreground shadow-md ring-1 ring-line backdrop-blur active:scale-95"
      >
        <Icon name="arrow-left" />
      </button>

      <div className="pointer-events-auto flex max-w-[60%] items-center gap-1.5 rounded-full bg-background/90 py-1.5 pr-1.5 pl-3.5 shadow-md ring-1 ring-line backdrop-blur">
        <span className="bg-trip-accent size-2 shrink-0 rounded-full" />
        {isOwner && onEditTrip ? (
          <button
            onClick={onEditTrip}
            aria-label="여행 정보 수정"
            className="truncate pr-1 text-sm font-bold text-foreground active:opacity-70"
          >
            {title}
          </button>
        ) : (
          <h1 className="truncate pr-2 text-sm font-bold text-foreground">{title}</h1>
        )}
        {canShare && (
          <button
            onClick={onShare}
            aria-label="여행 공유"
            className="bg-trip-accent flex size-8 shrink-0 items-center justify-center rounded-full text-white active:scale-95"
          >
            <Icon name="share" className="size-4" />
          </button>
        )}
      </div>

      <button
        onClick={onSettings}
        aria-label="설정"
        className="pointer-events-auto flex size-11 shrink-0 items-center justify-center rounded-full bg-background/90 text-foreground shadow-md ring-1 ring-line backdrop-blur active:scale-95"
      >
        <Icon name="settings" />
      </button>
    </header>
  )
}

function Legend() {
  return (
    <p className="flex shrink-0 items-center gap-3 text-xs font-medium">
      <span className="flex items-center gap-1">
        <span className="size-3 rounded-full bg-brand" />
        관광지
      </span>
      <span className="flex items-center gap-1">
        <span className="size-3 rounded-full border-2 border-brand bg-white" />
        식당
      </span>
    </p>
  )
}
