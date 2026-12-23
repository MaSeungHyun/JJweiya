export type PhotoSpot = {
  title: string
  tip: string
}

export type Station = { name: string; minutes: number }

/** 앱에서 올린 사진. src 는 긴 변 1600px, thumb 는 목록·갤러리 칸용 긴 변 400px(예전에 올린 사진은 없을 수 있다). */
export type UserPhoto = { src: string; path: string; at: number; thumb?: string; thumbPath?: string }

export type Place = {
  id: string
  name: string
  /** 식당이면 'food'. 지도 핀이 빨간 테두리/흰 바탕으로 달라진다. 기본은 관광지. */
  kind?: 'spot' | 'food'
  area?: string
  /** 있으면 상세에 주소로 보여준다. 없으면 이름으로 지도 검색만 한다. */
  address?: string
  /** 지도 위치. scripts/geocode.py 가 채운다. */
  lat: number
  lng: number
  /** 지도 검색어를 직접 지정하고 싶을 때 (기본은 이름 + 지역). */
  query?: string
  /** 구글 Place ID. 있으면 지도 링크가 정확히 그 장소를 가리킨다. */
  placeId?: string
  /** 구글 별점(1~5)과 평가 수. 장소를 넣을 때와 앱이 주기적으로 채운다. */
  rating?: number
  ratingCount?: number
  /** 별점을 마지막으로 확인한 시각(ms). 별점이 없는 곳도 다시 묻지 않게 적어 둔다. */
  ratingAt?: number
  /** 가까운 역(도보 시간 포함) */
  stations?: Station[]
  /** 도착 예정 시간 (예: "09:30") */
  time?: string
  note?: string
  /** 상세의 "내리는 역" 아래 메모. 앱에서 직접 적는다. */
  memo?: string
  /** 이동 방법(직접 입력). 카드 사이와 상세의 "가는 길"에 보인다. 예: { label: 'JR 야마노테선', platform: '4번 승강장', minutes: 15 } */
  transit?: { label: string; platform?: string; minutes?: number }
  /** 상단 3분의 1에 깔리는 사진. 없으면 그라데이션 자리표시자를 보여준다. */
  image?: string
  /** 앱에서 올린 사진(Firebase Storage). */
  userPhotos?: UserPhoto[]
  /** 추천 구도 사진 순서(사진 src 목록). 꾹 눌러 끌어서 바꾼다. 없는 사진은 원래 순서대로 뒤에 붙는다. */
  photoOrder?: string[]
  /** 앱에서 지운(가린) 기본 사진의 주소 */
  hiddenPhotos?: string[]
  /** 있으면 상세 화면에 "찍을 사진" 섹션이 나온다. */
  photoSpots?: PhotoSpot[]
}

export type Day = {
  day: number
  title: string
  places: Place[]
}

export function mapUrl(place: Place, country = '일본') {
  const id = place.placeId ? `&query_place_id=${encodeURIComponent(place.placeId)}` : ''
  return `https://www.google.com/maps/search/?api=1&query=${searchQuery(place, country)}${id}`
}

function searchQuery(place: Place, country: string) {
  return encodeURIComponent(
    place.query ?? [place.name, place.address ?? place.area, country].filter(Boolean).join(' '),
  )
}

// 구글 지도의 대중교통 길찾기. 일본 전철 경로는 API 로는 못 받아서 지도 앱으로 연결한다.
export function directionsUrl(from: Place, to: Place) {
  const o = `${from.lat},${from.lng}`
  const d = `${to.lat},${to.lng}`
  return `https://www.google.com/maps/dir/?api=1&origin=${o}&destination=${d}&travelmode=transit`
}

// 현재 위치(origin)에서 장소까지 구글 지도 대중교통 길찾기
export function directionsFromUrl(origin: { lat: number; lng: number }, to: Place) {
  return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${to.lat},${to.lng}&travelmode=transit`
}
