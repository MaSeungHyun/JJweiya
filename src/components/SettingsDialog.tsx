import { useState } from 'react'
import type { Place } from '../data'
import { isOwner } from '../lib/owner'
import { useIsDark, useSettingsStore } from '../stores/useSettingsStore'
import { countDefaultPhotos, migrateDefaultPhotos } from '../lib/trip'
import { PasswordDialog } from './PasswordDialog'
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

export function SettingsDialog({
  onClose,
  tripId,
  places,
  canMigrate,
}: {
  onClose: () => void
  tripId: string
  places: Place[]
  canMigrate: boolean
}) {
  const dark = useIsDark()
  const animate = useSettingsStore((s) => s.animate)
  const debug = useSettingsStore((s) => s.debug)
  const update = useSettingsStore((s) => s.set)
  const pending = countDefaultPhotos(places)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [askPassword, setAskPassword] = useState(false)

  async function migrate() {
    setMessage(null)
    try {
      await migrateDefaultPhotos(tripId, places, (done, total) => setProgress({ done, total }))
      setMessage('모두 옮겼어요.')
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '옮기지 못했어요. 다시 눌러 이어서 옮길 수 있어요.')
    } finally {
      setProgress(null)
    }
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <div className="px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <DialogTitle className="text-lg font-bold">설정</DialogTitle>
          <DialogDescription className="sr-only">화면 테마와 지도 이동 애니메이션을 설정합니다.</DialogDescription>
          <div className="mt-2 divide-y divide-line">
            <Row title="다크 모드" desc="이 기기에서만 적용돼요.">
              <Switch label="다크 모드" checked={dark} onChange={(v) => update({ theme: v ? 'dark' : 'light' })} />
            </Row>
            <Row title="지도 이동 애니메이션" desc="끄면 지도가 날아가지 않고 바로 이동해요.">
              <Switch label="지도 이동 애니메이션" checked={animate} onChange={(v) => update({ animate: v })} />
            </Row>
            <Row title="화면 진단 (임시)" desc="화면 크기와 safe area 값을 화면에 보여 줘요.">
              <Switch label="화면 진단" checked={debug} onChange={(v) => update({ debug: v })} />
            </Row>
            {canMigrate && pending > 0 && (
              <Row title="기본 사진 옮기기" desc={`저장소의 기본 사진 ${pending}장을 Firebase로 옮겨 앱에서 완전히 관리해요. 원본 파일은 그대로 둬요.`}>
                <button
                  disabled={progress !== null}
                  onClick={() => (isOwner() ? migrate() : setAskPassword(true))}
                  className="shrink-0 rounded-full bg-brand px-3.5 py-2 text-xs font-semibold text-white active:scale-95 disabled:opacity-60"
                >
                  {progress ? `${progress.done}/${progress.total}` : '옮기기'}
                </button>
              </Row>
            )}
          </div>
          {message && <p className="mt-2 rounded-xl bg-card p-3 text-sm text-muted ring-1 ring-line">{message}</p>}
        </div>
        {askPassword && (
          <PasswordDialog
            onClose={() => setAskPassword(false)}
            onSuccess={() => {
              setAskPassword(false)
              migrate()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
