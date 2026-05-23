/**
 * E2E: text input methods and multi-click.
 *
 * Tests:
 *  - type_text with method="clipboard" (xclip + Ctrl+V, default paste key)
 *  - type_text with method="clipboard" + custom pasteKey
 *  - type_text with method="type" (xdotool key events)
 *  - type_text default method (clipboard when no browser active)
 *  - click with clickCount=2 (double-click via uinput)
 *  - click with clickCount=3 (triple-click)
 */
import {
  withLease, api, click, typeText, pressKey, screenshot, sleep,
  assert, assertEqual, section, summary,
} from './helpers.mjs'

await withLease(async ({ leaseId }) => {
  section('type_text — clipboard method')

  {
    const { status, body } = await api('/api/interact/type', {
      leaseId, text: 'echo CLIPBOARD_TEST', method: 'clipboard',
    })
    assertEqual(status, 200, 'clipboard method returns 200')
    assertEqual(body.method, 'clipboard', 'response reports method=clipboard')
  }

  section('type_text — clipboard method with custom pasteKey')

  {
    const { status, body } = await api('/api/interact/type', {
      leaseId, text: 'echo PASTE_KEY_TEST', method: 'clipboard', pasteKey: 'ctrl+shift+v',
    })
    assertEqual(status, 200, 'clipboard method with custom pasteKey returns 200')
    assertEqual(body.method, 'clipboard', 'response reports method=clipboard with custom pasteKey')
  }

  section('type_text — xdotool type method')

  {
    const { status, body } = await api('/api/interact/type', {
      leaseId, text: 'echo TYPE_TEST', method: 'type',
    })
    assertEqual(status, 200, 'type method returns 200')
    assertEqual(body.method, 'type', 'response reports method=type')
  }

  // Legacy "vnc" method should still work (maps to xdotool type)
  {
    const { status, body } = await api('/api/interact/type', {
      leaseId, text: 'echo VNC_TEST', method: 'vnc',
    })
    assertEqual(status, 200, 'vnc method returns 200')
    assertEqual(body.method, 'vnc', 'response reports method=vnc')
  }

  section('type_text — default method (no browser = clipboard)')

  {
    const { status, body } = await api('/api/interact/type', {
      leaseId, text: 'echo DEFAULT_TEST',
    })
    assertEqual(status, 200, 'default method returns 200')
    assertEqual(body.method, 'clipboard', 'default method is clipboard when no browser active')
  }

  section('click — single click (baseline)')

  {
    const { status, body } = await api('/api/interact/click', {
      leaseId, x: 500, y: 400,
    })
    assertEqual(status, 200, 'single click returns 200')
    assert(body.ok === true, 'single click ok=true')
  }

  section('click — double-click (clickCount=2)')

  {
    const { status, body } = await api('/api/interact/click', {
      leaseId, x: 500, y: 400, clickCount: 2,
    })
    assertEqual(status, 200, 'double-click returns 200')
    assert(body.ok === true, 'double-click ok=true')
    assertEqual(body.method, 'vnc', 'double-click uses vnc method')
  }

  section('click — triple-click (clickCount=3)')

  {
    const { status, body } = await api('/api/interact/click', {
      leaseId, x: 500, y: 400, clickCount: 3,
    })
    assertEqual(status, 200, 'triple-click returns 200')
    assert(body.ok === true, 'triple-click ok=true')
  }

  section('click — clickCount=1 is same as no clickCount')

  {
    const { status, body } = await api('/api/interact/click', {
      leaseId, x: 500, y: 400, clickCount: 1,
    })
    assertEqual(status, 200, 'clickCount=1 returns 200')
    assert(body.ok === true, 'clickCount=1 ok=true')
  }

  section('screenshot still works after input tests')

  {
    const res = await screenshot(leaseId, 'e2e-input-methods-test')
    assert(res.ok === true, 'screenshot after input tests succeeds')
  }
})

summary('input-methods')
