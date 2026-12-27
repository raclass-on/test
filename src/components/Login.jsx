import { useState } from 'react'
import { courses } from '../courses'
import { siteInfo } from '../config'
import { api } from '../api'
import { cleanPhone, fmtPhone } from '../alimtalk'
import { ID_HINT, PW_HINT, parseId, validPw } from '../studentId'

export default function Login({ onLogin, onAdmin }) {
  const [mode, setMode] = useState('login') // 'login' | 'signup'
  const [courseId, setCourseId] = useState('')
  const [id, setId] = useState('')
  const [studentPhone, setStudentPhone] = useState('')
  const [phone, setPhone] = useState('') // 부모님 번호
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // 어드민
  const [showAdmin, setShowAdmin] = useState(false)
  const [adminPw, setAdminPw] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError(''); setNotice('')
    if (!courseId) return setError('반을 선택하세요.')
    const who = parseId(id)
    if (!who) return setError(`아이디를 확인해 주세요. ${ID_HINT}`)
    if (mode === 'signup') {
      if (!cleanPhone(studentPhone)) return setError('학생 전화번호를 확인해 주세요. (예: 010-1234-5678)')
      if (!cleanPhone(phone)) return setError('부모님 전화번호를 확인해 주세요. (예: 010-1234-5678)')
    }
    if (!password) return setError('비밀번호를 입력하세요.')
    if (mode === 'signup' && !validPw(password)) return setError(`비밀번호는 ${PW_HINT}로 정해 주세요.`)
    setBusy(true)
    try {
      if (mode === 'signup') {
        await api.signup({ course: courseId, id: who.id, password, studentPhone, phone })
        setNotice(`가입 신청 완료! 선생님이 승인하면 아이디 ${who.id}(으)로 로그인할 수 있어요. 👌`)
        setMode('login'); setPassword(''); setStudentPhone(''); setPhone('')
      } else {
        const res = await api.login(courseId, who.id, password)
        if (res.ok) {
          onLogin({ courseId, id: res.id, name: res.name, token: res.token, scores: res.scores || {}, vocab: res.vocab || {}, words: res.words || {}, wrongs: res.wrongs || [] })
        } else if (res.status === 'pending') {
          setError('아직 승인 대기 중이에요. 선생님 승인 후 로그인해 주세요.')
        } else if (res.status === 'rejected') {
          setError('가입이 거절되었어요. 선생님께 문의하세요.')
        }
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const adminSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await api.adminLogin(adminPw)
      onAdmin(res.adminToken)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (showAdmin) {
    return (
      <div className="login-wrap">
        <form className="login-card" onSubmit={adminSubmit}>
          <div className="login-emoji">🔑</div>
          <h2>선생님(어드민) 로그인</h2>
          <p className="login-desc">어드민 비밀번호를 입력하세요.</p>
          <input
            className="text-input"
            type="password"
            value={adminPw}
            onChange={(e) => setAdminPw(e.target.value)}
            placeholder="어드민 비밀번호"
            autoFocus
          />
          {error && <div className="login-error">{error}</div>}
          <button type="submit" className="btn btn-primary login-btn" disabled={busy}>
            {busy ? '확인 중…' : '어드민 입장'}
          </button>
          <button type="button" className="link-btn" onClick={() => { setShowAdmin(false); setError('') }}>
            ← 학생 로그인으로
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="login-emoji">📚</div>
        <h2>{mode === 'login' ? '오늘의 문법 연습' : '회원가입 신청'}</h2>
        <p className="login-desc">{mode === 'login' ? siteInfo.subtitle : '신청하면 선생님이 확인하고 승인해요'}</p>

        <div className="seg">
          <button type="button" className={`seg-btn ${mode === 'login' ? 'active' : ''}`} onClick={() => { setMode('login'); setError(''); setNotice('') }}>로그인</button>
          <button type="button" className={`seg-btn ${mode === 'signup' ? 'active' : ''}`} onClick={() => { setMode('signup'); setError(''); setNotice('') }}>회원가입 신청</button>
        </div>

        <label className="field-label">반 선택</label>
        <div className="course-choices">
          {courses.map((c) => (
            <button type="button" key={c.id} className={`course-choice ${courseId === c.id ? 'active' : ''}`} onClick={() => setCourseId(c.id)}>
              {c.name}
            </button>
          ))}
        </div>

        <label className="field-label" htmlFor="login-id">아이디</label>
        <input id="login-id" className="text-input" value={id} onChange={(e) => setId(e.target.value)} placeholder="이름+생년월일 (예:홍길동2014)" autoComplete="username" />
        <p className="field-hint">한글 이름 뒤에 태어난 해 4자리만 붙여 쓰세요</p>

        {mode === 'signup' && (
          <>
            <PhoneField id="phone-student" label="학생 전화번호" value={studentPhone} onChange={setStudentPhone} hint="학생 휴대폰이 없으면 부모님 번호를 적어 주세요" />
            <PhoneField id="phone-parent" label="부모님 전화번호" value={phone} onChange={setPhone} hint="학습 레포트를 받으실 번호예요" />
          </>
        )}

        <label className="field-label" htmlFor="login-pw">비밀번호</label>
        <input id="login-pw" className="text-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'signup' ? PW_HINT : '비밀번호'} inputMode={mode === 'signup' ? 'numeric' : undefined} />

        {error && <div className="login-error">{error}</div>}
        {notice && <div className="login-notice">{notice}</div>}

        <button type="submit" className="btn btn-primary login-btn" disabled={busy}>
          {busy ? '처리 중…' : mode === 'login' ? '로그인' : '가입 신청하기'}
        </button>

        <button type="button" className="link-btn" onClick={() => { setShowAdmin(true); setError('') }}>
          선생님(어드민) 로그인
        </button>
      </form>
    </div>
  )
}

function PhoneField({ id, label, value, onChange, hint }) {
  return (
    <>
      <label className="field-label" htmlFor={id}>{label}</label>
      <input
        id={id} className="text-input" type="tel" inputMode="tel" autoComplete="off" placeholder="010-1234-5678"
        value={value} onChange={(e) => onChange(e.target.value)} onBlur={() => onChange(fmtPhone(cleanPhone(value)) || value)}
      />
      <p className="field-hint">{hint}</p>
    </>
  )
}
