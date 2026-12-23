import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils'

const fieldClass =
  'w-full rounded-xl bg-card px-3.5 py-2.5 text-sm text-foreground ring-1 ring-line outline-none placeholder:text-muted focus:ring-2 focus:ring-brand disabled:opacity-50'

export function Label({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn('mb-1.5 block text-xs font-semibold text-muted', className)} {...props} />
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldClass, className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(fieldClass, 'resize-none', className)} {...props} />
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(fieldClass, className)} {...props} />
}
