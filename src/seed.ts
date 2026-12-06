import type { Day } from './data'

// 일정 데이터. 장소를 추가하려면 places 배열에 한 줄을 넣으면 됩니다.
export const seedDays: Day[] = [
  {
    day: 1,
    title: '나리타 · 도쿄타워 · 시부야',
    places: [
      { id: 'narita', name: '나리타 국제공항', area: '나리타', lat: 35.770178, lng: 140.384321 },
      { id: 'tsujihan', name: '츠지한 아크힐즈점', kind: 'food', area: '도라노몬', lat: 35.667361, lng: 139.740019 },
      { id: 'stay', name: '숙소', area: '신주쿠 햐쿠닌초', query: '〒169-0073 일본', lat: 35.703207, lng: 139.697519 },
      { id: 'tokyo-tower', name: '도쿄타워', area: '시바공원', query: '도쿄타워', lat: 35.658580, lng: 139.745433 },
      { id: 'fudanotsuji', name: '후다노쓰지 보행자 육교', area: '미나토구', query: '札の辻橋 東京都港区', lat: 35.643664, lng: 139.744383 },
      { id: 'hie', name: '히에 신사', area: '나가타초', lat: 35.674714, lng: 139.739662 },
      { id: 'oubei', name: '우오베이 시부야 도겐자카점', kind: 'food', area: '시부야', lat: 35.659435, lng: 139.697921 },
      { id: 'shibuya-sky', name: '시부야 스카이', area: '시부야', lat: 35.658672, lng: 139.701985 },
      { id: 'shibuya-yokocho', name: '시부야 요코초', kind: 'food', area: '시부야', lat: 35.660607, lng: 139.701785 },
    ],
  },
  {
    day: 2,
    title: '아키하바라 · 우에노 · 아사쿠사',
    places: [
      { id: 'stay-2', name: '숙소', area: '신주쿠 햐쿠닌초', query: '〒169-0073 일본', lat: 35.703207, lng: 139.697519 },
      { id: 'ramen-akiba', name: '숙소 근처 라멘', kind: 'food', area: '아키하바라', query: '아키하바라역', lat: 35.698383, lng: 139.773072 },
      { id: 'ono', name: '로스트비프 오노 아키하바라점', kind: 'food', area: '아키하바라', lat: 35.698441, lng: 139.770608 },
      { id: 'ochanomizu', name: '오차노미즈역', area: '오차노미즈', lat: 35.699717, lng: 139.764440 },
      { id: 'ueno', name: '우에노', area: '우에노', query: '우에노역', lat: 35.714167, lng: 139.777409 },
      { id: 'asahi', name: '아사히 스카이룸', area: '아사쿠사', lat: 35.710207, lng: 139.800684 },
      { id: 'sensoji', name: '센소지', area: '아사쿠사', lat: 35.714765, lng: 139.796655 },
      { id: 'asakusa', name: '아사쿠사', area: '아사쿠사', query: '아사쿠사역', lat: 35.709867, lng: 139.797168 },
      { id: 'kanagari', name: '칸아가리', kind: 'food', lat: 35.696121, lng: 139.697858 },
    ],
  },
  {
    day: 3,
    title: '가마쿠라 · 에비스 · 롯폰기 · 신오쿠보',
    places: [
      { id: 'stay-3', name: '숙소', area: '신주쿠 햐쿠닌초', query: '〒169-0073 일본', lat: 35.703207, lng: 139.697519 },
      { id: 'kamakura-kokomae', name: '가마쿠라코코마에역', area: '가마쿠라', lat: 35.306724, lng: 139.500557 },
      { id: 'kaoriya', name: '이타소바 가오리야', kind: 'food', area: '에비스', query: '板蕎麦 香り家 恵比寿店', lat: 35.645688, lng: 139.711958 },
      { id: 'antendo', name: '빵공방 안텐도 메구로 가조엔점', kind: 'food', area: '메구로', lat: 35.632025, lng: 139.713684 },
      { id: 'nact', name: '국립신미술관', area: '롯폰기', lat: 35.665289, lng: 139.726374 },
      { id: 'imakatsu', name: '이마카츠 롯폰기 본점', kind: 'food', area: '롯폰기', lat: 35.664450, lng: 139.731579 },
      { id: 'roppongi', name: '롯폰기', area: '롯폰기', query: '롯폰기역', lat: 35.663271, lng: 139.732085 },
      { id: 'jomon', name: '조몬 롯폰기점', kind: 'food', area: '롯폰기', lat: 35.661375, lng: 139.732995 },
      { id: 'shin-okubo', name: '신오쿠보 코리아타운', area: '신오쿠보', query: '新大久保 コリアタウン', lat: 35.701024, lng: 139.701936 },
    ],
  },
  {
    day: 4,
    title: '신주쿠 · 도쿄역',
    places: [
      { id: 'stay-4', name: '숙소', area: '신주쿠 햐쿠닌초', query: '〒169-0073 일본', lat: 35.703207, lng: 139.697519 },
      { id: 'motomura', name: '규카츠 모토무라 신주쿠점', kind: 'food', area: '신주쿠', lat: 35.689992, lng: 139.703812 },
      { id: 'tokyo-station', name: '도쿄역', area: '마루노우치', lat: 35.681560, lng: 139.765477 },
    ],
  },
  {
    day: 5,
    title: '미정',
    places: [
      { id: 'stay-5', name: '숙소', area: '신주쿠 햐쿠닌초', query: '〒169-0073 일본', lat: 35.703207, lng: 139.697519 },
    ],
  },
]

