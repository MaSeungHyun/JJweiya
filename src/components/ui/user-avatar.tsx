import type { AuthProviderKind } from '../../lib/auth'
import { cn } from '../../lib/utils'
import { Icon } from '../Icon'

export function inferAuthProvider(uid: string, provider?: AuthProviderKind | null): AuthProviderKind {
  if (provider) return provider
  return uid.startsWith('kakao:') ? 'kakao' : 'google'
}

function KakaoBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-2.5 fill-current" aria-hidden>
      <path d="M12 3C6.48 3 2 6.58 2 11c0 2.84 1.87 5.33 4.68 6.74-.15.56-.97 3.63-1 3.86 0 .12.04.24.13.31.09.07.21.08.32.03.42-.06 3.92-2.58 4.54-3.02.43.06.88.08 1.33.08 5.52 0 10-3.58 10-8s-4.48-8-10-8z" />
    </svg>
  )
}

function GoogleBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-2.5" aria-hidden>
      <path
        className="fill-google-blue"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        className="fill-google-green"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        className="fill-google-yellow"
        d="M5.27 14.29A7.12 7.12 0 0 1 4.9 12c0-.79.14-1.56.37-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
      />
      <path
        className="fill-google-red"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  )
}

type UserAvatarProps = {
  photoURL?: string | null
  name?: string
  provider?: AuthProviderKind | null
  size?: 'sm' | 'md'
  surface?: 'background' | 'card'
  className?: string
}

export function UserAvatar({
  photoURL,
  name = '',
  provider = null,
  size = 'sm',
  surface = 'card',
  className,
}: UserAvatarProps) {
  const boxSize = size === 'md' ? 'size-10' : 'size-9'
  const iconSize = size === 'md' ? 'size-5' : 'size-4'
  const badgeRing = surface === 'background' ? 'ring-background' : 'ring-card'

  return (
    <span className={cn('relative inline-flex shrink-0', boxSize, className)}>
      {photoURL ? (
        <img
          src={photoURL}
          alt={name}
          className="size-full rounded-full object-cover ring-1 ring-line"
        />
      ) : (
        <span className="flex size-full items-center justify-center rounded-full bg-brand-soft text-brand ring-1 ring-line">
          <Icon name="user" className={iconSize} />
        </span>
      )}
      {provider && (
        <span
          title={provider === 'kakao' ? '카카오 로그인' : 'Google 로그인'}
          aria-label={provider === 'kakao' ? '카카오 계정' : 'Google 계정'}
          className={cn(
            'absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full ring-2 shadow-xs',
            badgeRing,
            provider === 'kakao' ? 'bg-kakao text-kakao-foreground' : 'bg-google border border-google-line',
          )}
        >
          {provider === 'kakao' ? <KakaoBadgeIcon /> : <GoogleBadgeIcon />}
        </span>
      )}
    </span>
  )
}
