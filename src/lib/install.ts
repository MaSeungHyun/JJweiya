import { useSyncExternalStore } from 'react'

// 홈 화면에 추가(앱 설치) 안내.
// - 안드로이드 크롬·PC 크롬/엣지: 브라우저가 beforeinstallprompt 를 주면, 버튼 하나로 설치 창을 바로 띄울 수 있다.
// - iOS: 코드로 설치를 띄우는 방법이 없다. 사파리 공유 메뉴의 "홈 화면에 추가"를 그림 없이 순서로 안내한다.
// - 카카오톡 같은 앱 안 브라우저에서는 홈 화면에 추가가 안 되므로, 기본 브라우저로 여는 길을 안내한다.

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

// 이 이벤트는 페이지가 뜨자마자 올 수 있어서, 모듈을 불러올 때 바로 받아 둔다.
if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // 브라우저 기본 안내 띠 대신 우리 안내를 쓴다
    deferred = e as InstallPromptEvent
    emit()
  })
  addEventListener('appinstalled', () => {
    deferred = null
    emit()
  })
}

/** 지금 버튼으로 설치 창을 띄울 수 있는지(안드로이드·PC 크롬 계열) */
export function useCanPrompt() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => deferred !== null,
  )
}


/** 설치 창을 띄운다. 설치했으면 true. */
export async function promptInstall() {
  const e = deferred
  if (!e) return false
  deferred = null
  emit()
  await e.prompt()
  return (await e.userChoice).outcome === 'accepted'
}

/** 이미 홈 화면 앱으로 열려 있는지 */
export function isStandalone() {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
/** 아이폰·아이패드(아이패드는 맥처럼 보이지만 터치가 된다) */
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
export const isAndroid = /Android/.test(ua)
/** 카카오톡 앱 안 브라우저 */
export const isKakao = /KAKAOTALK/i.test(ua)
/** 그 밖의 앱 안 브라우저(인스타그램·페이스북·라인·네이버 앱 등) */
export const isInApp = isKakao || /Instagram|FBAN|FBAV|Line\/|NAVER\(inapp|DaumApps|everytimeApp/i.test(ua)
/** iOS 에서 사파리가 아닌 브라우저(크롬·파이어폭스 등). iOS 16.4 부터는 이들도 공유 메뉴로 추가할 수 있다. */
export const isIOSOtherBrowser = isIOS && /CriOS|FxiOS|EdgiOS/.test(ua)

/** 카카오톡에서 이 주소를 기본 브라우저(사파리·크롬)로 여는 주소 */
export const kakaoOpenExternal = () => `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`
