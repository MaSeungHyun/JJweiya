import { useIsDark, useSettingsStore } from '../stores/useSettingsStore'
import { isStandalone } from '../lib/install'
import { cn } from '../lib/utils'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'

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

export function SettingsDialog({ onClose, onInstall }: { onClose: () => void; onInstall: () => void }) {
  const dark = useIsDark()
  const animate = useSettingsStore((s) => s.animate)
  const update = useSettingsStore((s) => s.set)
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <div className="px-5 pt-5 pb-[1.25rem]">
          <DialogTitle className="text-lg font-bold">설정</DialogTitle>
          <DialogDescription className="sr-only">화면 테마와 지도 이동 애니메이션을 설정합니다.</DialogDescription>
          <div className="mt-2 divide-y divide-line">
            <Row title="다크 모드" desc="이 기기에서만 적용돼요.">
              <Switch label="다크 모드" checked={dark} onChange={(v) => update({ theme: v ? 'dark' : 'light' })} />
            </Row>
            <Row title="지도 이동 애니메이션" desc="끄면 지도가 날아가지 않고 바로 이동해요.">
              <Switch label="지도 이동 애니메이션" checked={animate} onChange={(v) => update({ animate: v })} />
            </Row>
            {!isStandalone() && (
              <Row title="홈 화면에 추가" desc="앱처럼 주소창 없이 바로 열 수 있어요.">
                <button
                  onClick={onInstall}
                  className="shrink-0 rounded-full bg-brand px-3.5 py-2 text-xs font-semibold text-white active:scale-95"
                >
                  추가하기
                </button>
              </Row>
            )}
          </div>
          <p className="mt-3 text-center text-xs text-muted">ver {__APP_VERSION__}</p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
