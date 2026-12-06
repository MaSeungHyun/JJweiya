import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// 배포 확인용 버전: 커밋 해시(Vercel 이면 VERCEL_GIT_COMMIT_SHA, 로컬이면 git) + 빌드 시각(한국 시간)
function gitSha() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA
  if (sha) return sha.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    return 'dev'
  }
}
const builtAt = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(5, 16)
const appVersion = `${gitSha()} · ${builtAt}`

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  // 구글 지도 키의 리퍼러 허용 목록과 맞추려고 포트를 고정한다. 사용 중이면 다른 포트로 넘어가지 않고 에러를 낸다.
  server: { port: 5173, strictPort: true },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'JJweiya',
        short_name: 'JJweiya',
        description: '일본 도쿄 여행 가이드 웹앱',
        lang: 'ko',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 목록 썸네일과 장소마다 대표(첫) 사진은 설치할 때 미리 담아 둔다. 앱을 켜자마자 상세가 바로 뜨고 오프라인에서도 보인다.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'photos-webp/*/{thumb,01}.webp'],
        // 추천 구도 사진: 한 번 본 사진은 기기에 저장해 오프라인에서도 보인다.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/photos/') || url.pathname.startsWith('/photos-webp/'),
            handler: 'CacheFirst',
            options: { cacheName: 'photos', expiration: { maxEntries: 200 } },
          },
          {
            urlPattern: ({ url }) =>
              url.hostname === 'firebasestorage.googleapis.com' || url.hostname.endsWith('.firebasestorage.app'),
            handler: 'CacheFirst',
            options: { cacheName: 'user-photos', expiration: { maxEntries: 100 } },
          },
        ],
      },
    }),
  ],
})
