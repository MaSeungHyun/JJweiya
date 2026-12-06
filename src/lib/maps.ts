let loading: Promise<void> | null = null

// 구글 지도 JS API 를 한 번만 불러온다. 키는 .env.local 의 VITE_GOOGLE_MAPS_API_KEY.
export function loadMaps(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
    if (!key) return reject(new Error('VITE_GOOGLE_MAPS_API_KEY 가 없어요.'))
    const script = document.createElement('script')
    // 구글이 초기화를 끝내면 callback 을 부른다. (onload 시점에는 importLibrary 가 아직 없을 수 있다)
    ;(window as unknown as Record<string, () => void>).__mapsReady = () => resolve()
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&language=ko&region=JP&callback=__mapsReady`
    script.async = true
    script.onerror = () => reject(new Error('지도 스크립트를 불러오지 못했어요.'))
    document.head.append(script)
  })
  return loading
}
