import { useState } from 'react'
import { vocabPass } from '../config'

const norm = (s) => String(s).trim().toLowerCase().replace(/\s+/g, ' ').replace(/[’‘]/g, "'")

function shuffle(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 단어 절반은 뜻 고르기, 절반은 철자 쓰기. 재시험은 모두 철자 쓰기.
function buildQuestions(words, pool, spellingOnly) {
  return shuffle(words).map((w, i) => {
    const others = [...new Set(pool.map((x) => x.ko))].filter((ko) => ko !== w.ko)
    if (spellingOnly || i % 2 === 1 || others.length === 0) return { w, type: 'spell' }
    return { w, type: 'mean', options: shuffle([w.ko, ...shuffle(others).slice(0, 3)]) }
  })
}

// 첫 글자만 보여주는 힌트: apple → a _ _ _ _
const hint = (en) => en.split('').map((ch, i) => (i === 0 || !/[a-z]/i.test(ch) ? ch : '_')).join(' ')

export default function VocabTest({ unit, words: allWords, retestWords, onSave, onExit }) {
  // 라운드마다 문제 목록을 새로 만든다 (전체 시험 → 틀린 단어 재시험 → …)
  const [round, setRound] = useState(() => {
    const words = retestWords?.length ? retestWords : allWords
    const retest = !!retestWords?.length
    return { retest, questions: buildQuestions(words, allWords, retest) }
  })
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState(null)
  const [input, setInput] = useState('')
  const [checked, setChecked] = useState(false)
  const [correct, setCorrect] = useState(false)
  const [missed, setMissed] = useState([])
  const [finished, setFinished] = useState(false)
  const [saveState, setSaveState] = useState('')

  const { retest, questions } = round
  const q = questions[idx]
  const total = questions.length

  const startRound = (words, isRetest) => {
    setRound({ retest: isRetest, questions: buildQuestions(words, allWords, isRetest) })
    setIdx(0); setPicked(null); setInput(''); setChecked(false); setCorrect(false)
    setMissed([]); setFinished(false); setSaveState('')
  }

  const check = () => {
    if (checked) return
    let ok
    if (q.type === 'mean') {
      if (picked === null) return
      ok = q.options[picked] === q.w.ko
    } else {
      if (!input.trim()) return
      ok = norm(q.w.en) === norm(input)
    }
    setCorrect(ok)
    setChecked(true)
    if (!ok) setMissed((m) => [...m, q.w])
  }

  const save = async () => {
    setSaveState('저장 중…')
    try {
      await onSave({ correct: total - missed.length, total, retest, missed: missed.map((w) => w.en) })
      setSaveState('선생님께 결과가 저장되었어요.')
    } catch {
      setSaveState('error')
    }
  }

  const next = () => {
    if (idx + 1 >= total) {
      setFinished(true)
      save()
      return
    }
    setIdx(idx + 1); setPicked(null); setInput(''); setChecked(false); setCorrect(false)
  }

  if (finished) {
    const score = total - missed.length
    const percent = Math.round((score / total) * 100)
    const passed = retest ? missed.length === 0 : percent >= vocabPass
    return (
      <div className="session-result">
        <div className="result-emoji">{passed ? '🎉' : '💪'}</div>
        <h2>{retest ? '재시험' : '단어시험'} {passed ? '통과!' : '— 한 번 더!'}</h2>
        <div className="result-scoreline">
          <div className="result-box"><div className="result-num">{score}<span>/{total}</span></div><div className="result-tag">맞힌 단어</div></div>
          <div className="result-box"><div className="result-num">{percent}<span>%</span></div><div className="result-tag">정답률</div></div>
        </div>
        <p className="result-msg">
          {passed
            ? missed.length ? '통과했어요. 틀린 단어도 다시 시험 봐서 채워 두세요!' : '모든 단어를 맞혔어요!'
            : retest ? '아직 틀린 단어가 있어요. 외운 다음 다시 시험 봐요.' : `${vocabPass}% 이상 맞히면 통과예요. 틀린 단어를 외우고 재시험을 봐요.`}
        </p>
        {missed.length > 0 && (
          <ul className="vocab-missed">
            {missed.map((w) => <li key={w.en}><b>{w.en}</b><span>{w.ko}</span></li>)}
          </ul>
        )}
        {saveState === 'error'
          ? <div className="banner-warn">결과를 저장하지 못했어요. <button className="link-btn" onClick={save}>다시 저장</button></div>
          : <p className="muted small">{saveState}</p>}
        <div className="result-actions">
          {missed.length > 0 && <button className="btn btn-primary" onClick={() => startRound(missed, true)}>틀린 단어 재시험</button>}
          <button className="btn btn-outline" onClick={onExit}>회차 목록으로</button>
        </div>
      </div>
    )
  }

  return (
    <div className="session">
      <div className="session-topbar">
        <button className="back-link" onClick={onExit}>← 나가기</button>
        <span className="session-section">{unit.unit}회차 {retest ? '단어 재시험' : '단어시험'}</span>
        <span className="session-count">{idx + 1} / {total}</span>
      </div>
      <div className="quiz-progress-bar"><div className="quiz-progress-fill" style={{ width: `${(idx / total) * 100}%` }} /></div>

      <div className="q-card">
        <div className="q-type-badge">{q.type === 'mean' ? '뜻 고르기' : '철자 쓰기'}</div>
        <div className="vocab-word">{q.type === 'mean' ? q.w.en : q.w.ko}</div>
        {q.type === 'spell' && <div className="vocab-hint">{hint(q.w.en)}</div>}

        {checked && (
          <div className={`q-feedback ${correct ? 'correct' : 'wrong'}`}>
            <div className="fb-head">{correct ? '🎉 정답이에요!' : `❌ 정답: ${q.type === 'mean' ? q.w.ko : q.w.en}`}</div>
            <div className="fb-explain">{q.w.en} — {q.w.ko}</div>
          </div>
        )}

        {q.type === 'mean' ? (
          <div className="q-options">
            {q.options.map((opt, i) => {
              let cls = 'q-option'
              if (checked) {
                if (opt === q.w.ko) cls += ' correct'
                else if (i === picked) cls += ' wrong'
              } else if (i === picked) cls += ' selected'
              return (
                <button key={opt} className={cls} disabled={checked} onClick={() => setPicked(i)}>
                  <span className="opt-mark">{String.fromCharCode(9312 + i)}</span><span>{opt}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <input
            key={idx}
            className={`blank-input ${checked ? (correct ? 'correct' : 'wrong') : ''}`}
            placeholder="영어 단어를 쓰세요"
            aria-label="영어 단어"
            autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false}
            value={input}
            readOnly={checked}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
              e.preventDefault()
              if (checked) next(); else check()
            }}
            autoFocus
          />
        )}
      </div>

      <div className="session-actions">
        {checked
          ? <button className="btn btn-primary wide" onClick={next}>{idx + 1 >= total ? '결과 보기' : '다음 ▶'}</button>
          : <button className="btn btn-primary wide" onClick={check} disabled={q.type === 'mean' ? picked === null : !input.trim()}>정답 확인</button>}
      </div>
    </div>
  )
}
