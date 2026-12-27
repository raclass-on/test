// 학생 아이디 = 한글 이름 + 태어난 해 (예: 이가람2014) — 서버(api/index.js)와 가입 화면이 같이 쓰는 규칙
export const ID_HINT = '한글 이름과 태어난 해를 붙여 쓰세요. (예: 이가람2014)'

// 비밀번호 = 숫자 6~8자리 (가입할 때만 확인)
export const PW_HINT = '숫자 6자리~8자리'
export const validPw = (v) => /^\d{6,8}$/.test(String(v ?? ''))

/** 아이디를 다듬어 { id, name } 으로. 규칙에 안 맞으면 null */
export function parseId(v) {
  const id = String(v ?? '').normalize('NFC').replace(/\s+/g, '')
  const m = /^([가-힣]{2,10})20[01]\d$/.exec(id)
  return m ? { id, name: m[1] } : null
}
