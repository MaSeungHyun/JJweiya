import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils'

export type BadgeVariant = 'default' | 'brand' | 'solid' | 'dark'

const variantClass: Record<BadgeVariant, string> = {
  default: 'bg-card text-muted ring-1 ring-line',
  brand: 'bg-brand-soft text-brand ring-1 ring-brand/30',
  solid: 'bg-brand text-white',
  dark: 'bg-foreground text-background',
}

export function Badge({
  variant = 'default',
  className,
  ...props
}: ComponentProps<'span'> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        variantClass[variant],
        className,
      )}
      {...props}
    />
  )
}
