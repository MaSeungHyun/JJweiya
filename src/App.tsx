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
import { useEffect, useRef, useState } from 'react'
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
import { Skeleton } from './components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs'
import { removePlace, reorder, resolveTrip, shareUrl, useTrip, type LiveDay } from './lib/trip'
import { isOwner } from './lib/owner'
import { prefetchImages } from './lib/prefetch'
import { heroOf, thumbOf } from './photos'
import { storageEnabled } from './lib/firebase'
import { useIsDark } from './stores/useSettingsStore'
import { useUiStore } from './stores/useUiStore'

const trip = resolveTrip()

export default function App() {
  const state = useTrip(trip.tripId)
  const [splash, setSplash] = useState(true)
  const {
    day, selectedId, followId, detailId, editId, adding, editing, askPassword, settingsOpen, toast,
    setDay, setSelectedId, setFollowId, setDetailId, setEditId, setAdding, setEditing, setAskPassword, setSettingsOpen, setToast,
  } = useUiStore()
  const scrollTimer = useRef<number>(0)
  const dark = useIsDark()

  const { days } = state
  const canEdit = state.status === 'ready'
  const current = days.find((d) => d.day === day) ?? days[0]
  const allPlaces = days.flatMap((d) => d.places)
  const detail = allPlaces.find((p) => p.id === detailId) ?? null
  const editPlace = allPlaces.find((p) => p.id === editId) ?? null

  // 목록 썸네일과 상세 대표 사진(장소마다 첫 사진)을 미리 받아 둔다. 지금 보는 날짜부터, 썸네일을 먼저.
  const prefetchKey = [...(current?.places ?? []), ...allPlaces].map((p) => `${p.id}:${p.image ?? ''}`).join('|')
  useEffect(() => {
    const ordered = [...(current?.places ?? []), ...allPlaces]
    const isUrl = (u: string | undefined): u is string => Boolean(u)
    const thumbs = ordered.map((p) => thumbOf(p.id) ?? (p.image ? heroOf(p.id, p.image) : undefined)).filter(isUrl)
    const heroes = ordered.map((p) => heroOf(p.id, p.image)).filter(isUrl)
    return prefetchImages([...new Set([...thumbs, ...heroes])])
  }, [prefetchKey])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast, setToast])

  // 스크롤이 멈추면 목록 맨 위에 걸린 장소로 지도를 따라 옮긴다.
  function followScroll(list: HTMLElement) {
    clearTimeout(scrollTimer.current)
    scrollTimer.current = window.setTimeout(() => {
      const top = list.getBoundingClientRect().top
      for (const li of list.querySelectorAll<HTMLElement>('[data-place-id]')) {
        if (li.getBoundingClientRect().bottom > top) {
          setFollowId(li.dataset.placeId ?? null)
          return
        }
      }
    }, 150)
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
      {/* 레이아웃 모델(웹·PWA 공통): 배경 레이어는 fixed 로 화면 끝까지, 버튼만 env(safe-area-inset-*) 안쪽에 둔다.
          높이는 top/bottom 0(= 보이는 뷰포트)이고, 설치 앱에서만 viewport.ts 가 정해 주는 --app-h 가 최소 높이가 되어 웹뷰가 짧게 잡혀도 화면 끝까지 채운다.
          사파리 탭(iOS 26)은 fixed 를 툴바 위(레이아웃 뷰포트)까지만 그리므로, 그 밖의 띠는 아래 상단 띠와 html 배경색으로 이어 붙인다. */}
      {/* 지도 레이어(배경): 상태바 뒤와 시트 아래로 넘치게 깔아 둔다. 색은 지도 땅 색에 가까운 card 토큰. */}
      <div className="fixed inset-x-0 -top-[env(safe-area-inset-top)] bottom-0 mx-auto min-h-[calc(var(--app-h,0px)+env(safe-area-inset-top)+3.5rem)] max-w-md overflow-hidden bg-card min-[820px]:inset-y-0 min-[820px]:min-h-0">
        <MapView
          key={dark ? 'dark' : 'light'}
          places={current?.places ?? []}
          selectedId={selectedId}
          followId={followId}
          onSelect={setSelectedId}
        />
      </div>

      {/* UI 레이어: 웹은 보이는 영역(dvh)만큼만 잡고, 버튼은 safe area 만큼 안쪽에 둔다(컨테이너 패딩 없음). PWA 는 --app-h 로 화면을 채운다. 빈 곳은 눌러도 아래 지도로 전달된다. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 bottom-0 mx-auto min-h-[var(--app-h,0px)] max-w-md min-[820px]:min-h-0">
        <TopBar onShare={share} canShare={state.status !== 'local'} onSettings={() => setSettingsOpen(true)} />
        {toast && (
          <p className="pointer-events-none absolute top-[calc(env(safe-area-inset-top)+4.25rem)] left-1/2 z-30 -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-xs font-semibold whitespace-nowrap text-background shadow-lg min-[820px]:top-24">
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
              header={
                <div className="flex items-center border-b border-line bg-background">
                  <TabsList className="min-w-0 flex-1 border-b-0 px-2">
                    {days.map((d) => (
                      <TabsTrigger key={d.day} value={String(d.day)}>
                        {d.day}일차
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
                  className="px-5 pt-4 pb-[calc(env(safe-area-inset-bottom)+6rem)]"
                >
                  <div className="mb-3 flex items-center justify-between gap-3 text-sm font-semibold text-muted">
                    <p className="truncate">{d.title}</p>
                    <Legend />
                  </div>
                  {state.status === 'local' && (
                    <p className="mb-3 rounded-xl bg-card px-3 py-2 text-xs text-muted ring-1 ring-line">
                      Firebase 설정 전이라 보기 전용이에요. (.env.local 에 설정을 넣어 주세요)
                    </p>
                  )}
                  <DayList
                    day={d}
                    tripId={trip.tripId}
                    editing={editing}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onOpen={setDetailId}
                    onEdit={setEditId}
                  />
                </TabsContent>
              ))}
            </BottomSheet>
          </Tabs>
        ) : (
          <BottomSheet
            onScrollList={followScroll}
            header={
              state.status === 'loading' ? (
                <div className="flex items-center gap-3 border-b border-line bg-background px-5 py-3">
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
        {canEdit && (
          <div className="pointer-events-auto absolute right-4 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-30 flex items-center gap-2 standalone:bottom-[env(safe-area-inset-bottom)]">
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

      {/* 사파리 탭 전용 상단 띠: iOS 26 사파리는 맨 위에 붙은 넓은 fixed 요소의 배경색으로 상태바를 칠한다. 지도 색(card)으로 맞춰 상태바와 지도가 이어 보이게 한다. 설치 앱은 상태바 뒤까지 지도가 그려지므로 숨긴다. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-10 h-3 bg-card standalone:hidden min-[820px]:hidden" />

      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
      {askPassword && (
        <PasswordDialog
          onClose={() => setAskPassword(false)}
          onSuccess={() => {
            setAskPassword(false)
            setEditing(true)
          }}
        />
      )}
      {detail && <PlaceDetail place={detail} tripId={trip.tripId} canUpload={canEdit && storageEnabled} onBack={() => setDetailId(null)} />}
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
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] min-[820px]:pt-12">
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
        className="pointer-events-auto absolute top-[calc(env(safe-area-inset-top)+0.75rem)] right-4 flex size-11 items-center justify-center rounded-full bg-background/90 text-foreground shadow-md ring-1 ring-line backdrop-blur active:scale-95 min-[820px]:top-12"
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
