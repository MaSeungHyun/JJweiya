// 앱 아이콘(JJ 로고)을 만든다: node scripts/make-icons.mjs
// 아이콘 전체가 로고가 되도록 붉은 면을 가장자리까지 채우고, 모서리는 기기(iOS·안드로이드)의 마스크가 깎게 둔다.
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'

const RED = '#e60033'
const INK = '#09090b'

// 붉은 바탕 위에 검은 틈(두 J 사이)과 홈(J 의 안쪽)을 판다. 가장자리로 열린 모양은 캔버스 밖까지 넉넉히 뺀다.
const cuts = `
  <rect x="249" y="-300" width="14" height="1112" fill="${INK}"/>
  <path d="M-300 96 H114 A18 18 0 0 1 132 114 V268 A18 18 0 0 1 114 286 H-300 Z" fill="${INK}"/>
  <rect x="122" y="276" width="10" height="154" rx="5" fill="${INK}"/>
  <path d="M257 96 H361 A18 18 0 0 1 379 114 V268 A18 18 0 0 1 361 286 H257 Z" fill="${INK}"/>
  <rect x="369" y="276" width="10" height="154" rx="5" fill="${INK}"/>`

// scale: 홈·틈을 가운데로 모으는 비율(마스크가 많이 깎는 안드로이드용). radius: 모서리를 직접 둥글릴 때.
function svg({ scale = 1, radius = 0 } = {}) {
  const art = `<rect width="512" height="512" fill="${RED}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${cuts}
  </g>`
  const body = radius
    ? `<defs><clipPath id="sq"><rect width="512" height="512" rx="${radius}"/></clipPath></defs>
  <g clip-path="url(#sq)">${art}</g>`
    : art
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  ${body}
</svg>
`
}

const png = (source, size, file) => sharp(Buffer.from(source), { density: 300 }).resize(size, size).png().toFile(`public/${file}`)

writeFileSync('public/favicon.svg', svg({ radius: 116 }))
await Promise.all([
  // iOS 홈 화면: 투명 없이 꽉 채운다(모서리는 iOS 가 깎는다).
  png(svg(), 180, 'apple-touch-icon.png'),
  // 마스크 없이 그대로 보이는 곳(데스크톱 등): 모서리를 둥글린다.
  png(svg({ radius: 116 }), 192, 'pwa-192.png'),
  png(svg({ radius: 116 }), 512, 'pwa-512.png'),
  // 안드로이드 적응형 아이콘: 원형으로 깎여도 홈이 남도록 안쪽 모양만 살짝 모은다.
  png(svg({ scale: 0.84 }), 512, 'pwa-maskable-512.png'),
])
