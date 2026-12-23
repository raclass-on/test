// 단어시험 기록 → 화면 표시용 상태
//  rec: { best: { correct, total, percent, date }, passed, missed[], attempts[] }
export function vocabStatus(rec) {
  if (!rec?.best) return { key: 'none', label: '미응시' }
  if (rec.passed) return { key: 'pass', label: '통과' }
  if (!rec.missed?.length) return { key: 'pass', label: '재시험 통과' }
  return { key: 'retry', label: '재시험 필요' }
}
