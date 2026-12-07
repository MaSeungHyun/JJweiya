type Point = { lat: number; lng: number }
export type Camera = { center: Point; zoom: number }
export type Size = { w: number; h: number }
export type Pad = { top: number; bottom: number; left: number; right: number }

const TILE = 256
// 웹 메르카토르: 경위도를 0~1 의 "세계 좌표"로 바꾼다.
const worldX = (lng: number) => (lng + 180) / 360
const worldY = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180)
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)
}
const lngOf = (x: number) => x * 360 - 180
const latOf = (y: number) => {
  const n = Math.PI - 2 * Math.PI * y
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

// 보이는 영역(패딩을 뺀 부분)의 한가운데에 (cx, cy) 가 오도록 지도 중심을 옮긴다.
function centered(cx: number, cy: number, zoom: number, size: Size, pad: Pad): Camera {
  const px = TILE * 2 ** zoom
  const dx = (size.w / 2 - (pad.left + size.w - pad.right) / 2) / px
  const dy = (size.h / 2 - (pad.top + size.h - pad.bottom) / 2) / px
  return { center: { lat: latOf(cy + dy), lng: lngOf(cx + dx) }, zoom }
}

/** 한 점을 보이는 영역 가운데에 놓는 카메라 */
export function cameraForPoint(p: Point, zoom: number, size: Size, pad: Pad): Camera {
  return centered(worldX(p.lng), worldY(p.lat), zoom, size, pad)
}

/** 모든 점이 보이는 영역에 들어오는 카메라 (fitBounds 와 같은 결과를 직접 계산) */
export function cameraForBounds(points: Point[], size: Size, pad: Pad, maxZoom = 16): Camera {
  const xs = points.map((p) => worldX(p.lng))
  const ys = points.map((p) => worldY(p.lat))
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const zx = Math.log2((size.w - pad.left - pad.right) / (TILE * (maxX - minX || 1e-9)))
  const zy = Math.log2((size.h - pad.top - pad.bottom) / (TILE * (maxY - minY || 1e-9)))
  const zoom = Math.max(3, Math.min(zx, zy, maxZoom))
  return centered((minX + maxX) / 2, (minY + maxY) / 2, zoom, size, pad)
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
let frame = 0
/** 날아가는 중이면 그 목적지 줌. 날아가는 도중 getZoom() 은 곡선 때문에 중간값이라, 다음 목적지를 정할 때 이 값을 쓴다. */
let flyingZoom: number | null = null

export function stopFly() {
  cancelAnimationFrame(frame)
  flyingZoom = null
}

/** 다음 이동의 기준 줌: 날아가는 중이면 그 목적지 줌, 아니면 지금 줌 */
export function settledZoom(map: google.maps.Map) {
  return flyingZoom ?? map.getZoom()
}

/**
 * 카메라를 부드럽게 옮긴다. 멀리 갈수록 중간에 살짝 줌아웃했다가 내려앉는다.
 * 움직임 줄이기 설정이 켜져 있으면 바로 이동한다.
 */
export function flyTo(map: google.maps.Map, to: Camera, size: Size) {
  stopFly()
  const c = map.getCenter()
  const z0 = map.getZoom() ?? to.zoom
  if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    map.moveCamera(to)
    return
  }
  const [x0, y0] = [worldX(c.lng()), worldY(c.lat())]
  const [x1, y1] = [worldX(to.center.lng), worldY(to.center.lat)]
  const dist = Math.hypot(x1 - x0, y1 - y0) * TILE * 2 ** Math.min(z0, to.zoom) // 화면 픽셀 기준 이동 거리
  const arc = Math.min(3, Math.max(0, Math.log2(dist / Math.min(size.w, size.h)))) * 0.6
  const duration = Math.min(1500, 600 + 140 * Math.log2(1 + dist / 200))
  const start = performance.now()
  flyingZoom = to.zoom

  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration)
    const e = ease(t)
    map.moveCamera({
      center: { lat: latOf(y0 + (y1 - y0) * e), lng: lngOf(x0 + (x1 - x0) * e) },
      zoom: z0 + (to.zoom - z0) * e - arc * Math.sin(Math.PI * t),
    })
    if (t < 1) frame = requestAnimationFrame(step)
    else flyingZoom = null
  }
  frame = requestAnimationFrame(step)
}
