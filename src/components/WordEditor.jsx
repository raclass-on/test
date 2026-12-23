import { useEffect, useState } from 'react'
import { courses } from '../courses'
import { api } from '../api'
import { parseWords, wordsToText } from '../words'

export default function WordEditor({ adminToken }) {
  const [courseId, setCourseId] = useState(courses[0].id)
  const [unitId, setUnitId] = useState(courses[0].units[0].id)
  const [saved, setSaved] = useState(null) // 서버에 저장된 단어 { [unitId]: [{ en, ko }] }
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => {
    setMsg('')
    api.adminWords(adminToken)
      .then((r) => { setSaved(r.words); setText(wordsToText(r.words[unitId] || [])) })
      .catch((e) => setMsg('단어를 불러오지 못했어요. ' + e.message))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [adminToken])

  const course = courses.find((c) => c.id === courseId)
  const savedText = wordsToText(saved?.[unitId] || [])
  const dirty = saved && text !== savedText
  const { words, errors } = parseWords(text)

  const open = (cid, uid) => {
    if (dirty && !confirm('저장하지 않은 단어가 있어요. 그냥 옮길까요?')) return
    setCourseId(cid); setUnitId(uid); setMsg('')
    setText(wordsToText(saved[uid] || []))
  }

  const save = async () => {
    if (words.length === 0 && !confirm('이 회차의 단어를 모두 비울까요?')) return
    setBusy(true); setMsg('')
    try {
      const r = await api.adminSaveWords(adminToken, courseId, unitId, words)
      setSaved((prev) => ({ ...prev, [unitId]: r.words }))
      setText(wordsToText(r.words))
      setMsg(`저장했어요. 단어 ${r.words.length}개`)
    } catch (e) {
      setMsg('저장하지 못했어요. ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  if (!saved) {
    return msg
      ? <div className="login-error">{msg} <button className="link-btn" onClick={load}>다시 시도</button></div>
      : <p className="admin-empty">단어를 불러오는 중…</p>
  }

  return (
    <div className="admin-section">
      <div className="admin-tabs">
        {courses.map((c) => (
          <button key={c.id} className={`chip ${c.id === courseId ? 'active' : ''}`} onClick={() => c.id !== courseId && open(c.id, c.units[0].id)}>{c.name}</button>
        ))}
      </div>
      <label className="field-label" htmlFor="word-unit">회차</label>
      <select id="word-unit" className="text-input" value={unitId} onChange={(e) => open(courseId, e.target.value)}>
        {course.units.map((u) => (
          <option key={u.id} value={u.id}>{u.unit}회차 · {u.date} · {saved[u.id]?.length ? `단어 ${saved[u.id].length}개` : '비어 있음'}</option>
        ))}
      </select>
      <label className="field-label" htmlFor="word-text">단어 목록</label>
      <p className="admin-empty" style={{ margin: 0 }}>한 줄에 하나씩 <b>영어 뜻</b> 순서로 넣어요. 엑셀에서 두 칸을 복사해 붙여넣어도 돼요.</p>
      <textarea
        id="word-text" className="report-memo" rows={12} value={text} spellCheck={false}
        onChange={(e) => { setText(e.target.value); setMsg('') }}
        placeholder={'영어 단어 뜻\n영어 단어 뜻'}
      />
      {errors.length > 0 && (
        <div className="login-error">{errors.map((e) => <div key={e}>{e}</div>)}</div>
      )}
      <button className="btn btn-primary" disabled={busy || !dirty || errors.length > 0} onClick={save}>
        {busy ? '저장 중…' : `단어 ${words.length}개 저장`}
      </button>
      {msg && <p className="admin-empty" role="status">{msg}</p>}
      {words.length > 0 && (
        <ul className="vocab-missed">
          {words.map((w, i) => <li key={w.en}><b>{i + 1}. {w.en}</b><span>{w.ko}</span></li>)}
        </ul>
      )}
    </div>
  )
}
