import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

const SUPABASE_URL = 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const SECRET_KEY = 'sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz'

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'verification-artifacts/phase-3')

const ALL_EIGHT_WIDTHS = [320, 375, 390, 768, 1024, 1280, 1440, 1920] as const

function localKarachiDate(offsetDays = 0): string {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const y = Number(parts.find((p) => p.type === 'year')?.value)
  const m = Number(parts.find((p) => p.type === 'month')?.value)
  const d = Number(parts.find((p) => p.type === 'day')?.value)
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate(),
  ).padStart(2, '0')}`
}

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
})

test('Phase 3 full E2E: dashboard logging, persistence, calendar, analytics, 8 viewports, light/dark screenshots & a11y', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const adminClient = createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const suffix = Math.random().toString(36).slice(2, 8)
  const adminEmail = `p3_e2e_admin_${suffix}@example.test`
  const memberEmail = `p3_e2e_member_${suffix}@example.test`
  const emptyMemberEmail = `p3_e2e_empty_${suffix}@example.test`
  const password = `P3E2ePass!_${suffix}_88`

  const createdIds: string[] = []
  const consoleErrors: string[] = []
  const failedRequests: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.method()} ${req.url()}`)
  })

  try {
    const createActiveMember = async (email: string, username: string, displayName: string) => {
      const { data: u } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      })
      if (!u.user) throw new Error('Create user failed')
      createdIds.push(u.user.id)

      const userClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
      await userClient.auth.signInWithPassword({ email, password })

      const { data: inv } = await adminSession.rpc('issue_registration_invite', {
        p_expires_in_hours: 24,
      })
      await userClient.rpc('redeem_registration_invite', {
        p_token: (inv as { token: string }).token,
      })
      await userClient.rpc('complete_onboarding', {
        p_username: username,
        p_display_name: displayName,
      })
      return { user: u.user, client: userClient }
    }

    const { data: adminCreated } = await adminClient.auth.admin.createUser({
      email: adminEmail,
      password,
      email_confirm: true,
    })
    if (!adminCreated.user) throw new Error('Create admin failed')
    createdIds.push(adminCreated.user.id)
    await adminClient
      .from('admin_roles')
      .insert({ user_id: adminCreated.user.id, role: 'super_admin' })

    const adminSession = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    await adminSession.auth.signInWithPassword({ email: adminEmail, password })

    const active = await createActiveMember(memberEmail, `p3_member_${suffix}`, 'Ahmad Khan')
    await createActiveMember(emptyMemberEmail, `p3_empty_${suffix}`, 'Bilal Empty')

    // Seed 10 days of realistic synthetic prayer logs in parallel for active member
    const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
    const seedPromises: PromiseLike<unknown>[] = []
    for (let offset = -10; offset <= -1; offset++) {
      const d = localKarachiDate(offset)
      for (const p of prayers) {
        if (offset === -4) {
          seedPromises.push(
            active.client.rpc('upsert_my_prayer', {
              p_local_date: d,
              p_prayer: p,
              p_status: 'excused',
            }),
          )
        } else if (offset === -6 && p === 'fajr') {
          seedPromises.push(
            active.client.rpc('upsert_my_prayer', {
              p_local_date: d,
              p_prayer: p,
              p_status: 'missed',
            }),
          )
        } else if (offset === -8 && p === 'isha') {
          // Leave unlogged
        } else {
          seedPromises.push(
            active.client.rpc('upsert_my_prayer', {
              p_local_date: d,
              p_prayer: p,
              p_status: 'prayed',
            }),
          )
        }
      }
    }
    await Promise.all(seedPromises)

    // Sign in as active member
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/login', { waitUntil: 'networkidle' })
    await page.getByLabel(/Email address/i).fill(memberEmail)
    await page.getByLabel(/Password/i).fill(password)
    await page.getByRole('button', { name: /^Sign in$/i }).click()

    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1, name: /Ahmad/i })).toBeVisible()
    await expect(page.getByTestId('current-streak-value')).toContainText('4')

    // Log Fajr & Dhuhr as prayed, Asr as excused -> verify live ratio 2 / 4
    await page.getByRole('button', { name: 'Mark Fajr as prayed' }).click()
    await page.getByRole('button', { name: 'Mark Dhuhr as prayed' }).click()
    await page.getByRole('button', { name: 'Mark Asr as excused' }).click()
    await expect(page.getByTestId('daily-completion-ratio')).toHaveText('2 / 4')

    // Reload page and confirm database persistence!
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.getByTestId('daily-completion-ratio')).toHaveText('2 / 4')
    await expect(page.getByRole('button', { name: 'Mark Fajr as prayed' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    // Desktop Dashboard screenshots (Light & Dark) + WCAG 2.2 AA audit
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'dashboard-light-1440.png'),
      fullPage: true,
    })
    const dashLightAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(dashLightAxe.violations, JSON.stringify(dashLightAxe.violations, null, 2)).toEqual([])

    await page.getByRole('button', { name: 'Dark theme' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'dashboard-dark-1440.png'),
      fullPage: true,
    })
    const dashDarkAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(dashDarkAxe.violations, JSON.stringify(dashDarkAxe.violations, null, 2)).toEqual([])

    // Mobile Dashboard screenshots (375px Light & Dark — wait for theme transition to settle)
    await page.setViewportSize({ width: 375, height: 812 })
    await page.getByRole('button', { name: 'Light theme' }).click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    await page.waitForTimeout(300)
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'dashboard-light-375.png'),
      fullPage: true,
    })
    await page.getByRole('button', { name: 'Dark theme' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.waitForTimeout(300)
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'dashboard-dark-375.png'),
      fullPage: true,
    })
    await page.getByRole('button', { name: 'Light theme' }).click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    await page.waitForTimeout(300)

    // Verify 0 horizontal overflow across ALL 8 viewports on Dashboard
    for (const width of ALL_EIGHT_WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      expect(overflow, `Dashboard overflow at ${width}px`).toBe(false)
    }

    // Test Historical navigation on Dashboard (Previous day -> Today)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.getByRole('button', { name: 'Previous day' }).click()
    await expect(page.getByText('Historical day')).toBeVisible()
    await page.getByRole('button', { name: 'Today' }).click()
    await expect(page.getByTestId('daily-completion-ratio')).toHaveText('2 / 4')

    // History Calendar page: screenshot + a11y + 8-viewport check
    await page.goto('/calendar', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1, name: 'Prayer History' })).toBeVisible()
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'calendar-light-1440.png'),
      fullPage: true,
    })
    const calAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(calAxe.violations, JSON.stringify(calAxe.violations, null, 2)).toEqual([])

    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      expect(overflow, `Calendar overflow at ${width}px`).toBe(false)
    }

    // Analytics page: screenshot + range switching + a11y + overflow check
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/analytics', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1, name: 'Personal Analytics' })).toBeVisible()
    await expect(page.getByTestId('analytics-consistency')).not.toHaveText('N/A')
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'analytics-light-1440.png'),
      fullPage: true,
    })

    // Switch ranges (Weekly, Quarter, Yearly) cleanly
    await page.getByRole('button', { name: 'Weekly (7d)' }).click()
    await page.getByRole('button', { name: 'Yearly (365d)' }).click()

    const analyticsAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(analyticsAxe.violations, JSON.stringify(analyticsAxe.violations, null, 2)).toEqual([])

    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      expect(overflow, `Analytics overflow at ${width}px`).toBe(false)
    }

    // Sign out & sign in as fresh user with 0 records to verify Empty Analytics state
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.getByRole('button', { name: /Sign out/i }).click()
    await expect(page).toHaveURL(/\/login/)

    await page.getByLabel(/Email address/i).fill(emptyMemberEmail)
    await page.getByLabel(/Password/i).fill(password)
    await page.getByRole('button', { name: /^Sign in$/i }).click()
    await expect(page).toHaveURL(/\/analytics/)
    await expect(page.getByText('No prayer records yet')).toBeVisible()
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'analytics-empty-1440.png'),
      fullPage: true,
    })

    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([])
    expect(failedRequests, `Failed requests: ${failedRequests.join('; ')}`).toEqual([])
  } finally {
    for (const uid of createdIds) {
      await adminClient.auth.admin.deleteUser(uid)
    }
  }
})

