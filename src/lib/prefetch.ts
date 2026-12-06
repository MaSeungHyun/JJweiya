const done = new Set<string>()

/**
 * 사진을 브라우저가 한가할 때 하나씩 미리 받아 둔다. 같은 주소는 한 번만 받고,
 * 받아 둔 사진은 상세 화면에서 같은 주소로 열면 캐시에서 바로 뜬다.
 */
export function prefetchImages(urls: string[]) {
  const queue = urls.filter((u) => !done.has(u))
  if (!queue.length) return () => {}
  let cancelled = false
  const idle: (cb: () => void) => void =
    'requestIdleCallback' in window ? (cb) => window.requestIdleCallback(cb) : (cb) => setTimeout(cb, 300)

  const next = () => {
    if (cancelled) return
    const url = queue.shift()
    if (!url) return
    if (done.has(url)) return idle(next)
    done.add(url)
    const img = new Image()
    img.decoding = 'async'
    img.onload = img.onerror = () => idle(next)
    img.src = url
  }
  idle(next)
  return () => {
    cancelled = true
  }
}
