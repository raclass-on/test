// 붙여넣은 단어 목록 해석: 한 줄에 단어 하나, '영어 뜻' 순서.
// 엑셀 복사(탭 구분), 'apple 사과', 'apple - 사과', '1. apple: 사과', 'apple n. 사과' 모두 받는다.
const POS = /\s+((?:n|v|vi|vt|a|ad|adj|adv|prep|conj|pron|int|phr)\.)$/i

export function parseWords(text) {
  const words = [], errors = []
  const seen = new Set()
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim().replace(/^\d+\s*(?:[.)]\s*|\t\s*)/, '')
    if (!line) return
    let en = '', ko = ''
    const cells = line.split('\t').map((c) => c.trim()).filter(Boolean)
    if (cells.length >= 2) {
      en = cells[0]
      ko = cells.slice(1).join(' ')
    } else {
      const m = line.match(/^(.*?)[\s,:=\-–—]*([~([…]*[가-힣].*)$/)
      if (m) { en = m[1].trim(); ko = m[2].trim() }
    }
    const pos = en.match(POS)
    if (pos) { en = en.slice(0, pos.index); ko = `${pos[1]} ${ko}` }
    if (!/[a-z]/i.test(en) || /[가-힣]/.test(en) || !ko) errors.push(`${i + 1}번째 줄을 읽지 못했어요: ${raw.trim()}`)
    else if (seen.has(en.toLowerCase())) errors.push(`${i + 1}번째 줄은 이미 있는 단어예요: ${en}`)
    else { seen.add(en.toLowerCase()); words.push({ en, ko }) }
  })
  return { words, errors }
}

export const wordsToText = (words) => words.map((w) => `${w.en}\t${w.ko}`).join('\n')
