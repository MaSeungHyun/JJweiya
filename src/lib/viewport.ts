/**
 * 아이폰 홈 화면 앱(PWA)에서는 켤 때 웹뷰 높이가 실제 화면보다 짧게 잡히는 경우가 있어
 * 100dvh / fixed inset-0 로 만든 레이어의 아래가 비거나 잘려 보인다.
 * 홈 화면 앱일 때만 기기 화면 높이(screen.height)를 --app-h 로 정해 두고, 레이어가 그 높이를 쓰게 한다.
 * 그 밖의 브라우저에서는 --app-h 를 정하지 않아 CSS 의 대체값(100dvh)이 그대로 쓰인다.
 *
 * viewport-fit=cover 는 index.html 에 항상 켜 둔다. 레이어 높이는 CSS 에서 top/bottom 0 + min-height(var(--app-h)) 하나로 쓰고,
 * 웹(사파리 탭)에서는 --app-h 가 없으므로 보이는 뷰포트 그대로가 된다.
 */
const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
const standalone = iosStandalone || window.matchMedia('(display-mode: standalone)').matches

// CSS standalone 변형이 구형 iOS(display-mode 미지원)에서도 먹도록 표시해 둔다.
if (standalone) {
  document.documentElement.classList.add('standalone')
}

if (iosStandalone && screen.height > 0) {
  document.documentElement.style.setProperty('--app-h', `${Math.max(screen.height, screen.width)}px`)
}
