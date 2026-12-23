import { useIsDark, useSettingsStore } from '../stores/useSettingsStore'
import type { UserProfile } from '../lib/auth'
import { isStandalone } from '../lib/install'
import { cn } from '../lib/utils'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import { Icon } from './Icon'

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-brand' : 'bg-line')}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform',
          checked && 'translate-x-5',
        )}
      />
    </button>
  )
}

function Row({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-muted">{desc}</p>
      </div>
      {children}
    </div>
  )
}

export function SettingsDialog({
  onClose,
  onInstall,
  user,
  onLogout,
  onEditTrip,
  isLocal,
}: {
  onClose: () => void
  onInstall: () => void
  user?: UserProfile | null
  onLogout?: () => void
  onEditTrip?: () => void
  isLocal?: boolean
}) {
  const dark = useIsDark()
  const animate = useSettingsStore((s) => s.animate)
  const update = useSettingsStore((s) => s.set)
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <div className="px-5 pt-5 pb-5">
          <DialogTitle className="text-lg font-bold">설정</DialogTitle>
          <DialogDescription className="sr-only">계정 정보, 화면 테마와 지도 이동 애니메이션을 설정합니다.</DialogDescription>

          {user && (
            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-card p-3.5 ring-1 ring-line">
              {user.photoURL ? (
                <img src={user.photoURL} alt="" className="size-10 shrink-0 rounded-full object-cover ring-1 ring-line" />
              ) : (
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Icon name="user" className="size-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-bold">{user.displayName}</p>
                  <Badge variant={isLocal ? 'default' : 'brand'}>
                    {isLocal ? '로컬 모드' : user.provider === 'kakao' ? '카카오' : 'Google'}
                  </Badge>
                </div>
                {user.email && <p className="truncate text-xs text-muted">{user.email}</p>}
              </div>
              {onLogout && !isLocal && (
                <Button variant="secondary" size="sm" onClick={onLogout}>
                  <Icon name="log-out" className="size-3.5" />
                  로그아웃
                </Button>
              )}
            </div>
          )}

          <div className="mt-2 divide-y divide-line">
            {onEditTrip && (
              <Row title="여행 정보 수정" desc="여행 이름, 나라, 날짜, 일수, Plan B 설정을 바꿔요.">
                <Button variant="secondary" size="sm" onClick={onEditTrip}>
                  수정
                </Button>
              </Row>
            )}
            <Row title="다크 모드" desc="이 기기에서만 적용돼요.">
              <Switch label="다크 모드" checked={dark} onChange={(v) => update({ theme: v ? 'dark' : 'light' })} />
            </Row>
            <Row title="지도 이동 애니메이션" desc="끄면 지도가 날아가지 않고 바로 이동해요.">
              <Switch label="지도 이동 애니메이션" checked={animate} onChange={(v) => update({ animate: v })} />
            </Row>
            {!isStandalone() && (
              <Row title="홈 화면에 추가" desc="앱처럼 주소창 없이 바로 열 수 있어요.">
                <Button size="sm" onClick={onInstall}>
                  추가하기
                </Button>
              </Row>
            )}
          </div>
          <p className="mt-3 text-center text-xs text-muted">ver {__APP_VERSION__}</p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
