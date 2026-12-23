import Stars from './Stars'
import { vocabStatus } from '../vocab'

export default function UnitBoard({ course, records, vocab, words, onStart, onVocab }) {
  return (
    <div className="unit-board">
      <p className="board-hint">
        수업한 회차의 <b>단어시험</b>과 <b>문법 문제</b>를 풀어요. 다시 풀면 별점이 올라가요! 🌟
      </p>
      <div className="unit-grid">
        {course.units.map((u) => {
          const best = records[u.id]?.best
          const v = vocab[u.id]
          const list = words[u.id] || []
          const missed = list.filter((w) => v?.missed?.includes(w.en)).length
          const st = vocabStatus(v)
          const count = u.mc.length + u.sa.length
          return (
            <div key={u.id} className={`unit-card ${best ? 'attempted' : ''}`}>
              <div className="unit-card-head">
                <span className="unit-no">{u.unit}회차 · {u.date}</span>
                {best && <Stars count={best.stars} />}
              </div>
              <div className="unit-title">{u.title}</div>
              {u.concept && <div className="unit-concept">{u.concept}</div>}
              <div className={`unit-best ${best ? '' : 'muted'}`}>
                {best
                  ? `문법 최고: 객관식 ${best.mc}/${best.mcTotal} · 주관식 ${best.sa}/${best.saTotal}`
                  : count ? `문법 문제 ${count}개` : '문법 문제 준비 중'}
              </div>
              <div className={`unit-best ${v ? '' : 'muted'}`}>
                {v?.best
                  ? <>단어 최고: {v.best.correct}/{v.best.total} <span className={`vocab-tag ${st.key}`}>{st.label}</span></>
                  : list.length ? `단어 ${list.length}개` : '단어시험 준비 중'}
              </div>
              <div className="unit-actions">
                <button className="btn btn-outline small" disabled={!list.length} onClick={() => onVocab(u.id, false)}>단어시험</button>
                <button className="btn btn-primary small" disabled={!count} onClick={() => onStart(u.id)}>문법 문제</button>
              </div>
              {missed > 0 && (
                <button className="link-btn" onClick={() => onVocab(u.id, true)}>틀린 단어 {missed}개 재시험</button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
