type Point = { lat: number; lng: number }

// 두 지점 사이의 직선 거리(km)
export function distanceKm(a: Point, b: Point) {
  const rad = (d: number) => (d * Math.PI) / 180
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

export function formatKm(km: number) {
  return km < 10 ? `${km.toFixed(1)}km` : `${Math.round(km)}km`
}
