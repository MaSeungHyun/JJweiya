import { useCallback, useEffect, useRef, useState } from 'react'

export type Point = { lat: number; lng: number }
type State =
  | { status: 'idle' | 'loading'; pos: Point | null; at: number | null }
  | { status: 'ready'; pos: Point; at: number }
  | { status: 'error'; pos: Point | null; at: number | null; message: string }

/**
 * 내 위치. active 가 처음 true 가 될 때 한 번 받고, refresh() 로 다시 받는다(계속 따라가지는 않는다).
 * 위치 권한을 처음 물어보는 건 브라우저가 한다.
 */
export function useMyLocation(active: boolean) {
  const [state, setState] = useState<State>({ status: 'idle', pos: null, at: null })
  const asked = useRef(false)

  const refresh = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState((s) => ({ status: 'error', pos: s.pos, at: s.at, message: '이 기기에서는 위치를 알 수 없어요.' }))
      return
    }
    setState((s) => ({ ...s, status: 'loading' }) as State)
    navigator.geolocation.getCurrentPosition(
      (p) => setState({ status: 'ready', pos: { lat: p.coords.latitude, lng: p.coords.longitude }, at: Date.now() }),
      (e) =>
        setState((s) => ({
          status: 'error',
          pos: s.pos,
          at: s.at,
          message: e.code === e.PERMISSION_DENIED ? '위치 권한을 허용해 주세요.' : '위치를 가져오지 못했어요.',
        })),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    )
  }, [])

  useEffect(() => {
    if (!active || asked.current) return
    asked.current = true
    refresh()
  }, [active, refresh])

  return { ...state, refresh }
}
