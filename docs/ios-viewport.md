# iOS 화면 꽉 채우기 (사파리 탭 · 설치한 앱)

지도와 바텀시트를 화면 끝까지 채우면서, 버튼은 가려지지 않게 두는 설정을 정리한 문서다.
iOS 26 기준 실측 값은 iPhone 화면 402×874pt에서 잰 것이다.

## 1. 문제와 원인

| 환경 | 증상 | 원인 |
|---|---|---|
| 사파리 탭 | 위아래가 잘려 보임 | 화면 전체를 `position: fixed` 레이어로 덮었다. iOS 26 사파리는 일반 문서 내용은 떠 있는 툴바 밑까지 그리지만, 불투명한 `fixed` 레이어는 툴바 경계에서 잘라 낸다. |
| 사파리 탭 | 하단 일부가 비어 있음 | `100lvh`(754)가 화면 맨 아래(874)까지 닿지 않는다. 문서는 상태바 아래(약 58px)에서 시작한다. |
| 설치한 앱(PWA) | 하단 62px이 검게 남음 | `black-translucent` + `viewport-fit=cover`일 때 iOS가 켜는 순간 레이아웃 높이를 상단 inset(62px)만큼 짧게 잡는다(812). `fixed` 레이어는 그 높이 아래를 그리지 않는다. |

## 2. 구조

```
html, body              일반 흐름 (fixed 아님, overflow: hidden 없음)
└ #root                 position: relative, 화면 크기의 상자
  └ DeviceFrame         h-full (820px 이상 데스크톱에서만 폰 프레임)
    ├ main.app-shell    absolute inset-0  ← 지도 + UI 레이어
    ├ PlaceDetail       absolute inset-0
    ├ PhotoGallery      absolute inset-0
    ├ Splash            absolute inset-0
    └ Dialog            absolute (Portal 대상은 프레임 요소)
```

- 화면 레이어는 모두 `fixed`가 아니라 `#root` 안의 `absolute`다.
- `html`과 `body`에 `overflow: hidden`을 두지 않는다. 두면 `body` 높이(보이는 영역)에서 잘려 툴바 밑이 그려지지 않는다.
- 문서 스크롤은 `usePinViewport`(`src/lib/viewport.ts`)가 0에 묶어 둔다. 목록, 시트, 사진 줄, 지도, 손잡이처럼 직접 스크롤하거나 제스처를 처리하는 곳의 터치만 통과시킨다.

## 3. `#root` 높이

`src/index.css`:

```css
#root {
  position: relative;
  height: calc(100lvh + var(--root-extra, 0px));
}

@media (display-mode: standalone), (display-mode: fullscreen) {
  html, body, #root { height: 100vh; }
}
```

- **사파리 탭:** `100lvh`(툴바가 접힌 높이)에 `--root-extra`를 더한다.
- **설치한 앱:** `html`, `body`, `#root`를 `100vh`로 둔다. 일반 흐름 문서가 `100vh`이면 iOS가 레이아웃 높이를 곧바로 전체 화면(874)으로 다시 잡는다. 실측으로는 켜자마자 `innerHeight` 874였다.
  참고: <https://github.com/LivingSparks10/ios-pwa-status-bar-gap>

## 4. JS가 재는 CSS 변수 (`src/lib/viewport.ts`)

로드, 리사이즈, `visualViewport` 변화, 복귀 때마다 다시 잰다.

| 변수 | 값 | 쓰는 곳 |
|---|---|---|
| `--root-extra` | iOS 사파리 탭에서만 `화면 높이 − 100lvh` (실측 874 − 754 = 120px). 그 밖에서는 0 | `#root` 높이. 조금 넘친 부분은 화면 밖이라 안 보인다. |
| `--obscured-bottom` | `#root` 아래쪽 중 툴바나 키보드에 가려 안 보이는 높이 = `#root` 아래 끝 − (`visualViewport.offsetTop + height`) | 편집·추가 버튼 위치, 목록 끝 여백, 상세 화면 하단 여백, 사진 갤러리 하단, 다이얼로그 위치 |

다이얼로그는 `--obscured-bottom`에 키보드 높이도 들어가므로, 키보드가 올라오면 함께 올라간다.

## 5. safe area 변수

`--safe-area-top/right/bottom/left`

- **일반 웹:** 0이다. 브라우저가 툴바를 알아서 피하고, 하단은 `--obscured-bottom`이 맡는다.
- **설치한 앱:** `env(safe-area-inset-*)` 값을 쓴다. 위쪽은 8px을 더한다.
- 타이틀, 설정, 편집 같은 떠 있는 버튼 위치에만 쓴다. 바텀시트와 지도 배경에는 쓰지 않아서 화면 끝까지 채운다.

## 6. 사파리 탭 상단 (실험 중)

스크롤 0에서 사파리는 문서를 상태바 아래부터 놓고, 상태바 영역은 페이지 색(`html` 배경)으로 칠한다. 그래서 지도처럼 스크롤되지 않는 화면은 그 영역에 비칠 수 없다. 설치한 앱은 상태바 밑까지 그려진다.

실험으로 iOS 사파리 탭에서만 다음과 같이 한다.

- `pinTop`(상태바 높이 추정)을 구한다. `env(safe-area-inset-top)` 값이 있으면 그 값을 쓰고, 없으면 `(화면 − lvh) / 2`를 쓴다.
- `#root`를 위쪽으로 `pinTop`만큼 더 늘린다(`--root-extra`에 더한다).
- 문서를 `pinTop`만큼 내려 둔 채로 고정한다. `pin()`이 스크롤을 0이 아니라 `pinTop`에 묶는다.
- `--safe-area-top`을 `pinTop`으로 둬서 타이틀과 설정 버튼이 상태바 아래에 그대로 있게 한다.

결과가 나쁘면 `viewport.ts`의 `pinTop`을 0으로 두면 된다.

## 7. 기기별 차이

`--root-extra`와 `pinTop`은 iOS 사파리 탭에서만 계산한다. 그 밖의 환경에서는 0이다.

| 환경 | `#root` | 하단 처리 |
|---|---|---|
| iOS 사파리 탭 | `100lvh + extra` | `--obscured-bottom` = 툴바 |
| iOS 설치한 앱 | `100vh` | 0 (safe area만) |
| 안드로이드 크롬 | `100lvh` (주소창이 접힌 높이) | 주소창이 펼쳐진 만큼 `--obscured-bottom`이 잡혀 버튼과 목록 여백이 올라간다. 시트 맨 아래 일부는 화면 밖으로 나간다. |
| 데스크톱 | 폰 프레임 안 | 0 |

안드로이드는 실기기로 확인하지 않았다.

## 8. 확인용 진단 표시

진단 표시는 지웠다. 문제가 다시 생기면 커밋 `b3cd364`의 `src/components/DebugViewport.tsx`를 되살려 `App.tsx`에 `<DebugViewport />`로 붙인다.
그러면 화면 높이 값이 구석에 찍히고 띠 두 개가 그려진다.

- 자홍색 띠: `#root` 맨 아래. 화면 밖에 있어야 한다.
- 청록색 띠: 가려지지 않는 맨 아래. 사파리에서는 툴바 바로 위, 설치한 앱에서는 화면 맨 끝이어야 한다.
