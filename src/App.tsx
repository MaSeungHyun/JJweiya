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
import { useEffect, useMemo, useRef, useState } from 'react'
import DeviceFrame from './DeviceFrame'
import { AddPlaceDialog } from './components/AddPlaceDialog'
import { BottomSheet } from './components/BottomSheet'
import { EditPlaceDialog } from './components/EditPlaceDialog'
import { Icon } from './components/Icon'
import { MapView } from './components/MapView'
import { PasswordDialog } from './components/PasswordDialog'
import { SettingsDialog } from './components/SettingsDialog'
import { PlaceDetail } from './components/PlaceDetail'
import { PlaceRow } from './components/PlaceRow'
import { Splash } from './components/Splash'
import { InstallDialog } from './components/InstallDialog'

import { Skeleton } from './components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs'
import { dayLabel, PLAN_B_DAY, removePlace, reorder, resolveTrip, shareUrl, useTrip, type LiveDay, type LivePlace } from './lib/trip'
import { distanceKm, formatKm } from './lib/geo'
import { useMyLocation, type Point } from './lib/useMyLocation'
import { isOwner } from './lib/owner'
import { prefetchImages } from './lib/prefetch'
import { usePinViewport } from './lib/viewport'
import { useRatings } from './lib/rating'
import { heroOf, listThumbOf } from './photos'
import { storageEnabled } from './lib/firebase'
import { useIsDark } from './stores/useSettingsStore'
import { useUiStore } from './stores/useUiStore'

const trip = resolveTrip()

/** 목록이 이만큼(px) 안쪽이면 "맨 위"로 본다 */
const TOP_SLACK = 8
/** 스크롤로 장소를 따라갈 때, 목록 위 끝에서 이만큼(px) 아래에 걸린 카드를 고른다 */
const FOLLOW_OFFSET = 10

export default function App() {
  const state = useTrip(trip.tripId)
  useRatings(trip.tripId, state)
  const [splash, setSplash] = useState(true)
  // 홈 화면에 추가 안내. 저절로 띄우지 않고, 설정의 "홈 화면에 추가"를 눌렀을 때만 연다.
  const [installOpen, setInstallOpen] = useState(false)
  const {
    day, selectedId, followId, detailId, editId, adding, editing, askPassword, settingsOpen, toast,
    setDay, setSelectedId, setFollowId, setDetailId, setEditId, setAdding, setEditing, setAskPassword, setSettingsOpen, setToast,
  } = useUiStore()
  const scrollFrame = useRef(0)
  // 이 값이 바뀌면 지도가 지금 보는 일차 전체가 보이게 다시 맞춘다(목록을 맨 위로 올렸을 때).
  const [overview, setOverview] = useState(0)
  const shellRef = useRef<HTMLElement>(null)
  usePinViewport(shellRef)
  const dark = useIsDark()

  const { days } = state
  const canEdit = state.status === 'ready'
  const current = days.find((d) => d.day === day) ?? days[0]
  const allPlaces = days.flatMap((d) => d.places)
  const detail = allPlaces.find((p) => p.id === detailId) ?? null

  // 별표(Plan B) 탭: 내 위치에서 가까운 순으로 보여 준다. 위치는 탭을 처음 열 때 받고, 새로고침 버튼으로 다시 받는다.
  const planB = current?.day === PLAN_B_DAY
  const loc = useMyLocation(planB)
  const planBPlaces = useMemo(() => {
    const list = days.find((d) => d.day === PLAN_B_DAY)?.places ?? []
    const pos = loc.pos
    return pos ? [...list].sort((a, b) => distanceKm(pos, a) - distanceKm(pos, b)) : list
  }, [days, loc.pos])
  const mapPlaces = planB && !editing ? planBPlaces : (current?.places ?? [])
  // 목록 카드와 지도 핀을 강조할 장소: 누른 장소, 없으면 스크롤해서 지도가 따라간 장소
  const activeId = selectedId ?? followId
  const select = (id: string) => {
    setSelectedId(id)
    setFollowId(null)
  }
  // 지도에서 핀을 누르면 그 장소를 고르고, 목록도 그 카드가 맨 위에 오게 부드럽게 넘긴다.
  // 이렇게 넘기는 동안에는 스크롤 따라가기(followScroll)가 선택을 바꾸지 않게 잠시 멈춘다.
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
  const editPlace = allPlaces.find((p) => p.id === editId) ?? null
  // 시트를 접으면 탭 아래에 카드 한 장만 남겨, 지도에서 고른(또는 따라간) 장소를 보여 준다. 없으면 첫 장소.
  const [collapsed, setCollapsed] = useState(false)
  const miniIndex = Math.max(0, mapPlaces.findIndex((p) => p.id === activeId))
  const miniPlace = mapPlaces[miniIndex]
  // 접힌 카드를 위아래로 밀면 다음/이전 장소로 넘어간다(지도와 뒤의 목록도 함께 따라간다).
  const [miniDir, setMiniDir] = useState<1 | -1 | 0>(0)
  const stepMini = (d: 1 | -1) => {
    const next = mapPlaces[miniIndex + d]
    if (!next) return
    setMiniDir(d)
    selectFromMap(next.id)
  }

  // 목록 썸네일과 상세 대표 사진(장소마다 첫 사진)을 미리 받아 둔다. 지금 보는 날짜부터, 썸네일을 먼저.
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

  // 목록을 맨 위까지 올리면 지도는 그 일차 전체가 보이게 돌아가고, 스크롤을 시작하면 그때부터 맨 위에 걸린 장소를 순서대로 따라간다.
  // 스크롤 이벤트는 한 프레임에 한 번만 계산하고, 장소가 바뀔 때만 상태를 바꾼다(지도는 진행 중인 이동을 끊고 새 장소로 간다).
  function followScroll(list: HTMLElement) {
    if (scrollFrame.current) return
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = 0
      // 핀을 눌러 자동으로 넘기는 중: 스크롤이 이어지는 동안은 계속 멈춰 둔다(끝나면 곧 풀린다).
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
      // 목록 위 끝보다 FOLLOW_OFFSET 만큼 아래에 기준선을 두고, 이 선에 걸린 장소를 따라간다.
      const top = list.getBoundingClientRect().top + FOLLOW_OFFSET
      for (const li of list.querySelectorAll<HTMLElement>('[data-place-id]')) {
        if (li.getBoundingClientRect().bottom > top) {
          const id = li.dataset.placeId ?? null
          // 스크롤해서 맨 위 장소가 바뀌면 그 장소가 활성(목록·핀 강조)이 되도록, 눌러 둔 선택은 푼다.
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

  async function share() {
    const url = shareUrl()
    try {
      if (navigator.share) await navigator.share({ title: '도쿄 여행 일정', url })
      else {
        await navigator.clipboard.writeText(url)
        setToast('링크를 복사했어요. 동행자에게 보내 보세요.')
      }
    } catch {
      /* 공유 창을 닫은 경우 */
    }
  }

  return (
    <DeviceFrame>
      {/* 메인 셸: #root(화면 크기 상자)를 absolute inset-0 로 채운다. fixed 는 iOS 26 사파리 툴바·설치형 앱 하단에서 잘려서 쓰지 않는다.
          지도·시트 배경은 끝까지, 버튼과 목록 끝 여백만 safe area·--obscured-bottom 만큼 띄운다. */}
      <main ref={shellRef} className="app-shell absolute inset-0 mx-auto max-w-md overscroll-none bg-card">
      <div className="scroll-lock absolute inset-0 bg-card">
        <MapView
          key={dark ? 'dark' : 'light'}
          places={mapPlaces}
          selectedId={selectedId}
          followId={followId}
          onSelect={(id) => {
            setMiniDir(0) // 핀으로 고르면 접힌 카드는 넘기는 애니메이션 없이 바뀐다
            selectFromMap(id)
          }}
          me={planB ? loc.pos : null}
          overview={overview}
          route={!planB}
        />
      </div>

      {/* UI 레이어: 버튼, 시트, 안내문. 빈 곳은 눌러도 아래 지도로 전달된다. */}
      <div className="scroll-lock pointer-events-none absolute inset-0">
        <TopBar onShare={share} canShare={state.status !== 'local'} onSettings={() => setSettingsOpen(true)} />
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
                <div className="flex items-center border-b border-line">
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
                    <p className="truncate">{d.title}</p>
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
                      Firebase 설정 전이라 보기 전용이에요. (.env.local 에 설정을 넣어 주세요)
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
                      tripId={trip.tripId}
                      editing={editing}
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
                <div className="flex items-center gap-3 border-b border-line px-5 py-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-5 w-12 rounded-full" />
                  ))}
                </div>
              ) : undefined
            }
          >
            {state.status === 'loading' && <ListSkeleton />}
            {state.status === 'missing' && <Missing />}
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
              onClick={() => (editing || isOwner() ? setEditing((v) => !v) : setAskPassword(true))}
              className="flex items-center gap-1.5 rounded-full bg-brand px-4 py-3 text-sm font-semibold text-white shadow-lg transition active:scale-95"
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
          onClose={() => setSettingsOpen(false)}
          onInstall={() => {
            setSettingsOpen(false)
            setInstallOpen(true)
          }}
        />
      )}
      {installOpen && (
        <InstallDialog
          onClose={() => setInstallOpen(false)}
        />
      )}
      {askPassword && (
        <PasswordDialog
          onClose={() => setAskPassword(false)}
          onSuccess={() => {
            setAskPassword(false)
            setEditing(true)
          }}
        />
      )}
      {detail && <PlaceDetail place={detail} tripId={trip.tripId} canUpload={canEdit && storageEnabled} canEdit={canEdit} onBack={() => setDetailId(null)} />}
      {editPlace && <EditPlaceDialog tripId={trip.tripId} place={editPlace} days={days} onClose={() => setEditId(null)} />}
      {adding && current && (
        <AddPlaceDialog tripId={trip.tripId} day={current.day} existing={current.places} onClose={() => setAdding(false)} />
      )}
      {splash && <Splash onDone={() => setSplash(false)} />}
    </DeviceFrame>
  )
}

// 한 일차의 목록. 편집 모드에서는 손잡이를 끌어 순서를 바꾼다.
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

// 별표(Plan B) 목록: 내 위치에서 가까운 순. 순서를 직접 바꾸지 않고, 편집 모드에서는 일반 목록(DayList)으로 바뀐다.
// 시트를 접었을 때 남는 카드 한 장. 목록과 똑같이 보이도록 같은 PlaceRow 를 쓴다.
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
  /** 위로 밀면 1(다음), 아래로 밀면 -1(이전) */
  onStep: (d: 1 | -1) => void
  /** 마지막으로 넘긴 방향. 새 카드가 그쪽에서 들어온다. */
  dir: 1 | -1 | 0
}) {
  // 손가락·마우스로 위아래로 30px 넘게 밀면 한 장 넘긴다. 민 뒤의 click 은 카드 누르기로 치지 않는다.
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
        // 트랙패드는 한 번 밀 때 wheel 이 여러 번 온다. 0.4초에 한 장만 넘긴다.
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

// 일정을 불러오는 동안: 탭 줄 + 카드 네 장 자리를 실제 목록과 같은 크기로 잡아 둔다.
function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="일정을 불러오는 중">
      <div className="space-y-2 px-5 pt-4 pb-[2rem]">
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

function Missing() {
  return (
    <div className="space-y-3 p-8 text-center">
      <p className="font-semibold">일정을 찾을 수 없어요.</p>
      <p className="text-sm text-muted">네트워크 연결을 확인하고 다시 시도해 주세요.</p>
      <button
        onClick={() => {
          location.reload()
        }}
        className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white"
      >
        다시 시도
      </button>
    </div>
  )
}

function TopBar({ onShare, canShare, onSettings }: { onShare: () => void; canShare: boolean; onSettings: () => void }) {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center px-4 pt-[max(0.75rem,var(--safe-area-top))] min-[820px]:pt-12">
      <div className="flex items-center gap-2 rounded-full bg-background/90 py-1.5 pr-1.5 pl-4 shadow-md ring-1 ring-line backdrop-blur">
        <span className="size-2.5 rounded-full bg-brand" />
        <h1 className="text-sm font-bold">
          도쿄 여행 <span className="text-brand">경로</span>
        </h1>
        {canShare && (
          <button
            onClick={onShare}
            aria-label="일정 링크 공유"
            className="pointer-events-auto flex size-8 items-center justify-center rounded-full bg-brand text-white active:scale-95"
          >
            <Icon name="share" className="size-4" />
          </button>
        )}
      </div>
      <button
        onClick={onSettings}
        aria-label="설정"
        className="pointer-events-auto absolute top-[max(0.75rem,var(--safe-area-top))] right-4 flex size-11 items-center justify-center rounded-full bg-background/90 text-foreground shadow-md ring-1 ring-line backdrop-blur active:scale-95 min-[820px]:top-12"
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
