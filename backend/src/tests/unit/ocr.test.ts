import { describe, it, expect } from 'vitest'
import { parseTesseractTsv, matchOcrResults } from '../../services/ocr.js'

// Real-world Tesseract TSV output format
const SAMPLE_TSV = `level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext
1\t1\t0\t0\t0\t0\t0\t0\t1920\t1080\t-1\t
2\t1\t1\t0\t0\t0\t100\t50\t400\t30\t-1\t
3\t1\t1\t1\t0\t0\t100\t50\t400\t30\t-1\t
4\t1\t1\t1\t1\t0\t100\t50\t400\t30\t-1\t
5\t1\t1\t1\t1\t1\t100\t50\t80\t30\t96\tLogin
5\t1\t1\t1\t1\t2\t200\t50\t60\t30\t94\tto
5\t1\t1\t1\t1\t3\t280\t50\t100\t30\t97\tMyApp
4\t1\t1\t1\t2\t0\t100\t100\t300\t25\t-1\t
5\t1\t1\t1\t2\t1\t100\t100\t120\t25\t92\tUsername
5\t1\t1\t1\t2\t2\t240\t100\t80\t25\t88\tField
4\t1\t1\t1\t3\t0\t500\t400\t100\t40\t-1\t
5\t1\t1\t1\t3\t1\t500\t400\t100\t40\t95\tLogin`

describe('parseTesseractTsv', () => {
  it('parses TSV output into word records', () => {
    const words = parseTesseractTsv(SAMPLE_TSV)
    expect(words.length).toBe(6)
    expect(words[0]).toEqual({
      level: 5, pageNum: 1, blockNum: 1, parNum: 1, lineNum: 1, wordNum: 1,
      left: 100, top: 50, width: 80, height: 30, conf: 96, text: 'Login',
    })
  })

  it('filters out empty text and negative confidence', () => {
    const words = parseTesseractTsv(SAMPLE_TSV)
    // All level 1-4 entries (empty text or negative conf) should be excluded
    for (const w of words) {
      expect(w.text.length).toBeGreaterThan(0)
      expect(w.conf).toBeGreaterThanOrEqual(0)
    }
  })

  it('returns empty array for empty input', () => {
    expect(parseTesseractTsv('')).toEqual([])
    expect(parseTesseractTsv('level\tpage_num\n')).toEqual([])
  })
})

describe('matchOcrResults', () => {
  const words = parseTesseractTsv(SAMPLE_TSV)

  describe('exact mode', () => {
    it('finds exact word match', () => {
      const matches = matchOcrResults(words, 'Username', 'exact')
      expect(matches.length).toBe(1)
      expect(matches[0].text).toBe('Username')
      expect(matches[0].x).toBe(100)
      expect(matches[0].y).toBe(100)
    })

    it('finds multiple matches of the same word', () => {
      const matches = matchOcrResults(words, 'Login', 'exact')
      // "Login" appears on line 1 and line 3
      expect(matches.length).toBe(2)
    })

    it('returns empty for no match', () => {
      expect(matchOcrResults(words, 'Logout', 'exact')).toEqual([])
    })

    it('is case-sensitive', () => {
      expect(matchOcrResults(words, 'login', 'exact')).toEqual([])
    })
  })

  describe('contains mode', () => {
    it('finds case-insensitive substring match', () => {
      const matches = matchOcrResults(words, 'login', 'contains')
      expect(matches.length).toBe(2)
    })

    it('matches partial words', () => {
      const matches = matchOcrResults(words, 'user', 'contains')
      expect(matches.length).toBe(1)
      expect(matches[0].text).toBe('Username')
    })
  })

  describe('all mode', () => {
    it('returns every word', () => {
      const matches = matchOcrResults(words, null, 'all')
      expect(matches.length).toBe(6)
    })

    it('sorts by confidence descending', () => {
      const matches = matchOcrResults(words, null, 'all')
      for (let i = 1; i < matches.length; i++) {
        expect(matches[i].confidence).toBeLessThanOrEqual(matches[i - 1].confidence)
      }
    })
  })

  describe('multi-word query', () => {
    it('finds multi-word phrase in exact mode', () => {
      const matches = matchOcrResults(words, 'Login to MyApp', 'exact')
      expect(matches.length).toBe(1)
    })

    it('finds multi-word phrase in contains mode', () => {
      const matches = matchOcrResults(words, 'login to', 'contains')
      expect(matches.length).toBe(1)
    })
  })

  describe('center coordinates', () => {
    it('computes center correctly', () => {
      const matches = matchOcrResults(words, 'Username', 'exact')
      expect(matches[0].center.x).toBe(160) // 100 + 120/2
      expect(matches[0].center.y).toBe(113) // 100 + 25/2, rounded
    })
  })

  it('returns empty for null query in non-all mode', () => {
    expect(matchOcrResults(words, null, 'exact')).toEqual([])
    expect(matchOcrResults(words, null, 'contains')).toEqual([])
  })
})

