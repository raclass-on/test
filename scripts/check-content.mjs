// 문제 데이터 검사: npm run check
import { courses } from '../src/courses.js'

const norm = (s) => String(s).trim().toLowerCase().replace(/\s+/g, ' ')
const errors = []
for (const c of courses) {
  let ready = 0
  for (const u of c.units) {
    const err = (m) => errors.push(`${u.id} ${m}`)
    if (u.mc.length + u.sa.length) ready++
    u.mc.forEach((q, i) => {
      if (!q.q || !q.explain) err(`객관식 ${i + 1}: 문제나 해설이 비었음`)
      if (q.options?.length !== 4) err(`객관식 ${i + 1}: 보기가 4개가 아님`)
      else if (new Set(q.options.map((o) => o.trim())).size !== 4) err(`객관식 ${i + 1}: 보기 중복`)
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) err(`객관식 ${i + 1}: 정답 번호 오류`)
    })
    u.sa.forEach((q, i) => {
      if (!q.q || !q.ko || !q.explain) err(`주관식 ${i + 1}: 문제·해석·해설 중 빈 곳`)
      if (!q.answers?.length || q.answers.some((a) => !norm(a))) err(`주관식 ${i + 1}: 정답이 비었음`)
    })
    for (const [k, list] of [['객관식', u.mc], ['주관식', u.sa]]) {
      const seen = new Map()
      list.forEach((q, i) => {
        const key = norm([q.q, q.ko, q.options ? q.options[q.answer] : q.answers?.[0]].join('|')) // 문장이 같아도 정답이 다르면 다른 문제
        if (seen.has(key)) err(`${k} ${i + 1}: ${seen.get(key) + 1}번과 같은 문제`)
        else seen.set(key, i)
      })
    }
  }
  console.log(`${c.name}: 문법 문제 ${ready}/16회차 준비됨`)
}
if (errors.length) { console.error(`\n오류 ${errors.length}건\n` + errors.join('\n')); process.exit(1) }
console.log('오류 없음')
