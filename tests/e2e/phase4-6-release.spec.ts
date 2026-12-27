import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

const SUPABASE_URL = 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const SECRET_KEY = 'sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz'

const FINAL_SHOTS_DIR = path.resolve(process.cwd(), 'verification-artifacts/final')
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
  fs.mkdirSync(FINAL_SHOTS_DIR, { recursive: true })
})

test('Phases 4–6 complete release E2E: community, circles, prayer times, challenges, qaza, notifications, admin, legal, keyboard & WCAG 2.2 AA', async ({
  page,
}, testInfo) => {
  test.setTimeout(180_000)
  const captureShots = testInfo.project.name === 'chromium'
  const adminService = createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const suffix = Math.random().toString(36).slice(2, 8)
  const password = `RelTest!_${suffix}_99`

  const createdIds: string[] = []
  let createdAnnId: string | null = null
  const consoleErrors: string[] = []
  const failedRequests: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.method()} ${req.url()}`)
  })

  async function runAxe(label: string) {
    await page.waitForTimeout(500)
    const res = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(res.violations, `WCAG violations on ${label}: ${JSON.stringify(res.violations, null, 2)}`).toEqual([])
  }

  try {
    // 1. Provision Admin + Member A + Member B
    const createAccount = async (
      label: string,
      displayName: string,
      makeAdmin = false,
      issuerClient?: ReturnType<typeof createClient>,
    ) => {
      const email = `rel_${label}_${suffix}@example.test`
      const username = `rel_${label}_${suffix}`
      const { data: u, error } = await adminService.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      })
      if (error || !u.user) throw new Error(`Create ${label} failed: ${error?.message}`)
      createdIds.push(u.user.id)

      if (makeAdmin) {
        await adminService.from('admin_roles').insert({ user_id: u.user.id, role: 'super_admin' })
      }

      const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
      await client.auth.signInWithPassword({ email, password })

      const issuer = issuerClient ?? client
      const { data: inv } = await issuer.rpc('issue_registration_invite', { p_expires_in_hours: 24 })
      await client.rpc('redeem_registration_invite', {
        p_token: (inv as { token: string }).token,
      })
      await client.rpc('complete_onboarding', {
        p_username: username,
        p_display_name: displayName,
        p_timezone: 'Asia/Karachi',
        p_city: 'Lahore, Pakistan',
        p_city_lat: 31.5204,
        p_city_lng: 74.3587,
        p_calculation_method: 'Karachi',
        p_madhab: 'Hanafi',
      })
      return { id: u.user.id, email, username, displayName, client }
    }

    const admin = await createAccount('admin', 'Tariq Admin', true)
    const memberA = await createAccount('alpha', 'Ayesha Siddiqui', false, admin.client)
    const memberB = await createAccount('bravo', 'Usman Farooq', false, admin.client)

    // Seed prayer logs for Member A & Member B + enable opt-in sharing for Member B
    const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
    const seedOps: PromiseLike<unknown>[] = []
    for (let offset = -5; offset <= -1; offset++) {
      const d = localKarachiDate(offset)
      for (const p of prayers) {
        seedOps.push(
          admin.client.rpc('upsert_my_prayer', { p_local_date: d, p_prayer: p, p_status: 'prayed' }),
        )
        seedOps.push(
          memberB.client.rpc('upsert_my_prayer', {
            p_local_date: d,
            p_prayer: p,
            p_status: 'prayed',
          }),
        )
      }
    }
    await Promise.all(seedOps)

    // Member B opts into directory + daily count + streak + weekly summary
    await memberB.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: true,
      p_share_prayer_indicators: true,
      p_share_weekly_summary: true,
      p_share_monthly_summary: false,
      p_share_current_streak: true,
    })

    // Admin seeds a private Qaza entry so Qaza page displays real persisted data
    const { error: qazaErr } = await admin.client.rpc('add_my_qaza', {
      p_prayer: 'fajr',
      p_original_date: localKarachiDate(-10),
      p_note: 'Travel morning make-up',
    })
    expect(qazaErr).toBeNull()

    // Admin publishes a community announcement to verify Dashboard banner
    const announcementTitle = `Welcome Friends & Family (${suffix})`
    const { data: annId } = await admin.client.rpc('admin_publish_announcement', {
      p_title: announcementTitle,
      p_body: 'All sharing preferences remain private by default until you opt in.',
    })
    createdAnnId = (annId as string | null) ?? null

    // 2. Verify public legal pages & 404 before login
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/privacy', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible()
    await runAxe('privacy-policy')

    await page.goto('/terms', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1, name: 'Terms of Use' })).toBeVisible()
    await runAxe('terms-of-use')

    await page.goto('/does-not-exist-route', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()

    // 3. Sign in as Admin (who is also an active member)
    await page.goto('/login', { waitUntil: 'networkidle' })
    // Verify Google OAuth button is NOT shown when VITE_ENABLE_GOOGLE_OAUTH is unset/false
    await expect(page.getByRole('button', { name: /Continue with Google/i })).toHaveCount(0)
    await page.getByLabel(/Email address/i).fill(admin.email)
    await page.getByLabel(/^Password/i).fill(password)
    await page.getByRole('button', { name: /^Sign in$/i }).click()

    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1, name: /Tariq/i })).toBeVisible()
    await expect(page.getByText(announcementTitle)).toBeVisible()
    await expect(page.getByTestId('dashboard-next-countdown')).toBeVisible()

    // Keyboard navigation smoke test: Tab focuses Skip Link -> Enter moves focus to #main-content
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()

    if (captureShots) {
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'dashboard-light-1440.png'),
        fullPage: true,
      })
      await runAxe('dashboard-light')

      await page.getByRole('button', { name: 'Dark theme' }).click()
      await expect(page.locator('html')).toHaveClass(/dark/)
      await page.waitForTimeout(200)
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'dashboard-dark-1440.png'),
        fullPage: true,
      })
      await runAxe('dashboard-dark')

      // Mobile 375 light + dark
      await page.setViewportSize({ width: 375, height: 812 })
      await page.waitForTimeout(200)
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'dashboard-dark-375.png'),
        fullPage: true,
      })
      await page.getByRole('button', { name: 'Light theme' }).click()
      await expect(page.locator('html')).not.toHaveClass(/dark/)
      await page.waitForTimeout(200)
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'dashboard-light-375.png'),
        fullPage: true,
      })
      await page.setViewportSize({ width: 1440, height: 900 })
    }

    // 4. Friends (Find Friends & Member Profile + Supportive Reaction)
    await page.goto('/community', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1, name: 'Friends' })).toBeVisible()
    await page.getByRole('tab', { name: 'Find Friends' }).click()
    await page.getByRole('textbox', { name: /Search registered members/i }).fill(memberB.username)
    await expect(page.getByText('Usman Farooq')).toBeVisible()
    // Member A is NOT directory-visible, so must not appear
    await expect(page.getByText('Ayesha Siddiqui')).toHaveCount(0)
    await runAxe('community')
    if (captureShots) {
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'community-light-1440.png'),
        fullPage: true,
      })
    }

    // Navigate to Member B profile and send a supportive Dua reaction
    await page.getByRole('link', { name: 'View profile' }).first().click()
    await expect(page).toHaveURL(new RegExp(`/u/${memberB.username}`))
    await expect(page.getByRole('heading', { level: 1, name: 'Usman Farooq' })).toBeVisible()
    await page.getByRole('button', { name: 'Dua' }).click()
    await expect(page.getByRole('button', { name: /Dua \(Sent\)/i })).toBeVisible()
    await runAxe('member-profile')
    if (captureShots) {
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'member-profile-light-1440.png'),
        fullPage: true,
      })
    }

    // 5. Private Prayer Circles
    await page.goto('/circles', { waitUntil: 'networkidle' })
    await expect(
      page.getByRole('heading', { level: 1, name: 'Private Prayer Circles' }),
    ).toBeVisible()
    await page.getByLabel(/Circle name/i).fill('Family Fajr Circle')
    await page.getByLabel(/Description/i).fill('Quiet accountability for our household')
    await page.getByRole('button', { name: 'Create circle' }).click()
    await expect(page).toHaveURL(/\/circles\//)
    await expect(page.getByRole('heading', { level: 1, name: 'Family Fajr Circle' })).toBeVisible()
    await runAxe('circle-detail')
    if (captureShots) {
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'circle-detail-light-1440.png'),
        fullPage: true,
      })
    }

    // 6. Prayer Times (Adhan JS)
    await page.goto('/prayer-times', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1, name: 'Prayer Times' })).toBeVisible()
    await expect(page.getByText(/Sunrise/i).first()).toBeVisible()
    await expect(page.getByText(/Lahore, Pakistan/i).first()).toBeVisible()
    await runAxe('prayer-times')
    if (captureShots) {
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'prayer-times-light-1440.png'),
        fullPage: true,
      })
    }

    // 7. Challenges
    await page.goto('/challenges', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1, name: 'Consistency Challenges' })).toBeVisible()
    await page.getByLabel(/Challenge title/i).fill('Ramadan Prep Fajr Focus')
    await page.getByRole('button', { name: 'Create challenge' }).click()
    await expect(page.getByText('Ramadan Prep Fajr Focus')).toBeVisible()
    await runAxe('challenges')
    if (captureShots) {
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'challenges-light-1440.png'),
        fullPage: true,
      })
    }

    // 8. Private Qaza (verify seeded entry + live UI addition)
    await page.goto('/qaza', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1, name: 'Private Qaza Tracker' })).toBeVisible()
    await expect(page.getByText('Travel morning make-up')).toBeVisible()
    await page.getByLabel(/Private note/i).fill('Added via UI form')
    await page.getByRole('button', { name: /Add entry/i }).click()
    await expect(page.getByText('Added via UI form')).toBeVisible()
    await runAxe('qaza')
    if (captureShots) {
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'qaza-light-1440.png'),
        fullPage: true,
      })
    }

    // 9. Notifications & Reminders
    await page.goto('/notifications', { waitUntil: 'networkidle' })
    await expect(
      page.getByRole('heading', { level: 1, name: /Notifications & Reminders/i }),
    ).toBeVisible()
    await runAxe('notifications')

    // 10. Admin Dashboard
    await page.goto('/admin', { waitUntil: 'networkidle' })
    await expect(
      page.getByRole('heading', { level: 1, name: 'Administration & Moderation' }),
    ).toBeVisible()
    await expect(page.getByText('Active members', { exact: true })).toBeVisible()
    await runAxe('admin')
    if (captureShots) {
      await page.screenshot({
        path: path.join(FINAL_SHOTS_DIR, 'admin-light-1440.png'),
        fullPage: true,
      })
    }

    // 11. 8-Viewport Zero-Overflow Audit across key pages (Chromium)
    if (captureShots) {
      for (const route of ['/', '/community', '/prayer-times', '/qaza', '/admin']) {
        await page.goto(route, { waitUntil: 'networkidle' })
        for (const width of ALL_EIGHT_WIDTHS) {
          await page.setViewportSize({ width, height: 900 })
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
          )
          expect(overflow, `Horizontal overflow on ${route} at ${width}px`).toBe(false)
        }
      }
    }

    // Suppress unused variable warning for memberA
    expect(memberA.username).toBeTruthy()
    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([])
    expect(failedRequests, `Failed requests: ${failedRequests.join('; ')}`).toEqual([])
  } finally {
    if (createdAnnId) {
      await adminService.from('announcements').delete().eq('id', createdAnnId)
    }
    await adminService.from('announcements').delete().eq('title', 'Welcome Friends & Family')
    for (const uid of createdIds) {
      await adminService.auth.admin.deleteUser(uid)
    }
  }
})

