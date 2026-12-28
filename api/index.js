import crypto from 'node:crypto'
import { Redis } from '@upstash/redis'
import { REPORT_DAYS, cleanPhone, periodOk, talkVariables } from '../src/alimtalk.js'
import { ID_HINT, PW_HINT, parseId, validPw } from '../src/studentId.js'

// ── 설정(환경변수) ──────────────────────────────────────────────
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin1234'
const AUTH_SECRET = process.env.AUTH_SECRET || 'dev-secret-change-me'

// 겨울 저장소(RAGRAM_*)를 우선 사용. KV_*/UPSTASH_* 는 삭제된 여름 저장소 값이 남아 있을 수 있다.
const REDIS_URL = process.env.RAGRAM_KV_REST_API_URL || process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const REDIS_TOKEN = process.env.RAGRAM_KV_REST_API_TOKEN || process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN

// ── 저장소 (Upstash Redis, REST) — 필요할 때만 초기화(lazy) ─────
// 모듈 최상단에서 new Redis()를 하면 환경변수 누락 시 함수 전체가
// 크래시해서 admin-login까지 죽는다. 그래서 지연 초기화로 분리.
let _redis = null
function getRedis() {
  if (_redis) return _redis
  if (!REDIS_URL || !REDIS_TOKEN) {
    throw new Error('저장소(Redis) 환경변수가 설정되지 않았어요. RAGRAM_KV_REST_API_URL/TOKEN 을 확인하세요.')
  }
  _redis = new Redis({ url: REDIS_URL, token: REDIS_TOKEN })
  return _redis
}

const sKey = (course, id) => `student:${course}:${encodeURIComponent(id)}`
const scKey = (course, id) => `scores:${course}:${encodeURIComponent(id)}`
const wKey = (course, id) => `wrongs:${course}:${encodeURIComponent(id)}`

const vKey = (course, id) => `vocab:${course}:${encodeURIComponent(id)}`
const wordsKey = (course) => `words:${course}` // 회차별 단어 { [unitId]: [{ en, ko }] }

const COURSES = ['M1', 'M2', 'M3'] // 겨울 특강 반 (src/courses.js 와 동일)
const SUMMER_COURSES = ['1-B', '2-B'] // 지난 여름 특강 반 (기록 삭제 대상)
const VOCAB_PASS = 80 // 단어시험 통과 기준 % (src/config.js 와 동일)

const tKey = (course, id) => `talk:${course}:${encodeURIComponent(id)}` // 보낸 알림톡 기록(최근 10건)

async function listKeys(prefix) {
  const db = getRedis()
  const keys = []
  let cursor = '0'
  do {
    const [next, batch] = await db.scan(cursor, { match: `${prefix}*`, count: 1000 })
    cursor = String(next)
    if (batch && batch.length) keys.push(...batch)
  } while (cursor !== '0')
  return keys
}

// ── 솔라피 알림톡 (키는 환경변수에만 둔다) ──────────────────────
const SOLAPI = {
  key: process.env.SOLAPI_API_KEY || '',
  secret: process.env.SOLAPI_API_SECRET || '',
  pfId: process.env.SOLAPI_PFID || '',
  templateId: process.env.SOLAPI_TPL_REPORT || '',
}
const talkReady = () => Object.values(SOLAPI).every(Boolean)

async function sendTalk(to, variables) {
  const date = new Date().toISOString()
  const salt = crypto.randomBytes(16).toString('hex')
  const signature = crypto.createHmac('sha256', SOLAPI.secret).update(date + salt).digest('hex')
  const res = await fetch('https://api.solapi.com/messages/v4/send', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `HMAC-SHA256 apiKey=${SOLAPI.key}, date=${date}, salt=${salt}, signature=${signature}`,
    },
    body: JSON.stringify({
      message: { to, kakaoOptions: { pfId: SOLAPI.pfId, templateId: SOLAPI.templateId, variables, disableSms: true } },
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.ok && !data.errorCode) return ''
  return String(data.errorMessage || data.errorCode || res.status).slice(0, 200)
}

async function saveReport(html) {
  const id = crypto.randomBytes(9).toString('hex')
  // 알림톡에 적힌 마지막 날 밤까지 열리도록 하루 더 둔다
  await getRedis().set(`report:${id}`, { html, createdAt: new Date().toISOString() }, { ex: 60 * 60 * 24 * (REPORT_DAYS + 1) })
  return id
}
const reportError = (html) =>
  typeof html !== 'string' || !html ? '레포트 내용이 없어요.' : html.length > 500000 ? '레포트 용량이 너무 커요.' : ''

// ── 유틸 ────────────────────────────────────────────────────────
function hmac(data) {
  return crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('hex')
}
function hashPw(pw, salt) {
  return crypto.createHash('sha256').update(`${salt}:${pw}`).digest('hex')
}
function makeToken(course, id) {
  const body = `${course}|${id}`
  return Buffer.from(`${body}|${hmac(body)}`).toString('base64url')
}
function verifyToken(t) {
  try {
    const [course, id, sig] = Buffer.from(t, 'base64url').toString('utf8').split('|')
    if (course && id && hmac(`${course}|${id}`) === sig) return { course, id }
  } catch {
    /* ignore */
  }
  return null
}
const adminToken = () => hmac('ADMIN-SESSION')
const isAdmin = (t) => typeof t === 'string' && t === adminToken()

const STAR_RULES = [
  { min: 90, stars: 5 },
  { min: 75, stars: 4 },
  { min: 60, stars: 3 },
  { min: 40, stars: 2 },
  { min: 0, stars: 1 },
]
const starsFor = (p) => (STAR_RULES.find((r) => p >= r.min) || { stars: 1 }).stars

function todayStr() {
  // 서버는 UTC라 한국 날짜로 바꿔 기록한다
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

// 게시된 레포트가 없을 때 보여줄 안내 페이지
function reportNotFoundHtml() {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0"><title>레포트를 찾을 수 없습니다</title></head>
<body style="margin:0;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;background:#eef2f7;">
<div style="max-width:480px;margin:80px auto;padding:40px 28px;background:#fff;border-radius:16px;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.08);">
<div style="font-size:20px;font-weight:900;color:#1f2937;margin-bottom:10px;">레포트를 찾을 수 없어요</div>
<div style="font-size:14px;color:#6b7280;line-height:1.7;">링크가 만료되었거나(${REPORT_DAYS}일) 잘못된 주소일 수 있습니다.<br>학원에 문의해주세요.</div>
</div></body></html>`
}

// ── 메인 핸들러 (Vercel Serverless, Node) ───────────────────────
export default async function handler(req, res) {
  // 진단용: 브라우저로 /api 를 열면(GET) 상태를 보여준다. (비밀값은 노출 안 함)
  if (req.method === 'GET') {
    // 게시된 레포트 열람: /report/:id → (vercel rewrite) /api?report=:id
    const reportId = typeof req.query?.report === 'string' ? req.query.report.trim() : ''
    if (reportId) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      try {
        const db = getRedis()
        const rec = await db.get(`report:${reportId}`)
        const html = rec && typeof rec === 'object' ? rec.html : rec
        if (!html) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).send(reportNotFoundHtml()) }
        res.setHeader('Cache-Control', 'public, max-age=600')
        return res.status(200).send(html)
      } catch {
        res.setHeader('Cache-Control', 'no-store')
        return res.status(500).send(reportNotFoundHtml())
      }
    }
    const env = {
      adminPassword: ADMIN_PASSWORD !== 'admin1234' ? '설정됨(custom)' : '미설정(기본 admin1234)',
      authSecret: AUTH_SECRET !== 'dev-secret-change-me' ? '설정됨(custom)' : '미설정(기본값)',
      redisUrl: REDIS_URL ? '있음' : '없음',
      redisToken: REDIS_TOKEN ? '있음' : '없음',
      redisSource: process.env.RAGRAM_KV_REST_API_URL ? 'RAGRAM_*' : process.env.KV_REST_API_URL ? 'KV_REST_API_*' : (process.env.UPSTASH_REDIS_REST_URL ? 'UPSTASH_*' : 'none'),
    }
    let redisTest, scanTest
    try {
      const db = getRedis()
      await db.set('__healthcheck__', 'ok')
      redisTest = (await db.get('__healthcheck__')) === 'ok' ? 'OK (읽기/쓰기 정상)' : 'get 값 불일치'
    } catch (e) {
      redisTest = 'ERROR: ' + String(e?.message || e)
    }
    try {
      const db = getRedis()
      const [, keys] = await db.scan('0', { match: 'student:*', count: 10 })
      scanTest = `OK (학생 키 ${keys?.length ?? 0}개)`
    } catch (e) {
      scanTest = 'ERROR: ' + String(e?.message || e)
    }
    return res.status(200).json({
      ok: true,
      hint: '이 화면이 보이면 /api 함수는 살아있어요.',
      env,
      redisTest,
      scanTest,
    })
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })

  let body = req.body
  if (typeof body === 'string') {
    try { body = JSON.parse(body) } catch { body = {} }
  }
  if (!body || typeof body !== 'object') body = {}

  const action = body.action

  try {
    switch (action) {
      // ── 어드민: 로그인 (Redis 불필요) ───────────────
      case 'admin-login': {
        // 앞뒤 공백은 무시해 비교(복붙 시 딸려오는 공백/개행 방어)
        if (String(body.password || '').trim() !== ADMIN_PASSWORD.trim())
          return res.status(401).json({ error: '어드민 비밀번호가 틀렸어요.' })
        return res.status(200).json({ ok: true, adminToken: adminToken() })
      }

      // ── 학생: 가입 신청 ──────────────────────────────
      case 'signup': {
        const db = getRedis()
        const { course, password } = body
        if (!COURSES.includes(course)) return res.status(400).json({ error: '반을 다시 선택하세요.' })
        const who = parseId(body.id)
        if (!who) return res.status(400).json({ error: `아이디를 확인해 주세요. ${ID_HINT}` })
        if (!validPw(password)) return res.status(400).json({ error: `비밀번호는 ${PW_HINT}로 정해 주세요.` })
        const studentPhone = cleanPhone(body.studentPhone), phone = cleanPhone(body.phone)
        if (!studentPhone) return res.status(400).json({ error: '학생 전화번호를 확인해 주세요. (예: 010-1234-5678)' })
        if (!phone) return res.status(400).json({ error: '부모님 전화번호를 확인해 주세요. (예: 010-1234-5678)' })
        const key = sKey(course, who.id)
        const existing = await db.get(key)
        if (existing) return res.status(409).json({ error: '이미 신청한 아이디예요. 로그인해 보고, 안 되면 선생님께 말씀해 주세요.' })
        const salt = crypto.randomBytes(8).toString('hex')
        await db.set(key, {
          course,
          id: who.id,
          name: who.name,
          studentPhone,
          phone, // 부모님 번호 — 알림톡을 받는 번호
          salt,
          hash: hashPw(password, salt),
          status: 'pending',
          createdAt: new Date().toISOString(),
        })
        return res.status(200).json({ ok: true, status: 'pending' })
      }

      // ── 학생: 로그인 ─────────────────────────────────
      case 'login': {
        const db = getRedis()
        const { course, password } = body
        const id = parseId(body.id)?.id
        if (!course || !id || !password) return res.status(400).json({ error: `아이디와 비밀번호를 확인해 주세요. ${ID_HINT}` })
        const rec = await db.get(sKey(course, id))
        if (!rec || rec.hash !== hashPw(password, rec.salt))
          return res.status(401).json({ error: '아이디 또는 비밀번호가 올바르지 않아요.' })
        if (rec.status !== 'approved')
          return res.status(200).json({ ok: false, status: rec.status }) // pending / rejected
        const scores = (await db.get(scKey(course, id))) || {}
        const wrongs = (await db.get(wKey(course, id))) || []
        const vocab = (await db.get(vKey(course, id))) || {}
        const words = (await db.get(wordsKey(course))) || {}
        return res.status(200).json({
          ok: true,
          status: 'approved',
          token: makeToken(course, id),
          id,
          name: rec.name,
          course,
          scores,
          vocab,
          words,
          wrongs: Array.isArray(wrongs) ? wrongs : [],
        })
      }

      // ── 학생: 내 점수 조회 ───────────────────────────
      case 'my-scores': {
        const db = getRedis()
        const auth = verifyToken(body.token)
        if (!auth) return res.status(401).json({ error: 'auth' })
        const scores = (await db.get(scKey(auth.course, auth.id))) || {}
        const vocab = (await db.get(vKey(auth.course, auth.id))) || {}
        return res.status(200).json({ ok: true, scores, vocab, words: (await db.get(wordsKey(auth.course))) || {} })
      }

      // ── 학생: 점수 기록 ──────────────────────────────
      case 'score': {
        const db = getRedis()
        const auth = verifyToken(body.token)
        if (!auth) return res.status(401).json({ error: 'auth' })
        const { unitId, mc, sa, mcTotal, saTotal, partial } = body
        if (!unitId || [mc, sa, mcTotal, saTotal].some((n) => typeof n !== 'number') || mcTotal + saTotal <= 0)
          return res.status(400).json({ error: 'bad score' })
        const key = scKey(auth.course, auth.id)
        const scores = (await db.get(key)) || {}
        const prev = scores[unitId] || { best: null, attempts: [] }
        const percent = Math.round(((mc + sa) / (mcTotal + saTotal)) * 100)
        const stars = starsFor(percent)
        const date = todayStr()
        const attempt = { date, mc, sa, mcTotal, saTotal, ...(partial ? { partial: true } : {}) }
        const isBetter = !partial && (!prev.best || mc + sa > prev.best.mc + prev.best.sa)
        scores[unitId] = {
          best: isBetter ? { mc, sa, mcTotal, saTotal, percent, stars, date } : prev.best,
          attempts: [...prev.attempts, attempt].slice(-50),
        }
        await db.set(key, scores)
        return res.status(200).json({ ok: true, percent, stars, unit: scores[unitId] })
      }

      // ── 학생: 단어시험 결과 기록 ─────────────────────
      case 'vocab': {
        const db = getRedis()
        const auth = verifyToken(body.token)
        if (!auth) return res.status(401).json({ error: 'auth' })
        const { unitId, correct, total, retest, missed } = body
        if (
          typeof unitId !== 'string' || !Number.isInteger(correct) || !Number.isInteger(total) ||
          total <= 0 || correct < 0 || correct > total || !Array.isArray(missed) || missed.length !== total - correct
        )
          return res.status(400).json({ error: 'bad vocab' })
        const key = vKey(auth.course, auth.id)
        const all = (await db.get(key)) || {}
        const prev = all[unitId] || { best: null, passed: false, missed: [], attempts: [] }
        const percent = Math.round((correct / total) * 100)
        const date = todayStr()
        // 재시험은 틀린 단어만 보므로 최고 점수·통과 여부는 바꾸지 않고, 남은 단어만 줄인다
        const isBetter = !retest && (!prev.best || percent > prev.best.percent)
        all[unitId] = {
          best: isBetter ? { correct, total, percent, date } : prev.best,
          passed: prev.passed || (!retest && percent >= VOCAB_PASS),
          missed: missed.map((w) => String(w).slice(0, 80)).slice(0, 200),
          attempts: [...prev.attempts, { date, correct, total, ...(retest ? { retest: true } : {}) }].slice(-50),
        }
        await db.set(key, all)
        return res.status(200).json({ ok: true, unit: all[unitId] })
      }

      // ── 학생: 오답노트 조회 ──────────────────────────
      case 'my-wrongs': {
        const db = getRedis()
        const auth = verifyToken(body.token)
        if (!auth) return res.status(401).json({ error: 'auth' })
        const wrongs = (await db.get(wKey(auth.course, auth.id))) || []
        return res.status(200).json({ ok: true, wrongs: Array.isArray(wrongs) ? wrongs : [] })
      }

      // ── 학생: 오답노트 갱신 (틀림 추가 / 맞힘 제거 / 전체 비우기) ──
      case 'wrong': {
        const db = getRedis()
        const auth = verifyToken(body.token)
        if (!auth) return res.status(401).json({ error: 'auth' })
        const key = wKey(auth.course, auth.id)
        let arr = (await db.get(key)) || []
        if (!Array.isArray(arr)) arr = []
        const { op, item } = body
        const same = (a, b) => a.unitId === b.unitId && a.type === b.type && a.no === b.no
        if (op === 'clear') {
          arr = []
        } else if (op === 'add' || op === 'remove') {
          if (!item || typeof item.unitId !== 'string' || (item.type !== 'mc' && item.type !== 'sa') || typeof item.no !== 'number')
            return res.status(400).json({ error: 'bad wrong item' })
          arr = arr.filter((x) => !same(x, item))
          if (op === 'add') arr.push({ unitId: item.unitId, type: item.type, no: item.no, given: item.given ?? null, ts: Date.now() })
          arr = arr.slice(-500)
        } else {
          return res.status(400).json({ error: 'bad wrong op' })
        }
        await db.set(key, arr)
        return res.status(200).json({ ok: true, wrongs: arr })
      }

      // ── 어드민: 학생 목록(승인 관리) ────────────────
      case 'admin-list': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const db = getRedis()
        const keys = await listKeys('student:')
        const students = []
        for (const k of keys) {
          const rec = await db.get(k)
          if (rec) students.push({ course: rec.course, id: rec.id, name: rec.name, studentPhone: rec.studentPhone, phone: rec.phone, status: rec.status, createdAt: rec.createdAt })
        }
        students.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        return res.status(200).json({ ok: true, students })
      }

      // ── 어드민: 승인/거절/삭제 ──────────────────────
      case 'admin-update': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const db = getRedis()
        const { course, id, op } = body
        const key = sKey(course, id)
        if (op === 'delete') {
          await db.del(key)
          await db.del(scKey(course, id))
          await db.del(wKey(course, id))
          await db.del(vKey(course, id))
          await db.del(tKey(course, id))
          return res.status(200).json({ ok: true })
        }
        const rec = await db.get(key)
        if (!rec) return res.status(404).json({ error: 'not found' })
        rec.status = op === 'approve' ? 'approved' : 'rejected'
        await db.set(key, rec)
        return res.status(200).json({ ok: true, status: rec.status })
      }

      // ── 어드민: 학생 비밀번호 재설정 ────────────────
      case 'admin-set-password': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const db = getRedis()
        const { course, id, newPassword } = body
        if (!newPassword || String(newPassword).length < 1)
          return res.status(400).json({ error: '새 비밀번호를 입력하세요.' })
        const key = sKey(course, id)
        const rec = await db.get(key)
        if (!rec) return res.status(404).json({ error: 'not found' })
        const salt = crypto.randomBytes(8).toString('hex')
        rec.salt = salt
        rec.hash = hashPw(newPassword, salt)
        await db.set(key, rec)
        return res.status(200).json({ ok: true })
      }

      // ── 어드민: 특정 학생 오답 조회(레포트용) ────────
      case 'admin-wrongs': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const db = getRedis()
        const { course, id } = body
        if (!course || !id) return res.status(400).json({ error: 'bad request' })
        const wrongs = (await db.get(wKey(course, id))) || []
        return res.status(200).json({ ok: true, wrongs: Array.isArray(wrongs) ? wrongs : [] })
      }

      // ── 어드민: 전체 점수 조회 ──────────────────────
      case 'admin-scores': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const db = getRedis()
        const keys = await listKeys('student:')
        const rows = []
        for (const k of keys) {
          const rec = await db.get(k)
          if (!rec) continue
          const scores = (await db.get(scKey(rec.course, rec.id))) || {}
          const vocab = (await db.get(vKey(rec.course, rec.id))) || {}
          rows.push({ course: rec.course, id: rec.id, name: rec.name, status: rec.status, scores, vocab })
        }
        rows.sort((a, b) => (a.course + a.id < b.course + b.id ? -1 : 1))
        return res.status(200).json({ ok: true, rows })
      }

      // ── 어드민: 단어 목록 조회/저장 ─────────────────
      case 'admin-words': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const db = getRedis()
        const words = {}
        for (const c of COURSES) Object.assign(words, (await db.get(wordsKey(c))) || {})
        return res.status(200).json({ ok: true, words })
      }
      case 'admin-save-words': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const { course, unitId, words } = body
        const ok =
          COURSES.includes(course) && typeof unitId === 'string' && /^M[123]-\d\d$/.test(unitId) && unitId.startsWith(course) &&
          Array.isArray(words) && words.length <= 200 &&
          words.every((w) => typeof w?.en === 'string' && typeof w?.ko === 'string' && w.en.trim() && w.ko.trim() && w.en.length <= 80 && w.ko.length <= 200)
        if (!ok) return res.status(400).json({ error: '단어 목록을 확인해 주세요. (한 회차에 200개까지)' })
        const db = getRedis()
        const all = (await db.get(wordsKey(course))) || {}
        all[unitId] = words.map((w) => ({ en: w.en.trim(), ko: w.ko.trim() }))
        if (all[unitId].length === 0) delete all[unitId]
        await db.set(wordsKey(course), all)
        return res.status(200).json({ ok: true, words: all[unitId] || [] })
      }

      // ── 어드민: 지난 여름 특강 기록 확인/삭제 ────────
      case 'admin-summer': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const students = [], others = []
        for (const c of SUMMER_COURSES) {
          students.push(...(await listKeys(`student:${c}:`)))
          others.push(...(await listKeys(`scores:${c}:`)), ...(await listKeys(`wrongs:${c}:`)))
        }
        if (body.op === 'delete') {
          const db = getRedis()
          // 학생 키를 마지막에 지워, 중간에 끊겨도 삭제 버튼이 다시 보이게 한다
          for (const k of [...others, ...students]) await db.del(k)
        }
        return res.status(200).json({ ok: true, students: students.length, records: others.length })
      }

      // ── 어드민: 전체 레포트 게시(링크 복사용) ────────
      case 'save-report': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const bad = reportError(body.html)
        if (bad) return res.status(400).json({ error: bad })
        return res.status(200).json({ ok: true, id: await saveReport(body.html) })
      }

      // ── 어드민: 학부모 번호·보낸 알림톡 기록 ─────────
      case 'admin-talk': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const db = getRedis()
        const rec = await db.get(sKey(body.course, body.id))
        if (!rec) return res.status(404).json({ error: '학생을 찾을 수 없어요.' })
        const sent = (await db.get(tKey(body.course, body.id))) || []
        return res.status(200).json({ ok: true, ready: talkReady(), phone: rec.phone || '', sent })
      }

      // ── 어드민: 레포트를 알림톡으로 보내기 ───────────
      case 'admin-send-talk': {
        if (!isAdmin(body.adminToken)) return res.status(401).json({ error: 'auth' })
        const { course, id, html } = body
        const bad = reportError(html)
        if (bad) return res.status(400).json({ error: bad })
        const { start, end } = body.fill || {}
        if (!periodOk(start, end)) return res.status(400).json({ error: '레포트에 넣을 회차를 골라 주세요.' })
        const to = cleanPhone(body.phone)
        if (!to) return res.status(400).json({ error: '휴대폰 번호를 다시 확인해 주세요. (예: 010-1234-5678)' })
        if (!talkReady()) return res.status(503).json({ error: '솔라피 설정이 아직 안 들어가 있어요.' })
        const db = getRedis()
        const rec = await db.get(sKey(course, id))
        if (!rec) return res.status(404).json({ error: '학생을 찾을 수 없어요.' })
        if (rec.phone !== to) await db.set(sKey(course, id), { ...rec, phone: to })
        const code = await saveReport(html)
        let failed
        try {
          failed = await sendTalk(to, talkVariables({ name: rec.name, start, end, code }))
        } catch {
          // 응답을 못 받으면 이미 나갔을 수도 있다
          return res.status(502).json({ error: '보냈는지 확인하지 못했어요. 다시 보내기 전에 솔라피 발송 내역을 확인해 주세요.' })
        }
        if (failed) {
          await db.del(`report:${code}`)
          return res.status(502).json({ error: `알림톡을 보내지 못했어요. (${failed})` })
        }
        const sent = [{ at: new Date().toISOString(), to }, ...((await db.get(tKey(course, id))) || [])].slice(0, 10)
        await db.set(tKey(course, id), sent)
        return res.status(200).json({ ok: true, sent })
      }

      default:
        return res.status(400).json({ error: 'unknown action' })
    }
  } catch (e) {
    return res.status(500).json({ error: 'server', detail: String(e?.message || e) })
  }
}
