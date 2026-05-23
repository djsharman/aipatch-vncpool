import { describe, it, expect } from 'vitest'
import { isAlive } from '../../services/xvfb.js'

describe('xvfb.isAlive', () => {
  it('returns true for own process', () => {
    expect(isAlive(process.pid)).toBe(true)
  })

  it('returns false for non-existent PID', () => {
    // PID 999999 is almost certainly not a real process
    expect(isAlive(999999)).toBe(false)
  })
})
