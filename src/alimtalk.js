// 학부모 알림톡 — 서버(api/index.js)와 레포트 화면이 같이 쓰는 규칙
// 중등 수업 레포트 알림톡('수업 레포트 안내', 라클라스 대시보드와 같은 솔라피 템플릿)을 그대로 쓴다.
// 실제로 나가는 글은 솔라피에 등록된 템플릿이라 아래 글은 미리보기용이다. 변수 말고는 바꿀 수 없다.
// 버튼: 웹링크 '레포트 보기' → https://www.raclasson.com/r/#{코드}
//   문법 특강 코드는 'g-' 로 시작하고, 대시보드(next.config.js)가 /r/g-… 를 이 사이트의 /report/… 로 넘긴다.
export const TALK_TEMPLATE = `[레이첼영어학원] 수업 레포트 안내

안녕하세요, 레이첼영어학원입니다.
#{학생이름} 학생의 #{레포트달} 수업 레포트를 보내 드립니다.

■ 기간: #{기간}
■ 내용: 출석 · 진도 · 숙제 · 단어 시험 · 선생님 피드백

아래 '레포트 보기' 버튼을 누르시면 그래프와 함께 보실 수 있습니다.
(#{보기기한}까지 열어 보실 수 있습니다.)

감사합니다.`

/** 레포트를 열어 볼 수 있는 날 수 — 알림톡의 '○월 ○일까지' 와 같다 */
export const REPORT_DAYS = 60

/** 전화번호 다듬기 — 숫자만, 휴대폰 번호만 받는다. 잘못됐으면 '' */
export function cleanPhone(v) {
  let d = String(v ?? '').replace(/\D/g, '')
  if (d.startsWith('82')) d = `0${d.slice(2)}`
  return /^01[016789]\d{7,8}$/.test(d) ? d : ''
}
export const fmtPhone = (p) => String(p || '').replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3')

/** '1/11(월)' → [1, 11]. 모양이 다르면 null */
const monthDay = (s) => /^(\d{1,2})\/(\d{1,2})(\(.\))?$/.exec(String(s ?? ''))?.slice(1, 3).map(Number) ?? null
export const periodOk = (start, end) => !!monthDay(start) && !!monthDay(end)

/** 템플릿에 넣을 값. start·end 는 회차 날짜('1/11(월)'), code 는 레포트 주소 코드 */
export function talkVariables({ name, start, end, code }, now = Date.now()) {
  const a = monthDay(start) ?? [0, 0], b = monthDay(end) ?? [0, 0]
  const ko = ([m, d]) => `${m}월 ${d}일`
  const until = new Date(now + (REPORT_DAYS * 24 + 9) * 3600e3) // 한국 날짜
  return {
    '#{학생이름}': String(name ?? '').trim().slice(0, 40) || '-',
    '#{레포트달}': `${a[0] === b[0] ? a[0] : `${a[0]}~${b[0]}`}월 문법 특강`,
    '#{기간}': start === end ? ko(a) : `${ko(a)} ~ ${ko(b)}`,
    '#{보기기한}': `${until.getUTCFullYear()}년 ${until.getUTCMonth() + 1}월 ${until.getUTCDate()}일`,
    '#{코드}': `g-${code ?? ''}`,
  }
}

/** 보내기 전 미리 보기 */
export function talkPreview(fill) {
  const v = talkVariables(fill)
  return TALK_TEMPLATE.replace(/#\{[^}]+\}/g, (k) => v[k])
}
