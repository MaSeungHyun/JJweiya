import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

const env = import.meta.env as Record<string, string | undefined>
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

/** Firebase 설정이 .env.local 에 있으면 true. 없으면 앱은 내장 일정을 보기 전용으로 보여준다. */
export const firebaseEnabled = Boolean(config.apiKey && config.projectId && config.appId)

// 오프라인에서도 열리고, 바꾼 내용은 연결이 돌아오면 자동으로 올라간다.
export const db = firebaseEnabled
  ? initializeFirestore(initializeApp(config), {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  : null

// 개발용 에뮬레이터 (VITE_FIREBASE_EMULATOR=127.0.0.1:8080)
if (db && env.VITE_FIREBASE_EMULATOR) {
  const [host, port] = env.VITE_FIREBASE_EMULATOR.split(':')
  connectFirestoreEmulator(db, host, Number(port))
}
