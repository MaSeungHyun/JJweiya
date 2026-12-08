// 장소별 추천 구도 참고 사진. 키는 seed.ts 의 장소 id. 파일은 public/photos/<id>/01.jpg, 02.jpg … 로 둔다.
// 앱에서 지운 사진은 장소 문서의 hiddenPhotos 로 가려지고, 앱에서 올린 사진은 userPhotos 로 붙는다.
/** src 는 큰 사진, thumb 는 갤러리 칸·목록용 작은 사진(있으면). */
export type Photo = { src: string; thumb?: string }

// 이 기기에서 방금 올린 사진은 서버에서 다시 받지 않고, 올리기 전에 만든 로컬 사진(blob URL)으로 바로 보여 준다.
const localUrls = new Map<string, string>()
export function rememberLocal(remote: string, local: string) {
  localUrls.set(remote, local)
}
/** 화면에 그릴 주소: 이 기기에서 방금 올린 사진이면 로컬 사진, 기본 사진이면 WebP, 그 밖에는 그대로. */
export const displaySrc = (src: string) => localUrls.get(src) ?? webpOf(src)

type PhotoPlace = {
  id: string
  image?: string
  hiddenPhotos?: string[]
  userPhotos?: { src: string; thumb?: string }[]
  photoOrder?: string[]
}

/** 장소의 추천 구도 사진(가린 기본 사진 제외 + 앱에서 올린 사진)을 photoOrder 순서대로. */
export function orderedPhotos(place: PhotoPlace): Photo[] {
  const hidden = new Set(place.hiddenPhotos ?? [])
  const base = (photos[place.id] ?? []).filter((ph) => !hidden.has(ph.src))
  const mine = (place.userPhotos ?? []).map((u) => ({ src: u.src, thumb: u.thumb }))
  const all = [...base, ...mine]
  const order = place.photoOrder
  if (!order?.length) return all
  const rank = new Map(order.map((src, i) => [src, i]))
  return all
    .map((ph, i) => ({ ph, i }))
    .sort((a, b) => (rank.get(a.ph.src) ?? order.length + a.i) - (rank.get(b.ph.src) ?? order.length + b.i))
    .map(({ ph }) => ph)
}

/** 갤러리 칸에 그릴 작은 사진 주소 */
export const tileSrc = (ph: Photo) => displaySrc(ph.thumb ?? ph.src)

// src 는 기록용 .jpg 주소(화면에는 webpOf 로 바꿔 그린다). thumb 는 갤러리 칸·상세 위 큰 사진의 임시 그림으로 쓰는 작은 WebP(사진마다 하나).
const p = (id: string, count: number): Photo[] =>
  Array.from({ length: count }, (_, i) => {
    const n = String(i + 1).padStart(2, '0')
    return { src: `/photos/${id}/${n}.jpg`, thumb: `/photos-webp/${id}/${n}-thumb.webp` }
  })

/** 목록용 작은 썸네일 (scripts/make-webp.mjs 가 장소마다 첫 사진으로 만든다) */
export const thumbOf = (id: string) => (photos[id]?.length ? `/photos-webp/${id}/thumb.webp` : undefined)

/**
 * 목록 줄에 쓸 썸네일: 추천 구도 순서의 첫 사진. 기본 사진 첫 장이면 미리 만든 thumb.webp, 앱에서 올린 사진이면 그 작은 사진.
 * 사진이 하나도 없으면 장소의 image 다.
 */
export function listThumbOf(place: PhotoPlace) {
  const first = orderedPhotos(place)[0]
  if (first) return first.src === photos[place.id]?.[0]?.src ? thumbOf(place.id) : tileSrc(first)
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
