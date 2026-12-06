import { updateSettings, useSettings } from '../lib/settings'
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

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { dark, moveCamera } = useSettings()
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <div className="px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <DialogTitle className="text-lg font-bold">설정</DialogTitle>
          <DialogDescription className="sr-only">화면 테마와 지도 카메라 이동을 설정합니다.</DialogDescription>
          <div className="mt-2 divide-y divide-line">
            <Row title="다크 모드" desc="이 기기에서만 적용돼요.">
              <Switch label="다크 모드" checked={dark} onChange={(v) => updateSettings({ theme: v ? 'dark' : 'light' })} />
            </Row>
            <Row title="지도 자동 이동" desc="장소를 고르거나 일차를 바꾸면 지도가 따라 움직여요.">
              <Switch label="지도 자동 이동" checked={moveCamera} onChange={(v) => updateSettings({ moveCamera: v })} />
            </Row>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
