import { useState } from 'react'
import {
  buildInviteUrl,
  createTripInvite,
  revokeTripInvite,
  useTripInvites,
  type InviteRole,
} from '../../lib/invites'
import { db } from '../../lib/firebase'
import { removeMember, updateMemberRole, type TripDoc } from '../../lib/trips'
import { cn } from '../../lib/utils'
import { Icon } from '../Icon'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog'

type Props = {
  trip: TripDoc
  onClose: () => void
  onToast?: (msg: string) => void
}

export function ShareTripDialog({ trip, onClose, onToast }: Props) {
  const [role, setRole] = useState<InviteRole>('viewer')
  const [busy, setBusy] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { invites, loading } = useTripInvites(trip.id, trip.ownerId, Boolean(db))

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      onToast?.('초대 링크를 복사했어요.')
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000)
    } catch {
      setError('클립보드에 복사하지 못했어요. 링크를 직접 복사해 주세요.')
    }
  }

  async function handleCreateInvite() {
    if (!db) return setError('Firebase 설정 후 초대 링크를 만들 수 있어요.')
    setBusy(true)
    setError(null)
    try {
      const { invite, url } = await createTripInvite(trip, role)
      await copy(url, invite.token)
    } catch (e) {
      setError(e instanceof Error ? e.message : '초대 링크를 만들지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  const memberEntries = Object.entries(trip.members ?? {}).sort(([, a], [, b]) => {
    if (a.role === 'owner') return -1
    if (b.role === 'owner') return 1
    return (a.joinedAt ?? 0) - (b.joinedAt ?? 0)
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <div className="px-5 pt-5 pb-3">
          <DialogTitle className="text-lg font-bold">여행 공유</DialogTitle>
          <DialogDescription className="mt-1 text-xs text-muted">
            <span className="font-semibold text-foreground">{trip.title}</span> 일정에 초대할 링크를 만들어 보세요.
          </DialogDescription>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-5">
          {!db ? (
            <Card className="p-4 text-center text-xs leading-relaxed text-muted">
              로컬 체험 모드에서는 초대 링크 공유를 사용할 수 없어요.
              <br />
              Firebase 설정 후 이용해 주세요.
            </Card>
          ) : (
            <section className="space-y-3">
              <p className="text-xs font-semibold text-muted">새 초대 링크 권한</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: 'viewer', label: '보기 전용', desc: '일정과 지도를 볼 수 있어요' },
                    { value: 'editor', label: '함께 편집', desc: '장소 추가·수정·삭제 가능' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRole(opt.value)}
                    className={cn(
                      'rounded-2xl p-3 text-left ring-1 transition',
                      role === opt.value ? 'bg-brand-soft ring-brand/40' : 'bg-card ring-line',
                    )}
                  >
                    <span className={cn('block text-sm font-bold', role === opt.value ? 'text-brand' : 'text-foreground')}>
                      {opt.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">{opt.desc}</span>
                  </button>
                ))}
              </div>

              <Button disabled={busy} onClick={handleCreateInvite} className="w-full">
                <Icon name="link" className="size-4" />
                {busy ? '링크 생성 중…' : '초대 링크 만들기 및 복사'}
              </Button>

              {error && <p className="rounded-xl bg-brand-soft px-3 py-2 text-xs text-brand">{error}</p>}
            </section>
          )}

          {db && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-muted">활성 초대 링크</p>
                <span className="text-xs text-muted">{invites.length}개</span>
              </div>
              {loading ? (
                <p className="py-2 text-xs text-muted">불러오는 중…</p>
              ) : invites.length === 0 ? (
                <p className="rounded-2xl bg-card px-4 py-3 text-center text-xs text-muted ring-1 ring-line">
                  아직 만든 초대 링크가 없어요.
                </p>
              ) : (
                <ul className="space-y-2">
                  {invites.map((inv) => {
                    const url = buildInviteUrl(inv.token)
                    const copied = copiedKey === inv.token
                    return (
                      <li key={inv.token} className="flex items-center gap-2 rounded-2xl bg-card p-3 ring-1 ring-line">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <Badge variant={inv.role === 'editor' ? 'brand' : 'default'}>
                              {inv.role === 'editor' ? '함께 편집' : '보기 전용'}
                            </Badge>
                            <span className="text-xs text-muted">
                              {new Date(inv.createdAt).toLocaleDateString('ko-KR')}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs text-muted">{url}</p>
                        </div>
                        <Button variant="outline" size="sm" onClick={() => copy(url, inv.token)}>
                          <Icon name={copied ? 'check' : 'copy'} className="size-3.5" />
                          {copied ? '복사됨' : '복사'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="초대 링크 삭제"
                          onClick={() => revokeTripInvite(inv.token)}
                          className="text-muted"
                        >
                          <Icon name="trash" className="size-4" />
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )}

          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-muted">함께하는 멤버</p>
              <span className="text-xs text-muted">{memberEntries.length}명</span>
            </div>
            <ul className="space-y-2">
              {memberEntries.map(([uid, m]) => {
                const isOwnerRow = uid === trip.ownerId || m.role === 'owner'
                return (
                  <li key={uid} className="flex items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-line">
                    {m.photoURL ? (
                      <img src={m.photoURL} alt="" className="size-9 shrink-0 rounded-full object-cover ring-1 ring-line" />
                    ) : (
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                        <Icon name="user" className="size-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{m.displayName || '여행자'}</p>
                      {m.email && <p className="truncate text-xs text-muted">{m.email}</p>}
                    </div>
                    {isOwnerRow ? (
                      <Badge variant="solid">소유자</Badge>
                    ) : (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateMemberRole(trip.id, uid, m.role === 'editor' ? 'viewer' : 'editor')
                          }
                          className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-foreground ring-1 ring-line active:scale-95"
                        >
                          {m.role === 'editor' ? '편집 → 보기' : '보기 → 편집'}
                        </button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="멤버 내보내기"
                          onClick={() => removeMember(trip.id, uid)}
                          className="text-brand"
                        >
                          <Icon name="x" className="size-4" />
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
