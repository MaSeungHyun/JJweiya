import { useRef, useState } from 'react'
import type { UserProfile } from '../../lib/auth'
import {
  createTrip,
  deleteTrip,
  getTripRole,
  leaveTrip,
  updateTripMeta,
  useTrips,
  type TripDoc,
  type TripFormInput,
} from '../../lib/trips'
import { usePinViewport } from '../../lib/viewport'
import { Icon } from '../Icon'
import { InstallDialog } from '../InstallDialog'
import { SettingsDialog } from '../SettingsDialog'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Skeleton } from '../ui/skeleton'
import { UserAvatar } from '../ui/user-avatar'
import { NavDrawer, NAV_CATEGORY_META, type NavCategory } from './NavDrawer'
import { ShareTripDialog } from './ShareTripDialog'
import { TripCard } from './TripCard'
import { TripFormDialog } from './TripFormDialog'

type Props = {
  user: UserProfile
  isLocal: boolean
  onSelectTrip: (tripId: string) => void
  onLogout: () => void
  toast: string | null
  onToast: (msg: string) => void
}

function TripsHeader({
  user,
  isLocal,
  onSettings,
  onMenu,
}: {
  user: UserProfile
  isLocal: boolean
  onSettings: () => void
  onMenu: () => void
}) {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-background/90 px-5 pt-[max(0.9rem,var(--safe-area-top))] pb-3 backdrop-blur min-[820px]:pt-12">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onMenu}
          aria-label="메뉴 열기"
          className="-ml-2 flex size-9 shrink-0 items-center justify-center rounded-full text-foreground transition active:bg-card"
        >
          <Icon name="menu" className="size-5" />
        </button>
        <h1 className="min-w-0 truncate text-lg font-extrabold tracking-tight text-foreground">
          JJweiya
        </h1>
      </div>

      <button
        type="button"
        onClick={onSettings}
        aria-label="계정 및 설정"
        className="shrink-0 rounded-full transition active:scale-95"
      >
        <UserAvatar
          photoURL={user.photoURL}
          name={user.displayName}
          provider={isLocal ? null : user.provider}
          size="sm"
          surface="background"
        />
      </button>
    </header>
  )
}

export function TripsHome({ user, isLocal, onSelectTrip, onLogout, toast, onToast }: Props) {
  const shellRef = useRef<HTMLElement>(null)
  usePinViewport(shellRef)
  const { trips, loading, error } = useTrips(user.uid)

  const [createOpen, setCreateOpen] = useState(false)
  const [editingTrip, setEditingTrip] = useState<TripDoc | null>(null)
  const [sharingTripId, setSharingTripId] = useState<string | null>(null)
  const sharingTrip = trips.find((t) => t.id === sharingTripId) ?? null
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [installOpen, setInstallOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeCategory, setActiveCategory] = useState<NavCategory>('trips')

  const myTrips = trips.filter((t) => t.ownerId === user.uid)
  const sharedTrips = trips.filter((t) => t.ownerId !== user.uid)

  async function handleCreate(input: TripFormInput) {
    const id = await createTrip(user, input)
    onToast(`'${input.title}' 여행을 만들었어요.`)
    onSelectTrip(id)
  }

  async function handleEdit(trip: TripDoc, input: TripFormInput) {
    await updateTripMeta(trip.id, input, trip.days)
    onToast('여행 정보를 저장했어요.')
  }

  return (
    <main ref={shellRef} className="app-shell absolute inset-0 mx-auto flex max-w-md flex-col bg-background">
      <TripsHeader
        user={user}
        isLocal={isLocal}
        onSettings={() => setSettingsOpen(true)}
        onMenu={() => setMenuOpen(true)}
      />

      {toast && (
        <p className="pointer-events-none absolute top-[calc(var(--safe-area-top)+4.5rem)] left-1/2 z-30 -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-xs font-semibold whitespace-nowrap text-background shadow-lg min-[820px]:top-24">
          {toast}
        </p>
      )}

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pt-5 pb-[calc(max(2rem,var(--safe-area-bottom))+var(--obscured-bottom))]">
        {isLocal && (
          <Card className="bg-brand-soft p-3.5 text-xs leading-relaxed text-brand ring-brand/30">
            Firebase 설정 전이라 로컬 체험 모드로 동작해요. (.env.local 설정 후 로그인과 실시간 공유를 쓸 수 있어요)
          </Card>
        )}

        {error && (
          <Card className="bg-brand-soft p-3.5 text-xs leading-relaxed text-brand ring-brand/30">
            {error}
          </Card>
        )}

        {activeCategory === 'trips' ? (
          <>
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
                  내 여행
                  <Badge variant="default">{myTrips.length}</Badge>
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="text-xs font-semibold text-brand active:opacity-70"
                >
                  + 새 여행 만들기
                </button>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[0, 1].map((i) => (
                    <Skeleton key={i} className="h-36 rounded-2xl" />
                  ))}
                </div>
              ) : myTrips.length === 0 ? (
                <Card className="space-y-3 p-6 text-center">
                  <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Icon name="map" className="size-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">아직 만든 여행이 없어요</p>
                  </div>
                  <div className="flex flex-col gap-2 pt-1">
                    <Button onClick={() => setCreateOpen(true)} className="w-full">
                      <Icon name="plus" className="size-4" />
                      첫 여행 만들기
                    </Button>
                  </div>
                </Card>
              ) : (
                <div className="space-y-3">
                  {myTrips.map((t) => (
                    <TripCard
                      key={t.id}
                      trip={t}
                      role="owner"
                      onOpen={() => onSelectTrip(t.id)}
                      onShare={() => setSharingTripId(t.id)}
                      onEdit={() => setEditingTrip(t)}
                      onDelete={async () => {
                        try {
                          await deleteTrip(t.id)
                          onToast(`'${t.title}' 여행을 삭제했어요.`)
                        } catch {
                          onToast('여행을 삭제하지 못했어요.')
                        }
                      }}
                    />
                  ))}
                </div>
              )}
            </section>

            {sharedTrips.length > 0 && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
                  공유받은 여행
                  <Badge variant="brand">{sharedTrips.length}</Badge>
                </h2>
                <div className="space-y-3">
                  {sharedTrips.map((t) => (
                    <TripCard
                      key={t.id}
                      trip={t}
                      role={getTripRole(t, user.uid)}
                      onOpen={() => onSelectTrip(t.id)}
                      onLeave={async () => {
                        try {
                          await leaveTrip(t.id, user.uid)
                          onToast(`'${t.title}' 여행에서 나왔어요.`)
                        } catch {
                          onToast('여행에서 나가지 못했어요.')
                        }
                      }}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <Card className="space-y-4 p-6 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon name={NAV_CATEGORY_META[activeCategory].icon} className="size-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">{NAV_CATEGORY_META[activeCategory].label}</p>
              <p className="mt-1 text-xs text-muted">준비 중이에요</p>
            </div>
            <Button variant="outline" onClick={() => setActiveCategory('trips')} className="w-full">
              내 여행으로
            </Button>
          </Card>
        )}
      </div>

      <NavDrawer
        open={menuOpen}
        active={activeCategory}
        onSelect={setActiveCategory}
        onClose={() => setMenuOpen(false)}
      />

      {createOpen && <TripFormDialog onSubmit={handleCreate} onClose={() => setCreateOpen(false)} />}
      {editingTrip && (
        <TripFormDialog
          initial={editingTrip}
          onSubmit={(input) => handleEdit(editingTrip, input)}
          onClose={() => setEditingTrip(null)}
        />
      )}
      {sharingTrip && (
        <ShareTripDialog
          trip={sharingTrip}
          onClose={() => setSharingTripId(null)}
          onToast={onToast}
        />
      )}
      {settingsOpen && (
        <SettingsDialog
          user={user}
          isLocal={isLocal}
          onLogout={() => {
            setSettingsOpen(false)
            onLogout()
          }}
          onClose={() => setSettingsOpen(false)}
          onInstall={() => {
            setSettingsOpen(false)
            setInstallOpen(true)
          }}
        />
      )}
      {installOpen && <InstallDialog onClose={() => setInstallOpen(false)} />}
    </main>
  )
}
