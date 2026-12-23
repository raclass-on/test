// ============================================================================
//  2027 겨울방학 문법 특강 — 반 3개 × 16회차
//  회차 순서와 제목은 특강 안내 페이지와 같다. 문제는 src/content/ 에 있다.
//  단어시험 단어는 코드가 아니라 어드민 '단어 관리' 탭에서 넣고 서버(Redis)에 저장된다.
// ============================================================================
import { content } from './content/index.js'
import { summerCourses } from './content/summerUnits.js'

// 16회 수업일 (월·수·금)
const DATES = [
  '1/11(월)', '1/13(수)', '1/15(금)', '1/18(월)', '1/20(수)', '1/22(금)', '1/25(월)', '1/27(수)',
  '1/29(금)', '2/1(월)', '2/3(수)', '2/10(수)', '2/12(금)', '2/15(월)', '2/17(수)', '2/19(금)',
]

const PLAN = [
  {
    id: 'M1', name: '예비 중1', summer: '1-B',
    titles: [
      'be동사', '일반동사 (의문문 포함)', '명령문', '조동사 must · should · can',
      '조동사 will (be going to)', '현재진행형', '과거시제', 'there is[are]',
      'to부정사의 명사적 용법', '비인칭 주어 it', '감각동사 + 형용사', '동명사',
      '비교급 · 최상급', '부사절을 이끄는 접속사', '수여동사', '접속사 that',
    ],
  },
  {
    id: 'M2', name: '예비 중2', summer: '2-B',
    titles: [
      'to부정사의 형용사적 용법', '최상급', '접속사 if', '수동태',
      '주격 관계대명사', '5형식 동사', '현재완료', 'ask/tell/want + 목적어 + to부정사',
      '가주어 it ~ 진주어 to부정사', 'the 비교급 ~, the 비교급 …', 'each/every + 단수동사', '지각동사',
      '목적격 관계대명사', '접속사 although', '의문사 + to부정사', 'so ~ that …',
    ],
  },
  {
    id: 'M3', name: '예비 중3',
    titles: [
      '관계대명사 what', '원급 비교 (as + 형용사/부사 + as)', '간접의문문', '소유격 관계대명사 whose',
      '사역동사 make', '접속사 whether', 'to부정사의 의미상 주어 (for + 목적격)', '분사구문',
      '접속사 as', '과거분사의 후치 수식', '조동사가 포함된 수동태', 'so that + 주어 + 동사',
      'not only A but also B', '형용사/부사 + enough to부정사', '가정법 과거', 'something + 형용사',
    ],
  },
]

export const courses = PLAN.map((p) => ({
  id: p.id,
  name: p.name,
  units: p.titles.map((title, i) => {
    const no = i + 1
    const id = `${p.id}-${String(no).padStart(2, '0')}`
    // 9~16회차는 여름 특강 1~8유닛과 같은 순서 → 새 문제가 들어올 때까지 여름 문제를 쓴다
    const summer = no >= 9 ? summerCourses.find((c) => c.id === p.summer)?.units[no - 9] : null
    const c = content[id] || {}
    return {
      id,
      unit: no,
      date: DATES[i],
      title,
      concept: c.concept ?? summer?.concept ?? '',
      mc: c.mc ?? summer?.mc ?? [],
      sa: c.sa ?? summer?.sa ?? [],
    }
  }),
}))
