import { cn } from '../../lib/utils'
import { Icon } from '../Icon'

type Props = {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label?: string
  description?: string
  disabled?: boolean
  id?: string
  className?: string
}

export function Checkbox({ checked, onCheckedChange, label, description, disabled, id, className }: Props) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-2xl bg-card p-3.5 ring-1 transition select-none',
        checked ? 'bg-brand-soft ring-brand/40' : 'ring-line',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onCheckedChange(e.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden
        className={cn(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md ring-1 transition',
          checked ? 'bg-brand text-white ring-brand' : 'bg-background text-transparent ring-line',
        )}
      >
        <Icon name="check" strokeWidth={2.5} className="size-3.5" />
      </span>
      {(label || description) && (
        <span className="min-w-0 flex-1">
          {label && <span className="block text-sm font-semibold text-foreground">{label}</span>}
          {description && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{description}</span>}
        </span>
      )}
    </label>
  )
}
