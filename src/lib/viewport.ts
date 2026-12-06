/**
 * 아이폰 홈 화면 앱(PWA)에서는 켤 때 웹뷰 높이가 실제 화면보다 짧게 잡히는 경우가 있어
 * 100dvh / fixed inset-0 로 만든 레이어의 아래가 비거나 잘려 보인다.
 * 홈 화면 앱일 때만 기기 화면 높이(screen.height)를 --app-h 로 정해 두고, 레이어가 그 높이를 쓰게 한다.
 * 그 밖의 브라우저에서는 --app-h 를 정하지 않아 CSS 의 대체값(100dvh)이 그대로 쓰인다.
 *
 * viewport-fit=cover 는 사파리 탭에서 페이지를 플로팅 툴바 뒤로 밀어 넣으므로
 * 설치한 PWA에서만 켠다. index.html 인라인 스크립트가 첫 페인트 전에 맞추고,
 * 여기 로직은 예전 HTML이 서비스 워커 캐시에 남아 있어도 한 번 더 동기화한다.
 */
const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
const standalone = iosStandalone || window.matchMedia('(display-mode: standalone)').matches

const viewport = document.querySelector('meta[name="viewport"]')
if (viewport) {
  viewport.setAttribute(
    'content',
    standalone
      ? 'width=device-width, initial-scale=1.0, viewport-fit=cover'
      : 'width=device-width, initial-scale=1.0',
  )
}

// CSS standalone 변형이 구형 iOS(display-mode 미지원)에서도 먹도록 표시해 둔다.
if (standalone) {
  document.documentElement.classList.add('standalone')
}

if (iosStandalone && screen.height > 0) {
  document.documentElement.style.setProperty('--app-h', `${Math.max(screen.height, screen.width)}px`)
}
