import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { cn } from '../../lib/utils'

/** 불러오는 동안 자리를 잡아 두는 깜빡이는 상자. 크기·모양은 실제 내용과 같게 className 으로 맞춘다. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return <div aria-hidden className={cn('animate-pulse rounded-xl bg-line/70', className)} {...props} />
}

/**
 * 이미지가 뜰 때까지 같은 자리에 스켈레톤을 깔아 두는 <img>.
 * 부모는 `relative` 에 크기가 정해져 있어야 한다(스켈레톤이 부모를 가득 채운다).
 */
export function SmartImage({
  className,
  onLoad,
  onError,
  placeholder,
  ...props
}: ComponentProps<'img'> & {
  /** 큰 사진이 올 때까지 대신 깔아 둘 작은 사진(이미 받아 둔 썸네일). 흐리게 보인다. */
  placeholder?: string
}) {
  const ref = useRef<HTMLImageElement>(null)
  const [loaded, setLoaded] = useState(false)

  // 캐시에서 바로 뜬 이미지는 load 이벤트를 놓칠 수 있다.
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setLoaded(true)
  }, [])

  return (
    <>
      {placeholder ? (
        <img src={placeholder} alt="" aria-hidden className={cn(className, 'absolute inset-0 scale-105 blur-md')} />
      ) : (
        !loaded && <Skeleton className="absolute inset-0 rounded-none" />
      )}
      <img
        ref={ref}
        {...props}
        onLoad={(e) => {
          setLoaded(true)
          onLoad?.(e)
        }}
        onError={(e) => {
          setLoaded(true) // 깨진 이미지에서 스켈레톤이 영원히 깜빡이지 않게
          onError?.(e)
        }}
        className={cn('relative transition-opacity duration-300', !loaded && 'opacity-0', className)}
      />
    </>
  )
}
