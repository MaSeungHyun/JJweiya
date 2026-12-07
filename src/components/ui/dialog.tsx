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
      <DialogPrimitive.Overlay className="absolute inset-0 z-[60] bg-black/50" />
      <DialogPrimitive.Content
        className={cn(
          // 시트 배경은 화면 맨 아래까지 깔고(툴바·홈 인디케이터 뒤가 비치지 않게), 내용만 가려지지 않는 위치까지 올린다.
          // 아래 여백 = 툴바·키보드에 가린 높이(--obscured-bottom)와 홈 인디케이터(--safe-area-bottom) 중 큰 값.
          'absolute inset-x-0 bottom-0 z-[61] mx-auto flex max-h-[min(calc(88%+var(--obscured-bottom)),calc(100%-0.5rem))] max-w-md flex-col overflow-hidden rounded-t-[1.75rem] bg-background pb-[max(var(--safe-area-bottom),var(--obscured-bottom))] shadow-2xl outline-none',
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
