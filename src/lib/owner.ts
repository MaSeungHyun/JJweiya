// 편집 권한(owner). 비밀번호가 맞으면 localStorage 에 한 달간 기억한다.
// 화면에서 실수로 고치는 걸 막는 용도다. 비밀번호가 앱 코드에 들어 있어 보안 장치는 아니다.
const KEY = 'jj.owner'
const MONTH = 30 * 24 * 60 * 60 * 1000
const PASSWORD = import.meta.env.VITE_EDIT_PASSWORD as string | undefined

/** 비밀번호를 설정하지 않았으면 누구나 편집할 수 있다. */
export const ownerRequired = Boolean(PASSWORD)

export function isOwner(): boolean {
  if (!PASSWORD) return true
  try {
    const exp = Number(JSON.parse(localStorage.getItem(KEY) ?? 'null')?.exp)
    if (exp > Date.now()) return true
    localStorage.removeItem(KEY)
  } catch {
    /* 저장값이 깨졌으면 없는 걸로 본다 */
  }
  return false
}

export function loginOwner(input: string): boolean {
  if (input !== PASSWORD) return false
  localStorage.setItem(KEY, JSON.stringify({ owner: true, exp: Date.now() + MONTH }))
  return true
}
