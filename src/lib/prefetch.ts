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

// 디코딩까지 끝낸 사진을 붙잡아 둔다. 아이폰(사파리·설치한 앱)은 화면에 없는 사진의 디코딩 결과를 금방 버려서,
// 캐시에 있어도 새 <img> 를 붙일 때 다시 디코딩하느라 늦게 뜰 수 있다. 여기 남은 Image 객체는 떼어 내지 않는다.
const decodedImages = new Map<string, HTMLImageElement>()
const decodingJobs = new Map<string, Promise<boolean>>()
// 붙잡아 두는 사진 수 상한. 한 장(약 1000x1280)을 디코딩하면 5MB 정도라, 너무 많이 두면 아이폰에서 메모리가 모자란다.
const MAX_DECODED = 8

function retain(url: string, img: HTMLImageElement) {
  decodedImages.delete(url)
  decodedImages.set(url, img)
  while (decodedImages.size > MAX_DECODED) {
    const oldest = decodedImages.keys().next().value
    if (oldest === undefined) break
    decodedImages.delete(oldest)
  }
}

/** 이 주소의 사진이 디코딩까지 끝나 붙잡혀 있는지(렌더 중에도 부를 수 있게 아무것도 바꾸지 않는다). */
function isDecoded(url?: string) {
  if (!url) return false
  const img = decodedImages.get(url)
  return !!img && img.complete && img.naturalWidth > 0
}

/** 사진을 받아 img.decode() 로 디코딩까지 끝내고, 그 Image 객체를 계속 붙잡아 둔다. 같은 주소는 한 번만 한다. 성공하면 true. */
export function decodeImage(url: string): Promise<boolean> {
  if (!url) return Promise.resolve(false)
  if (isDecoded(url)) return Promise.resolve(true)
  const running = decodingJobs.get(url)
  if (running) return running
  const job = (async () => {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    let ok = false
    try {
      if (typeof img.decode === 'function') await img.decode()
      else if (!img.complete) await new Promise<void>((resolve) => (img.onload = img.onerror = () => resolve()))
      ok = img.naturalWidth > 0
      if (ok) retain(url, img)
    } catch {
      // 깨진 사진은 붙잡지 않는다
    } finally {
      decodingJobs.delete(url)
    }
    return ok
  })()
  decodingJobs.set(url, job)
  return job
}
