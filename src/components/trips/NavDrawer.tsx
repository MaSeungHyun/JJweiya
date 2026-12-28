import { useEffect } from 'react'
import { cn } from '../../lib/utils'
import { BrandMark } from '../BrandMark'
import { Icon, type IconName } from '../Icon'
import { Badge } from '../ui/badge'

export type NavCategory = 'trips' | 'friends' | 'share' | 'store' | 'popular'

export const NAV_CATEGORY_META: Record<NavCategory, { label: string; icon: IconName }> = {
  trips: { label: '내 여행', icon: 'map' },
  friends: { label: '내 친구', icon: 'users' },
  share: { label: '일정 공유', icon: 'share' },
  store: { label: '일정 구매', icon: 'shopping-bag' },
  popular: { label: '인기 일정', icon: 'flame' },
}

const groups: { title: string; items: NavCategory[] }[] = [
  { title: '내 공간', items: ['trips', 'friends'] },
  { title: '둘러보기', items: ['share', 'store', 'popular'] },
]

type Props = {
  open: boolean
  active: NavCategory
  onSelect: (category: NavCategory) => void
  onClose: () => void
}

// 왼쪽에서 밀려 나오는 카테고리 메뉴. 앱 화면(main) 안에서만 그려지도록 absolute 로 둔다.
export function NavDrawer({ open, active, onSelect, onClose }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <div
      className={cn('absolute inset-0 z-40', open ? 'pointer-events-auto' : 'pointer-events-none')}
      aria-hidden={!open}
      inert={!open}
    >
      <button
        type="button"
        aria-label="메뉴 닫기"
        tabIndex={-1}
        onClick={onClose}
        className={cn(
          'absolute inset-0 bg-foreground/40 backdrop-blur-xs transition-opacity duration-300',
          open ? 'opacity-100' : 'opacity-0',
        )}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="메뉴"
        className={cn(
          'absolute inset-y-0 left-0 flex w-4/5 max-w-xs flex-col bg-background shadow-2xl transition-transform duration-300 ease-out',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center gap-2 border-b border-line px-4 pt-[max(0.9rem,var(--safe-area-top))] pb-3 min-[820px]:pt-12">
          <BrandMark className="size-7 rounded-lg" />
          <p className="min-w-0 flex-1 truncate text-lg font-extrabold tracking-tight text-foreground">JJweiya</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="메뉴 닫기"
            className="flex size-9 items-center justify-center rounded-full text-muted active:bg-card"
          >
            <Icon name="x" />
          </button>
        </div>

        <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-4 pb-[max(1rem,var(--safe-area-bottom))]">
          {groups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 pb-1 text-xs font-semibold text-muted">{group.title}</p>
              {group.items.map((id) => {
                const meta = NAV_CATEGORY_META[id]
                const selected = active === id
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={selected ? 'page' : undefined}
                    onClick={() => {
                      onSelect(id)
                      onClose()
                    }}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition',
                      selected ? 'bg-brand-soft text-brand' : 'text-foreground active:bg-card',
                    )}
                  >
                    <Icon name={meta.icon} />
                    <span className="min-w-0 flex-1 truncate">{meta.label}</span>
                    {id !== 'trips' && <Badge>준비 중</Badge>}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>
      </aside>
    </div>
  )
}
