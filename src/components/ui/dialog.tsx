import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useContext, type ComponentProps } from 'react'
import { FrameContext } from '../../frameContext'
import { cn } from '../../lib/utils'
import { Icon } from '../Icon'

// shadcn/ui 방식: Radix Dialog 를 감싼 아래에서 올라오는 시트.
// 폰 프레임 안에 뜨도록 Portal 의 container 를 프레임으로 지정한다.
export const Dialog = DialogPrimitive.Root
export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description

export function DialogContent({ className, children, ...props }: ComponentProps<typeof DialogPrimitive.Content>) {
  const frame = useContext(FrameContext)
  return (
    <DialogPrimitive.Portal container={frame}>
      <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/50" />
      <DialogPrimitive.Content
        className={cn(
          'fixed inset-x-0 bottom-0 z-[61] mx-auto flex max-h-[88%] max-w-md flex-col rounded-t-[1.75rem] bg-background shadow-2xl outline-none',
          className,
        )}
        style={{ animation: 'slide-up 240ms ease-out both' }}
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
