import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useContext, useEffect, useState, type ComponentProps } from 'react'
import { FrameContext } from '../../frameContext'
import { cn } from '../../lib/utils'
import { Icon } from '../Icon'

// shadcn/ui 방식: Radix Dialog 를 감싼 아래에서 올라오는 시트.
// 폰 프레임 안에 뜨도록 Portal 의 container 를 프레임으로 지정한다.
export const Dialog = DialogPrimitive.Root
export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description

// 모바일에서 화면 키보드가 올라온 높이. 키보드는 고정(fixed) 요소를 밀어 올려 주지 않아서, 이만큼 직접 띄운다.
function useKeyboardInset() {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
  return inset
}

export function DialogContent({ className, children, ...props }: ComponentProps<typeof DialogPrimitive.Content>) {
  const frame = useContext(FrameContext)
  const keyboard = useKeyboardInset()
  return (
    <DialogPrimitive.Portal container={frame}>
      <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/50" />
      <DialogPrimitive.Content
        className={cn(
          'fixed inset-x-0 bottom-[env(safe-area-inset-bottom)] z-[61] mx-auto flex max-h-[88%] max-w-md flex-col rounded-t-[1.75rem] bg-background shadow-2xl outline-none standalone:bottom-0 standalone:pb-[env(safe-area-inset-bottom)]',
          className,
        )}
        style={{
          animation: 'slide-up 240ms ease-out both',
          ...(keyboard > 0 && { bottom: keyboard, maxHeight: `calc(100% - ${keyboard}px - 0.5rem)` }),
        }}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          aria-label="닫기"
          className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full text-muted active:bg-card"
        >
          <Icon name="x" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
