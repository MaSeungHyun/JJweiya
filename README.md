# JJ · 도쿄 여행 일정

지도 위에 여행 동선을 보고, 동행자와 링크 하나로 같이 고치는 PWA.

## 실행

```sh
npm install
cp .env.example .env.local   # 값 채우기
npm run dev
```

## 공유 일정 (Firebase Firestore)

일정은 Firestore 에 저장되고, 주소의 `?trip=<ID>` 가 일정 ID 입니다. 링크를 아는 사람은 누구나 보고 고칠 수 있습니다.

1. [Firebase 콘솔](https://console.firebase.google.com) 에서 프로젝트를 만들고 **Firestore Database** 를 만듭니다 (위치 `asia-northeast1`).
2. **프로젝트 설정 → 내 앱 → 웹 앱 추가** 후 나오는 설정 값을 `.env.local` 의 `VITE_FIREBASE_*` 에 넣습니다.
3. Firestore **규칙** 탭에 `firestore.rules` 의 내용을 붙여넣고 게시합니다.
4. 앱을 처음 열면 내장된 일정이 새 일정으로 저장되고, 주소에 `?trip=...` 이 붙습니다. 상단의 공유 버튼으로 링크를 보내세요.

Firebase 설정이 없으면 내장 일정을 **보기 전용**으로 보여줍니다.

> 링크가 새면 누구나 고칠 수 있습니다. 필요하면 구글 로그인으로 바꿀 수 있어요.

## 스크립트

- `python3 scripts/geocode.py` — `src/seed.ts` 의 장소 좌표 채우기 (Places API)
- `python3 scripts/stations.py` — 가까운 역과 도보 시간 채우기 → `src/stations.ts`
