// Vitest global setup — runs once per worker before any tests.
//
// Points integration tests at the live TLS backend (self-signed cert) so that
// raw `npx vitest run` works the same way `make test-int` does. Without this,
// the pre-push hook runs vitest with no env vars and every stack-dependent
// test fails — which has tempted at least one Claude to delete tests instead
// of fixing the environment. See CLAUDE.md §"Own the test suite state".
//
// ??= only sets when unset, so CI or explicit overrides still win.

process.env.TEST_BASE_URL ??= 'https://127.0.0.1:7201'
process.env.NODE_TLS_REJECT_UNAUTHORIZED ??= '0'
