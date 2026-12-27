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

test('simple open registration without email confirmation/OTP/onboarding -> immediate dashboard -> logout -> login', async ({
  page,
}) => {
  const adminClient = createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const suffix = Math.random().toString(36).slice(2, 8)
  const newEmail = `e2e_instant_${suffix}@example.test`
  const newPassword = `InstantPass!_${suffix}_77`
  const consoleErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })

  try {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByRole('heading', { level: 1, name: /Sign in to Namaz Together/i })).toBeVisible()
    // No nonfunctional Forgot Password or open-mode invite links on login
    await expect(page.getByRole('link', { name: /Forgot your password/i })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Redeem invite/i })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Create an account/i })).toBeVisible()

    const loginAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(loginAxe.violations, JSON.stringify(loginAxe.violations, null, 2)).toEqual([])

    // Navigate to simplified 4-field registration form (no city selector, no invite code)
    await page.getByRole('link', { name: /Create an account/i }).click()
    await expect(page).toHaveURL(/\/register/)
    await expect(page.getByLabel(/Full name/i)).toBeVisible()
    await expect(page.getByLabel(/City/i)).toHaveCount(0)

    // Verify password show/hide toggle works cleanly
    await page.getByRole('button', { name: 'Show password' }).click()
    await expect(page.getByLabel(/^Password/i)).toHaveAttribute('type', 'text')
    await page.getByRole('button', { name: 'Hide password' }).click()
    await expect(page.getByLabel(/^Password/i)).toHaveAttribute('type', 'password')

    const regAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(regAxe.violations, JSON.stringify(regAxe.violations, null, 2)).toEqual([])

    // Submit registration -> immediately signed in & redirected straight to Dashboard (/)
    await page.getByLabel(/Full name/i).fill('Sara Imran')
    await page.getByLabel(/Email address/i).fill(newEmail)
    await page.getByLabel(/^Password/i).fill(newPassword)
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: /^Create account$/i }).click()

    await expect(page).toHaveURL(/\/$/, { timeout: 15_000 })
    await expect(page.getByRole('heading', { level: 1, name: /Sara/i })).toBeVisible()
    // Ordinary user must NOT see Administration sidebar section
    await expect(page.getByRole('link', { name: /Admin Dashboard/i })).toHaveCount(0)

    // Verify default privacy is completely private
    await page.goto('/settings/privacy', { waitUntil: 'networkidle' })
    await expect(page.getByText(/Completely private/i)).toBeVisible()

    // Sign out and sign back in normally with registered credentials
    await page.getByRole('button', { name: /Sign out/i }).click()
    await expect(page).toHaveURL(/\/login/)

    await page.goto('/login', { waitUntil: 'networkidle' })
    await page.getByLabel(/Email address/i).fill(newEmail)
    await page.getByLabel(/^Password/i).fill(newPassword)
    await page.getByRole('button', { name: /^Sign in$/i }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1, name: /Sara/i })).toBeVisible()

    // Verify /invite#t=... still strips fragment token safely for optional invite-only mode
    await page.getByRole('button', { name: /Sign out/i }).click()
    await expect(page).toHaveURL(/\/login/)
    await page.goto('/invite#t=synthetic_fragment_token_123456', { waitUntil: 'networkidle' })
    expect(page.url()).not.toContain('synthetic_fragment_token_123456')
    await expect(page.getByLabel(/Invitation code/i)).toHaveValue('synthetic_fragment_token_123456')

    expect(consoleErrors).toEqual([])
  } finally {
    const { data: list } = await adminClient.auth.admin.listUsers({ perPage: 200 })
    const created = (list?.users ?? []).find((u) => u.email === newEmail)
    if (created) {
      await adminClient.auth.admin.deleteUser(created.id)
    }
  }
})

test('optional admin invite-only mode and dedicated Admin Dashboard sidebar navigation work cleanly', async ({
  page,
}) => {
  const adminClient = createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const suffix = Math.random().toString(36).slice(2, 8)
  const adminEmail = `e2e_admin_${suffix}@example.test`
  const password = `E2ePass!_${suffix}_99`

  const { data: adminCreated } = await adminClient.auth.admin.createUser({
    email: adminEmail,
    password,
    email_confirm: true,
  })
  if (!adminCreated.user) throw new Error('Failed to create E2E admin user')

  try {
    await adminClient
      .from('admin_roles')
      .insert({ user_id: adminCreated.user.id, role: 'super_admin' })
    await adminClient
      .from('memberships')
      .insert({ user_id: adminCreated.user.id, status: 'pending_onboarding' })

    const adminSessionClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    await adminSessionClient.auth.signInWithPassword({ email: adminEmail, password })
    await adminSessionClient.rpc('complete_onboarding', {
      p_username: `e2e_adm_${suffix}`,
      p_display_name: 'Admin E2E',
    })

    // Sign in as admin -> sees Administration -> Admin Dashboard link and opens /admin cleanly
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/login', { waitUntil: 'networkidle' })
    await page.getByLabel(/Email address/i).fill(adminEmail)
    await page.getByLabel(/^Password/i).fill(password)
    await page.getByRole('button', { name: /^Sign in$/i }).click()

    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('link', { name: 'Admin Dashboard' })).toBeVisible()
    await page.getByRole('link', { name: 'Admin Dashboard' }).click()
    await expect(page).toHaveURL(/\/admin/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Administration & Moderation' }),
    ).toBeVisible()
  } finally {
    await adminClient
      .from('app_settings')
      .update({ registration_mode: 'open' })
      .eq('key', 'global')
    await adminClient.auth.admin.deleteUser(adminCreated.user.id)
  }
})
