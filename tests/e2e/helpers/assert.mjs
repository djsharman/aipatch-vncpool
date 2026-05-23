let _passed = 0
let _failed = 0

export function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`)
    _passed++
  } else {
    console.error(`  ✗ ${message}`)
    _failed++
  }
}

export function assertEqual(actual, expected, message) {
  const ok = actual === expected
  if (ok) {
    console.log(`  ✓ ${message}`)
    _passed++
  } else {
    console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
    _failed++
  }
}

export function assertApprox(actual, expected, tolerance, message) {
  const ok = Math.abs(actual - expected) <= tolerance
  if (ok) {
    console.log(`  ✓ ${message}`)
    _passed++
  } else {
    console.error(`  ✗ ${message} — expected ${expected}±${tolerance}, got ${actual}`)
    _failed++
  }
}

export function section(name) {
  console.log(`\n── ${name}`)
}

export function summary(suiteName) {
  const total = _passed + _failed
  console.log(`\n${suiteName}: ${_passed}/${total} passed${_failed > 0 ? ` (${_failed} FAILED)` : ''}`)
  if (_failed > 0) process.exitCode = 1
}
