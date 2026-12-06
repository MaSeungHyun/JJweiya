const done = new Set<string>()
const inflight = new Set<string>()

function load(url: string) {
  return new Promise<void>((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = img.onerror = () => resolve()
    img.src = url
  })
}

/**
 * 사진을 여러 장 한꺼번에 미리 받아 둔다. 같은 주소는 한 번만 받고,
 * 받아 둔 사진은 상세 화면에서 같은 주소로 열면 캐시에서 바로 뜬다.
 * 지금 보는 날짜의 썸네일·대표 사진부터 넣고, 한 번에 최대 4장을 받는다.
 */
export function prefetchImages(urls: string[], concurrent = 4) {
  const queue = urls.filter((u) => u && !done.has(u) && !inflight.has(u))
  if (!queue.length) return () => {}
  let cancelled = false
  let active = 0
  let i = 0

  const run = () => {
    if (cancelled) return
    while (active < concurrent && i < queue.length) {
      const url = queue[i++]
      if (done.has(url) || inflight.has(url)) continue
      inflight.add(url)
      active++
      load(url).finally(() => {
        inflight.delete(url)
        done.add(url)
        active--
        run()
      })
    }
  }
  run()
  return () => {
    cancelled = true
  }
}
