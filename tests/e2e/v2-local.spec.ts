import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const SECRET_KEY = 'sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz'

const ALL_NINE_WIDTHS = [320, 360, 375, 390, 414, 430, 768, 1024, 1440] as const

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

test('Namaz Together V2 mobile UX, PWA assets, 5-tab nav, 1-tap logging, friends, circles v2, share cards & 9-viewport audit', async ({
  page,
  request,
}) => {
  test.setTimeout(150_000)

  const adminService = createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const suffix = Math.random().toString(36).slice(2, 8)
  const password = `V2Local!_${suffix}_77`
  const createdIds: string[] = []
  const consoleErrors: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })

  async function createMember(label: string, displayName: string, isAdmin = false) {
    const email = `v2_${label}_${suffix}@example.test`
    const { data: u, error } = await adminService.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    if (error || !u.user) throw new Error(`Create ${label} failed: ${error?.message}`)
    createdIds.push(u.user.id)

    if (isAdmin) {
      await adminService.from('admin_roles').insert({ user_id: u.user.id, role: 'super_admin' })
    }

    const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    await client.auth.signInWithPassword({ email, password })
    const { error: regErr } = await client.rpc('register_and_activate_account', {
      p_display_name: displayName,
      p_city: 'Lahore, Pakistan',
      p_city_lat: 31.5204,
      p_city_lng: 74.3587,
      p_timezone: 'Asia/Karachi',
      p_calculation_method: 'Karachi',
      p_madhab: 'Hanafi',
      p_terms_accepted: true,
    })
    if (regErr) throw new Error(`Activation failed: ${regErr.message}`)
    const { data: prof } = await client
      .from('profiles')
      .select('username')
      .eq('user_id', u.user.id)
      .single()
    return { id: u.user.id, email, username: prof!.username, client }
  }

  try {
    // 1. PWA static assets sanity check
    const manifestRes = await request.get('/manifest.webmanifest')
    expect(manifestRes.status()).toBe(200)
    const manifest = await manifestRes.json()
    expect(manifest.name).toBe('Namaz Together')
    expect(manifest.short_name).toBe('Namaz')
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons.length).toBeGreaterThanOrEqual(4)

    const swRes = await request.get('/sw.js')
    expect(swRes.status()).toBe(200)
    const offlineRes = await request.get('/offline.html')
    expect(offlineRes.status()).toBe(200)

    // 2. Provision two active members + seed 7 days of logs, follow, and direct circle invite
    const memberA = await createMember('owner', 'Maryam Raza', true)
    const memberB = await createMember('friend', 'Hamza Qureshi', false)

    const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
    const ops: PromiseLike<unknown>[] = []
    for (let offset = -7; offset <= -1; offset++) {
      const d = localKarachiDate(offset)
      for (const p of prayers) {
        ops.push(
          memberA.client.rpc('upsert_my_prayer', { p_local_date: d, p_prayer: p, p_status: 'prayed' }),
        )
        ops.push(
          memberB.client.rpc('upsert_my_prayer', { p_local_date: d, p_prayer: p, p_status: 'prayed' }),
        )
      }
    }
    await Promise.all(ops)

    await memberA.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: false,
      p_share_prayer_indicators: false,
      p_share_weekly_summary: false,
      p_share_monthly_summary: false,
      p_share_current_streak: false,
    })
    await memberB.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: true,
      p_share_prayer_indicators: true,
      p_share_weekly_summary: true,
      p_share_monthly_summary: true,
      p_share_current_streak: true,
    })
    await memberA.client.rpc('follow_member', { p_username: memberB.username })

    // Member B creates a circle and sends a direct @username invitation to Member A
    const { data: circleData } = await memberB.client.rpc('create_circle', {
      p_name: 'Cousins Prayer Circle',
      p_description: 'Private family encouragement',
    })
    const circleId = (circleData as { id: string }).id
    await memberB.client.rpc('set_my_circle_sharing_v2', {
      p_circle_id: circleId,
      p_share_daily_count: true,
      p_share_prayer_indicators: true,
      p_share_weekly_summary: true,
      p_share_monthly_summary: true,
      p_share_current_streak: true,
    })
    const { error: invErr } = await memberB.client.rpc('send_circle_member_invite', {
      p_circle_id: circleId,
      p_target_username: memberA.username,
    })
    expect(invErr).toBeNull()

    // 3. Sign in on mobile 375x812
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/login', { waitUntil: 'networkidle' })
    await page.getByLabel(/Email address/i).fill(memberA.email)
    await page.getByLabel(/^Password/i).fill(password)
    await page.getByRole('button', { name: /^Sign in$/i }).click()
    await expect(page).toHaveURL(/\/$/)

    // Verify 5-tab mobile bottom nav
    const bottomNav = page.locator('nav[aria-label="Mobile bottom navigation"]')
    await expect(bottomNav).toBeVisible()
    for (const tab of ['Today', 'Progress', 'Friends', 'Circles', 'More']) {
      await expect(bottomNav.getByText(tab, { exact: true })).toBeVisible()
    }

    // Verify mobile secondary actions tray (`⋯`) on Today for Excused logging
    await page.getByRole('button', { name: 'More status options for Asr' }).click()
    await page.getByRole('button', { name: 'Mark Asr as excused' }).click()
    await expect(page.getByTestId('daily-completion-ratio')).toHaveText('0 / 4')

    // 4. Friends feed (deduplicated) + supportive reaction
    await bottomNav.getByRole('link', { name: 'Friends' }).click()
    await expect(page).toHaveURL(/\/community$/)
    await expect(page.getByText('Hamza Qureshi')).toHaveCount(1)
    await page.getByRole('button', { name: 'MashaAllah' }).click()
    await expect(page.getByRole('button', { name: /MashaAllah \(Sent\)/i })).toBeVisible()

    // 5. Circles: accept direct in-app invite privately, then inspect Daily/Weekly/Monthly views
    await bottomNav.getByRole('link', { name: 'Circles' }).click()
    await expect(page).toHaveURL(/\/circles$/)
    await expect(page.getByText('Cousins Prayer Circle')).toBeVisible()
    await page.getByRole('button', { name: 'Join privately' }).click()
    await expect(page).toHaveURL(new RegExp(`/circles/${circleId}`))

    await expect(page.getByRole('tab', { name: 'Daily' })).toBeVisible()
    await expect(page.getByText('Sharing disabled for this circle.')).toBeVisible()
    await page.getByRole('tab', { name: 'Weekly' }).click()
    await expect(page.getByText(/completed in last 7 days/i)).toBeVisible()
    await page.getByRole('tab', { name: 'Monthly' }).click()
    await expect(page.getByText(/completed in last 30 days/i)).toBeVisible()

    // 6. Progress -> Analytics & Recap -> Share card modal with 4 card options
    await page.goto('/analytics', { waitUntil: 'networkidle' })
    await expect(page.getByText('Personal milestones')).toBeVisible()
    await page.getByRole('button', { name: 'Share card' }).click()
    for (const label of ['Weekly', 'Monthly', 'Milestones', 'Challenge']) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible()
    }
    await page.getByRole('button', { name: 'Challenge', exact: true }).click()
    await expect(page.getByText(/Consistency Challenge/i)).toBeVisible()
    await page.getByRole('button', { name: 'Close dialog' }).click()

    // 7. More -> Help & Admin rollout controls + WCAG 2.2 AA check
    await page.goto('/more', { waitUntil: 'networkidle' })
    const moreAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(moreAxe.violations, JSON.stringify(moreAxe.violations, null, 2)).toEqual([])

    await page.goto('/admin', { waitUntil: 'networkidle' })
    await expect(page.getByText('Release & Notification Controls')).toBeVisible()

    // 8. All 9 required viewports zero horizontal overflow on Today & Circles
    for (const route of ['/', `/circles/${circleId}`]) {
      await page.goto(route, { waitUntil: 'networkidle' })
      for (const width of ALL_NINE_WIDTHS) {
        await page.setViewportSize({ width, height: 812 })
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        )
        expect(overflow, `Overflow on ${route} at ${width}px`).toBe(false)
      }
    }

    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([])
  } finally {
    for (const uid of createdIds) {
      await adminService.auth.admin.deleteUser(uid)
    }
  }
})
