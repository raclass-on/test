// 학부모 레포트 한 장(HTML) — 어드민 미리보기·PDF·어머님이 여는 주소(/report/:id)가 모두 이 하나를 쓴다.
// 모양은 중등부 수업 레포트(RaClass On)와 맞췄다: 종합 게이지 · 링 · 그래프 · 막대가 화면에 들어올 때 채워진다.
import { vocabPass } from './config'

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const avg = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null)
const pct = (a, b) => (b ? Math.round((a / b) * 100) : null)
const show = (v) => (v == null ? '–' : `${v}<small>%</small>`)

const BANDS = [
  { min: 90, label: '매우 좋음', tone: 'g1' },
  { min: 80, label: '좋음', tone: 'g2' },
  { min: 70, label: '보통', tone: 'g3' },
  { min: 0, label: '노력 필요', tone: 'g4' },
]

function gauge(v) {
  const cx = 120, cy = 124, r = 96, sw = 16
  const d = `M${cx - r},${cy} A${r},${r} 0 0 1 ${cx + r},${cy}`
  const ticks = [70, 80, 90].map((t) => {
    const a = Math.PI - (Math.PI * t) / 100, c = Math.cos(a), s = Math.sin(a), at = (q) => `${(cx + q * c).toFixed(1)}|${(cy - q * s).toFixed(1)}`.split('|')
    const [x1, y1] = at(r - 11), [x2, y2] = at(r - 17), [x3, y3] = at(r - 26)
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--faint)" stroke-width="1.5"/><text x="${x3}" y="${+y3 + 3}" font-size="9" text-anchor="middle" fill="var(--muted)">${t}</text>`
  }).join('')
  return `<svg class="ring" viewBox="0 0 240 140" role="img" aria-label="종합 ${v ?? '–'}점">
<path d="${d}" fill="none" stroke="var(--track)" stroke-width="${sw}" stroke-linecap="round"/>
${v ? `<path class="ring-fill" d="${d}" pathLength="100" stroke-dasharray="100 100" style="--off:${100 - v}" fill="none" stroke="var(--brand)" stroke-width="${sw}" stroke-linecap="round"/>` : ''}${ticks}
<text x="${cx}" y="${cy - 22}" font-size="36" font-weight="800" text-anchor="middle" fill="var(--ink)">${v ?? '–'}</text>
<text x="${cx}" y="${cy - 4}" font-size="11" text-anchor="middle" fill="var(--muted)">점 / 100</text></svg>`
}

function ring(v, color, label, sub) {
  const size = 104, sw = 12, r = (size - sw) / 2, c = size / 2
  return `<div class="ringbox"><svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label} ${v ?? '–'}%">
<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${sw}"/>
${v ? `<circle class="ring-fill" cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100" style="--off:${100 - v}" transform="rotate(-90 ${c} ${c})"/>` : ''}
<text x="${c}" y="${c + 8}" font-size="22" font-weight="800" text-anchor="middle" fill="var(--ink)">${v == null ? '–' : `${v}%`}</text></svg><b>${label}</b><span>${sub}</span></div>`
}

// 회차마다 점수 흐름. base 가 있으면 기준선을 긋는다
function chart(points, color, base, id) {
  const W = 340, H = 170, L = 38, R = 14, T = 22, B = 26
  const lo = Math.max(0, Math.min(base ?? 60, 60, ...points.map((p) => Math.floor(p.v / 10) * 10)))
  const x = (i) => (points.length === 1 ? (L + W - R) / 2 : L + 14 + (i * (W - L - R - 28)) / (points.length - 1))
  const y = (v) => T + ((100 - v) / (100 - lo || 1)) * (H - T - B)
  const pts = points.map((p, i) => [x(i), y(p.v)])
  const line = pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)},${b.toFixed(1)}`).join(' ')
  const every = Math.ceil(points.length / 8)
  const grid = [lo, Math.round((lo + 100) / 2), 100].map((t) =>
    `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line2)"/><text x="${L - 7}" y="${y(t) + 4}" font-size="11" text-anchor="end" fill="var(--muted)">${t}%</text>`).join('')
  const baseline = base == null ? '' : `<line x1="${L}" x2="${W - R}" y1="${y(base)}" y2="${y(base)}" stroke="var(--warn)" stroke-dasharray="4 3"/><text x="${W - R}" y="${y(base) + 13}" font-size="10.5" text-anchor="end" fill="#9A7420">통과 기준 ${base}%</text>`
  return `<svg class="wchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="회차별 점수 흐름">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
${grid}${baseline}
${points.length > 1 ? `<path class="warea" d="${line} L${pts.at(-1)[0].toFixed(1)},${H - B} L${pts[0][0].toFixed(1)},${H - B} Z" fill="url(#${id})"/><path class="wline" pathLength="100" d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
${points.map((p, i) => `<g><circle class="wdot" style="--dl:${((i / Math.max(1, points.length - 1)) * 1.1).toFixed(2)}s" cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="5" fill="${color}" stroke="#fff" stroke-width="2"/>${points.length <= 6 ? `<text x="${pts[i][0].toFixed(1)}" y="${(pts[i][1] - 10).toFixed(1)}" font-size="12" font-weight="800" text-anchor="middle" fill="var(--ink)">${p.v}</text>` : ''}${i % every === 0 ? `<text x="${pts[i][0].toFixed(1)}" y="${H - 8}" font-size="11" text-anchor="middle" fill="var(--muted)">${p.label}</text>` : ''}</g>`).join('')}</svg>`
}

const question = (q) => {
  const [guide, ...rest] = String(q ?? '').split('\n')
  return rest.length ? `<div class="wg">${esc(guide)}</div><div class="wq">${esc(rest.join('\n'))}</div>` : `<div class="wq">${esc(guide)}</div>`
}

/**
 * @param {{ name: string, course: string, dateStr: string, done: number, total: number, memo: string,
 *   units: { unit: number, title: string, date: string, concept: string,
 *     best: null | { mc: number, mcTotal: number, sa: number, saTotal: number, percent: number },
 *     vocab: null | { correct: number, total: number, percent: number, label: string, pass: boolean } }[],
 *   wrongs: null | { unit: number, title: string, items: { type: string, q: string, given: string, correct: string, explain: string }[] }[] }} d
 */
export function buildReport(d) {
  const g = d.units.filter((u) => u.best), v = d.units.filter((u) => u.vocab)
  const sum = (k) => g.reduce((a, u) => a + u.best[k], 0)
  const mc = pct(sum('mc'), sum('mcTotal')), sa = pct(sum('sa'), sum('saTotal'))
  const grammar = avg(g.map((u) => u.best.percent)), word = avg(v.map((u) => u.vocab.percent))
  const metrics = [['문법 정답률', grammar], ['단어시험', word]].filter(([, x]) => x != null)
  const total = avg(metrics.map(([, x]) => x))
  const band = total == null ? null : BANDS.find((b) => total >= b.min)
  const wrongN = (d.wrongs || []).reduce((a, w) => a + w.items.length, 0)
  const passed = v.filter((u) => u.vocab.pass).length
  const first = d.units[0], last = d.units.at(-1)
  const period = first ? (first === last ? first.date : `${first.date} ~ ${last.date}`) : d.dateStr

  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex">
<title>문법 특강 레포트 - ${esc(d.name)}</title><style>${CSS}</style></head><body><main class="sheet">
<header class="h"><div><div class="acad">레이첼영어학원 · ${esc(d.course)}</div><h1>겨울방학 문법 특강 레포트</h1></div>
<div class="who"><b>${esc(d.name)}</b><span>${esc(period)} 수업</span></div></header>

<div class="row r-top">
<div class="card gauge"><h3>이번 기간 종합</h3>${gauge(total)}
<div class="grade"><span class="${band?.tone || ''}">${band?.label || '–'}</span></div>
<div class="rule">${metrics.length > 1 ? `종합 = ${metrics.map(([k]) => k).join('·')}의 평균` : `종합 = ${metrics[0]?.[0] || '기록 없음'}`}</div>
<div class="bands">${BANDS.map((b, i) => `<span class="${b.tone}"><b>${b.label}</b>${i === 3 ? '70 아래' : `${b.min} 이상`}</span>`).join('')}</div></div>
<div class="topright"><div class="tiles">
<div class="tile"><div class="k">이번에 푼 회차</div><div class="v">${g.length}<small>회차</small></div><div class="s">특강 전체 ${d.done}/${d.total}회차 완료</div></div>
<div class="tile"><div class="k">단어시험 통과</div><div class="v">${v.length ? `${passed}<small>/ ${v.length}회</small>` : '–'}</div><div class="s">${v.length ? `${vocabPass}% 이상이면 통과` : '이번 기간에 본 시험 없음'}</div></div></div>
<div class="card"><h3>문제 유형별 정답률</h3><div class="sub">맞은 문제 수로 셈</div><div class="rings">
${ring(mc, 'var(--brand)', '객관식', g.length ? `${sum('mc')}/${sum('mcTotal')}문제` : '기록 없음')}${ring(sa, 'var(--s1)', '주관식', g.length ? `${sum('sa')}/${sum('saTotal')}문제` : '기록 없음')}</div></div></div></div>

<section class="row r-2">
<div class="card mcard"><div class="k">문법 정답률</div><div class="v">${show(grammar)}</div><div class="s">회차마다 가장 잘 본 점수</div>
${g.length ? chart(g.map((u) => ({ v: u.best.percent, label: `${u.unit}회` })), '#C2661D', null, 'ga') : ''}</div>
<div class="card mcard"><div class="k">단어시험 평균</div><div class="v">${show(word)}</div><div class="s">${v.length ? `시험 ${v.length}회` : '이번 기간에 본 시험이 없어요'}</div>
${v.length ? chart(v.map((u) => ({ v: u.vocab.percent, label: `${u.unit}회` })), '#2a78d6', vocabPass, 'va') : ''}</div></section>

<section><h2>회차별 한눈에</h2><div class="card units">${d.units.map((u) => `<div class="u">
<div class="ut"><b>${u.unit}회차 ${esc(u.title)}</b><span>${esc(u.date)}</span></div>
${u.best ? `<div class="bar"><div class="track"><div class="fl" style="width:${u.best.percent}%"></div></div><b class="n">${u.best.percent}%</b></div>` : ''}
<div class="us">${u.best ? `<span>객관식 <b>${u.best.mc}/${u.best.mcTotal}</b></span><span>주관식 <b>${u.best.sa}/${u.best.saTotal}</b></span>` : '<span>문법 문제는 아직 안 풀었어요</span>'}${u.vocab ? `<span>단어 <b>${u.vocab.correct}/${u.vocab.total}</b> <em class="${u.vocab.pass ? 'g1' : 'g3'}">${esc(u.vocab.label)}</em></span>` : ''}</div></div>`).join('')}</div></section>

<section><h2>이번 기간에 배운 문법</h2><ul class="learn">${d.units.map((u) => `<li><b>${u.unit}회차 ${esc(u.title)}</b><p>${esc(u.concept)}</p></li>`).join('')}</ul></section>

${d.memo ? `<section><h2>피드백</h2><div class="t-teacher"><h3>선생님 메모 · 숙제</h3><p>${esc(d.memo)}</p></div></section>` : ''}

${d.wrongs ? `<section><h2>틀린 문제 다시 보기 <small>${wrongN ? `${wrongN}문제` : ''}</small></h2>${wrongN ? d.wrongs.map((w) => `<div class="wu"><div class="wh">${w.unit}회차 ${esc(w.title)}</div>
${w.items.map((it) => `<div class="w"><span class="ty">${it.type === 'mc' ? '객관식' : '주관식'}</span>${question(it.q)}
<div class="ans"><div><i class="x">학생 답</i>${esc(it.given)}</div><div><i class="o">정답</i><b>${esc(it.correct)}</b></div></div>
${it.explain ? `<p class="ex">${esc(it.explain)}</p>` : ''}</div>`).join('')}</div>`).join('') : '<div class="card none">남은 오답이 없어요. 모두 다시 맞혔어요.</div>'}</section>` : ''}

<footer><span>레이첼영어학원 · 겨울방학 문법 특강</span><span>${esc(d.dateStr)} 기준 · 점수는 회차마다 가장 잘 본 기록이에요</span></footer>
</main><script>(function(){var e=[].slice.call(document.querySelectorAll('.ring,.bar,.wchart'));function all(){e.forEach(function(x){x.classList.add('in')})}
if(!window.IntersectionObserver)return all();var o=new IntersectionObserver(function(n){n.forEach(function(x){if(x.isIntersecting)x.target.classList.add('in')})},{threshold:.4});e.forEach(function(x){o.observe(x)});window.addEventListener('beforeprint',all)})()</script></body></html>`
}

const CSS = `
:root{--page:#F4F2EF;--surface:#fff;--tint:#FBF7F1;--ink:#211E1B;--ink2:#4A463F;--muted:#857D73;--faint:#A8A199;--line:#E6E0D6;--line2:#F0EAE0;--track:#EEE8DE;--brand:#C2661D;--warn:#C08A24;--bad:#B23A2E;--good:#3F7355;--s1:#2a78d6}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--ink);font:14px/1.55 Pretendard,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;-webkit-font-smoothing:antialiased;word-break:keep-all;overflow-wrap:anywhere}
.sheet{max-width:860px;margin:14px auto 40px;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:34px 40px 30px}
.h{display:flex;justify-content:space-between;align-items:flex-end;gap:10px 16px;padding-bottom:18px;border-bottom:2px solid var(--ink);flex-wrap:wrap}
.acad{font-size:12px;font-weight:800;letter-spacing:.06em;color:var(--brand)}h1{margin:4px 0 0;font-size:26px;letter-spacing:-.02em;line-height:1.3}
.who{text-align:right}.who b{display:block;font-size:22px}.who span{color:var(--muted);font-size:13px}
section{margin-top:26px}h2{font-size:16px;margin:0 0 10px}h2 small{font-size:12.5px;color:var(--muted);font-weight:600;margin-left:4px}
.card{border:1px solid var(--line);border-radius:12px;padding:14px 16px;background:var(--surface);min-width:0}.card h3{margin:0 0 2px;font-size:14px}.sub{font-size:12px;color:var(--muted);margin-bottom:8px}
.row{display:grid;gap:16px}.r-top{grid-template-columns:300px 1fr;margin-top:22px}.r-2{grid-template-columns:1fr 1fr}
.gauge{text-align:center}.gauge h3{text-align:left}.gauge svg{width:100%;max-width:250px;height:auto;display:block;margin:0 auto}
.grade{font-size:22px;font-weight:800;margin-top:-6px}.grade span{padding:2px 14px;border-radius:99px}.rule{font-size:12px;color:var(--muted);margin-top:8px}
.bands{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:8px;font-size:11.5px}.bands span{border-radius:99px;padding:1px 8px}.bands b{margin-right:4px}
.g1{background:#E4EFE8;color:#2F5A42}.g2{background:#EAF1E6;color:#3F6B3A}.g3{background:#F7EFD9;color:#6E5A22}.g4{background:#F6E4E0;color:#8E2C22}
.topright{display:flex;flex-direction:column;gap:10px;min-width:0}.topright>.card{flex:1}.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tile{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--tint)}.k{font-size:12.5px;color:var(--muted);font-weight:700}
.v{font-size:27px;font-weight:800;letter-spacing:-.02em;line-height:1.3;margin-top:2px;font-variant-numeric:tabular-nums}.v small{font-size:14px;color:var(--muted);font-weight:700;margin-left:3px;letter-spacing:0}.s{font-size:12px;color:var(--ink2);margin-top:2px}
.rings{display:flex;justify-content:space-around;gap:16px;margin-top:10px}.ringbox{display:flex;flex-direction:column;align-items:center}.ringbox b{font-size:14px;margin-top:6px}.ringbox span{font-size:12px;color:var(--muted)}
.wchart{display:block;width:100%;height:auto;margin-top:8px;overflow:visible}
.u{padding:12px 0;border-top:1px solid var(--line2)}.u:first-child{border:0;padding-top:2px}.ut{display:flex;justify-content:space-between;gap:10px;align-items:baseline}.ut span{font-size:12px;color:var(--muted);white-space:nowrap}
.bar{display:flex;align-items:center;gap:10px;margin:7px 0 5px}.track{flex:1;height:12px;border-radius:0 5px 5px 0;background:var(--track);overflow:hidden}.fl{height:100%;background:var(--brand);border-radius:0 5px 5px 0}.bar .n{width:42px;text-align:right;font-variant-numeric:tabular-nums}
.us{display:flex;flex-wrap:wrap;gap:3px 14px;font-size:12.5px;color:var(--muted)}.us b{color:var(--ink2)}.us em{font-style:normal;font-size:11.5px;font-weight:800;border-radius:99px;padding:1px 8px;margin-left:2px}
.learn{list-style:none;margin:0;padding:0;display:grid;gap:8px}.learn li{background:var(--tint);border-radius:10px;padding:11px 14px}.learn p{margin:3px 0 0;font-size:13px;color:var(--ink2);white-space:pre-line;line-height:1.65}
.t-teacher{background:var(--tint);border-left:3px solid var(--brand);border-radius:0 12px 12px 0;padding:14px 16px}.t-teacher h3{margin:0 0 6px;font-size:13.5px}.t-teacher p{margin:0;line-height:1.75;white-space:pre-wrap}
.wh{font-weight:800;margin:14px 0 6px;font-size:14px}.w{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:8px}.ty{font-size:11.5px;font-weight:800;color:var(--brand)}
.wg{font-size:12.5px;color:var(--muted)}.wq{font-size:15px;font-weight:700;white-space:pre-line;margin-top:2px}.ans{margin-top:8px;font-size:13.5px;display:grid;gap:3px}.ans div{display:grid;grid-template-columns:52px 1fr}.ans i{font-style:normal;font-weight:800;font-size:12px;line-height:21px}.x{color:var(--bad)}.o{color:var(--good)}
.ex{margin:8px 0 0;padding-top:8px;border-top:1px dashed var(--line);font-size:13px;color:var(--ink2)}.none{color:var(--muted);text-align:center}
footer{margin-top:24px;padding-top:10px;border-top:1px solid var(--line);font-size:11.5px;color:var(--muted);display:flex;justify-content:space-between;gap:2px 10px;flex-wrap:wrap}
.ring{display:block;overflow:visible}.ring-fill{stroke-dashoffset:100}.in .ring-fill{stroke-dashoffset:var(--off);transition:stroke-dashoffset 1.1s cubic-bezier(.2,.7,.2,1)}
.fl{transform:scaleX(0);transform-origin:left}.in .fl{transform:none;transition:transform .9s cubic-bezier(.2,.7,.2,1)}
.wline{stroke-dasharray:100 100;stroke-dashoffset:100}.in .wline{stroke-dashoffset:0;transition:stroke-dashoffset 1.1s linear}.warea{opacity:0}.in .warea{opacity:1;transition:opacity .6s ease .6s}
.wdot{transform-box:fill-box;transform-origin:center;transform:scale(0)}.in .wdot{transform:none;transition:transform .45s cubic-bezier(.3,1.8,.5,1) var(--dl,0s)}
@media(max-width:700px){.sheet{padding:22px 16px;border-radius:0;border-width:0;margin:0}.r-top,.r-2{grid-template-columns:1fr}h1{font-size:23px}.who{text-align:left}}
@media(prefers-reduced-motion:reduce){.in *{transition:none!important}}
@media print{@page{margin:12mm}body{background:#fff}.sheet{border:0;margin:0;padding:0;max-width:none}.card,.w,.u,.row,.learn li,.t-teacher{break-inside:avoid}.units{break-inside:auto}h2,.wh{break-after:avoid}*{-webkit-print-color-adjust:exact;print-color-adjust:exact;transition:none!important}.ring-fill{stroke-dashoffset:var(--off)!important}.wline{stroke-dashoffset:0!important}.fl,.wdot{transform:none!important}.warea{opacity:1!important}}
`
