export interface TsvWord {
  level: number
  pageNum: number
  blockNum: number
  parNum: number
  lineNum: number
  wordNum: number
  left: number
  top: number
  width: number
  height: number
  conf: number
  text: string
}

export function parseTesseractTsv(tsv: string): TsvWord[] {
  const lines = tsv.trim().split('\n')
  if (lines.length < 2) return []

  const words: TsvWord[] = []
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split('\t')
    if (cols.length < 12) continue
    const conf = parseInt(cols[10], 10)
    const text = cols[11].trim()
    if (!text || conf < 0) continue

    words.push({
      level: parseInt(cols[0], 10),
      pageNum: parseInt(cols[1], 10),
      blockNum: parseInt(cols[2], 10),
      parNum: parseInt(cols[3], 10),
      lineNum: parseInt(cols[4], 10),
      wordNum: parseInt(cols[5], 10),
      left: parseInt(cols[6], 10),
      top: parseInt(cols[7], 10),
      width: parseInt(cols[8], 10),
      height: parseInt(cols[9], 10),
      conf,
      text,
    })
  }
  return words
}
