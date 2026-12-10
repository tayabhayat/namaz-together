import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

const SUPABASE_URL = 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const SECRET_KEY = 'sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz'

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'verification-artifacts/phase-2')

test.describe.configure({ mode: 'serial' })

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
})

test('unauthenticated redirect, auth pages a11y (WCAG 2.2 AA), and invite fragment stripping', async ({
  page,
}) => {
  const consoleErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByRole('heading', { level: 1, name: /Sign in to Namaz Together/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /Create an account/i })).toBeVisible()

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'login-light-1440.png'), fullPage: true })

  const loginAxe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(loginAxe.violations, JSON.stringify(loginAxe.violations, null, 2)).toEqual([])

  // Verify simplified registration page fields, password show/hide toggle, default Lahore city, and WCAG 2.2 AA
  await page.getByRole('link', { name: /Create an account/i }).click()
  await expect(page).toHaveURL(/\/register/)
  await expect(page.getByLabel(/Full name/i)).toBeVisible()
  await expect(page.getByLabel(/City/i)).toHaveValue('Lahore, Pakistan')
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(page.getByLabel(/^Password/i)).toHaveAttribute('type', 'text')
  const regAxe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(regAxe.violations, JSON.stringify(regAxe.violations, null, 2)).toEqual([])

  // Verify /invite#t=... immediately strips token from URL hash
  await page.goto('/invite#t=synthetic_fragment_token_123456', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1, name: /Invitation required/i })).toBeVisible()
  expect(page.url()).not.toContain('synthetic_fragment_token_123456')
  await expect(page.getByLabel(/Invitation code/i)).toHaveValue('synthetic_fragment_token_123456')

  expect(consoleErrors).toEqual([])
})

test('full E2E invite redemption -> onboarding -> privacy controls -> sign out against local Supabase', async ({
  page,
}) => {
  const adminClient = createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const suffix = Math.random().toString(36).slice(2, 8)
  const adminEmail = `e2e_admin_${suffix}@example.test`
  const memberEmail = `e2e_member_${suffix}@example.test`
  const password = `E2ePass!_${suffix}_99`

  const { data: adminCreated } = await adminClient.auth.admin.createUser({
    email: adminEmail,
    password,
    email_confirm: true,
  })
  const { data: memberCreated } = await adminClient.auth.admin.createUser({
    email: memberEmail,
    password,
    email_confirm: true,
  })
  if (!adminCreated.user || !memberCreated.user) {
    throw new Error('Failed to create E2E test users')
  }

  try {
    await adminClient
      .from('admin_roles')
      .insert({ user_id: adminCreated.user.id, role: 'super_admin' })

    // Issue invite as admin
    const adminSessionClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    await adminSessionClient.auth.signInWithPassword({ email: adminEmail, password })
    // Switch temporarily to invite_only to verify optional invite-only mode end-to-end
    await adminSessionClient.rpc('admin_set_registration_mode', { p_mode: 'invite_only' })

    const { data: invData, error: invErr } = await adminSessionClient.rpc(
      'issue_registration_invite',
      { p_expires_in_hours: 24 },
    )
    expect(invErr).toBeNull()
    const token = (invData as { token: string }).token

    // 1. User signs in -> redirected to /invite because invite_only mode is active
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/login', { waitUntil: 'networkidle' })
    await page.getByLabel(/Email address/i).fill(memberEmail)
    await page.getByLabel(/^Password/i).fill(password)
    await page.getByRole('button', { name: /^Sign in$/i }).click()

    await expect(page).toHaveURL(/\/invite/)

    // 2. Redeem invitation -> redirected to /onboarding
    await page.getByLabel(/Invitation code/i).fill(token)
    await page.getByRole('button', { name: /Redeem invitation/i }).click()
    await expect(page).toHaveURL(/\/onboarding/)

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'onboarding-light-1440.png'),
      fullPage: true,
    })

    // Verify approved Lahore/Karachi/Hanafi defaults are pre-populated
    await expect(page.getByLabel(/City/i)).toHaveValue('Lahore, Pakistan')
    await expect(page.getByLabel(/Timezone/i)).toHaveValue('Asia/Karachi')

    // 3. Complete onboarding -> lands on member overview
    await page.getByLabel(/^Username/i).fill(`e2e_user_${suffix}`)
    await page.getByLabel(/Display name/i).fill('E2E Member')
    await page.getByRole('button', { name: /Complete setup/i }).click()
    await expect(page).toHaveURL(/\/$/)

    // 4. Visit Privacy Settings -> verify all sharing OFF by default + a11y + screenshot
    await page.goto('/settings/privacy', { waitUntil: 'networkidle' })
    await expect(page.getByText(/Completely private/i)).toBeVisible()
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'privacy-light-1440.png'),
      fullPage: true,
    })

    const privacyAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(privacyAxe.violations, JSON.stringify(privacyAxe.violations, null, 2)).toEqual([])

    // 5. Sign out -> redirected to /login
    await page.getByRole('button', { name: /Sign out/i }).click()
    await expect(page).toHaveURL(/\/login/)
  } finally {
    await adminClient
      .from('app_settings')
      .update({ registration_mode: 'open' })
      .eq('key', 'global')
    await adminClient.auth.admin.deleteUser(adminCreated.user.id)
    await adminClient.auth.admin.deleteUser(memberCreated.user.id)
  }
})

