// ============================================================================
//  오답노트 저장소 (학생 기기 localStorage)
//  키: raclass-wrongs:<courseId>:<아이디>  →  [{ unitId, type:'mc'|'sa', no, given, ts }]
//  · 문제를 틀리면 추가, 다시 풀어서 맞히면 제거 (같은 문제는 unitId+type+no로 식별)
// ============================================================================

const keyFor = (courseId, studentId) => `raclass-wrongs:${courseId}:${studentId}`

export function loadWrongs(courseId, studentId) {
  try {
    const arr = JSON.parse(localStorage.getItem(keyFor(courseId, studentId)) || '[]')
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

function save(courseId, studentId, arr) {
  try {
    localStorage.setItem(keyFor(courseId, studentId), JSON.stringify(arr))
  } catch { /* ignore */ }
}

const sameRef = (a, b) => a.unitId === b.unitId && a.type === b.type && a.no === b.no

export function addWrong(courseId, studentId, item) {
  const arr = loadWrongs(courseId, studentId)
  const idx = arr.findIndex((x) => sameRef(x, item))
  const next = { unitId: item.unitId, type: item.type, no: item.no, given: item.given, ts: Date.now() }
  if (idx >= 0) arr[idx] = next
  else arr.push(next)
  save(courseId, studentId, arr)
}

export function removeWrong(courseId, studentId, item) {
  const arr = loadWrongs(courseId, studentId).filter((x) => !sameRef(x, item))
  save(courseId, studentId, arr)
}

export function clearWrongs(courseId, studentId) {
  save(courseId, studentId, [])
}

// 서버에서 받은 오답과 로컬 캐시를 합쳐(union) 저장한다.
// 다른 기기(폰↔태블릿)에서 쌓인 오답이 로그인/동기화 시 이 기기에도 반영됨.
export function mergeServer(courseId, studentId, serverArr) {
  if (!Array.isArray(serverArr)) return loadWrongs(courseId, studentId)
  const local = loadWrongs(courseId, studentId)
  const merged = [...serverArr]
  for (const l of local) {
    if (!merged.some((s) => sameRef(s, l))) merged.push(l)
  }
  save(courseId, studentId, merged)
  return merged
}
