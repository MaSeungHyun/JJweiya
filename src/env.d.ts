/** vite.config.ts 가 package.json 의 version 으로 채운다: "1.0.001" */
declare const __APP_VERSION__: string

interface ImportMetaEnv {
  readonly VITE_GOOGLE_MAPS_API_KEY?: string
  readonly VITE_GOOGLE_MAP_ID?: string
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_EMULATOR?: string
  readonly VITE_KAKAO_REST_API_KEY?: string
  readonly VITE_TRIP_ID?: string
  readonly VITE_EDIT_PASSWORD?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
