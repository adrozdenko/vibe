import { afterAll, expect, test } from 'bun:test'
import { page } from '../helpers/browser'
import { e2ePassword, uniqueEmail } from '../helpers/test'

afterAll(() => {
  page.close()
})

test('registers, restores the session, opens protected UI, and logs out', () => {
  const baseUrl = process.env.E2E_WEB_URL ?? 'http://localhost:5173'
  const email = uniqueEmail()
  const displayName = 'Web E2E User'

  // --- landing page ---
  page.open(`${baseUrl}/`)
  let snap = page.snapshot()
  expect(snap.hasText(/auth.*validation/i)).toBe(true)

  // submit empty form to trigger validation errors
  page.click(snap.requireRef('Create account'))
  snap = page.snapshot()
  expect(snap.hasText('Invalid email address')).toBe(true)
  expect(snap.hasText('Password must be at least 8 characters')).toBe(true)

  // partially fill form then switch to Login tab — Name field should disappear
  snap = page.snapshot()
  page.fill(snap.requireRef(/\bName\b/), 'A')
  page.fill(snap.requireRef(/\bEmail\b/), email)
  page.fill(snap.requireRef(/\bPassword\b/), e2ePassword)
  snap = page.snapshot()
  page.click(snap.requireRef(/tab.*login/i))
  snap = page.snapshot()
  expect(snap.hasText('Login')).toBe(true)
  // Name field no longer present after switching to Login tab
  expect(snap.findRef(/\bName\b/)).toBeUndefined()

  // switch back to Register and complete registration
  snap = page.snapshot()
  page.click(snap.requireRef(/tab.*register/i))
  snap = page.snapshot()
  page.fill(snap.requireRef(/\bName\b/), displayName)
  page.fill(snap.requireRef(/\bEmail\b/), email)
  page.fill(snap.requireRef(/\bPassword\b/), e2ePassword)
  snap = page.snapshot()
  page.click(snap.requireRef('Create account'))

  // --- session active page ---
  snap = page.snapshot()
  expect(snap.hasText('Session is active')).toBe(true)
  expect(snap.hasText(email)).toBe(true)

  // verify httpOnly refresh cookie is present
  const cookies = page.cookies()
  expect(cookies.some((c) => c.name === 'web_app_demo_refresh' && c.httpOnly)).toBe(true)

  // reload and verify session is restored from the cookie
  page.reload()
  snap = page.snapshot()
  expect(snap.hasText('Session is active')).toBe(true)

  // --- protected app page ---
  snap = page.snapshot()
  page.click(snap.requireRef('Open app'))
  snap = page.snapshot()
  expect(snap.hasText(displayName)).toBe(true)
  expect(snap.hasText(email)).toBe(true)

  // logout
  snap = page.snapshot()
  page.click(snap.requireRef('Logout'))
  snap = page.snapshot()
  expect(snap.hasText('Login required')).toBe(true)

  // navigate back to auth
  snap = page.snapshot()
  page.click(snap.requireRef('Go to auth'))
  snap = page.snapshot()
  expect(snap.hasText('Create account')).toBe(true)

  // --- login with wrong password ---
  snap = page.snapshot()
  page.click(snap.requireRef(/tab.*login/i))
  snap = page.snapshot()
  page.fill(snap.requireRef(/\bEmail\b/), email)
  page.fill(snap.requireRef(/\bPassword\b/), 'wrong-password')
  snap = page.snapshot()
  page.click(snap.requireRef(/button.*login/i))
  snap = page.snapshot()
  expect(snap.hasText('Invalid email or password')).toBe(true)

  // login with correct password
  snap = page.snapshot()
  page.fill(snap.requireRef(/\bPassword\b/), e2ePassword)
  snap = page.snapshot()
  page.click(snap.requireRef(/button.*login/i))
  snap = page.snapshot()
  expect(snap.hasText('Session is active')).toBe(true)
})
