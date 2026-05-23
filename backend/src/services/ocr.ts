/**
 * OCR text detection for vncPool displays using Tesseract.
 *
 * Takes a screenshot of the display, runs Tesseract in TSV mode,
 * parses the output, and returns text positions with bounding boxes.
 */

import { execFile } from 'child_process'
import { promisify } from 'util'
import { unlinkSync } from 'fs'
import { parseTesseractTsv } from './ocr/parse.js'
import { matchOcrResults, type OcrMatch } from './ocr/match.js'

export type { OcrMatch } from './ocr/match.js'
export { parseTesseractTsv } from './ocr/parse.js'
export { matchOcrResults } from './ocr/match.js'

const execFileAsync = promisify(execFile)

/**
 * Preprocess a screenshot for OCR using local mean subtraction (top-hat).
 *
 * Subtracts a blurred copy (local background estimate) from the original,
 * leaving only local contrast — text pops regardless of whether it sits on
 * a dark or light background. Critical for dark-mode UIs where global
 * normalization fails because the histogram is dominated by bright and
 * dark extremes elsewhere on screen.
 */
export async function preprocessForOcr(inputPath: string, outputPath: string): Promise<void> {
  await execFileAsync('convert', [
    inputPath,
    '-colorspace', 'Gray',
    '(', '+clone', '-blur', '0x20', ')',
    '+swap', '-compose', 'MinusDst', '-composite',
    '-normalize',
    outputPath,
  ], { timeout: 10000 })
}

/** Run Tesseract OCR on the display and find text matching the query.
 *
 *  Preprocessing uses local mean subtraction (top-hat transform) to
 *  enhance text of any contrast level — muted dark-mode labels, light
 *  text on dark toolbars, and normal high-contrast text all become
 *  readable in a single pass.
 *  PSM 11 (sparse text) handles UIs with icons mixed into text regions. */
export async function ocrLocate(
  displayNumber: number,
  query: string | null,
  matchMode: 'exact' | 'contains' | 'all',
): Promise<OcrMatch[]> {
  const ts = Date.now()
  const tmpFile = `/tmp/ocr_${displayNumber}_${ts}.png`
  const preprocessedFile = `/tmp/ocr_${displayNumber}_${ts}_pre.png`

  try {
    await execFileAsync('import', ['-window', 'root', tmpFile], {
      env: { ...process.env, DISPLAY: `:${displayNumber}` },
    })
    await preprocessForOcr(tmpFile, preprocessedFile)
    const { stdout } = await execFileAsync('tesseract', [
      preprocessedFile, '-', '--psm', '11', 'tsv',
    ], { timeout: 15000 })

    const words = parseTesseractTsv(stdout)
    return matchOcrResults(words, query, matchMode)
  } finally {
    try { unlinkSync(tmpFile) } catch { /* already gone */ }
    try { unlinkSync(preprocessedFile) } catch { /* already gone */ }
  }
}
