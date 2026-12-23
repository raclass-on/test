// 알림톡 '문법 특강 레포트 안내' — 서버(api/index.js)와 레포트 화면이 같이 쓰는 규칙
// 실제로 나가는 글은 솔라피에 등록한 템플릿이다. 아래 글과 한 글자도 다르면 안 되니 고치면 같이 고칠 것.
// 버튼: 웹링크 '레포트 보기' → https://ragram.vercel.app/report/#{코드}
export const TALK_TEMPLATE = `[레이첼영어학원] 문법 특강 레포트 안내

안녕하세요, 레이첼영어학원입니다.
#{학생이름} 학생의 겨울방학 문법 특강 학습 레포트를 보내 드립니다.

■ 반: #{반}
■ 문법 진행: #{진행}
■ 평균 정답률: #{정답률}
■ 단어시험: #{단어시험}

아래 '레포트 보기' 버튼을 누르시면 회차별 결과와 틀린 문제를 보실 수 있습니다.

감사합니다.`

/** 전화번호 다듬기 — 숫자만, 휴대폰 번호만 받는다. 잘못됐으면 '' */
export function cleanPhone(v) {
  let d = String(v ?? '').replace(/\D/g, '')
  if (d.startsWith('82')) d = `0${d.slice(2)}`
  return /^01[016789]\d{7,8}$/.test(d) ? d : ''
}
export const fmtPhone = (p) => String(p || '').replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3')

/** 템플릿에 넣을 값. 빈 값은 보낼 수 없어서 '-' 로 채운다 */
export function talkVariables({ name, course, progress, rate, vocab, code }) {
  const one = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) || '-'
  return {
    '#{학생이름}': one(name),
    '#{반}': one(course),
    '#{진행}': one(progress),
    '#{정답률}': one(rate),
    '#{단어시험}': one(vocab),
    '#{코드}': one(code),
  }
}

/** 보내기 전 미리 보기 */
export function talkPreview(fill) {
  const v = talkVariables(fill)
  return TALK_TEMPLATE.replace(/#\{[^}]+\}/g, (k) => v[k])
}
