// 장소별 추천 구도 참고 사진. 키는 seed.ts 의 장소 id. 파일은 public/photos/<id>/01.jpg, 02.jpg … 로 둔다.
// 앱에서 지운 사진은 장소 문서의 hiddenPhotos 로 가려지고, 앱에서 올린 사진은 userPhotos 로 붙는다.
export type Photo = { src: string }

const p = (id: string, count: number): Photo[] =>
  Array.from({ length: count }, (_, i) => ({ src: `/photos/${id}/${String(i + 1).padStart(2, '0')}.jpg` }))

/** 목록용 작은 썸네일 (scripts/optimize_photos.py 가 장소마다 첫 사진으로 만든다) */
export const thumbOf = (id: string) => (photos[id]?.length ? `/photos-webp/${id}/thumb.webp` : undefined)

/**
 * 목록 줄에 쓸 썸네일. 지우지 않은 기본 사진이 있으면 그 첫 장, 없으면 앱에서 올린 첫 사진, 그다음 장소의 image 다.
 * (기본 사진이 없는 장소나, 사진을 앱에서만 올린 장소도 썸네일이 나오게 한다.)
 */
export function listThumbOf(place: {
  id: string
  image?: string
  hiddenPhotos?: string[]
  userPhotos?: { src: string }[]
}) {
  const all = photos[place.id] ?? []
  const first = all.find((ph) => !place.hiddenPhotos?.includes(ph.src))
  if (first) return first === all[0] ? thumbOf(place.id) : webpOf(first.src)
  const mine = place.userPhotos?.[0]?.src
  if (mine) return mine
  return place.image ? heroOf(place.id, place.image) : undefined
}

/** 상세 대표 사진 주소. 목록 썸네일(thumb.webp)과 달리 첫 장의 WebP(또는 장소의 image)다. */
export function heroOf(id: string, image?: string) {
  if (image) return webpOf(image)
  const first = photos[id]?.[0]?.src
  return first ? webpOf(first) : undefined
}

/**
 * 화면에 그릴 때 쓰는 주소. 기본 사진은 같은 이름의 작은 WebP(public/photos-webp)로 바꾸고, 그 밖의 주소(앱에서 올린 사진)는 그대로 둔다.
 * Photo.src 와 hiddenPhotos 는 계속 .jpg 주소를 키로 쓰므로, 지운 사진 기록에는 영향이 없다.
 */
export const webpOf = (src: string) =>
  src.startsWith('/photos/') ? src.replace('/photos/', '/photos-webp/').replace(/\.jpg$/, '.webp') : src

export const photos: Record<string, Photo[]> = {
  'tokyo-tower': p('tokyo-tower', 16),
  fudanotsuji: p('fudanotsuji', 1),
  narita: p('narita', 1),
  tsujihan: p('tsujihan', 1),
  hie: p('hie', 3),
  'shibuya-sky': p('shibuya-sky', 3),
  ochanomizu: p('ochanomizu', 2),
  ueno: p('ueno', 3),
  asahi: p('asahi', 8),
  sensoji: p('sensoji', 8),
  'kamakura-kokomae': p('kamakura-kokomae', 13),
  roppongi: p('roppongi', 4),
  'tokyo-station': p('tokyo-station', 1),
}
