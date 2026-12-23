import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dark' | 'kakao' | 'google'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm'

const variantClass: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white shadow-sm active:scale-[0.98]',
  secondary: 'bg-card text-foreground ring-1 ring-line active:scale-[0.98]',
  outline: 'bg-background text-foreground ring-1 ring-line active:bg-card active:scale-[0.98]',
  ghost: 'text-foreground active:bg-card',
  danger: 'bg-brand-soft text-brand ring-1 ring-brand/30 active:scale-[0.98]',
  dark: 'bg-foreground text-background shadow-sm active:scale-[0.98]',
  kakao: 'bg-kakao text-kakao-foreground shadow-sm active:scale-[0.98]',
  google: 'bg-google text-google-foreground ring-1 ring-google-line shadow-sm active:scale-[0.98]',
}

const sizeClass: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-xs font-semibold',
  md: 'h-10 gap-2 px-4 text-sm font-semibold',
  lg: 'h-12 gap-2.5 px-5 text-sm font-bold',
  icon: 'size-10 p-0',
  'icon-sm': 'size-8 p-0',
}

export type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  shape?: 'pill' | 'rounded'
}

export function Button({
  variant = 'primary',
  size = 'md',
  shape = 'pill',
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center transition outline-none disabled:pointer-events-none disabled:opacity-50',
        shape === 'pill' ? 'rounded-full' : 'rounded-xl',
        variantClass[variant],
        sizeClass[size],
        className,
      )}
      {...props}
    />
  )
}
