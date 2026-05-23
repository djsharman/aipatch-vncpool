import type { TsvWord } from './parse.js'

export interface OcrMatch {
  text: string
  x: number
  y: number
  width: number
  height: number
  center: { x: number; y: number }
  confidence: number
}

function groupWordsIntoLines(words: TsvWord[]): Array<{ text: string; x: number; y: number; width: number; height: number; conf: number }> {
  const lineMap = new Map<string, TsvWord[]>()
  for (const w of words) {
    const key = `${w.pageNum}-${w.blockNum}-${w.parNum}-${w.lineNum}`
    const line = lineMap.get(key)
    if (line) line.push(w)
    else lineMap.set(key, [w])
  }

  const lines: Array<{ text: string; x: number; y: number; width: number; height: number; conf: number }> = []
  for (const lineWords of lineMap.values()) {
    lineWords.sort((a, b) => a.left - b.left)
    const text = lineWords.map(w => w.text).join(' ')
    const x = lineWords[0].left
    const y = Math.min(...lineWords.map(w => w.top))
    const right = Math.max(...lineWords.map(w => w.left + w.width))
    const bottom = Math.max(...lineWords.map(w => w.top + w.height))
    const conf = lineWords.reduce((sum, w) => sum + w.conf, 0) / lineWords.length
    lines.push({ text, x, y, width: right - x, height: bottom - y, conf })
  }
  return lines
}

function toMatch(text: string, x: number, y: number, width: number, height: number, confidence: number): OcrMatch {
  return {
    text, x, y, width, height,
    center: { x: Math.round(x + width / 2), y: Math.round(y + height / 2) },
    confidence: Math.round(confidence * 10) / 10,
  }
}

function matchPhraseInLines(words: TsvWord[], query: string, matchMode: 'exact' | 'contains'): OcrMatch[] {
  const lines = groupWordsIntoLines(words)
  const matches: OcrMatch[] = []
  for (const line of lines) {
    if (matchMode === 'exact' && line.text.includes(query)) {
      matches.push(toMatch(query, line.x, line.y, line.width, line.height, line.conf))
    } else if (matchMode === 'contains' && line.text.toLowerCase().includes(query.toLowerCase())) {
      matches.push(toMatch(line.text, line.x, line.y, line.width, line.height, line.conf))
    }
  }
  return matches
}

function matchSingleWord(words: TsvWord[], query: string, matchMode: 'exact' | 'contains'): OcrMatch[] {
  const queryLower = query.toLowerCase()
  const matches: OcrMatch[] = []
  for (const w of words) {
    const isMatch = matchMode === 'exact'
      ? w.text === query
      : w.text.toLowerCase().includes(queryLower)
    if (isMatch) matches.push(toMatch(w.text, w.left, w.top, w.width, w.height, w.conf))
  }
  return matches
}

export function matchOcrResults(
  words: TsvWord[],
  query: string | null,
  matchMode: 'exact' | 'contains' | 'all',
): OcrMatch[] {
  if (matchMode === 'all') {
    return words
      .map(w => toMatch(w.text, w.left, w.top, w.width, w.height, w.conf))
      .sort((a, b) => b.confidence - a.confidence)
  }
  if (!query) return []

  const matches = query.includes(' ')
    ? matchPhraseInLines(words, query, matchMode)
    : matchSingleWord(words, query, matchMode)
  return matches.sort((a, b) => b.confidence - a.confidence)
}
