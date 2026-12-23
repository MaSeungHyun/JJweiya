import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getStorage } from 'firebase/storage'
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

const env = import.meta.env
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
}

/** Firebase 설정이 .env.local 에 있으면 true. 없으면 로컬 데모 모드로 동작한다. */
export const firebaseEnabled = Boolean(config.apiKey && config.projectId && config.appId)

/** 카카오 REST API 키가 설정되어 있으면 true. */
export const kakaoEnabled = Boolean(env.VITE_KAKAO_REST_API_KEY)

export const app = firebaseEnabled ? initializeApp(config) : null
export const auth = app ? getAuth(app) : null

// 오프라인에서도 열리고, 바꾼 내용은 연결이 돌아오면 자동으로 올라간다.
export const db = app
  ? initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  : null

/** 사진 업로드는 Storage 버킷 설정(VITE_FIREBASE_STORAGE_BUCKET)이 있어야 켜진다. */
export const storage = app && config.storageBucket ? getStorage(app) : null
export const storageEnabled = storage !== null

// 개발용 에뮬레이터 (VITE_FIREBASE_EMULATOR=127.0.0.1:8080)
if (db && env.VITE_FIREBASE_EMULATOR) {
  const [host, port] = env.VITE_FIREBASE_EMULATOR.split(':')
  connectFirestoreEmulator(db, host, Number(port))
}
