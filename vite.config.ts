import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// 설정 화면 맨 아래에 보이는 버전. package.json 의 version 을 쓰고, 끝자리는 세 자리로 맞춘다(1.0.1 → 1.0.001).
// 자잘한 수정을 배포할 때마다 package.json 의 끝자리를 하나 올린다.
const [major, minor, patch] = pkg.version.split('.')
const appVersion = `${major}.${minor}.${patch.padStart(3, '0')}`

function localKakaoAuthApiPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'local-kakao-auth-api',
    apply: 'serve',
    configureServer(server) {
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) process.env[key] = value
      }
      server.middlewares.use('/api/auth/kakao', async (req, res) => {
        try {
          const chunks: Buffer[] = []
          for await (const chunk of req) {
            chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
          }
          const rawBody = Buffer.concat(chunks).toString('utf8')
          let body: unknown = {}
          if (rawBody) {
            try {
              body = JSON.parse(rawBody)
            } catch {
              body = rawBody
            }
          }
          const mod = await server.ssrLoadModule('/api/auth/kakao.ts')
          const handler = mod.default as (
            req: { method?: string; body?: unknown },
            res: {
              status: (code: number) => unknown
              json: (payload: unknown) => void
              setHeader: (name: string, value: string) => void
            },
          ) => Promise<void>
          const vercelRes = {
            status(code: number) {
              res.statusCode = code
              return vercelRes
            },
            setHeader(name: string, value: string) {
              res.setHeader(name, value)
            },
            json(payload: unknown) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify(payload))
            },
          }
          await handler({ method: req.method, body }, vercelRes)
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : '로컬 카카오 API 처리 오류' }))
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    define: { __APP_VERSION__: JSON.stringify(appVersion) },
    // 구글 지도 키의 리퍼러 허용 목록과 맞추려고 포트를 고정한다. 사용 중이면 다른 포트로 넘어가지 않고 에러를 낸다.
    server: { port: 5173, strictPort: true },
    plugins: [
      localKakaoAuthApiPlugin(env),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'JJweiya',
          short_name: 'JJweiya',
          description: '여행 일정 지도 웹앱',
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
          // 목록 썸네일과 장소마다 대표(첫) 사진·그 칸 썸네일은 설치할 때 미리 담아 둔다(약 3MB). 앱을 켜자마자 상세가 바로 뜨고 오프라인에서도 보인다.
          // 나머지 사진(NN.webp, NN-thumb.webp)은 처음 볼 때 아래 runtimeCaching 이 담는다.
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'photos-webp/*/{thumb,01,01-thumb}.webp'],
          // 추천 구도 사진: 한 번 본 사진은 기기에 저장해 오프라인에서도 보인다.
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith('/photos/') || url.pathname.startsWith('/photos-webp/'),
              handler: 'CacheFirst',
              options: { cacheName: 'photos', expiration: { maxEntries: 400 } },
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
  }
})
