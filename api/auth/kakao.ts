import { createSign } from 'node:crypto'
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

type Req = {
  method?: string
  body?: unknown
}

type Res = {
  status: (code: number) => Res
  json: (body: unknown) => void
  setHeader: (name: string, value: string) => void
}

type KakaoTokenResponse = {
  access_token?: string
  error?: string
  error_description?: string
}

type KakaoUserResponse = {
  id?: number
  kakao_account?: {
    email?: string
    profile?: {
      nickname?: string
      profile_image_url?: string
      thumbnail_image_url?: string
    }
  }
  properties?: {
    nickname?: string
    profile_image?: string
    thumbnail_image?: string
  }
}

type ServiceAccount = { projectId: string; clientEmail: string; privateKey: string }

function getServiceAccount(): ServiceAccount {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const rawKey = process.env.FIREBASE_PRIVATE_KEY
  if (!projectId || !clientEmail || !rawKey) {
    throw new Error('Firebase Admin 환경변수(FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY)가 설정되지 않았어요.')
  }
  return { projectId, clientEmail, privateKey: rawKey.replace(/\\n/g, '\n') }
}

function getAdminApp(account: ServiceAccount) {
  if (getApps().length > 0) return getApp()
  return initializeApp({ credential: cert(account) })
}

const CUSTOM_TOKEN_AUDIENCE =
  'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit'

// Firebase 커스텀 토큰(서비스 계정 키로 서명한 RS256 JWT)을 직접 만든다.
// firebase-admin/auth 는 ESM 전용 jose 를 require() 하는 jwks-rsa 를 끌어와 Vercel 함수 런타임에서 로드되지 않는다.
function createCustomToken(account: ServiceAccount, uid: string, claims: Record<string, unknown>): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const iat = Math.floor(Date.now() / 1000)
  const unsigned = [
    encode({ alg: 'RS256', typ: 'JWT' }),
    encode({
      aud: CUSTOM_TOKEN_AUDIENCE,
      iat,
      exp: iat + 3600,
      iss: account.clientEmail,
      sub: account.clientEmail,
      uid,
      claims,
    }),
  ].join('.')
  const signature = createSign('RSA-SHA256').update(unsigned).sign(account.privateKey, 'base64url')
  return `${unsigned}.${signature}`
}

function parseBody(body: unknown): { code?: string; redirectUri?: string } {
  if (!body) return {}
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as { code?: string; redirectUri?: string }
    } catch {
      return {}
    }
  }
  if (typeof body === 'object') return body as { code?: string; redirectUri?: string }
  return {}
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).json({ error: 'POST 요청만 허용됩니다.' })
    return
  }

  const { code, redirectUri } = parseBody(req.body)
  if (!code || !redirectUri) {
    res.status(400).json({ error: 'code 와 redirectUri 가 필요합니다.' })
    return
  }

  const restApiKey = process.env.KAKAO_REST_API_KEY || process.env.VITE_KAKAO_REST_API_KEY
  if (!restApiKey) {
    res.status(500).json({ error: '서버에 KAKAO_REST_API_KEY 환경변수가 설정되지 않았어요.' })
    return
  }

  try {
    const tokenParams = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: restApiKey,
      redirect_uri: redirectUri,
      code,
    })
    if (process.env.KAKAO_CLIENT_SECRET) {
      tokenParams.set('client_secret', process.env.KAKAO_CLIENT_SECRET)
    }

    const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
      body: tokenParams.toString(),
    })
    const tokenJson = (await tokenRes.json()) as KakaoTokenResponse
    if (!tokenRes.ok || !tokenJson.access_token) {
      res.status(400).json({
        error: tokenJson.error_description || tokenJson.error || '카카오 인증 토큰을 받아오지 못했어요.',
      })
      return
    }

    const userRes = await fetch('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    })
    const kakaoUser = (await userRes.json()) as KakaoUserResponse
    if (!userRes.ok || !kakaoUser.id) {
      res.status(400).json({ error: '카카오 사용자 정보를 불러오지 못했어요.' })
      return
    }

    const uid = `kakao:${kakaoUser.id}`
    const displayName =
      kakaoUser.kakao_account?.profile?.nickname ||
      kakaoUser.properties?.nickname ||
      '카카오 사용자'
    const email = kakaoUser.kakao_account?.email ?? null
    const photoURL =
      kakaoUser.kakao_account?.profile?.profile_image_url ||
      kakaoUser.kakao_account?.profile?.thumbnail_image_url ||
      kakaoUser.properties?.profile_image ||
      kakaoUser.properties?.thumbnail_image ||
      null
    const updatedAt = Date.now()

    const account = getServiceAccount()
    const customToken = createCustomToken(account, uid, { provider: 'kakao' })

    // 프로필 저장은 실패해도 로그인 토큰 발급은 정상 진행
    const profile = { uid, displayName, email, photoURL, provider: 'kakao' as const, updatedAt }
    try {
      await getFirestore(getAdminApp(account)).collection('users').doc(uid).set(profile, { merge: true })
    } catch (e) {
      console.warn('Firestore 프로필 저장 실패(무시):', e)
    }

    res.status(200).json({ customToken, profile })
  } catch (err) {
    console.error('Kakao auth error:', err)
    res.status(500).json({
      error: err instanceof Error ? err.message : '카카오 로그인 처리 중 오류가 발생했어요.',
    })
  }
}
